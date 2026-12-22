import { angleDiff, clamp, hasLineOfSight } from './collision';
import { ESCAPE_ITEM_ORDER, FLOOR_HEIGHT, WEAPON_CATALOG } from './mansionLayout';
import type { EscapeItemKind, FloorIndex, JeffState, WeaponKind } from './types';

export const BATTERY_MAX = 100;
export const BATTERY_DRAIN_PER_SEC = 1.6;
export const BATTERY_REFILL_AMOUNT = 45;

export const STAMINA_MAX = 100;
export const STAMINA_DRAIN_PER_SEC = 24;
export const STAMINA_REGEN_PER_SEC = 20;

export function updateBattery(
  battery: number,
  flashlightOn: boolean,
  dt: number
): { battery: number; flashlightOn: boolean; flickerMultiplier: number } {
  if (!flashlightOn) {
    return { battery, flashlightOn: false, flickerMultiplier: 0 };
  }
  const next = clamp(battery - BATTERY_DRAIN_PER_SEC * dt, 0, BATTERY_MAX);
  if (next <= 0) {
    return { battery: 0, flashlightOn: false, flickerMultiplier: 0 };
  }
  let mult = next < 22 ? 0.42 + (next / 22) * 0.58 : 1.0;
  if (next < 20) {
    const wave = Math.sin(performance.now() * 0.025) * Math.sin(performance.now() * 0.067);
    if (wave > 0.54) mult *= 0.16;
  }
  return { battery: next, flashlightOn: true, flickerMultiplier: mult };
}

export function addBatteryCharge(current: number, amount = BATTERY_REFILL_AMOUNT): number {
  return clamp(current + amount, 0, BATTERY_MAX);
}

export function updateStamina(
  stamina: number,
  sprinting: boolean,
  moving: boolean,
  dt: number
): { stamina: number; canSprint: boolean } {
  if (sprinting && moving) {
    const next = clamp(stamina - STAMINA_DRAIN_PER_SEC * dt, 0, STAMINA_MAX);
    return { stamina: next, canSprint: next > 4 };
  }
  const next = clamp(stamina + STAMINA_REGEN_PER_SEC * dt, 0, STAMINA_MAX);
  return { stamina: next, canSprint: next > 14 };
}

export function isEscapeItem(kind: string): kind is EscapeItemKind {
  return ESCAPE_ITEM_ORDER.includes(kind as EscapeItemKind);
}

export function isWeaponKind(kind: string): kind is WeaponKind {
  return kind in WEAPON_CATALOG;
}

export function canUnlockExit(collected: EscapeItemKind[]): boolean {
  return ESCAPE_ITEM_ORDER.every((item) => collected.includes(item));
}

/**
 * Checks whether a weapon strike from the player hits Jeff the Killer on the same floor/elevation.
 */
export function doesWeaponHitJeff(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  jeff: JeffState,
  weapon: WeaponKind,
  playerFloor: FloorIndex = 0
): boolean {
  if (jeff.mode === 'stunned' && jeff.stunTimer > 1.2) return false;
  if (playerFloor !== jeff.floor && Math.abs(playerFloor * FLOOR_HEIGHT - jeff.y) > 2.6) return false;
  const spec = WEAPON_CATALOG[weapon];
  const dist = Math.hypot(jeff.x - playerX, jeff.z - playerZ);
  if (dist > spec.range) return false;

  const angleToJeff = Math.atan2(-(jeff.x - playerX), -(jeff.z - playerZ));
  const diff = Math.abs(angleDiff(playerYaw, angleToJeff));
  const maxCone = spec.isRanged ? 0.44 : 0.74;
  if (diff > maxCone && dist > 1.8) return false;

  return hasLineOfSight(playerX, playerZ, jeff.x, jeff.z, false, jeff.floor);
}

export function computeDangerLevel(
  playerX: number,
  playerZ: number,
  jeff: JeffState,
  hiding: boolean,
  playerFloor: FloorIndex = 0
): number {
  const dy = (playerFloor - jeff.floor) * 6.5;
  const d = Math.hypot(jeff.x - playerX, jeff.z - playerZ, dy);
  let base = clamp(1 - (d - 2) / 24, 0, 1);
  if (jeff.mode === 'chase' || jeff.mode === 'attack_windup') {
    base = clamp(base * 1.3 + 0.32, 0, 1);
  } else if (jeff.mode === 'stunned') {
    base *= 0.22;
  } else if (hiding) {
    base *= 0.65;
  }
  return base;
}

export function generateRoomCode(seed?: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    const r = seed !== undefined ? Math.abs(Math.sin(seed + i * 19.37)) : Math.random();
    code += chars[Math.floor(r * chars.length) % chars.length];
  }
  return code;
}
