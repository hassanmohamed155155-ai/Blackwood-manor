export type GamePhase =
  | 'title'
  | 'intro'
  | 'playing'
  | 'paused'
  | 'jumpscare'
  | 'escape'
  | 'caught'
  | 'escaped';

export type FloorIndex = 0 | 1;

export type EscapeItemKind = 'gate_key' | 'power_fuse' | 'bolt_cutters' | 'crowbar';
export type WeaponKind = 'flare_gun' | 'taser' | 'flashbulb' | 'bat';
export type PickupKind = EscapeItemKind | 'battery' | WeaponKind;

export type HidingSpotKind = 'wardrobe' | 'locker' | 'bed' | 'chest' | 'closet';

export type JeffMode =
  | 'patrol'
  | 'investigate'
  | 'chase'
  | 'search'
  | 'stunned'
  | 'attack_windup'
  | 'attack';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface StairDef {
  id: string;
  col: number;
  rowStart: number; // North end (top = Floor 2)
  rowEnd: number;   // South end (bottom = Floor 1)
  minX: number;
  maxX: number;
  topZ: number;     // North edge Z (y = FLOOR_HEIGHT)
  bottomZ: number;  // South edge Z (y = 0)
  exitTopZ: number;
  exitBottomZ: number;
}

export interface RoomDef {
  id: string;
  name: string;
  floor: FloorIndex;
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
  floorType: 'wood' | 'stone' | 'marble' | 'carpet';
  lightPos?: Vec2;
  lightColor?: number;
  lightIntensity?: number;
}

export interface HidingSpotDef {
  id: string;
  floor: FloorIndex;
  kind: HidingSpotKind;
  label: string;
  col: number;
  row: number;
  x: number;
  z: number;
  /** Direction facing OUT of the hiding spot (radians, 0 = -Z) */
  facingYaw: number;
  /** Where player peeks/exits */
  exitX: number;
  exitZ: number;
  /** Inside spot */
  insideX: number;
  insideZ: number;
}

export interface PickupDef {
  id: string;
  floor: FloorIndex;
  kind: PickupKind;
  label: string;
  x: number;
  z: number;
  y: number;
  roomName: string;
  charges?: number;
}

