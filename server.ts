import http from 'http';
import path from 'path';
import fs from 'fs';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  FLOOR_HEIGHT,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_PICKUPS,
  MANOR_DOORS,
  PLAYER_SPAWN,
  TILE_SIZE,
  WEAPON_CATALOG,
} from './src/game/mansionLayout.ts';
import {
  alertJeffToNoise,
  applyStunToJeff,
  createInitialJeffState,
  stepJeffAI,
} from './src/game/jeffAI.ts';
import {
  canUnlockExit,
  doesWeaponHitJeff,
  generateRoomCode,
  isEscapeItem,
} from './src/game/gameRules.ts';
import type {
  ClientMessage,
  EscapeItemKind,
  JeffState,
  PlayerNetState,
  RoomMemberInfo,
  ServerMessage,
} from './src/game/types.ts';

const PLAYER_COLORS = ['#7aa7c7', '#c7a474', '#86b891', '#b8839a'];

interface RoomPlayer extends PlayerNetState {
  socket: WebSocket;
  lastNoiseAt: number;
}

const WORLD_MAX_X = GRID_COLS * TILE_SIZE;
const WORLD_MAX_Z = GRID_ROWS * TILE_SIZE;

function pickAvailableColor(room: GameRoom): string {
  const used = new Set<string>();
  for (const p of room.players.values()) used.add(p.color);
  return PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];
}

interface GameRoom {
  code: string;
  hostId: string;
  started: boolean;
  graceTimer: number;
  players: Map<string, RoomPlayer>;
  takenPickups: Set<string>;
  openDoors: Set<string>;
  escapeItems: EscapeItemKind[];
  exitUnlocked: boolean;
  jeff: JeffState;
  lastBroadcast: number;
}

function createInitialOpenDoors(): Set<string> {
  const s = new Set<string>();
  for (const d of MANOR_DOORS) {
    if (d.defaultOpen) s.add(d.id);
  }
  return s;
}

const rooms = new Map<string, GameRoom>();
const socketMeta = new Map<WebSocket, { roomCode: string; playerId: string }>();

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(room: GameRoom, msg: ServerMessage): void {
  const payload = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.socket.readyState === WebSocket.OPEN) {
      p.socket.send(payload);
    }
  }
}

function getMembersList(room: GameRoom): RoomMemberInfo[] {
  return Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    isHost: p.id === room.hostId,
    alive: p.alive,
    escaped: p.escaped,
  }));
}

function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Survivor';
  const cleaned = raw.trim().replace(/[^\w\s-]/g, '').slice(0, 18);
  return cleaned || 'Survivor';
}

