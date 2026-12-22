import { angleDiff, clamp, hasLineOfSight, resolveMovement } from './collision';
import {
  FLOOR_HEIGHT,
  JEFF_PATROL_POINTS,
  JEFF_SPAWN,
  JEFF_SPAWN_FLOOR,
  MANOR_DOORS,
  TILE_SIZE,
  getFloorGrid,
  getFloorSurface,
  isCellSolid,
} from './mansionLayout';
import type { FloorIndex, JeffState } from './types';

export interface JeffTargetPlayer {
  id: string;
  floor?: FloorIndex;
  x: number;
  y?: number;
  z: number;
  flashlightOn: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  hidingSpotId: string | null;
  alive: boolean;
  escaped: boolean;
}

export interface JeffStepResult {
  caughtPlayerId: string | null;
  spottedPlayerId: string | null;
  footstepTriggered: boolean;
  enteredChase: boolean;
  windupStarted: boolean;
  openedDoorIds?: string[];
}

export const JEFF_RADIUS = 0.55;
export const JEFF_CATCH_RADIUS = 1.72;

export function createInitialJeffState(): JeffState {
  return {
    floor: JEFF_SPAWN_FLOOR,
    x: JEFF_SPAWN.x,
    y: JEFF_SPAWN_FLOOR * FLOOR_HEIGHT,
    z: JEFF_SPAWN.z,
    yaw: Math.PI,
    mode: 'patrol',
    targetFloor: JEFF_PATROL_POINTS[1].floor,
    targetX: JEFF_PATROL_POINTS[1].x,
    targetZ: JEFF_PATROL_POINTS[1].z,
    patrolIndex: 1,
    stunTimer: 0,
    searchTimer: 0,
    windupTimer: 0,
    alertLevel: 0,
    spottedHidingSpotId: null,
    targetPlayerId: null,
    lastStepDist: 0,
    walkPhase: 0,
  };
}

/**
 * 3D multi-floor A* waypoint search across Floor 1 and Floor 2 using 'S' staircases.
 */
function findNextWaypoint(
  fromFloor: FloorIndex,
  fromX: number,
  fromZ: number,
  toFloor: FloorIndex,
  toX: number,
  toZ: number
): { floor: FloorIndex; x: number; z: number } {
  if (fromFloor === toFloor && hasLineOfSight(fromX, fromZ, toX, toZ, false, fromFloor)) {
    return { floor: toFloor, x: toX, z: toZ };
  }

  const startCol = Math.floor(fromX / TILE_SIZE);
  const startRow = Math.floor(fromZ / TILE_SIZE);
  const goalCol = Math.floor(toX / TILE_SIZE);
  const goalRow = Math.floor(toZ / TILE_SIZE);

  if (fromFloor === toFloor && startCol === goalCol && startRow === goalRow) {
    return { floor: toFloor, x: toX, z: toZ };
  }

  const key = (f: FloorIndex, c: number, r: number) => `${f}:${c},${r}`;
  const heur = (f: FloorIndex, c: number, r: number) =>
    Math.abs(goalCol - c) + Math.abs(goalRow - r) + Math.abs(toFloor - f) * 5;

  const open: Array<{ f: FloorIndex; c: number; r: number; g: number; h: number }> = [
    { f: fromFloor, c: startCol, r: startRow, g: 0, h: heur(fromFloor, startCol, startRow) },
  ];
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[key(fromFloor, startCol, startRow), 0]]);
  const closed = new Set<string>();
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let foundKey: string | null = null;
  let guard = 0;

  while (open.length > 0 && guard++ < 1200) {
    open.sort((a, b) => a.g + a.h - (b.g + b.h));
    const cur = open.shift()!;
    const ck = key(cur.f, cur.c, cur.r);
    if (cur.f === toFloor && cur.c === goalCol && cur.r === goalRow) {
      foundKey = ck;
      break;
    }
    if (closed.has(ck)) continue;
    closed.add(ck);

    const neighbors: Array<{ f: FloorIndex; c: number; r: number }> = [];
    for (const [dc, dr] of dirs) {
      const nc = cur.c + dc;
      const nr = cur.r + dr;
      if (!isCellSolid(nc, nr, false, cur.f)) {
        neighbors.push({ f: cur.f, c: nc, r: nr });
      }
    }
    // Stairs allow stepping vertically between Floor 1 & Floor 2 seamlessly
    const ch = getFloorGrid(cur.f)[cur.r]?.[cur.c];
    if (ch === 'S') {
      const otherFloor: FloorIndex = cur.f === 0 ? 1 : 0;
      if (!isCellSolid(cur.c, cur.r, false, otherFloor)) {
        neighbors.push({ f: otherFloor, c: cur.c, r: cur.r });
      }
    }

    for (const nb of neighbors) {
      const nk = key(nb.f, nb.c, nb.r);
      if (closed.has(nk)) continue;
      const ng = cur.g + 1;
      if (ng < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, ck);
        gScore.set(nk, ng);
        open.push({ f: nb.f, c: nb.c, r: nb.r, g: ng, h: heur(nb.f, nb.c, nb.r) });
      }
    }
  }

  if (!foundKey) return { floor: toFloor, x: toX, z: toZ };

  let stepKey = foundKey;
  const startKey = key(fromFloor, startCol, startRow);
  let prev = cameFrom.get(stepKey);
  while (prev && prev !== startKey) {
    stepKey = prev;
    prev = cameFrom.get(stepKey);
  }
  const [fStr, coords] = stepKey.split(':');
  const [wc, wr] = coords.split(',').map(Number);
  return {
    floor: Number(fStr) as FloorIndex,
    x: (wc + 0.5) * TILE_SIZE,
    z: (wr + 0.5) * TILE_SIZE,
  };
}