export interface WallRect {
  floor: FloorIndex;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface DoorDef {
  id: string;
  floor: FloorIndex;
  label: string;
  x: number;
  z: number;
  width: number;
  axis: 'x' | 'z';
  defaultOpen?: boolean;
}

export interface PropDef {
  id: string;
  floor: FloorIndex;
  kind:
    | 'table_dining'
    | 'bookshelf'
    | 'fireplace'
    | 'clock'
    | 'sofa'
    | 'kitchen_island'
    | 'statue'
    | 'desk'
    | 'piano'
    | 'window_north'
    | 'window_west'
    | 'window_east'
    | 'sconce'
    | 'painting'
    | 'runner_ns'
    | 'runner_ew'
    | 'workbench'
    | 'chandelier'
    | 'blood_decal'
    | 'crib'
    | 'rug_round';
  x: number;
  z: number;
  rotY: number;
  blocksMovement?: boolean;
  colliderW?: number;
  colliderD?: number;
}

export interface WeaponInfo {
  kind: WeaponKind;
  label: string;
  shortDesc: string;
  stunDuration: number;
  range: number;
  maxCharges: number;
  cooldown: number;
  isRanged: boolean;
}

export interface JeffState {
  floor: FloorIndex;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mode: JeffMode;
  targetFloor: FloorIndex;
  targetX: number;
  targetZ: number;
  patrolIndex: number;
  stunTimer: number;
  searchTimer: number;
  windupTimer: number;
  alertLevel: number; // 0..1
  spottedHidingSpotId: string | null;
  targetPlayerId: string | null;
  lastStepDist: number;
  walkPhase: number;
}

export interface PlayerNetState {
  id: string;
  name: string;
  color: string;
  floor: FloorIndex;
  x: number;
  y: number;
  z: number;
  yaw: number;
  flashlightOn: boolean;
  battery: number;
  hidingSpotId: string | null;
  alive: boolean;
  escaped: boolean;
  activeWeapon: WeaponKind | null;
  isCrouching: boolean;
  isSprinting: boolean;
}

export interface RoomMemberInfo {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  alive: boolean;
  escaped: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  floor: FloorIndex;
  battery: number;
  flashlightOn: boolean;
  stamina: number;
  staminaTrail: number;
  isCrouching: boolean;
  isSprinting: boolean;
  hidingSpotId: string | null;
  hidingSpotLabel: string | null;
  escapeItems: EscapeItemKind[];
  escapeTotal: number;
  weapon: {
    kind: WeaponKind;
    label: string;
    shortDesc: string;
    charges: number;
    maxCharges: number;
    cooldownRemaining: number;
  } | null;
  inventoryWeapons: {
    kind: WeaponKind;
    label: string;
    charges: number;
  }[];
  interactPrompt: {
    key: string;
    text: string;
    subtext?: string;
  } | null;
  roomName: string;
  jeffDistance: number;
  jeffMode: JeffMode;
  jeffStunRemaining: number;
  dangerLevel: number; // 0..1
  elapsedSec: number;
  stunsLanded: number;
  batteriesUsed: number;
  isMuted: boolean;
  pointerLocked: boolean;
  isMultiplayer: boolean;
  roomCode: string | null;
  players: PlayerNetState[];
  statusMessage: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  jeffX: number;
  jeffZ: number;
  exploredRooms: string[];
  exitUnlocked: boolean;
  actionNoise: number; // 0..1
  endStats: {
    outcome: 'escaped' | 'caught';
    elapsedSec: number;
    itemsFound: number;
    stunsLanded: number;
    batteriesUsed: number;
    timesHidden: number;
  } | null;
}

// Client <-> Server WebSocket messages
export type ClientMessage =
  | { type: 'room:create'; name: string }
  | { type: 'room:join'; code: string; name: string }
  | { type: 'room:leave' }
  | { type: 'game:start' }
  | {
      type: 'player:update';
      floor: FloorIndex;
      x: number;
      y: number;
      z: number;
      yaw: number;
      flashlightOn: boolean;
      battery: number;
      hidingSpotId: string | null;
      activeWeapon: WeaponKind | null;
      isCrouching: boolean;
      isSprinting: boolean;
    }
  | { type: 'pickup:take'; pickupId: string }
  | { type: 'weapon:stun'; weapon: WeaponKind; targetX: number; targetZ: number }
  | { type: 'door:toggle'; doorId: string; open: boolean }
  | { type: 'player:noise'; floor: FloorIndex; level: number; scream: boolean; source?: 'voice' | 'action' }
  | { type: 'rtc:signal'; to: string; signal: unknown }
  | { type: 'exit:escape' };

export type ServerMessage =
  | { type: 'error'; message: string }
  | {
      type: 'room:joined';
      code: string;
      playerId: string;
      hostId: string;
      members: RoomMemberInfo[];
      started: boolean;
    }
  | {
      type: 'room:members';
      hostId: string;
      members: RoomMemberInfo[];
    }
  | {
      type: 'game:started';
      takenPickups: string[];
      escapeItems: EscapeItemKind[];
      exitUnlocked: boolean;
      openDoors: string[];
      jeff: JeffState;
    }
  | {
      type: 'world:state';
      players: PlayerNetState[];
      jeff: JeffState;
      takenPickups: string[];
      escapeItems: EscapeItemKind[];
      openDoors: string[];
      exitUnlocked: boolean;
    }
  | {
      type: 'door:changed';
      doorId: string;
      open: boolean;
      byJeff: boolean;
      byPlayerName?: string;
    }
  | {
      type: 'pickup:taken';
      pickupId: string;
      byPlayerId: string;
      byPlayerName: string;
      escapeItems: EscapeItemKind[];
      exitUnlocked: boolean;
    }
  | {
      type: 'jeff:stunned';
      duration: number;
      byPlayerName: string;
      weapon: WeaponKind;
    }
  | {
      type: 'voice:heard';
      playerId: string;
      playerName: string;
      scream: boolean;
      floor: FloorIndex;
      x: number;
      z: number;
    }
  | {
      type: 'rtc:signal';
      from: string;
      signal: unknown;
    }
  | {
      type: 'player:caught';
      playerId: string;
      playerName: string;
    }
  | {
      type: 'player:escaped';
      playerId: string;
      playerName: string;
    };
