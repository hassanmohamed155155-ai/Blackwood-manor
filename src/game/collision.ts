import {
  GRID_COLS,
  GRID_ROWS,
  MANOR_DOORS,
  PROP_COLLIDERS,
  TILE_SIZE,
  isCellSolid,
} from './mansionLayout';
import type { DoorDef, FloorIndex, Vec2, WallRect } from './types';

function getDoorCollider(d: DoorDef): WallRect {
  const halfLen = d.width * 0.5;
  const halfThick = 0.22;
  if (d.axis === 'x') {
    return {
      floor: d.floor,
      minX: d.x - halfLen,
      maxX: d.x + halfLen,
      minZ: d.z - halfThick,
      maxZ: d.z + halfThick,
    };
  }
  return {
    floor: d.floor,
    minX: d.x - halfThick,
    maxX: d.x + halfThick,
    minZ: d.z - halfLen,
    maxZ: d.z + halfLen,
  };
}

const DOOR_COLLIDERS = MANOR_DOORS.map((d) => ({ def: d, rect: getDoorCollider(d) }));

function resolveCircleAABB(pos: Vec2, radius: number, rect: WallRect): void {
  const closestX = Math.max(rect.minX, Math.min(pos.x, rect.maxX));
  const closestZ = Math.max(rect.minZ, Math.min(pos.z, rect.maxZ));
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    pos.x += (dx / dist) * push;
    pos.z += (dz / dist) * push;
  } else {
    const left = Math.abs(pos.x - rect.minX);
    const right = Math.abs(rect.maxX - pos.x);
    const top = Math.abs(pos.z - rect.minZ);
    const bottom = Math.abs(rect.maxZ - pos.z);
    const m = Math.min(left, right, top, bottom);
    if (m === left) pos.x = rect.minX - radius;
    else if (m === right) pos.x = rect.maxX + radius;
    else if (m === top) pos.z = rect.minZ - radius;
    else pos.z = rect.maxZ + radius;
  }
}

/**
 * Slides a circular actor against grid walls and blocking furniture AABBs on the given floor.
 */
export function resolveMovement(
  x: number,
  z: number,
  radius: number,
  exitUnlocked = false,
  floor: FloorIndex = 0,
  openDoorIds?: Set<string>
): Vec2 {
  const pos: Vec2 = { x, z };
  const minCol = Math.max(0, Math.floor((x - radius) / TILE_SIZE) - 1);
  const maxCol = Math.min(GRID_COLS - 1, Math.floor((x + radius) / TILE_SIZE) + 1);
  const minRow = Math.max(0, Math.floor((z - radius) / TILE_SIZE) - 1);
  const maxRow = Math.min(GRID_ROWS - 1, Math.floor((z + radius) / TILE_SIZE) + 1);

  for (let pass = 0; pass < 2; pass++) {
    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        if (!isCellSolid(c, r, exitUnlocked && floor === 0, floor)) continue;
        resolveCircleAABB(pos, radius, {
          floor,
          minX: c * TILE_SIZE,
          maxX: (c + 1) * TILE_SIZE,
          minZ: r * TILE_SIZE,
          maxZ: (r + 1) * TILE_SIZE,
        });
      }
    }
    for (const rect of PROP_COLLIDERS) {
      if (rect.floor !== floor) continue;
      resolveCircleAABB(pos, radius, rect);
    }
    if (openDoorIds) {
      for (const entry of DOOR_COLLIDERS) {
        if (entry.def.floor !== floor || openDoorIds.has(entry.def.id)) continue;
        resolveCircleAABB(pos, radius, entry.rect);
      }
    }
  }

  const minBound = TILE_SIZE + radius;
  const maxBoundX = (GRID_COLS - 1) * TILE_SIZE - radius;
  const maxBoundZ = (GRID_ROWS - 1) * TILE_SIZE - radius;
  pos.x = Math.max(minBound, Math.min(maxBoundX, pos.x));
  if (!exitUnlocked || floor !== 0) {
    pos.z = Math.max(minBound, Math.min(maxBoundZ, pos.z));
  } else {
    pos.z = Math.max(minBound, Math.min((GRID_ROWS + 8) * TILE_SIZE, pos.z));
  }

  return pos;
}

/**
 * Returns true if there is an unobstructed line of sight between (ax, az) and (bx, bz)
 * with respect to solid mansion walls on the given floor.
 */
export function hasLineOfSight(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  exitUnlocked = false,
  floor: FloorIndex = 0,
  openDoorIds?: Set<string>
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) return true;

  const steps = Math.ceil(dist / 0.45);
  const sx = dx / steps;
  const sz = dz / steps;

  let cx = ax;
  let cz = az;
  for (let i = 1; i < steps; i++) {
    cx += sx;
    cz += sz;
    const col = Math.floor(cx / TILE_SIZE);
    const row = Math.floor(cz / TILE_SIZE);
    if (isCellSolid(col, row, exitUnlocked && floor === 0, floor)) return false;
    if (openDoorIds) {
      for (const entry of DOOR_COLLIDERS) {
        if (entry.def.floor !== floor || openDoorIds.has(entry.def.id)) continue;
        const r = entry.rect;
        if (cx >= r.minX && cx <= r.maxX && cz >= r.minZ && cz <= r.maxZ) return false;
      }
    }
  }
  return true;
}

export function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