export function applyStunToJeff(state: JeffState, duration: number): void {
  state.mode = 'stunned';
  state.stunTimer = Math.max(state.stunTimer, duration);
  state.windupTimer = 0;
  state.spottedHidingSpotId = null;
  state.alertLevel = 0.25;
}

export function alertJeffToNoise(
  state: JeffState,
  x: number,
  z: number,
  radius = 28,
  floor: FloorIndex = 0,
  urgent = false
): boolean {
  if (state.mode === 'stunned' || state.mode === 'attack_windup') {
    return false;
  }
  if (!urgent && state.mode === 'chase') {
    return false;
  }
  if (urgent && state.mode === 'chase') {
    const chaseDist = Math.hypot(state.targetX - state.x, state.targetZ - state.z, (state.targetFloor - state.floor) * 6);
    if (chaseDist < 6.0) return false;
  }
  const d = Math.hypot(x - state.x, z - state.z, (floor - state.floor) * 6);
  if (d > radius) return false;
  // Urgent scream redirects Jeff immediately to exact coordinates on either floor
  state.mode = 'investigate';
  state.targetFloor = floor;
  state.targetX = x;
  state.targetZ = z;
  state.searchTimer = urgent ? 6.5 : 4.5;
  state.alertLevel = urgent ? 1 : Math.max(state.alertLevel, 0.6);
  return true;
}

