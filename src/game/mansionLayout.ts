import type {
  DoorDef,
  EscapeItemKind,
  FloorIndex,
  HidingSpotDef,
  PickupDef,
  PropDef,
  RoomDef,
  StairDef,
  Vec2,
  WallRect,
  WeaponInfo,
  WeaponKind,
} from './types';

export const TILE_SIZE = 3.0;
export const WALL_HEIGHT = 4.6;
export const FLOOR_HEIGHT = 4.6;
export const GRID_COLS = 22;
export const GRID_ROWS = 26;

export const ESCAPE_ITEM_ORDER: EscapeItemKind[] = [
  'gate_key',
  'power_fuse',
  'bolt_cutters',
  'crowbar',
];

export const WEAPON_CATALOG: Record<WeaponKind, WeaponInfo> = {
  flare_gun: {
    kind: 'flare_gun',
    label: 'Flare Gun',
    shortDesc: 'Ranged flash · 6.5s stun',
    stunDuration: 6.5,
    range: 18,
    maxCharges: 2,
    cooldown: 1.5,
    isRanged: true,
  },
  taser: {
    kind: 'taser',
    label: 'Stun Baton',
    shortDesc: 'Shock arc · 5.0s stun',
    stunDuration: 5.0,
    range: 4.5,
    maxCharges: 3,
    cooldown: 1.2,
    isRanged: false,
  },
  flashbulb: {
    kind: 'flashbulb',
    label: 'Flash Camera',
    shortDesc: 'Cone blind · 4.5s stun',
    stunDuration: 4.5,
    range: 11,
    maxCharges: 3,
    cooldown: 1.6,
    isRanged: true,
  },
  bat: {
    kind: 'bat',
    label: 'Oak Bat',
    shortDesc: 'Heavy swing · 3.5s stun',
    stunDuration: 3.5,
    range: 3.4,
    maxCharges: 99,
    cooldown: 2.2,
    isRanged: false,
  },
};

/**
 * Legend:
 * '#' = solid wall
 * '.' = walkable floor
 * 'S' = Grand staircase ramp (connects Floor 1 row 17 <-> Floor 2 row 12)
 * 'E' = Front Exit Double Door (blocked until all 4 escape items collected)
 *
 * Grid is 22 cols x 26 rows per floor (2 full floors!).
 */
export const MANOR_GRID_F1: string[] = [
  //0123456789012345678901
  '######################', // 0
  '#......#......#......#', // 1  West Archive | North Crypt | East Conservatory
  '#......#......#......#', // 2
  '#......#......#......#', // 3
  '#....................#', // 4  wide North cross corridor
  '###..####....####..###', // 5  doorways
  '#......#......#......#', // 6  West Library | Moonlit Chapel | Master Bedroom
  '#......#......#......#', // 7
  '#....................#', // 8  wide upper loop
  '#......#......#......#', // 9
  '###..####....####..###', // 10 doorways
  '#......#......#......#', // 11 Dining Hall | Central Atrium | Guest Suite
  '#......#......#......#', // 12 col 7 & 14 solid behind top of stairs
  '#.....#S#....#S#.....#', // 13 Kitchen | stair_west | Grand Parlor | stair_east | Workshop
  '#.....#S#....#S#.....#', // 14
  '#.....#S#....#S#.....#', // 15
  '#.....#S#....#S#.....#', // 16
  '#....................#', // 17 Grand Stair Landing crossway
  '###..####....####..###', // 18 doorways into Grand Foyer
  '#......#......#......#', // 19 West Cloister | Grand Foyer | East Gallery
  '#....................#', // 20 wide foyer crossway
  '###..####....####..###', // 21 archways to entry vestibule
  '#......#......#......#', // 22 Servants' Pantry | Grand Entry | Trophy Parlor
  '#....................#', // 23
  '#......#......#......#', // 24
  '##########EE##########', // 25 Exit double doors cols 10,11
];

export const MANOR_GRID_F2: string[] = [
  //0123456789012345678901
  '######################', // 0
  '#......#......#......#', // 1  Forbidden Attic | Bloodstained Gallery | Tower Study
  '#......#......#......#', // 2
  '#......#......#......#', // 3
  '#....................#', // 4
  '###..####....####..###', // 5
  '#......#......#......#', // 6  Abandoned Nursery | Upper Belfry Hall | Widow's Chamber
  '#......#......#......#', // 7
  '#....................#', // 8
  '#......#......#......#', // 9
  '###..####....####..###', // 10
  '#......#......#......#', // 11 West Landing | Upper Atrium | East Landing
  '#....................#', // 12 OPEN at cols 7 & 14 (top stair landings!)
  '#.....#S#....#S#.....#', // 13 Linen Closet | stair_west hole | Dressing Hall | stair_east hole | Doll Room
  '#.....#S#....#S#.....#', // 14
  '#.....#S#....#S#.....#', // 15
  '#.....#S#....#S#.....#', // 16
  '#.....###....###.....#', // 17 Balustrade wall sealing stair foot edge on 2F
  '###..####....####..###', // 18
  '#......#......#......#', // 19 Upper West Balcony | Upper Overlook | Upper East Balcony
  '#....................#', // 20
  '###..####....####..###', // 21
  '#......#......#......#', // 22 Upper Storage | Dark Gallery | Cursed Study
  '#....................#', // 23
  '#......#......#......#', // 24
  '######################', // 25 Sealed exterior wall with tall moonlit windows
];

// Keep alias MANOR_GRID pointing to Floor 1 for compatibility
export const MANOR_GRID = MANOR_GRID_F1;

export function getFloorGrid(floor: FloorIndex): string[] {
  return floor === 1 ? MANOR_GRID_F2 : MANOR_GRID_F1;
}