function makeRoomCode(): string {
  for (let i = 0; i < 40; i++) {
    const code = generateRoomCode();
    if (!rooms.has(code)) return code;
  }
  return `M${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function leaveCurrentRoom(ws: WebSocket): void {
  const meta = socketMeta.get(ws);
  if (!meta) return;
  socketMeta.delete(ws);
  const room = rooms.get(meta.roomCode);
  if (!room) return;
  room.players.delete(meta.playerId);
  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === meta.playerId) {
    const nextHost = room.players.keys().next().value;
    if (nextHost) room.hostId = nextHost;
  }
  broadcast(room, {
    type: 'room:members',
    hostId: room.hostId,
    members: getMembersList(room),
  });
}

async function main() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const socketAlive = new WeakMap<WebSocket, boolean>();

  // Heartbeat to prune zombie sockets cleanly
  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (socketAlive.get(client) === false) {
        leaveCurrentRoom(client);
        client.terminate();
        continue;
      }
      socketAlive.set(client, false);
      try {
        client.ping();
      } catch {
        // Ignore ping errors on closing socket
      }
    }
  }, 30000);
  wss.on('close', () => clearInterval(heartbeat));

  wss.on('connection', (ws) => {
    socketAlive.set(ws, true);
    ws.on('pong', () => socketAlive.set(ws, true));
    ws.on('message', (data) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(data)) as ClientMessage;
      } catch {
        send(ws, { type: 'error', message: 'Invalid message payload.' });
        return;
      }

      if (msg.type === 'room:create') {
        leaveCurrentRoom(ws);
        const code = makeRoomCode();
        const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
        const name = sanitizePlayerName(msg.name);
        const room: GameRoom = {
          code,
          hostId: playerId,
          started: false,
          graceTimer: 12,
          players: new Map(),
          takenPickups: new Set(),
          openDoors: createInitialOpenDoors(),
          escapeItems: [],
          exitUnlocked: false,
          jeff: createInitialJeffState(),
          lastBroadcast: 0,
        };
        const player: RoomPlayer = {
          id: playerId,
          name,
          color: PLAYER_COLORS[0],
          floor: 0,
          x: PLAYER_SPAWN.x,
          y: 1.65,
          z: PLAYER_SPAWN.z,
          yaw: 0,
          flashlightOn: true,
          battery: 100,
          hidingSpotId: null,
          alive: true,
          escaped: false,
          activeWeapon: null,
          isCrouching: false,
          isSprinting: false,
          socket: ws,
          lastNoiseAt: 0,
        };
        room.players.set(playerId, player);
        rooms.set(code, room);
        socketMeta.set(ws, { roomCode: code, playerId });
        send(ws, {
          type: 'room:joined',
          code,
          playerId,
          hostId: room.hostId,
          members: getMembersList(room),
          started: false,
        });
        return;
      }

      if (msg.type === 'room:join') {
        leaveCurrentRoom(ws);
        const code = String(msg.code || '').trim().toUpperCase().slice(0, 6);
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'error', message: `Room "${code}" not found.` });
          return;
        }
        if (room.players.size >= 4) {
          send(ws, { type: 'error', message: 'Room is full (4 survivors max).' });
          return;
        }
        const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
        const name = sanitizePlayerName(msg.name);
        const color = pickAvailableColor(room);
        const offset = (room.players.size % 4) * 1.1 - 1.1;
        const player: RoomPlayer = {
          id: playerId,
          name,
          color,
          floor: 0,
          x: PLAYER_SPAWN.x + offset,
          y: 1.65,
          z: PLAYER_SPAWN.z,
          yaw: 0,
          flashlightOn: true,
          battery: 100,
          hidingSpotId: null,
          alive: !room.started,
          escaped: false,
          activeWeapon: null,
          isCrouching: false,
          isSprinting: false,
          socket: ws,
          lastNoiseAt: 0,
        };
        room.players.set(playerId, player);
        socketMeta.set(ws, { roomCode: code, playerId });
        send(ws, {
          type: 'room:joined',
          code,
          playerId,
          hostId: room.hostId,
          members: getMembersList(room),
          started: room.started,
        });
        broadcast(room, {
          type: 'room:members',
          hostId: room.hostId,
          members: getMembersList(room),
        });
        if (room.started) {
          send(ws, {
            type: 'game:started',
            takenPickups: Array.from(room.takenPickups),
            escapeItems: room.escapeItems,
            exitUnlocked: room.exitUnlocked,
            openDoors: Array.from(room.openDoors),
            jeff: room.jeff,
          });
        }
        return;
      }

      if (msg.type === 'room:leave') {
        leaveCurrentRoom(ws);
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.playerId);
      if (!player) return;

      if (msg.type === 'game:start') {
        if (room.hostId !== player.id) return;
        room.started = true;
        room.graceTimer = 10;
        room.takenPickups.clear();
        room.openDoors = createInitialOpenDoors();
        room.escapeItems = [];
        room.exitUnlocked = false;
        room.jeff = createInitialJeffState();
        let idx = 0;
        for (const p of room.players.values()) {
          p.alive = true;
          p.escaped = false;
          p.hidingSpotId = null;
          p.floor = 0;
          p.x = PLAYER_SPAWN.x + (idx % 4) * 1.1 - 1.1;
          p.y = 1.65;
          p.z = PLAYER_SPAWN.z;
          p.yaw = 0;
          idx++;
        }
        broadcast(room, {
          type: 'game:started',
          takenPickups: [],
          escapeItems: [],
          exitUnlocked: false,
          openDoors: Array.from(room.openDoors),
          jeff: room.jeff,
        });
        return;
      }

      if (msg.type === 'player:update') {
        if (!player.alive || player.escaped) return;
        if (msg.floor === 0 || msg.floor === 1) player.floor = msg.floor;
        if (typeof msg.x === 'number' && Number.isFinite(msg.x)) {
          player.x = Math.max(0, Math.min(WORLD_MAX_X, msg.x));
        }
        if (typeof msg.y === 'number' && Number.isFinite(msg.y)) {
          player.y = Math.max(0, Math.min(FLOOR_HEIGHT * 2 + 4, msg.y));
        }
        if (typeof msg.z === 'number' && Number.isFinite(msg.z)) {
          player.z = Math.max(0, Math.min(WORLD_MAX_Z + 40, msg.z));
        }
        if (typeof msg.yaw === 'number' && Number.isFinite(msg.yaw)) player.yaw = msg.yaw;
        player.flashlightOn = Boolean(msg.flashlightOn);
        player.battery = Math.max(0, Math.min(100, Number(msg.battery) || 0));
        player.hidingSpotId = typeof msg.hidingSpotId === 'string' ? msg.hidingSpotId : null;
        player.activeWeapon = msg.activeWeapon ?? null;
        player.isCrouching = Boolean(msg.isCrouching);
        player.isSprinting = Boolean(msg.isSprinting);
        return;
      }

      if (msg.type === 'pickup:take') {
        if (!room.started || !player.alive || player.escaped || room.takenPickups.has(msg.pickupId)) return;
        const def = INITIAL_PICKUPS.find((p) => p.id === msg.pickupId);
        if (!def) return;
        room.takenPickups.add(msg.pickupId);
        if (isEscapeItem(def.kind) && !room.escapeItems.includes(def.kind)) {
          room.escapeItems.push(def.kind);
          room.exitUnlocked = canUnlockExit(room.escapeItems);
          alertJeffToNoise(room.jeff, def.x, def.z, 26, def.floor);
        }
        broadcast(room, {
          type: 'pickup:taken',
          pickupId: msg.pickupId,
          byPlayerId: player.id,
          byPlayerName: player.name,
          escapeItems: room.escapeItems,
          exitUnlocked: room.exitUnlocked,
        });
        return;
      }

      if (msg.type === 'weapon:stun') {
        if (!room.started || !player.alive || player.escaped) return;
        const spec = WEAPON_CATALOG[msg.weapon];
        if (!spec) return;
        if (doesWeaponHitJeff(player.x, player.z, player.yaw, room.jeff, msg.weapon, player.floor)) {
          applyStunToJeff(room.jeff, spec.stunDuration);
          broadcast(room, {
            type: 'jeff:stunned',
            duration: spec.stunDuration,
            byPlayerName: player.name,
            weapon: msg.weapon,
          });
        } else {
          alertJeffToNoise(room.jeff, player.x, player.z, 28, player.floor);
        }
        return;
      }

      if (msg.type === 'door:toggle') {
        if (!room.started || !player.alive || player.escaped) return;
        const door = MANOR_DOORS.find((d) => d.id === msg.doorId);
        if (!door || door.floor !== player.floor) return;
        if (Math.hypot(door.x - player.x, door.z - player.z) > door.width * 0.5 + 3.8) return;
        if (msg.open) room.openDoors.add(door.id);
        else room.openDoors.delete(door.id);
        broadcast(room, {
          type: 'door:changed',
          doorId: door.id,
          open: Boolean(msg.open),
          byJeff: false,
          byPlayerName: player.name,
        });
        return;
      }

      if (msg.type === 'player:noise') {
        if (!room.started || !player.alive || player.escaped) return;
        const now = Date.now();
        if (now - player.lastNoiseAt < 450) return;
        player.lastNoiseAt = now;
        const isScream = Boolean(msg.scream);
        const radius = isScream ? 120 : 34;
        const heard = alertJeffToNoise(
          room.jeff,
          player.x,
          player.z,
          radius,
          player.floor,
          isScream
        );
        if (heard) {
          broadcast(room, {
            type: 'voice:heard',
            playerId: player.id,
            playerName: player.name,
            scream: isScream,
            floor: player.floor,
            x: player.x,
            z: player.z,
          });
        }
        return;
      }

      if (msg.type === 'rtc:signal') {
        if (typeof msg.to !== 'string') return;
        const target = room.players.get(msg.to);
        if (!target || target.id === player.id) return;
        try {
          const encodedLen = JSON.stringify(msg.signal ?? null).length;
          if (encodedLen > 16384) return;
        } catch {
          return;
        }
        send(target.socket, {
          type: 'rtc:signal',
          from: player.id,
          signal: msg.signal,
        });
        return;
      }

      if (msg.type === 'exit:escape') {
        if (!room.started || !room.exitUnlocked || !player.alive || player.escaped) return;
        player.escaped = true;
        broadcast(room, {
          type: 'player:escaped',
          playerId: player.id,
          playerName: player.name,
        });
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
    });
  });

  // Authoritative server simulation tick for active multiplayer rooms (20 Hz sim, 10 Hz broadcast)
  const SIM_DT = 0.05;
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (!room.started || room.players.size === 0) continue;
      if (room.graceTimer > 0) room.graceTimer = Math.max(0, room.graceTimer - SIM_DT);

      const targets = Array.from(room.players.values());
      const stepRes = stepJeffAI(
        room.jeff,
        targets,
        SIM_DT,
        room.escapeItems.length,
        room.graceTimer > 0,
        room.openDoors
      );

      if (stepRes.openedDoorIds?.length) {
        for (const doorId of stepRes.openedDoorIds) {
          broadcast(room, {
            type: 'door:changed',
            doorId,
            open: true,
            byJeff: true,
          });
        }
      }

      if (stepRes.caughtPlayerId) {
        const victim = room.players.get(stepRes.caughtPlayerId);
        if (victim && victim.alive && !victim.escaped) {
          victim.alive = false;
          broadcast(room, {
            type: 'player:caught',
            playerId: victim.id,
            playerName: victim.name,
          });
        }
      }

      if (now - room.lastBroadcast >= 100) {
        room.lastBroadcast = now;
        const players: PlayerNetState[] = targets.map((p) => ({
          id: p.id,
          name: p.name,
          color: p.color,
          floor: p.floor,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          flashlightOn: p.flashlightOn,
          battery: p.battery,
          hidingSpotId: p.hidingSpotId,
          alive: p.alive,
          escaped: p.escaped,
          activeWeapon: p.activeWeapon,
          isCrouching: p.isCrouching,
          isSprinting: p.isSprinting,
        }));
        broadcast(room, {
          type: 'world:state',
          players,
          jeff: room.jeff,
          takenPickups: Array.from(room.takenPickups),
          escapeItems: room.escapeItems,
          openDoors: Array.from(room.openDoors),
          exitUnlocked: room.exitUnlocked,
        });
      }
    }
  }, 50);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output missing.');
      }
    });
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`Blackwood Manor server running on http://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
