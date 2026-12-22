import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXIT_DOOR_POS,
  FLOOR_HEIGHT,
  HIDING_SPOTS,
  INITIAL_PICKUPS,
  JEFF_PATROL_POINTS,
  JEFF_SPAWN,
  JEFF_SPAWN_FLOOR,
  PLAYER_SPAWN,
  STAIRWELLS,
  TILE_SIZE,
  isReachableFromSpawn,
} from './mansionLayout';
import { hasLineOfSight, resolveMovement } from './collision';
import {
  alertJeffToNoise,
  applyStunToJeff,
  createInitialJeffState,
  stepJeffAI,
} from './jeffAI';
import {
  addBatteryCharge,
  canUnlockExit,
  computeDangerLevel,
  doesWeaponHitJeff,
  updateBattery,
} from './gameRules';
import {
  QUALITY_PRESETS,
  applyQualityPreset,
  clampSettings,
  createDefaultSettings,
} from './settings';

test('all escape items, weapons, batteries, hiding spots, patrol points, and 2nd floor are reachable from spawn', () => {
  assert.equal(isReachableFromSpawn(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 0), true);
  assert.equal(isReachableFromSpawn(JEFF_SPAWN.x, JEFF_SPAWN.z, JEFF_SPAWN_FLOOR), true);
  assert.equal(isReachableFromSpawn(EXIT_DOOR_POS.x, EXIT_DOOR_POS.z - 2.0, 0), true);

  let foundF2Pickup = false;
  for (const p of INITIAL_PICKUPS) {
    if (p.floor === 1) foundF2Pickup = true;
    assert.equal(
      isReachableFromSpawn(p.x, p.z, p.floor),
      true,
      `Pickup ${p.id} (${p.roomName}, floor ${p.floor + 1}) must be reachable`
    );
  }
  assert.equal(foundF2Pickup, true, 'At least one pickup must be placed on Floor 2');

  let foundF2Spot = false;
  for (const s of HIDING_SPOTS) {
    if (s.floor === 1) foundF2Spot = true;
    assert.equal(
      isReachableFromSpawn(s.exitX, s.exitZ, s.floor),
      true,
      `Hiding spot ${s.id} exit (floor ${s.floor + 1}) must be reachable`
    );
  }
  assert.equal(foundF2Spot, true, 'At least one hiding spot must be placed on Floor 2');

  for (let i = 0; i < JEFF_PATROL_POINTS.length; i++) {
    const pt = JEFF_PATROL_POINTS[i];
    assert.equal(
      isReachableFromSpawn(pt.x, pt.z, pt.floor),
      true,
      `Patrol point ${i} (floor ${pt.floor + 1}) must be reachable`
    );
  }

  for (const st of STAIRWELLS) {
    const cx = (st.minX + st.maxX) * 0.5;
    assert.equal(isReachableFromSpawn(cx, st.exitBottomZ, 0), true, `Stair ${st.id} bottom reachable`);
    assert.equal(isReachableFromSpawn(cx, st.exitTopZ, 1), true, `Stair ${st.id} top reachable`);
  }
});

test('collision prevents walking through outer solid walls', () => {
  const pushed = resolveMovement(0.5, 0.5, 0.45, false, 0);
  assert.ok(pushed.x >= TILE_SIZE + 0.45 - 0.01, `expected x pushed out of wall, got ${pushed.x}`);
  assert.ok(pushed.z >= TILE_SIZE + 0.45 - 0.01, `expected z pushed out of wall, got ${pushed.z}`);
});

test('line of sight works clearly inside Grand Foyer and is blocked by walls', () => {
  assert.equal(
    hasLineOfSight(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_SPAWN.x, PLAYER_SPAWN.z - 5, false, 0),
    true
  );
  // Across solid wall separating Grand Foyer from outer rooms at row 18
  assert.equal(hasLineOfSight(3.5, 50, 3.5, 62, false, 0), false);
});