export function stepJeffAI(
  state: JeffState,
  players: JeffTargetPlayer[],
  dt: number,
  escapeItemsFound: number,
  gracePeriodActive = false,
  openDoorIds?: Set<string>
): JeffStepResult {
  const result: JeffStepResult = {
    caughtPlayerId: null,
    spottedPlayerId: null,
    footstepTriggered: false,
    enteredChase: false,
    windupStarted: false,
  };

  if (state.mode === 'stunned') {
    state.stunTimer -= dt;
    if (state.stunTimer <= 0) {
      state.stunTimer = 0;
      state.mode = 'search';
      state.searchTimer = 3.5;
    }
    return result;
  }

  // Aggressive speed scaling: Jeff genuinely SPRINTS straight toward you when he locks eyes!
  const aggressionBoost = 1 + escapeItemsFound * 0.085;
  const patrolSpeed = 2.8 * aggressionBoost;
  const investigateSpeed = 3.9 * aggressionBoost;
  const chaseSpeed = 5.75 * aggressionBoost;

  let bestTarget: JeffTargetPlayer | null = null;
  let bestDist = Infinity;

  if (!gracePeriodActive) {
    for (const p of players) {
      if (!p.alive || p.escaped) continue;
      const pFloor: FloorIndex = p.floor ?? 0;

      if (p.hidingSpotId && state.spottedHidingSpotId !== p.hidingSpotId) {
        continue;
      }

      // Line of sight requires same floor (or adjacent on staircase) and unobstructed by closed doors
      const dy = Math.abs((p.y ?? pFloor * FLOOR_HEIGHT) - state.y);
      const samePlane = pFloor === state.floor || dy < 2.2;
      const d = Math.hypot(p.x - state.x, p.z - state.z);
      const los = samePlane && hasLineOfSight(state.x, state.z, p.x, p.z, false, state.floor, openDoorIds);
      if (!los) continue;

      const dirToPlayerYaw = Math.atan2(-(p.x - state.x), -(p.z - state.z));
      const fovDiff = Math.abs(angleDiff(state.yaw, dirToPlayerYaw));

      const baseSightRange = p.flashlightOn ? 24 : p.isCrouching ? 9.5 : 15;
      const sightRange = baseSightRange * (1 + escapeItemsFound * 0.06);
      const canSee = d <= sightRange && (fovDiff < 1.25 || d < 5.5);
      const canHear = !p.hidingSpotId && (p.isSprinting ? d < 18 : !p.isCrouching && d < 7.5);

      if ((canSee || canHear || (p.hidingSpotId && state.spottedHidingSpotId === p.hidingSpotId)) && d < bestDist) {
        bestDist = d;
        bestTarget = p;
      }
    }
  }

  const prevMode = state.mode;

  if (bestTarget) {
    result.spottedPlayerId = bestTarget.id;
    state.targetPlayerId = bestTarget.id;
    state.targetFloor = bestTarget.floor ?? 0;
    state.targetX = bestTarget.x;
    state.targetZ = bestTarget.z;
    state.alertLevel = clamp(state.alertLevel + dt * 2.8, 0, 1);

    if (bestTarget.hidingSpotId) {
      state.spottedHidingSpotId = bestTarget.hidingSpotId;
    }

    if (state.mode !== 'attack_windup' && state.mode !== 'attack') {
      if (bestDist <= JEFF_CATCH_RADIUS) {
        state.mode = 'attack_windup';
        state.windupTimer = 0.24;
        result.windupStarted = true;
      } else {
        state.mode = 'chase';
        if (prevMode !== 'chase') {
          result.enteredChase = true;
        }
      }
    }
  } else {
    state.alertLevel = clamp(state.alertLevel - dt * 0.3, 0, 1);
    if (state.mode === 'chase') {
      state.mode = 'search';
      state.searchTimer = 4.6;
    }
  }

  if (state.mode === 'attack_windup') {
    state.windupTimer -= dt;
    const desiredYaw = Math.atan2(-(state.targetX - state.x), -(state.targetZ - state.z));
    state.yaw += angleDiff(state.yaw, desiredYaw) * Math.min(1, dt * 16);
    if (state.windupTimer <= 0) {
      const target = players.find((p) => p.id === state.targetPlayerId && p.alive && !p.escaped);
      if (target) {
        const dy = Math.abs((target.y ?? (target.floor ?? 0) * FLOOR_HEIGHT) - state.y);
        const d = Math.hypot(target.x - state.x, target.z - state.z);
        if (d <= JEFF_CATCH_RADIUS + 0.95 && dy < 2.2) {
          state.mode = 'attack';
          result.caughtPlayerId = target.id;
          return result;
        }
      }
      state.mode = 'chase';
    }
    return result;
  }

  if (state.mode === 'attack') {
    state.mode = 'patrol';
  }

  let moveSpeed = patrolSpeed;
  if (state.mode === 'chase') moveSpeed = chaseSpeed;
  else if (state.mode === 'investigate') {
    moveSpeed = state.alertLevel >= 0.95 ? chaseSpeed * 0.94 : investigateSpeed;
  } else if (state.mode === 'search') {
    moveSpeed = patrolSpeed * 0.95;
    state.searchTimer -= dt;
  }

  const distToTarget = Math.hypot(state.targetX - state.x, state.targetZ - state.z);
  const sameFloorTarget = state.floor === state.targetFloor;

  if (sameFloorTarget && distToTarget < 1.2) {
    if (state.mode === 'patrol') {
      state.patrolIndex = (state.patrolIndex + 1) % JEFF_PATROL_POINTS.length;
      const next = JEFF_PATROL_POINTS[state.patrolIndex];
      state.targetFloor = next.floor;
      state.targetX = next.x;
      state.targetZ = next.z;
    } else if (state.mode === 'investigate') {
      state.mode = 'search';
      state.searchTimer = 3.5;
    } else if (state.mode === 'search' && state.searchTimer <= 0) {
      state.mode = 'patrol';
      state.spottedHidingSpotId = null;
      state.targetPlayerId = null;
      const next = JEFF_PATROL_POINTS[state.patrolIndex];
      state.targetFloor = next.floor;
      state.targetX = next.x;
      state.targetZ = next.z;
    }
  } else if (state.mode === 'search' && state.searchTimer <= 0) {
    state.mode = 'patrol';
    state.spottedHidingSpotId = null;
    state.targetPlayerId = null;
  }

  // Navigate toward next 3D A* waypoint (smoothly climbs/descends stairs between floors!)
  const wp = findNextWaypoint(state.floor, state.x, state.z, state.targetFloor, state.targetX, state.targetZ);
  const dx = wp.x - state.x;
  const dz = wp.z - state.z;
  const d = Math.hypot(dx, dz);

  if (d > 0.08 && !(state.mode === 'search' && sameFloorTarget && distToTarget < 1.1)) {
    const step = Math.min(d, moveSpeed * dt);
    const nx = state.x + (dx / d) * step;
    const nz = state.z + (dz / d) * step;

    // Jeff pushes open any closed door right in front of him!
    if (openDoorIds) {
      for (const door of MANOR_DOORS) {
        if (door.floor !== state.floor || openDoorIds.has(door.id)) continue;
        const dd = Math.hypot(door.x - nx, door.z - nz);
        const reach = door.width * 0.5 + 1.65;
        if (dd < reach) {
          openDoorIds.add(door.id);
          if (!result.openedDoorIds) result.openedDoorIds = [];
          result.openedDoorIds.push(door.id);
        }
      }
    }

    const resolved = resolveMovement(nx, nz, JEFF_RADIUS, false, state.floor);
    const moved = Math.hypot(resolved.x - state.x, resolved.z - state.z);
    state.x = resolved.x;
    state.z = resolved.z;

    const surface = getFloorSurface(state.x, state.z, state.floor);
    state.y = surface.y;
    state.floor = surface.floor;

    const desiredYaw = Math.atan2(-dx, -dz);
    state.yaw += angleDiff(state.yaw, desiredYaw) * Math.min(1, dt * (state.mode === 'chase' ? 11.5 : 7.5));

    state.walkPhase += moved * (state.mode === 'chase' ? 3.2 : 2.2);
    state.lastStepDist += moved;
    const strideLen = state.mode === 'chase' ? 1.25 : 1.85;
    if (state.lastStepDist >= strideLen) {
      state.lastStepDist = 0;
      result.footstepTriggered = true;
    }
  } else if (state.mode === 'search') {
    state.yaw += Math.sin(state.searchTimer * 2.1) * dt * 1.25;
  }

  return result;
}