export const STAIRWELLS: StairDef[] = [
  {
    id: 'stair_west',
    col: 7,
    rowStart: 13,
    rowEnd: 16,
    minX: 7 * TILE_SIZE,
    maxX: 8 * TILE_SIZE,
    topZ: 13 * TILE_SIZE,
    bottomZ: 17 * TILE_SIZE,
    exitTopZ: 12.4 * TILE_SIZE,
    exitBottomZ: 17.6 * TILE_SIZE,
  },
  {
    id: 'stair_east',
    col: 14,
    rowStart: 13,
    rowEnd: 16,
    minX: 14 * TILE_SIZE,
    maxX: 15 * TILE_SIZE,
    topZ: 13 * TILE_SIZE,
    bottomZ: 17 * TILE_SIZE,
    exitTopZ: 12.4 * TILE_SIZE,
    exitBottomZ: 17.6 * TILE_SIZE,
  },
];

export const ROOMS: RoomDef[] = [
  // ---- FLOOR 1 ----
  {
    id: 'f1_archive',
    name: 'West Archive',
    floor: 0,
    minCol: 1, maxCol: 6, minRow: 1, maxRow: 4,
    floorType: 'wood',
    lightPos: { x: 3.5 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 0xffa055,
    lightIntensity: 10,
  },
  {
    id: 'f1_crypt',
    name: 'North Crypt',
    floor: 0,
    minCol: 8, maxCol: 13, minRow: 1, maxRow: 4,
    floorType: 'stone',
    lightPos: { x: 11 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 0x6f94cc,
    lightIntensity: 12,
  },
  {
    id: 'f1_conservatory',
    name: 'East Conservatory',
    floor: 0,
    minCol: 15, maxCol: 20, minRow: 1, maxRow: 4,
    floorType: 'marble',
    lightPos: { x: 17.5 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 0x86a8d6,
    lightIntensity: 12,
  },
  {
    id: 'f1_library',
    name: 'West Library',
    floor: 0,
    minCol: 1, maxCol: 6, minRow: 6, maxRow: 9,
    floorType: 'wood',
    lightPos: { x: 3.5 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 0xffa652,
    lightIntensity: 13,
  },
  {
    id: 'f1_chapel',
    name: 'Moonlit Chapel',
    floor: 0,
    minCol: 8, maxCol: 13, minRow: 6, maxRow: 9,
    floorType: 'marble',
    lightPos: { x: 11 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 0x7ea2d6,
    lightIntensity: 14,
  },
  {
    id: 'f1_master',
    name: 'Master Bedroom',
    floor: 0,
    minCol: 15, maxCol: 20, minRow: 6, maxRow: 9,
    floorType: 'carpet',
    lightPos: { x: 17.5 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 0xff9a58,
    lightIntensity: 11,
  },
  {
    id: 'f1_dining',
    name: 'Dining Hall',
    floor: 0,
    minCol: 1, maxCol: 6, minRow: 11, maxRow: 12,
    floorType: 'wood',
    lightPos: { x: 3.5 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 0xffad62,
    lightIntensity: 14,
  },
  {
    id: 'f1_atrium',
    name: 'Central Atrium',
    floor: 0,
    minCol: 8, maxCol: 13, minRow: 11, maxRow: 12,
    floorType: 'marble',
    lightPos: { x: 11 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 0xffbc78,
    lightIntensity: 17,
  },
  {
    id: 'f1_guest',
    name: 'Guest Suite',
    floor: 0,
    minCol: 15, maxCol: 20, minRow: 11, maxRow: 12,
    floorType: 'carpet',
    lightPos: { x: 17.5 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 0xffa458,
    lightIntensity: 12,
  },
  {
    id: 'f1_kitchen',
    name: 'Kitchen & Pantry',
    floor: 0,
    minCol: 1, maxCol: 5, minRow: 13, maxRow: 16,
    floorType: 'stone',
    lightPos: { x: 3.2 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 0xb0c3d1,
    lightIntensity: 11,
  },
  {
    id: 'f1_parlor',
    name: 'Grand Parlor',
    floor: 0,
    minCol: 9, maxCol: 12, minRow: 13, maxRow: 16,
    floorType: 'carpet',
    lightPos: { x: 11 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 0xff8a3c,
    lightIntensity: 18,
  },
  {
    id: 'f1_workshop',
    name: 'Torture Workshop',
    floor: 0,
    minCol: 16, maxCol: 20, minRow: 13, maxRow: 16,
    floorType: 'stone',
    lightPos: { x: 18 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 0x8eaac4,
    lightIntensity: 10,
  },
  {
    id: 'f1_cloister',
    name: 'West Cloister',
    floor: 0,
    minCol: 1, maxCol: 6, minRow: 19, maxRow: 20,
    floorType: 'wood',
    lightPos: { x: 3.5 * TILE_SIZE, z: 19.5 * TILE_SIZE },
    lightColor: 0xffa256,
    lightIntensity: 10,
  },
  {
    id: 'f1_foyer',
    name: 'Grand Foyer',
    floor: 0,
    minCol: 8, maxCol: 13, minRow: 18, maxRow: 24,
    floorType: 'marble',
    lightPos: { x: 11 * TILE_SIZE, z: 21.5 * TILE_SIZE },
    lightColor: 0xffc47d,
    lightIntensity: 24,
  },
  {
    id: 'f1_gallery',
    name: 'East Gallery',
    floor: 0,
    minCol: 15, maxCol: 20, minRow: 19, maxRow: 20,
    floorType: 'wood',
    lightPos: { x: 17.5 * TILE_SIZE, z: 19.5 * TILE_SIZE },
    lightColor: 0xffa85a,
    lightIntensity: 11,
  },
  {
    id: 'f1_servants',
    name: "Servants' Pantry",
    floor: 0,
    minCol: 1, maxCol: 6, minRow: 22, maxRow: 24,
    floorType: 'stone',
    lightPos: { x: 3.5 * TILE_SIZE, z: 23 * TILE_SIZE },
    lightColor: 0x99aebf,
    lightIntensity: 9,
  },
  {
    id: 'f1_trophy',
    name: 'Trophy Parlor',
    floor: 0,
    minCol: 15, maxCol: 20, minRow: 22, maxRow: 24,
    floorType: 'wood',
    lightPos: { x: 17.5 * TILE_SIZE, z: 23 * TILE_SIZE },
    lightColor: 0xff9f52,
    lightIntensity: 10,
  },

  // ---- FLOOR 2 ----
  {
    id: 'f2_attic',
    name: 'Forbidden Attic (2F)',
    floor: 1,
    minCol: 1, maxCol: 6, minRow: 1, maxRow: 4,
    floorType: 'wood',
    lightPos: { x: 3.5 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 0x9a8f7c,
    lightIntensity: 7,
  },
  {
    id: 'f2_blood_gallery',
    name: 'Bloodstained Gallery (2F)',
    floor: 1,
    minCol: 8, maxCol: 13, minRow: 1, maxRow: 4,
    floorType: 'carpet',
    lightPos: { x: 11 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 0xc24844,
    lightIntensity: 9,
  },
  {
    id: 'f2_tower_study',
    name: 'Tower Study (2F)',
    floor: 1,
    minCol: 15, maxCol: 20, minRow: 1, maxRow: 4,
    floorType: 'wood',
    lightPos: { x: 17.5 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 0x7fa2d1,
    lightIntensity: 9,
  },
  {
    id: 'f2_nursery',
    name: 'Abandoned Nursery (2F)',
    floor: 1,
    minCol: 1, maxCol: 6, minRow: 6, maxRow: 9,
    floorType: 'wood',
    lightPos: { x: 3.5 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 0xaabed4,
    lightIntensity: 8,
  },
  {
    id: 'f2_belfry',
    name: 'Upper Belfry Hall (2F)',
    floor: 1,
    minCol: 8, maxCol: 13, minRow: 6, maxRow: 9,
    floorType: 'marble',
    lightPos: { x: 11 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 0x8fa7cc,
    lightIntensity: 10,
  },
  {
    id: 'f2_widow',
    name: "Widow's Chamber (2F)",
    floor: 1,
    minCol: 15, maxCol: 20, minRow: 6, maxRow: 9,
    floorType: 'carpet',
    lightPos: { x: 17.5 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 0xb87654,
    lightIntensity: 8,
  },
  {
    id: 'f2_west_landing',
    name: 'West Landing (2F)',
    floor: 1,
    minCol: 1, maxCol: 6, minRow: 11, maxRow: 12,
    floorType: 'wood',
    lightPos: { x: 3.5 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 0xffa85c,
    lightIntensity: 9,
  },
  {
    id: 'f2_mezzanine',
    name: 'Upper Mezzanine (2F)',
    floor: 1,
    minCol: 8, maxCol: 13, minRow: 11, maxRow: 12,
    floorType: 'marble',
    lightPos: { x: 11 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 0xffba74,
    lightIntensity: 12,
  },
  {
    id: 'f2_east_landing',
    name: 'East Landing (2F)',
    floor: 1,
    minCol: 15, maxCol: 20, minRow: 11, maxRow: 12,
    floorType: 'wood',
    lightPos: { x: 17.5 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 0xffa85c,
    lightIntensity: 9,
  },
  {
    id: 'f2_linen',
    name: 'Upper Linen Closet (2F)',
    floor: 1,
    minCol: 1, maxCol: 5, minRow: 13, maxRow: 16,
    floorType: 'wood',
    lightPos: { x: 3 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 0xa69b86,
    lightIntensity: 7,
  },
  {
    id: 'f2_dressing',
    name: 'Dressing Hall (2F)',
    floor: 1,
    minCol: 9, maxCol: 12, minRow: 13, maxRow: 16,
    floorType: 'carpet',
    lightPos: { x: 11 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 0xd98f5c,
    lightIntensity: 9,
  },
  {
    id: 'f2_doll_room',
    name: 'Doll Room (2F)',
    floor: 1,
    minCol: 16, maxCol: 20, minRow: 13, maxRow: 16,
    floorType: 'wood',
    lightPos: { x: 18 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 0xc292a0,
    lightIntensity: 7,
  },
  {
    id: 'f2_overlook',
    name: 'Upper Foyer Overlook (2F)',
    floor: 1,
    minCol: 8, maxCol: 13, minRow: 19, maxRow: 24,
    floorType: 'marble',
    lightPos: { x: 11 * TILE_SIZE, z: 22 * TILE_SIZE },
    lightColor: 0x8ea9d4,
    lightIntensity: 11,
  },
  {
    id: 'f2_cursed_study',
    name: 'Cursed Study (2F)',
    floor: 1,
    minCol: 15, maxCol: 20, minRow: 22, maxRow: 24,
    floorType: 'wood',
    lightPos: { x: 17.5 * TILE_SIZE, z: 23 * TILE_SIZE },
    lightColor: 0xba7c4c,
    lightIntensity: 7,
  },
  {
    id: 'f2_storage',
    name: 'Upper Storage (2F)',
    floor: 1,
    minCol: 1, maxCol: 6, minRow: 22, maxRow: 24,
    floorType: 'stone',
    lightPos: { x: 3.5 * TILE_SIZE, z: 23 * TILE_SIZE },
    lightColor: 0x8da0b0,
    lightIntensity: 7,
  },
];

export function gridToWorld(col: number, row: number): Vec2 {
  return {
    x: (col + 0.5) * TILE_SIZE,
    z: (row + 0.5) * TILE_SIZE,
  };
}

export function worldToGrid(x: number, z: number): { col: number; row: number } {
  return {
    col: Math.floor(x / TILE_SIZE),
    row: Math.floor(z / TILE_SIZE),
  };
}

export function getStairAt(x: number, z: number): StairDef | null {
  for (const s of STAIRWELLS) {
    if (x >= s.minX && x <= s.maxX && z >= s.topZ && z <= s.bottomZ) {
      return s;
    }
  }
  return null;
}

/**
 * Returns exact floor surface Y elevation and resolved FloorIndex when stepping across stairs.
 */
export function getFloorSurface(x: number, z: number, currentFloor: FloorIndex): { y: number; floor: FloorIndex } {
  const s = getStairAt(x, z);
  if (s) {
    const t = Math.max(0, Math.min(1, (s.bottomZ - z) / (s.bottomZ - s.topZ)));
    return {
      y: t * FLOOR_HEIGHT,
      floor: t >= 0.5 ? 1 : 0,
    };
  }
  return {
    y: currentFloor * FLOOR_HEIGHT,
    floor: currentFloor,
  };
}

export function isCellSolid(col: number, row: number, exitUnlocked = false, floor: FloorIndex = 0): boolean {
  if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return true;
  const grid = getFloorGrid(floor);
  const ch = grid[row][col];
  if (ch === '#') return true;
  if (ch === 'E' && (floor !== 0 || !exitUnlocked)) return true;
  return false;
}

export function getRoomNameAt(x: number, z: number, floor: FloorIndex = 0): string {
  if (getStairAt(x, z)) return 'Grand Staircase';
  const { col, row } = worldToGrid(x, z);
  for (const room of ROOMS) {
    if (room.floor !== floor) continue;
    if (col >= room.minCol && col <= room.maxCol && row >= room.minRow && row <= room.maxRow) {
      return room.name;
    }
  }
  return floor === 1 ? 'Upper Hallway (2F)' : 'Hallway';
}

export function getRoomIdAt(x: number, z: number, floor: FloorIndex = 0): string | null {
  const { col, row } = worldToGrid(x, z);
  for (const room of ROOMS) {
    if (room.floor !== floor) continue;
    if (col >= room.minCol && col <= room.maxCol && row >= room.minRow && row <= room.maxRow) {
      return room.id;
    }
  }
  return null;
}

// Player spawns in the Grand Entry Vestibule (Floor 1) facing NORTH (-Z) straight down the crimson runner
export const PLAYER_SPAWN: Vec2 = {
  x: 11 * TILE_SIZE,
  z: 23.0 * TILE_SIZE,
};
export const PLAYER_SPAWN_YAW = 0;

// Exit door center on South wall (row 25, cols 10..11)
export const EXIT_DOOR_POS: Vec2 = {
  x: 11 * TILE_SIZE,
  z: 25 * TILE_SIZE,
};

// Jeff spawns far away upstairs in the Bloodstained Gallery (2F) so opening seconds are terrifying & eerie
export const JEFF_SPAWN: Vec2 = {
  x: 11 * TILE_SIZE,
  z: 2.3 * TILE_SIZE,
};
export const JEFF_SPAWN_FLOOR: FloorIndex = 0;

// Looping multi-floor patrol route sweeping both floors through the staircases
export const JEFF_PATROL_POINTS: Array<{ floor: FloorIndex; x: number; z: number }> = [
  { floor: 0, ...gridToWorld(10.5, 2.5) },   // North Crypt
  { floor: 0, ...gridToWorld(17.5, 2.5) },   // East Conservatory
  { floor: 0, ...gridToWorld(17.5, 7.5) },   // Master Bedroom
  { floor: 0, ...gridToWorld(17.5, 19.5) },  // East Gallery
  { floor: 0, ...gridToWorld(17.5, 23.0) },  // Trophy Parlor
  { floor: 0, ...gridToWorld(10.5, 19.8) },  // Grand Foyer
  { floor: 0, ...gridToWorld(3.5, 19.5) },   // West Cloister
  { floor: 0, ...gridToWorld(3.5, 15.0) },   // Kitchen
  { floor: 0, ...gridToWorld(3.5, 7.5) },    // West Library
  { floor: 0, ...gridToWorld(3.5, 2.5) },    // West Archive
  // Ascend West Staircase -> Floor 2 sweep!
  { floor: 1, ...gridToWorld(3.5, 7.5) },    // Abandoned Nursery (2F)
  { floor: 1, ...gridToWorld(3.5, 2.5) },    // Forbidden Attic (2F)
  { floor: 1, ...gridToWorld(10.5, 2.5) },   // Bloodstained Gallery (2F)
  { floor: 1, ...gridToWorld(17.5, 2.5) },   // Tower Study (2F)
  { floor: 1, ...gridToWorld(17.5, 7.5) },   // Widow's Chamber (2F)
  { floor: 1, ...gridToWorld(10.5, 20.5) },  // Upper Foyer Overlook (2F)
  // Descend East Staircase back to Floor 1!
  { floor: 0, ...gridToWorld(10.5, 15.0) },  // Grand Parlor
];

function makeSpot(
  id: string,
  floor: FloorIndex,
  kind: HidingSpotDef['kind'],
  label: string,
  col: number,
  row: number,
  dir: 'N' | 'S' | 'E' | 'W'
): HidingSpotDef {
  const base = gridToWorld(col, row);
  let facingYaw = 0;
  let dx = 0;
  let dz = 0;
  const wallOffset = 1.02;
  if (dir === 'N') {
    facingYaw = 0;
    dz = -1;
  } else if (dir === 'S') {
    facingYaw = Math.PI;
    dz = 1;
  } else if (dir === 'E') {
    facingYaw = -Math.PI / 2;
    dx = 1;
  } else {
    facingYaw = Math.PI / 2;
    dx = -1;
  }
  const cx = base.x - dx * wallOffset;
  const cz = base.z - dz * wallOffset;
  return {
    id,
    floor,
    kind,
    label,
    col,
    row,
    x: cx,
    z: cz,
    facingYaw,
    insideX: cx + dx * 0.12,
    insideZ: cz + dz * 0.12,
    exitX: base.x + dx * 0.9,
    exitZ: base.z + dz * 0.9,
  };
}

// 16 Interactive Victorian Double Doors across Floor 1 & Floor 2 doorways (players & Jeff can open!)
export const MANOR_DOORS: DoorDef[] = [
  // Floor 1
  { id: 'door_f1_archive', floor: 0, label: 'West Archive Door', x: 4 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f1_crypt', floor: 0, label: 'North Crypt Door', x: 11 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 4 * TILE_SIZE, axis: 'x', defaultOpen: true },
  { id: 'door_f1_conservatory', floor: 0, label: 'Conservatory Door', x: 18 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f1_library', floor: 0, label: 'Library Door', x: 4 * TILE_SIZE, z: 10.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f1_master', floor: 0, label: 'Master Bedroom Door', x: 18 * TILE_SIZE, z: 10.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f1_cloister', floor: 0, label: 'West Cloister Door', x: 4 * TILE_SIZE, z: 18.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f1_gallery', floor: 0, label: 'East Gallery Door', x: 18 * TILE_SIZE, z: 18.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f1_servants', floor: 0, label: "Servants' Pantry Door", x: 4 * TILE_SIZE, z: 21.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f1_trophy', floor: 0, label: 'Trophy Parlor Door', x: 18 * TILE_SIZE, z: 21.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  // Floor 2
  { id: 'door_f2_attic', floor: 1, label: 'Forbidden Attic Door', x: 4 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f2_gallery', floor: 1, label: 'Blood Gallery Door', x: 11 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 4 * TILE_SIZE, axis: 'x', defaultOpen: true },
  { id: 'door_f2_study', floor: 1, label: 'Tower Study Door', x: 18 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f2_nursery', floor: 1, label: 'Nursery Door', x: 4 * TILE_SIZE, z: 10.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f2_widow', floor: 1, label: "Widow's Chamber Door", x: 18 * TILE_SIZE, z: 10.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f2_storage', floor: 1, label: 'Upper Storage Door', x: 4 * TILE_SIZE, z: 21.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
  { id: 'door_f2_cursed', floor: 1, label: 'Cursed Study Door', x: 18 * TILE_SIZE, z: 21.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: 'x' },
];

// 24 Hiding spots & enclosed walk-in hiding rooms across BOTH floors!
export const HIDING_SPOTS: HidingSpotDef[] = [
  // Floor 1 wardrobes / lockers / beds / chests
  makeSpot('wardrobe_foyer_w', 0, 'wardrobe', 'Oak Wardrobe', 8, 22, 'E'),
  makeSpot('wardrobe_servants', 0, 'wardrobe', 'Servants Wardrobe', 1, 22, 'S'),
  makeSpot('wardrobe_trophy', 0, 'wardrobe', 'Curio Wardrobe', 20, 24, 'W'),
  makeSpot('wardrobe_linen', 0, 'wardrobe', 'Linen Wardrobe', 1, 19, 'S'),
  makeSpot('locker_kitchen', 0, 'locker', 'Pantry Locker', 1, 13, 'S'),
  makeSpot('locker_workshop', 0, 'locker', 'Tool Locker', 20, 13, 'W'),
  makeSpot('wardrobe_dining', 0, 'wardrobe', 'Butler Wardrobe', 1, 11, 'E'),
  makeSpot('wardrobe_library', 0, 'wardrobe', 'Tall Archive Cabinet', 1, 6, 'S'),
  makeSpot('wardrobe_archive', 0, 'wardrobe', 'Dusty Armoire', 1, 1, 'S'),
  makeSpot('chest_crypt', 0, 'chest', 'Reliquary Chest', 8, 1, 'E'),
  makeSpot('bed_master', 0, 'bed', 'Four-Poster Bed', 19, 6, 'W'),
  makeSpot('chest_parlor', 0, 'chest', 'Velvet Trunk', 9, 16, 'E'),
  // Dedicated Enclosed Walk-In Hiding Rooms (Floor 1)
  makeSpot('room_foyer_closet', 0, 'closet', 'Coat Closet Room', 13, 22, 'W'),
  makeSpot('room_library_closet', 0, 'closet', 'Reading Closet Room', 6, 7, 'W'),
  makeSpot('room_kitchen_closet', 0, 'closet', 'Cold Pantry Room', 5, 16, 'W'),
  makeSpot('room_crypt_alcove', 0, 'closet', 'Vestry Hiding Room', 13, 2, 'W'),
  // Floor 2
  makeSpot('wardrobe_f2_attic', 1, 'wardrobe', 'Attic Wardrobe', 1, 1, 'S'),
  makeSpot('chest_f2_gallery', 1, 'chest', 'Sealed Iron Trunk', 8, 1, 'E'),
  makeSpot('bed_f2_nursery', 1, 'bed', 'Dusty Canopy Bed', 1, 6, 'E'),
  makeSpot('bed_f2_widow', 1, 'bed', "Widow's Bed", 19, 6, 'W'),
  makeSpot('locker_f2_doll', 1, 'locker', 'Storage Locker', 20, 13, 'W'),
  makeSpot('wardrobe_f2_overlook', 1, 'wardrobe', 'Gothic Wardrobe', 8, 22, 'E'),
  // Dedicated Enclosed Walk-In Hiding Rooms (Floor 2)
  makeSpot('room_f2_nursery_closet', 1, 'closet', 'Toy Closet Room', 6, 9, 'W'),
  makeSpot('room_f2_overlook_closet', 1, 'closet', 'Belfry Closet Room', 13, 24, 'W'),
];

// Harder to find! Escape items & weapons tucked flat on the floor in dark back corners across BOTH floors
export const INITIAL_PICKUPS: PickupDef[] = [
  // 4 Required Escape Items (lying flat on the floor in tucked-away deep corners!)
  {
    id: 'item_gate_key',
    floor: 1,
    kind: 'gate_key',
    label: 'Blackwood Skeleton Key',
    ...gridToWorld(19.65, 9.2),
    y: 0.04,
    roomName: "Widow's Chamber (2F)",
  },
  {
    id: 'item_power_fuse',
    floor: 1,
    kind: 'power_fuse',
    label: 'Cursed Brass Fuse',
    ...gridToWorld(5.85, 1.6),
    y: 0.06,
    roomName: 'Forbidden Attic (2F)',
  },
  {
    id: 'item_bolt_cutters',
    floor: 0,
    kind: 'bolt_cutters',
    label: 'Rusted Chain Shears',
    ...gridToWorld(19.7, 16.25),
    y: 0.04,
    roomName: 'Torture Workshop',
  },
  {
    id: 'item_crowbar',
    floor: 0,
    kind: 'crowbar',
    label: 'Graveyard Prybar',
    ...gridToWorld(5.8, 1.65),
    y: 0.04,
    roomName: 'West Archive',
  },

  // 4 Stun Weapons (lying flat in dark deep corners — NO free weapon at spawn!)
  {
    id: 'weapon_bat',
    floor: 1,
    kind: 'bat',
    label: 'Oak Bat',
    ...gridToWorld(5.6, 8.95),
    y: 0.05,
    roomName: 'Abandoned Nursery (2F)',
    charges: 99,
  },
  {
    id: 'weapon_flare',
    floor: 1,
    kind: 'flare_gun',
    label: 'Flare Gun',
    ...gridToWorld(19.5, 1.55),
    y: 0.05,
    roomName: 'Tower Study (2F)',
    charges: 2,
  },
  {
    id: 'weapon_taser',
    floor: 0,
    kind: 'taser',
    label: 'Stun Baton',
    ...gridToWorld(12.85, 1.55),
    y: 0.05,
    roomName: 'North Crypt',
    charges: 3,
  },
  {
    id: 'weapon_camera',
    floor: 1,
    kind: 'flashbulb',
    label: 'Flash Camera',
    ...gridToWorld(19.4, 16.25),
    y: 0.06,
    roomName: 'Doll Room (2F)',
    charges: 3,
  },

  // 8 Flashlight Batteries spread thinly across both floors (resting flat on floor)
  {
    id: 'bat_f1_trophy',
    floor: 0,
    kind: 'battery',
    label: 'D-Cell Battery',
    ...gridToWorld(18.6, 23.8),
    y: 0.06,
    roomName: 'Trophy Parlor',
  },
  {
    id: 'bat_f1_servants',
    floor: 0,
    kind: 'battery',
    label: 'D-Cell Battery',
    ...gridToWorld(2.4, 24.0),
    y: 0.06,
    roomName: "Servants' Pantry",
  },
  {
    id: 'bat_f1_kitchen',
    floor: 0,
    kind: 'battery',
    label: 'D-Cell Battery',
    ...gridToWorld(2.2, 16.0),
    y: 0.06,
    roomName: 'Kitchen & Pantry',
  },
  {
    id: 'bat_f1_library',
    floor: 0,
    kind: 'battery',
    label: 'D-Cell Battery',
    ...gridToWorld(5.6, 6.8),
    y: 0.06,
    roomName: 'West Library',
  },
  {
    id: 'bat_f1_master',
    floor: 0,
    kind: 'battery',
    label: 'D-Cell Battery',
    ...gridToWorld(16.2, 9.0),
    y: 0.06,
    roomName: 'Master Bedroom',
  },
  {
    id: 'bat_f2_overlook',
    floor: 1,
    kind: 'battery',
    label: 'D-Cell Battery',
    ...gridToWorld(12.8, 24.0),
    y: 0.06,
    roomName: 'Upper Foyer Overlook (2F)',
  },
  {
    id: 'bat_f2_linen',
    floor: 1,
    kind: 'battery',
    label: 'D-Cell Battery',
    ...gridToWorld(2.0, 15.8),
    y: 0.06,
    roomName: 'Upper Linen Closet (2F)',
  },
  {
    id: 'bat_f2_cursed',
    floor: 1,
    kind: 'battery',
    label: 'D-Cell Battery',
    ...gridToWorld(19.0, 23.8),
    y: 0.06,
    roomName: 'Cursed Study (2F)',
  },
];

// Architectural furniture & horror environmental storytelling props (Floor 1 & Floor 2)
export const MANSION_PROPS: PropDef[] = [
  // ---- FLOOR 1 ----
  { id: 'chand_entry', floor: 0, kind: 'chandelier', x: 11 * TILE_SIZE, z: 22.5 * TILE_SIZE, rotY: 0 },
  { id: 'chand_foyer', floor: 0, kind: 'chandelier', x: 11 * TILE_SIZE, z: 19.3 * TILE_SIZE, rotY: 0 },
  { id: 'chand_parlor', floor: 0, kind: 'chandelier', x: 11 * TILE_SIZE, z: 15.0 * TILE_SIZE, rotY: 0 },
  { id: 'chand_atrium', floor: 0, kind: 'chandelier', x: 11 * TILE_SIZE, z: 11.5 * TILE_SIZE, rotY: 0 },
  { id: 'chand_chapel', floor: 0, kind: 'chandelier', x: 11 * TILE_SIZE, z: 7.5 * TILE_SIZE, rotY: 0 },

  // Seamless crimson spine carpet running from Exit Doors up to the North Crypt
  { id: 'run_spine', floor: 0, kind: 'runner_ns', x: 11 * TILE_SIZE, z: 13 * TILE_SIZE, rotY: 0 },
  { id: 'run_foyer_ew', floor: 0, kind: 'runner_ew', x: 11 * TILE_SIZE, z: 23.0 * TILE_SIZE, rotY: 0 },

  // Grand Entry & Foyer showpiece furniture visible on Title Screen!
  {
    id: 'fire_foyer',
    floor: 0,
    kind: 'fireplace',
    x: 14 * TILE_SIZE - 0.32,
    z: 19.6 * TILE_SIZE,
    rotY: Math.PI / 2,
  },
  {
    id: 'sofa_foyer',
    floor: 0,
    kind: 'sofa',
    x: 9.0 * TILE_SIZE,
    z: 19.6 * TILE_SIZE,
    rotY: Math.PI / 2,
    blocksMovement: true,
    colliderW: 2.4,
    colliderD: 0.95,
  },
  // Detailed GRANDFATHER CLOCK prominently placed facing straight into the Grand Foyer beside the central archway!
  {
    id: 'clock_foyer',
    floor: 0,
    kind: 'clock',
    x: 25.5,
    z: 57.34,
    rotY: Math.PI,
  },
  // Second eerie Grandfather Clock on Floor 2 Upper Foyer Overlook!
  {
    id: 'clock_f2_overlook',
    floor: 1,
    kind: 'clock',
    x: 14 * TILE_SIZE - 0.28,
    z: 22.5 * TILE_SIZE,
    rotY: Math.PI / 2,
  },

  // Dining table & Atrium statue
  {
    id: 'dining_tbl',
    floor: 0,
    kind: 'table_dining',
    x: 3.8 * TILE_SIZE,
    z: 11.5 * TILE_SIZE,
    rotY: 0,
    blocksMovement: true,
    colliderW: 4.8,
    colliderD: 1.5,
  },
  {
    id: 'atrium_statue',
    floor: 0,
    kind: 'statue',
    x: 11 * TILE_SIZE,
    z: 11.5 * TILE_SIZE,
    rotY: 0,
    blocksMovement: true,
    colliderW: 1.4,
    colliderD: 1.4,
  },
  {
    id: 'book_lib_1',
    floor: 0,
    kind: 'bookshelf',
    x: 3.2 * TILE_SIZE,
    z: 6.0 * TILE_SIZE + 0.3,
    rotY: 0,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 0.7,
  },
  {
    id: 'book_arch_1',
    floor: 0,
    kind: 'bookshelf',
    x: 3.5 * TILE_SIZE,
    z: 1.0 * TILE_SIZE + 0.3,
    rotY: 0,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 0.7,
  },
  {
    id: 'desk_lib',
    floor: 0,
    kind: 'desk',
    x: 3.2 * TILE_SIZE,
    z: 8.2 * TILE_SIZE,
    rotY: Math.PI / 2,
    blocksMovement: true,
    colliderW: 2.0,
    colliderD: 0.9,
  },
  {
    id: 'piano_chapel',
    floor: 0,
    kind: 'piano',
    x: 12.6 * TILE_SIZE,
    z: 7.4 * TILE_SIZE,
    rotY: -Math.PI / 4,
    blocksMovement: true,
    colliderW: 1.8,
    colliderD: 1.4,
  },
  {
    id: 'k_island',
    floor: 0,
    kind: 'kitchen_island',
    x: 3.3 * TILE_SIZE,
    z: 15.0 * TILE_SIZE,
    rotY: 0,
    blocksMovement: true,
    colliderW: 3.0,
    colliderD: 1.25,
  },
  {
    id: 'w_bench',
    floor: 0,
    kind: 'workbench',
    x: 18.2 * TILE_SIZE,
    z: 14.6 * TILE_SIZE,
    rotY: Math.PI,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 1.0,
  },
  {
    id: 'blood_f1_parlor',
    floor: 0,
    kind: 'blood_decal',
    x: 11.2 * TILE_SIZE,
    z: 14.6 * TILE_SIZE,
    rotY: 0.4,
  },
  {
    id: 'blood_f1_work',
    floor: 0,
    kind: 'blood_decal',
    x: 18.8 * TILE_SIZE,
    z: 15.8 * TILE_SIZE,
    rotY: 1.2,
  },
  {
    id: 'blood_f1_crypt',
    floor: 0,
    kind: 'blood_decal',
    x: 11.0 * TILE_SIZE,
    z: 2.8 * TILE_SIZE,
    rotY: -0.7,
  },

  // Floor 1 Windows & Sconces
  { id: 'win_n1', floor: 0, kind: 'window_north', x: 10.0 * TILE_SIZE, z: 1.0 * TILE_SIZE + 0.02, rotY: 0 },
  { id: 'win_n2', floor: 0, kind: 'window_north', x: 12.0 * TILE_SIZE, z: 1.0 * TILE_SIZE + 0.02, rotY: 0 },
  { id: 'win_w1', floor: 0, kind: 'window_west', x: 1.0 * TILE_SIZE + 0.02, z: 7.5 * TILE_SIZE, rotY: Math.PI / 2 },
  { id: 'win_e1', floor: 0, kind: 'window_east', x: 21.0 * TILE_SIZE - 0.02, z: 7.5 * TILE_SIZE, rotY: -Math.PI / 2 },
  { id: 'sc_foyer_l', floor: 0, kind: 'sconce', x: 8.6 * TILE_SIZE, z: 25 * TILE_SIZE - 0.04, rotY: Math.PI },
  { id: 'sc_foyer_r', floor: 0, kind: 'sconce', x: 13.4 * TILE_SIZE, z: 25 * TILE_SIZE - 0.04, rotY: Math.PI },
  { id: 'sc_stair_w', floor: 0, kind: 'sconce', x: 6.4 * TILE_SIZE, z: 18 * TILE_SIZE + 0.04, rotY: 0 },
  { id: 'sc_stair_e', floor: 0, kind: 'sconce', x: 15.6 * TILE_SIZE, z: 18 * TILE_SIZE + 0.04, rotY: 0 },
  { id: 'sc_foyer_nw', floor: 0, kind: 'sconce', x: 8.4 * TILE_SIZE, z: 19 * TILE_SIZE + 0.04, rotY: 0 },
  { id: 'sc_foyer_ne', floor: 0, kind: 'sconce', x: 13.6 * TILE_SIZE, z: 19 * TILE_SIZE + 0.04, rotY: 0 },
  { id: 'pnt_1', floor: 0, kind: 'painting', x: 8.4 * TILE_SIZE, z: 22 * TILE_SIZE + 0.03, rotY: 0 },
  { id: 'pnt_2', floor: 0, kind: 'painting', x: 15.6 * TILE_SIZE, z: 22 * TILE_SIZE + 0.03, rotY: 0 },
  { id: 'pnt_3', floor: 0, kind: 'painting', x: 14.0 * TILE_SIZE - 0.03, z: 20.8 * TILE_SIZE, rotY: -Math.PI / 2 },

  // ---- FLOOR 2 ----
  { id: 'chand_f2_over', floor: 1, kind: 'chandelier', x: 11 * TILE_SIZE, z: 22.0 * TILE_SIZE, rotY: 0 },
  { id: 'chand_f2_belfry', floor: 1, kind: 'chandelier', x: 11 * TILE_SIZE, z: 7.5 * TILE_SIZE, rotY: 0 },
  { id: 'chand_f2_blood', floor: 1, kind: 'chandelier', x: 11 * TILE_SIZE, z: 2.5 * TILE_SIZE, rotY: 0 },
  { id: 'run_f2_spine', floor: 1, kind: 'runner_ns', x: 11 * TILE_SIZE, z: 13 * TILE_SIZE, rotY: 0 },
  {
    id: 'statue_f2',
    floor: 1,
    kind: 'statue',
    x: 11 * TILE_SIZE,
    z: 7.5 * TILE_SIZE,
    rotY: Math.PI,
    blocksMovement: true,
    colliderW: 1.4,
    colliderD: 1.4,
  },
  {
    id: 'crib_nursery',
    floor: 1,
    kind: 'crib',
    x: 3.8 * TILE_SIZE,
    z: 7.4 * TILE_SIZE,
    rotY: 0.25,
    blocksMovement: true,
    colliderW: 1.6,
    colliderD: 1.0,
  },
  {
    id: 'book_f2_attic',
    floor: 1,
    kind: 'bookshelf',
    x: 3.2 * TILE_SIZE,
    z: 1.0 * TILE_SIZE + 0.3,
    rotY: 0,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 0.7,
  },
  {
    id: 'book_f2_study',
    floor: 1,
    kind: 'bookshelf',
    x: 17.5 * TILE_SIZE,
    z: 1.0 * TILE_SIZE + 0.3,
    rotY: 0,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 0.7,
  },
  {
    id: 'sofa_f2_dressing',
    floor: 1,
    kind: 'sofa',
    x: 9.8 * TILE_SIZE,
    z: 14.8 * TILE_SIZE,
    rotY: Math.PI / 2,
    blocksMovement: true,
    colliderW: 2.4,
    colliderD: 0.95,
  },
  {
    id: 'blood_f2_1',
    floor: 1,
    kind: 'blood_decal',
    x: 11.0 * TILE_SIZE,
    z: 2.6 * TILE_SIZE,
    rotY: 0.2,
  },
  {
    id: 'blood_f2_2',
    floor: 1,
    kind: 'blood_decal',
    x: 17.8 * TILE_SIZE,
    z: 15.6 * TILE_SIZE,
    rotY: -0.9,
  },
  {
    id: 'blood_f2_3',
    floor: 1,
    kind: 'blood_decal',
    x: 3.4 * TILE_SIZE,
    z: 7.8 * TILE_SIZE,
    rotY: 1.5,
  },
  // Tall glowing moonlit Gothic windows across Floor 2 South/North walls
  { id: 'win_f2_n1', floor: 1, kind: 'window_north', x: 10.0 * TILE_SIZE, z: 1.0 * TILE_SIZE + 0.02, rotY: 0 },
  { id: 'win_f2_n2', floor: 1, kind: 'window_north', x: 12.0 * TILE_SIZE, z: 1.0 * TILE_SIZE + 0.02, rotY: 0 },
  { id: 'win_f2_s1', floor: 1, kind: 'window_north', x: 10.2 * TILE_SIZE, z: 25.0 * TILE_SIZE - 0.02, rotY: Math.PI },
  { id: 'win_f2_s2', floor: 1, kind: 'window_north', x: 11.8 * TILE_SIZE, z: 25.0 * TILE_SIZE - 0.02, rotY: Math.PI },
  { id: 'sc_f2_sw', floor: 1, kind: 'sconce', x: 6.4 * TILE_SIZE, z: 12 * TILE_SIZE + 0.04, rotY: 0 },
  { id: 'sc_f2_se', floor: 1, kind: 'sconce', x: 15.6 * TILE_SIZE, z: 12 * TILE_SIZE + 0.04, rotY: 0 },
  { id: 'pnt_f2_1', floor: 1, kind: 'painting', x: 14.0 * TILE_SIZE - 0.03, z: 20.6 * TILE_SIZE, rotY: -Math.PI / 2 },
  { id: 'pnt_f2_2', floor: 1, kind: 'painting', x: 1.0 * TILE_SIZE + 0.03, z: 7.5 * TILE_SIZE, rotY: Math.PI / 2 },
];

export function buildPropColliders(): WallRect[] {
  const rects: WallRect[] = [];
  for (const p of MANSION_PROPS) {
    if (!p.blocksMovement) continue;
    const hw = (p.colliderW ?? 1) / 2;
    const hd = (p.colliderD ?? 1) / 2;
    const rotated = Math.abs(Math.sin(p.rotY)) > 0.7;
    const rx = rotated ? hd : hw;
    const rz = rotated ? hw : hd;
    rects.push({
      floor: p.floor,
      minX: p.x - rx,
      maxX: p.x + rx,
      minZ: p.z - rz,
      maxZ: p.z + rz,
    });
  }
  return rects;
}

export const PROP_COLLIDERS: WallRect[] = buildPropColliders();

/** 3D multi-floor BFS connectivity verification helper used by unit tests */
export function isReachableFromSpawn(targetX: number, targetZ: number, targetFloor: FloorIndex = 0): boolean {
  const start = worldToGrid(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  const goal = worldToGrid(targetX, targetZ);
  if (isCellSolid(start.col, start.row, false, 0) || isCellSolid(goal.col, goal.row, false, targetFloor)) {
    return false;
  }

  const visited = new Set<string>();
  const queue: Array<[FloorIndex, number, number]> = [[0, start.col, start.row]];
  visited.add(`0:${start.col},${start.row}`);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const [f, c, r] = queue.shift()!;
    if (f === targetFloor && c === goal.col && r === goal.row) return true;

    const curChar = getFloorGrid(f)[r][c];
    for (const [dc, dr] of dirs) {
      const nc = c + dc;
      const nr = r + dr;
      if (isCellSolid(nc, nr, false, f)) continue;
      const k = `${f}:${nc},${nr}`;
      if (!visited.has(k)) {
        visited.add(k);
        queue.push([f, nc, nr]);
      }
    }
    // Cross between floors along any 'S' staircase cell
    if (curChar === 'S') {
      const otherFloor: FloorIndex = f === 0 ? 1 : 0;
      const k = `${otherFloor}:${c},${r}`;
      if (!visited.has(k) && !isCellSolid(c, r, false, otherFloor)) {
        visited.add(k);
        queue.push([otherFloor, c, r]);
      }
    }
  }
  return false;
}