test('Jeff ignores unspotted hidden players, spots visible ones, and sprints toward them', () => {
  const jeff = createInitialJeffState();
  jeff.floor = 0;
  jeff.y = 0;
  jeff.x = PLAYER_SPAWN.x;
  jeff.z = PLAYER_SPAWN.z - 2;
  jeff.yaw = 0; // facing north (-Z)

  // Hidden player nearby, NOT spotted entering
  const resHidden = stepJeffAI(
    jeff,
    [
      {
        id: 'p1',
        floor: 0,
        x: PLAYER_SPAWN.x,
        z: PLAYER_SPAWN.z - 7,
        flashlightOn: false,
        isCrouching: true,
        isSprinting: false,
        hidingSpotId: 'wardrobe_f1_foyer_w',
        alive: true,
        escaped: false,
      },
    ],
    0.1,
    0,
    false
  );
  assert.equal(resHidden.spottedPlayerId, null);
  assert.notEqual(jeff.mode, 'chase');

  // Visible player straight ahead with flashlight on — Jeff sprints fast!
  jeff.x = PLAYER_SPAWN.x;
  jeff.z = PLAYER_SPAWN.z - 2;
  jeff.yaw = 0;
  const startZ = jeff.z;
  const resSeen = stepJeffAI(
    jeff,
    [
      {
        id: 'p1',
        floor: 0,
        x: PLAYER_SPAWN.x,
        z: PLAYER_SPAWN.z - 12,
        flashlightOn: true,
        isCrouching: false,
        isSprinting: false,
        hidingSpotId: null,
        alive: true,
        escaped: false,
      },
    ],
    0.5,
    0,
    false
  );
  assert.equal(resSeen.spottedPlayerId, 'p1');
  assert.equal(jeff.mode, 'chase');
  const distMoved = startZ - jeff.z;
  assert.ok(distMoved > 2.4, `expected Jeff to sprint aggressively (>2.4m in 0.5s), moved ${distMoved.toFixed(2)}m`);
});

test('stun weapon hits Jeff on same floor, blocks cross-floor stuns, and stuns him for duration', () => {
  const jeff = createInitialJeffState();
  jeff.floor = 0;
  jeff.y = 0;
  jeff.x = PLAYER_SPAWN.x;
  jeff.z = PLAYER_SPAWN.z - 5;

  assert.equal(doesWeaponHitJeff(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 0, jeff, 'flare_gun', 0), true);
  assert.equal(doesWeaponHitJeff(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 0, jeff, 'flare_gun', 1), false);

  applyStunToJeff(jeff, 6.5);
  assert.equal(jeff.mode, 'stunned');
  assert.ok(jeff.stunTimer >= 6.4);

  // Stunned Jeff does not respond to noise
  assert.equal(alertJeffToNoise(jeff, jeff.x + 2, jeff.z, 28, 0), false);
});

test('flashlight battery drains when on and shuts off at 0', () => {
  const after = updateBattery(5, true, 10);
  assert.equal(after.battery, 0);
  assert.equal(after.flashlightOn, false);
  assert.equal(addBatteryCharge(40, 45), 85);
});

test('escape unlocks only when all 4 items are collected', () => {
  assert.equal(canUnlockExit(['gate_key', 'power_fuse', 'bolt_cutters']), false);
  assert.equal(canUnlockExit(['gate_key', 'power_fuse', 'bolt_cutters', 'crowbar']), true);
});

test('danger level rises as Jeff approaches on same floor and drops across floors', () => {
  const jeff = createInitialJeffState();
  jeff.floor = 0;
  jeff.y = 0;
  jeff.x = PLAYER_SPAWN.x;
  jeff.z = PLAYER_SPAWN.z - 6;
  const close = computeDangerLevel(PLAYER_SPAWN.x, PLAYER_SPAWN.z, jeff, false, 0);
  const far = computeDangerLevel(PLAYER_SPAWN.x, 10, jeff, false, 0);
  const otherFloor = computeDangerLevel(PLAYER_SPAWN.x, PLAYER_SPAWN.z, jeff, false, 1);
  assert.ok(close > far);
  assert.ok(close > otherFloor);
  assert.equal(FLOOR_HEIGHT > 4, true);
});

test('graphics settings presets and clamping enforce valid ranges', () => {
  const def = createDefaultSettings();
  assert.equal(def.preset, 'high');
  const low = applyQualityPreset(def, 'low');
  assert.equal(low.shadows, false);
  assert.equal(low.dustParticles, 'off');
  assert.equal(low.renderScale, QUALITY_PRESETS.low.renderScale);
  assert.equal(low.fov, def.fov);

  const clamped = clampSettings({ renderScale: 9, fov: 12, masterVolume: -4 });
  assert.equal(clamped.renderScale, 1.25);
  assert.equal(clamped.fov, 58);
  assert.equal(clamped.masterVolume, 0);
  assert.equal(clampSettings({ fov: 120 }).fov, 82);
});
