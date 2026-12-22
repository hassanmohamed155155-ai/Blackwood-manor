// server.ts
import http from "http";
import path from "path";
import fs from "fs";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";

// src/game/mansionLayout.ts
var TILE_SIZE = 3;
var FLOOR_HEIGHT = 4.6;
var GRID_COLS = 22;
var GRID_ROWS = 26;
var ESCAPE_ITEM_ORDER = [
  "gate_key",
  "power_fuse",
  "bolt_cutters",
  "crowbar"
];
var WEAPON_CATALOG = {
  flare_gun: {
    kind: "flare_gun",
    label: "Flare Gun",
    shortDesc: "Ranged flash \xB7 6.5s stun",
    stunDuration: 6.5,
    range: 18,
    maxCharges: 2,
    cooldown: 1.5,
    isRanged: true
  },
  taser: {
    kind: "taser",
    label: "Stun Baton",
    shortDesc: "Shock arc \xB7 5.0s stun",
    stunDuration: 5,
    range: 4.5,
    maxCharges: 3,
    cooldown: 1.2,
    isRanged: false
  },
  flashbulb: {
    kind: "flashbulb",
    label: "Flash Camera",
    shortDesc: "Cone blind \xB7 4.5s stun",
    stunDuration: 4.5,
    range: 11,
    maxCharges: 3,
    cooldown: 1.6,
    isRanged: true
  },
  bat: {
    kind: "bat",
    label: "Oak Bat",
    shortDesc: "Heavy swing \xB7 3.5s stun",
    stunDuration: 3.5,
    range: 3.4,
    maxCharges: 99,
    cooldown: 2.2,
    isRanged: false
  }
};
var MANOR_GRID_F1 = [
  //0123456789012345678901
  "######################",
  // 0
  "#......#......#......#",
  // 1  West Archive | North Crypt | East Conservatory
  "#......#......#......#",
  // 2
  "#......#......#......#",
  // 3
  "#....................#",
  // 4  wide North cross corridor
  "###..####....####..###",
  // 5  doorways
  "#......#......#......#",
  // 6  West Library | Moonlit Chapel | Master Bedroom
  "#......#......#......#",
  // 7
  "#....................#",
  // 8  wide upper loop
  "#......#......#......#",
  // 9
  "###..####....####..###",
  // 10 doorways
  "#......#......#......#",
  // 11 Dining Hall | Central Atrium | Guest Suite
  "#......#......#......#",
  // 12 col 7 & 14 solid behind top of stairs
  "#.....#S#....#S#.....#",
  // 13 Kitchen | stair_west | Grand Parlor | stair_east | Workshop
  "#.....#S#....#S#.....#",
  // 14
  "#.....#S#....#S#.....#",
  // 15
  "#.....#S#....#S#.....#",
  // 16
  "#....................#",
  // 17 Grand Stair Landing crossway
  "###..####....####..###",
  // 18 doorways into Grand Foyer
  "#......#......#......#",
  // 19 West Cloister | Grand Foyer | East Gallery
  "#....................#",
  // 20 wide foyer crossway
  "###..####....####..###",
  // 21 archways to entry vestibule
  "#......#......#......#",
  // 22 Servants' Pantry | Grand Entry | Trophy Parlor
  "#....................#",
  // 23
  "#......#......#......#",
  // 24
  "##########EE##########"
  // 25 Exit double doors cols 10,11
];
var MANOR_GRID_F2 = [
  //0123456789012345678901
  "######################",
  // 0
  "#......#......#......#",
  // 1  Forbidden Attic | Bloodstained Gallery | Tower Study
  "#......#......#......#",
  // 2
  "#......#......#......#",
  // 3
  "#....................#",
  // 4
  "###..####....####..###",
  // 5
  "#......#......#......#",
  // 6  Abandoned Nursery | Upper Belfry Hall | Widow's Chamber
  "#......#......#......#",
  // 7
  "#....................#",
  // 8
  "#......#......#......#",
  // 9
  "###..####....####..###",
  // 10
  "#......#......#......#",
  // 11 West Landing | Upper Atrium | East Landing
  "#....................#",
  // 12 OPEN at cols 7 & 14 (top stair landings!)
  "#.....#S#....#S#.....#",
  // 13 Linen Closet | stair_west hole | Dressing Hall | stair_east hole | Doll Room
  "#.....#S#....#S#.....#",
  // 14
  "#.....#S#....#S#.....#",
  // 15
  "#.....#S#....#S#.....#",
  // 16
  "#.....###....###.....#",
  // 17 Balustrade wall sealing stair foot edge on 2F
  "###..####....####..###",
  // 18
  "#......#......#......#",
  // 19 Upper West Balcony | Upper Overlook | Upper East Balcony
  "#....................#",
  // 20
  "###..####....####..###",
  // 21
  "#......#......#......#",
  // 22 Upper Storage | Dark Gallery | Cursed Study
  "#....................#",
  // 23
  "#......#......#......#",
  // 24
  "######################"
  // 25 Sealed exterior wall with tall moonlit windows
];
function getFloorGrid(floor) {
  return floor === 1 ? MANOR_GRID_F2 : MANOR_GRID_F1;
}
var STAIRWELLS = [
  {
    id: "stair_west",
    col: 7,
    rowStart: 13,
    rowEnd: 16,
    minX: 7 * TILE_SIZE,
    maxX: 8 * TILE_SIZE,
    topZ: 13 * TILE_SIZE,
    bottomZ: 17 * TILE_SIZE,
    exitTopZ: 12.4 * TILE_SIZE,
    exitBottomZ: 17.6 * TILE_SIZE
  },
  {
    id: "stair_east",
    col: 14,
    rowStart: 13,
    rowEnd: 16,
    minX: 14 * TILE_SIZE,
    maxX: 15 * TILE_SIZE,
    topZ: 13 * TILE_SIZE,
    bottomZ: 17 * TILE_SIZE,
    exitTopZ: 12.4 * TILE_SIZE,
    exitBottomZ: 17.6 * TILE_SIZE
  }
];
var ROOMS = [
  // ---- FLOOR 1 ----
  {
    id: "f1_archive",
    name: "West Archive",
    floor: 0,
    minCol: 1,
    maxCol: 6,
    minRow: 1,
    maxRow: 4,
    floorType: "wood",
    lightPos: { x: 3.5 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 16752725,
    lightIntensity: 10
  },
  {
    id: "f1_crypt",
    name: "North Crypt",
    floor: 0,
    minCol: 8,
    maxCol: 13,
    minRow: 1,
    maxRow: 4,
    floorType: "stone",
    lightPos: { x: 11 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 7312588,
    lightIntensity: 12
  },
  {
    id: "f1_conservatory",
    name: "East Conservatory",
    floor: 0,
    minCol: 15,
    maxCol: 20,
    minRow: 1,
    maxRow: 4,
    floorType: "marble",
    lightPos: { x: 17.5 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 8825046,
    lightIntensity: 12
  },
  {
    id: "f1_library",
    name: "West Library",
    floor: 0,
    minCol: 1,
    maxCol: 6,
    minRow: 6,
    maxRow: 9,
    floorType: "wood",
    lightPos: { x: 3.5 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 16754258,
    lightIntensity: 13
  },
  {
    id: "f1_chapel",
    name: "Moonlit Chapel",
    floor: 0,
    minCol: 8,
    maxCol: 13,
    minRow: 6,
    maxRow: 9,
    floorType: "marble",
    lightPos: { x: 11 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 8299222,
    lightIntensity: 14
  },
  {
    id: "f1_master",
    name: "Master Bedroom",
    floor: 0,
    minCol: 15,
    maxCol: 20,
    minRow: 6,
    maxRow: 9,
    floorType: "carpet",
    lightPos: { x: 17.5 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 16751192,
    lightIntensity: 11
  },
  {
    id: "f1_dining",
    name: "Dining Hall",
    floor: 0,
    minCol: 1,
    maxCol: 6,
    minRow: 11,
    maxRow: 12,
    floorType: "wood",
    lightPos: { x: 3.5 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 16756066,
    lightIntensity: 14
  },
  {
    id: "f1_atrium",
    name: "Central Atrium",
    floor: 0,
    minCol: 8,
    maxCol: 13,
    minRow: 11,
    maxRow: 12,
    floorType: "marble",
    lightPos: { x: 11 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 16759928,
    lightIntensity: 17
  },
  {
    id: "f1_guest",
    name: "Guest Suite",
    floor: 0,
    minCol: 15,
    maxCol: 20,
    minRow: 11,
    maxRow: 12,
    floorType: "carpet",
    lightPos: { x: 17.5 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 16753752,
    lightIntensity: 12
  },
  {
    id: "f1_kitchen",
    name: "Kitchen & Pantry",
    floor: 0,
    minCol: 1,
    maxCol: 5,
    minRow: 13,
    maxRow: 16,
    floorType: "stone",
    lightPos: { x: 3.2 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 11584465,
    lightIntensity: 11
  },
  {
    id: "f1_parlor",
    name: "Grand Parlor",
    floor: 0,
    minCol: 9,
    maxCol: 12,
    minRow: 13,
    maxRow: 16,
    floorType: "carpet",
    lightPos: { x: 11 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 16747068,
    lightIntensity: 18
  },
  {
    id: "f1_workshop",
    name: "Torture Workshop",
    floor: 0,
    minCol: 16,
    maxCol: 20,
    minRow: 13,
    maxRow: 16,
    floorType: "stone",
    lightPos: { x: 18 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 9349828,
    lightIntensity: 10
  },
  {
    id: "f1_cloister",
    name: "West Cloister",
    floor: 0,
    minCol: 1,
    maxCol: 6,
    minRow: 19,
    maxRow: 20,
    floorType: "wood",
    lightPos: { x: 3.5 * TILE_SIZE, z: 19.5 * TILE_SIZE },
    lightColor: 16753238,
    lightIntensity: 10
  },
  {
    id: "f1_foyer",
    name: "Grand Foyer",
    floor: 0,
    minCol: 8,
    maxCol: 13,
    minRow: 18,
    maxRow: 24,
    floorType: "marble",
    lightPos: { x: 11 * TILE_SIZE, z: 21.5 * TILE_SIZE },
    lightColor: 16761981,
    lightIntensity: 24
  },
  {
    id: "f1_gallery",
    name: "East Gallery",
    floor: 0,
    minCol: 15,
    maxCol: 20,
    minRow: 19,
    maxRow: 20,
    floorType: "wood",
    lightPos: { x: 17.5 * TILE_SIZE, z: 19.5 * TILE_SIZE },
    lightColor: 16754778,
    lightIntensity: 11
  },
  {
    id: "f1_servants",
    name: "Servants' Pantry",
    floor: 0,
    minCol: 1,
    maxCol: 6,
    minRow: 22,
    maxRow: 24,
    floorType: "stone",
    lightPos: { x: 3.5 * TILE_SIZE, z: 23 * TILE_SIZE },
    lightColor: 10071743,
    lightIntensity: 9
  },
  {
    id: "f1_trophy",
    name: "Trophy Parlor",
    floor: 0,
    minCol: 15,
    maxCol: 20,
    minRow: 22,
    maxRow: 24,
    floorType: "wood",
    lightPos: { x: 17.5 * TILE_SIZE, z: 23 * TILE_SIZE },
    lightColor: 16752466,
    lightIntensity: 10
  },
  // ---- FLOOR 2 ----
  {
    id: "f2_attic",
    name: "Forbidden Attic (2F)",
    floor: 1,
    minCol: 1,
    maxCol: 6,
    minRow: 1,
    maxRow: 4,
    floorType: "wood",
    lightPos: { x: 3.5 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 10129276,
    lightIntensity: 7
  },
  {
    id: "f2_blood_gallery",
    name: "Bloodstained Gallery (2F)",
    floor: 1,
    minCol: 8,
    maxCol: 13,
    minRow: 1,
    maxRow: 4,
    floorType: "carpet",
    lightPos: { x: 11 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 12732484,
    lightIntensity: 9
  },
  {
    id: "f2_tower_study",
    name: "Tower Study (2F)",
    floor: 1,
    minCol: 15,
    maxCol: 20,
    minRow: 1,
    maxRow: 4,
    floorType: "wood",
    lightPos: { x: 17.5 * TILE_SIZE, z: 2.5 * TILE_SIZE },
    lightColor: 8364753,
    lightIntensity: 9
  },
  {
    id: "f2_nursery",
    name: "Abandoned Nursery (2F)",
    floor: 1,
    minCol: 1,
    maxCol: 6,
    minRow: 6,
    maxRow: 9,
    floorType: "wood",
    lightPos: { x: 3.5 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 11189972,
    lightIntensity: 8
  },
  {
    id: "f2_belfry",
    name: "Upper Belfry Hall (2F)",
    floor: 1,
    minCol: 8,
    maxCol: 13,
    minRow: 6,
    maxRow: 9,
    floorType: "marble",
    lightPos: { x: 11 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 9414604,
    lightIntensity: 10
  },
  {
    id: "f2_widow",
    name: "Widow's Chamber (2F)",
    floor: 1,
    minCol: 15,
    maxCol: 20,
    minRow: 6,
    maxRow: 9,
    floorType: "carpet",
    lightPos: { x: 17.5 * TILE_SIZE, z: 7.5 * TILE_SIZE },
    lightColor: 12088916,
    lightIntensity: 8
  },
  {
    id: "f2_west_landing",
    name: "West Landing (2F)",
    floor: 1,
    minCol: 1,
    maxCol: 6,
    minRow: 11,
    maxRow: 12,
    floorType: "wood",
    lightPos: { x: 3.5 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 16754780,
    lightIntensity: 9
  },
  {
    id: "f2_mezzanine",
    name: "Upper Mezzanine (2F)",
    floor: 1,
    minCol: 8,
    maxCol: 13,
    minRow: 11,
    maxRow: 12,
    floorType: "marble",
    lightPos: { x: 11 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 16759412,
    lightIntensity: 12
  },
  {
    id: "f2_east_landing",
    name: "East Landing (2F)",
    floor: 1,
    minCol: 15,
    maxCol: 20,
    minRow: 11,
    maxRow: 12,
    floorType: "wood",
    lightPos: { x: 17.5 * TILE_SIZE, z: 11.5 * TILE_SIZE },
    lightColor: 16754780,
    lightIntensity: 9
  },
  {
    id: "f2_linen",
    name: "Upper Linen Closet (2F)",
    floor: 1,
    minCol: 1,
    maxCol: 5,
    minRow: 13,
    maxRow: 16,
    floorType: "wood",
    lightPos: { x: 3 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 10918790,
    lightIntensity: 7
  },
  {
    id: "f2_dressing",
    name: "Dressing Hall (2F)",
    floor: 1,
    minCol: 9,
    maxCol: 12,
    minRow: 13,
    maxRow: 16,
    floorType: "carpet",
    lightPos: { x: 11 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 14258012,
    lightIntensity: 9
  },
  {
    id: "f2_doll_room",
    name: "Doll Room (2F)",
    floor: 1,
    minCol: 16,
    maxCol: 20,
    minRow: 13,
    maxRow: 16,
    floorType: "wood",
    lightPos: { x: 18 * TILE_SIZE, z: 15 * TILE_SIZE },
    lightColor: 12751520,
    lightIntensity: 7
  },
  {
    id: "f2_overlook",
    name: "Upper Foyer Overlook (2F)",
    floor: 1,
    minCol: 8,
    maxCol: 13,
    minRow: 19,
    maxRow: 24,
    floorType: "marble",
    lightPos: { x: 11 * TILE_SIZE, z: 22 * TILE_SIZE },
    lightColor: 9349588,
    lightIntensity: 11
  },
  {
    id: "f2_cursed_study",
    name: "Cursed Study (2F)",
    floor: 1,
    minCol: 15,
    maxCol: 20,
    minRow: 22,
    maxRow: 24,
    floorType: "wood",
    lightPos: { x: 17.5 * TILE_SIZE, z: 23 * TILE_SIZE },
    lightColor: 12221516,
    lightIntensity: 7
  },
  {
    id: "f2_storage",
    name: "Upper Storage (2F)",
    floor: 1,
    minCol: 1,
    maxCol: 6,
    minRow: 22,
    maxRow: 24,
    floorType: "stone",
    lightPos: { x: 3.5 * TILE_SIZE, z: 23 * TILE_SIZE },
    lightColor: 9281712,
    lightIntensity: 7
  }
];
function gridToWorld(col, row) {
  return {
    x: (col + 0.5) * TILE_SIZE,
    z: (row + 0.5) * TILE_SIZE
  };
}
function getStairAt(x, z) {
  for (const s of STAIRWELLS) {
    if (x >= s.minX && x <= s.maxX && z >= s.topZ && z <= s.bottomZ) {
      return s;
    }
  }
  return null;
}
function getFloorSurface(x, z, currentFloor) {
  const s = getStairAt(x, z);
  if (s) {
    const t = Math.max(0, Math.min(1, (s.bottomZ - z) / (s.bottomZ - s.topZ)));
    return {
      y: t * FLOOR_HEIGHT,
      floor: t >= 0.5 ? 1 : 0
    };
  }
  return {
    y: currentFloor * FLOOR_HEIGHT,
    floor: currentFloor
  };
}
function isCellSolid(col, row, exitUnlocked = false, floor = 0) {
  if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return true;
  const grid = getFloorGrid(floor);
  const ch = grid[row][col];
  if (ch === "#") return true;
  if (ch === "E" && (floor !== 0 || !exitUnlocked)) return true;
  return false;
}
var PLAYER_SPAWN = {
  x: 11 * TILE_SIZE,
  z: 23 * TILE_SIZE
};
var EXIT_DOOR_POS = {
  x: 11 * TILE_SIZE,
  z: 25 * TILE_SIZE
};
var JEFF_SPAWN = {
  x: 11 * TILE_SIZE,
  z: 2.3 * TILE_SIZE
};
var JEFF_SPAWN_FLOOR = 0;
var JEFF_PATROL_POINTS = [
  { floor: 0, ...gridToWorld(10.5, 2.5) },
  // North Crypt
  { floor: 0, ...gridToWorld(17.5, 2.5) },
  // East Conservatory
  { floor: 0, ...gridToWorld(17.5, 7.5) },
  // Master Bedroom
  { floor: 0, ...gridToWorld(17.5, 19.5) },
  // East Gallery
  { floor: 0, ...gridToWorld(17.5, 23) },
  // Trophy Parlor
  { floor: 0, ...gridToWorld(10.5, 19.8) },
  // Grand Foyer
  { floor: 0, ...gridToWorld(3.5, 19.5) },
  // West Cloister
  { floor: 0, ...gridToWorld(3.5, 15) },
  // Kitchen
  { floor: 0, ...gridToWorld(3.5, 7.5) },
  // West Library
  { floor: 0, ...gridToWorld(3.5, 2.5) },
  // West Archive
  // Ascend West Staircase -> Floor 2 sweep!
  { floor: 1, ...gridToWorld(3.5, 7.5) },
  // Abandoned Nursery (2F)
  { floor: 1, ...gridToWorld(3.5, 2.5) },
  // Forbidden Attic (2F)
  { floor: 1, ...gridToWorld(10.5, 2.5) },
  // Bloodstained Gallery (2F)
  { floor: 1, ...gridToWorld(17.5, 2.5) },
  // Tower Study (2F)
  { floor: 1, ...gridToWorld(17.5, 7.5) },
  // Widow's Chamber (2F)
  { floor: 1, ...gridToWorld(10.5, 20.5) },
  // Upper Foyer Overlook (2F)
  // Descend East Staircase back to Floor 1!
  { floor: 0, ...gridToWorld(10.5, 15) }
  // Grand Parlor
];
function makeSpot(id, floor, kind, label, col, row, dir) {
  const base = gridToWorld(col, row);
  let facingYaw = 0;
  let dx = 0;
  let dz = 0;
  const wallOffset = 1.02;
  if (dir === "N") {
    facingYaw = 0;
    dz = -1;
  } else if (dir === "S") {
    facingYaw = Math.PI;
    dz = 1;
  } else if (dir === "E") {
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
    exitZ: base.z + dz * 0.9
  };
}
var MANOR_DOORS = [
  // Floor 1
  { id: "door_f1_archive", floor: 0, label: "West Archive Door", x: 4 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f1_crypt", floor: 0, label: "North Crypt Door", x: 11 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 4 * TILE_SIZE, axis: "x", defaultOpen: true },
  { id: "door_f1_conservatory", floor: 0, label: "Conservatory Door", x: 18 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f1_library", floor: 0, label: "Library Door", x: 4 * TILE_SIZE, z: 10.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f1_master", floor: 0, label: "Master Bedroom Door", x: 18 * TILE_SIZE, z: 10.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f1_cloister", floor: 0, label: "West Cloister Door", x: 4 * TILE_SIZE, z: 18.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f1_gallery", floor: 0, label: "East Gallery Door", x: 18 * TILE_SIZE, z: 18.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f1_servants", floor: 0, label: "Servants' Pantry Door", x: 4 * TILE_SIZE, z: 21.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f1_trophy", floor: 0, label: "Trophy Parlor Door", x: 18 * TILE_SIZE, z: 21.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  // Floor 2
  { id: "door_f2_attic", floor: 1, label: "Forbidden Attic Door", x: 4 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f2_gallery", floor: 1, label: "Blood Gallery Door", x: 11 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 4 * TILE_SIZE, axis: "x", defaultOpen: true },
  { id: "door_f2_study", floor: 1, label: "Tower Study Door", x: 18 * TILE_SIZE, z: 5.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f2_nursery", floor: 1, label: "Nursery Door", x: 4 * TILE_SIZE, z: 10.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f2_widow", floor: 1, label: "Widow's Chamber Door", x: 18 * TILE_SIZE, z: 10.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f2_storage", floor: 1, label: "Upper Storage Door", x: 4 * TILE_SIZE, z: 21.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" },
  { id: "door_f2_cursed", floor: 1, label: "Cursed Study Door", x: 18 * TILE_SIZE, z: 21.5 * TILE_SIZE, width: 2 * TILE_SIZE, axis: "x" }
];
var HIDING_SPOTS = [
  // Floor 1 wardrobes / lockers / beds / chests
  makeSpot("wardrobe_foyer_w", 0, "wardrobe", "Oak Wardrobe", 8, 22, "E"),
  makeSpot("wardrobe_servants", 0, "wardrobe", "Servants Wardrobe", 1, 22, "S"),
  makeSpot("wardrobe_trophy", 0, "wardrobe", "Curio Wardrobe", 20, 24, "W"),
  makeSpot("wardrobe_linen", 0, "wardrobe", "Linen Wardrobe", 1, 19, "S"),
  makeSpot("locker_kitchen", 0, "locker", "Pantry Locker", 1, 13, "S"),
  makeSpot("locker_workshop", 0, "locker", "Tool Locker", 20, 13, "W"),
  makeSpot("wardrobe_dining", 0, "wardrobe", "Butler Wardrobe", 1, 11, "E"),
  makeSpot("wardrobe_library", 0, "wardrobe", "Tall Archive Cabinet", 1, 6, "S"),
  makeSpot("wardrobe_archive", 0, "wardrobe", "Dusty Armoire", 1, 1, "S"),
  makeSpot("chest_crypt", 0, "chest", "Reliquary Chest", 8, 1, "E"),
  makeSpot("bed_master", 0, "bed", "Four-Poster Bed", 19, 6, "W"),
  makeSpot("chest_parlor", 0, "chest", "Velvet Trunk", 9, 16, "E"),
  // Dedicated Enclosed Walk-In Hiding Rooms (Floor 1)
  makeSpot("room_foyer_closet", 0, "closet", "Coat Closet Room", 13, 22, "W"),
  makeSpot("room_library_closet", 0, "closet", "Reading Closet Room", 6, 7, "W"),
  makeSpot("room_kitchen_closet", 0, "closet", "Cold Pantry Room", 5, 16, "W"),
  makeSpot("room_crypt_alcove", 0, "closet", "Vestry Hiding Room", 13, 2, "W"),
  // Floor 2
  makeSpot("wardrobe_f2_attic", 1, "wardrobe", "Attic Wardrobe", 1, 1, "S"),
  makeSpot("chest_f2_gallery", 1, "chest", "Sealed Iron Trunk", 8, 1, "E"),
  makeSpot("bed_f2_nursery", 1, "bed", "Dusty Canopy Bed", 1, 6, "E"),
  makeSpot("bed_f2_widow", 1, "bed", "Widow's Bed", 19, 6, "W"),
  makeSpot("locker_f2_doll", 1, "locker", "Storage Locker", 20, 13, "W"),
  makeSpot("wardrobe_f2_overlook", 1, "wardrobe", "Gothic Wardrobe", 8, 22, "E"),
  // Dedicated Enclosed Walk-In Hiding Rooms (Floor 2)
  makeSpot("room_f2_nursery_closet", 1, "closet", "Toy Closet Room", 6, 9, "W"),
  makeSpot("room_f2_overlook_closet", 1, "closet", "Belfry Closet Room", 13, 24, "W")
];
var INITIAL_PICKUPS = [
  // 4 Required Escape Items (lying flat on the floor in tucked-away deep corners!)
  {
    id: "item_gate_key",
    floor: 1,
    kind: "gate_key",
    label: "Blackwood Skeleton Key",
    ...gridToWorld(19.65, 9.2),
    y: 0.04,
    roomName: "Widow's Chamber (2F)"
  },
  {
    id: "item_power_fuse",
    floor: 1,
    kind: "power_fuse",
    label: "Cursed Brass Fuse",
    ...gridToWorld(5.85, 1.6),
    y: 0.06,
    roomName: "Forbidden Attic (2F)"
  },
  {
    id: "item_bolt_cutters",
    floor: 0,
    kind: "bolt_cutters",
    label: "Rusted Chain Shears",
    ...gridToWorld(19.7, 16.25),
    y: 0.04,
    roomName: "Torture Workshop"
  },
  {
    id: "item_crowbar",
    floor: 0,
    kind: "crowbar",
    label: "Graveyard Prybar",
    ...gridToWorld(5.8, 1.65),
    y: 0.04,
    roomName: "West Archive"
  },
  // 4 Stun Weapons (lying flat in dark deep corners — NO free weapon at spawn!)
  {
    id: "weapon_bat",
    floor: 1,
    kind: "bat",
    label: "Oak Bat",
    ...gridToWorld(5.6, 8.95),
    y: 0.05,
    roomName: "Abandoned Nursery (2F)",
    charges: 99
  },
  {
    id: "weapon_flare",
    floor: 1,
    kind: "flare_gun",
    label: "Flare Gun",
    ...gridToWorld(19.5, 1.55),
    y: 0.05,
    roomName: "Tower Study (2F)",
    charges: 2
  },
  {
    id: "weapon_taser",
    floor: 0,
    kind: "taser",
    label: "Stun Baton",
    ...gridToWorld(12.85, 1.55),
    y: 0.05,
    roomName: "North Crypt",
    charges: 3
  },
  {
    id: "weapon_camera",
    floor: 1,
    kind: "flashbulb",
    label: "Flash Camera",
    ...gridToWorld(19.4, 16.25),
    y: 0.06,
    roomName: "Doll Room (2F)",
    charges: 3
  },
  // 8 Flashlight Batteries spread thinly across both floors (resting flat on floor)
  {
    id: "bat_f1_trophy",
    floor: 0,
    kind: "battery",
    label: "D-Cell Battery",
    ...gridToWorld(18.6, 23.8),
    y: 0.06,
    roomName: "Trophy Parlor"
  },
  {
    id: "bat_f1_servants",
    floor: 0,
    kind: "battery",
    label: "D-Cell Battery",
    ...gridToWorld(2.4, 24),
    y: 0.06,
    roomName: "Servants' Pantry"
  },
  {
    id: "bat_f1_kitchen",
    floor: 0,
    kind: "battery",
    label: "D-Cell Battery",
    ...gridToWorld(2.2, 16),
    y: 0.06,
    roomName: "Kitchen & Pantry"
  },
  {
    id: "bat_f1_library",
    floor: 0,
    kind: "battery",
    label: "D-Cell Battery",
    ...gridToWorld(5.6, 6.8),
    y: 0.06,
    roomName: "West Library"
  },
  {
    id: "bat_f1_master",
    floor: 0,
    kind: "battery",
    label: "D-Cell Battery",
    ...gridToWorld(16.2, 9),
    y: 0.06,
    roomName: "Master Bedroom"
  },
  {
    id: "bat_f2_overlook",
    floor: 1,
    kind: "battery",
    label: "D-Cell Battery",
    ...gridToWorld(12.8, 24),
    y: 0.06,
    roomName: "Upper Foyer Overlook (2F)"
  },
  {
    id: "bat_f2_linen",
    floor: 1,
    kind: "battery",
    label: "D-Cell Battery",
    ...gridToWorld(2, 15.8),
    y: 0.06,
    roomName: "Upper Linen Closet (2F)"
  },
  {
    id: "bat_f2_cursed",
    floor: 1,
    kind: "battery",
    label: "D-Cell Battery",
    ...gridToWorld(19, 23.8),
    y: 0.06,
    roomName: "Cursed Study (2F)"
  }
];
var MANSION_PROPS = [
  // ---- FLOOR 1 ----
  { id: "chand_entry", floor: 0, kind: "chandelier", x: 11 * TILE_SIZE, z: 22.5 * TILE_SIZE, rotY: 0 },
  { id: "chand_foyer", floor: 0, kind: "chandelier", x: 11 * TILE_SIZE, z: 19.3 * TILE_SIZE, rotY: 0 },
  { id: "chand_parlor", floor: 0, kind: "chandelier", x: 11 * TILE_SIZE, z: 15 * TILE_SIZE, rotY: 0 },
  { id: "chand_atrium", floor: 0, kind: "chandelier", x: 11 * TILE_SIZE, z: 11.5 * TILE_SIZE, rotY: 0 },
  { id: "chand_chapel", floor: 0, kind: "chandelier", x: 11 * TILE_SIZE, z: 7.5 * TILE_SIZE, rotY: 0 },
  // Seamless crimson spine carpet running from Exit Doors up to the North Crypt
  { id: "run_spine", floor: 0, kind: "runner_ns", x: 11 * TILE_SIZE, z: 13 * TILE_SIZE, rotY: 0 },
  { id: "run_foyer_ew", floor: 0, kind: "runner_ew", x: 11 * TILE_SIZE, z: 23 * TILE_SIZE, rotY: 0 },
  // Grand Entry & Foyer showpiece furniture visible on Title Screen!
  {
    id: "fire_foyer",
    floor: 0,
    kind: "fireplace",
    x: 14 * TILE_SIZE - 0.32,
    z: 19.6 * TILE_SIZE,
    rotY: Math.PI / 2
  },
  {
    id: "sofa_foyer",
    floor: 0,
    kind: "sofa",
    x: 9 * TILE_SIZE,
    z: 19.6 * TILE_SIZE,
    rotY: Math.PI / 2,
    blocksMovement: true,
    colliderW: 2.4,
    colliderD: 0.95
  },
  // Detailed GRANDFATHER CLOCK prominently placed facing straight into the Grand Foyer beside the central archway!
  {
    id: "clock_foyer",
    floor: 0,
    kind: "clock",
    x: 25.5,
    z: 57.34,
    rotY: Math.PI
  },
  // Second eerie Grandfather Clock on Floor 2 Upper Foyer Overlook!
  {
    id: "clock_f2_overlook",
    floor: 1,
    kind: "clock",
    x: 14 * TILE_SIZE - 0.28,
    z: 22.5 * TILE_SIZE,
    rotY: Math.PI / 2
  },
  // Dining table & Atrium statue
  {
    id: "dining_tbl",
    floor: 0,
    kind: "table_dining",
    x: 3.8 * TILE_SIZE,
    z: 11.5 * TILE_SIZE,
    rotY: 0,
    blocksMovement: true,
    colliderW: 4.8,
    colliderD: 1.5
  },
  {
    id: "atrium_statue",
    floor: 0,
    kind: "statue",
    x: 11 * TILE_SIZE,
    z: 11.5 * TILE_SIZE,
    rotY: 0,
    blocksMovement: true,
    colliderW: 1.4,
    colliderD: 1.4
  },
  {
    id: "book_lib_1",
    floor: 0,
    kind: "bookshelf",
    x: 3.2 * TILE_SIZE,
    z: 6 * TILE_SIZE + 0.3,
    rotY: 0,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 0.7
  },
  {
    id: "book_arch_1",
    floor: 0,
    kind: "bookshelf",
    x: 3.5 * TILE_SIZE,
    z: 1 * TILE_SIZE + 0.3,
    rotY: 0,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 0.7
  },
  {
    id: "desk_lib",
    floor: 0,
    kind: "desk",
    x: 3.2 * TILE_SIZE,
    z: 8.2 * TILE_SIZE,
    rotY: Math.PI / 2,
    blocksMovement: true,
    colliderW: 2,
    colliderD: 0.9
  },
  {
    id: "piano_chapel",
    floor: 0,
    kind: "piano",
    x: 12.6 * TILE_SIZE,
    z: 7.4 * TILE_SIZE,
    rotY: -Math.PI / 4,
    blocksMovement: true,
    colliderW: 1.8,
    colliderD: 1.4
  },
  {
    id: "k_island",
    floor: 0,
    kind: "kitchen_island",
    x: 3.3 * TILE_SIZE,
    z: 15 * TILE_SIZE,
    rotY: 0,
    blocksMovement: true,
    colliderW: 3,
    colliderD: 1.25
  },
  {
    id: "w_bench",
    floor: 0,
    kind: "workbench",
    x: 18.2 * TILE_SIZE,
    z: 14.6 * TILE_SIZE,
    rotY: Math.PI,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 1
  },
  {
    id: "blood_f1_parlor",
    floor: 0,
    kind: "blood_decal",
    x: 11.2 * TILE_SIZE,
    z: 14.6 * TILE_SIZE,
    rotY: 0.4
  },
  {
    id: "blood_f1_work",
    floor: 0,
    kind: "blood_decal",
    x: 18.8 * TILE_SIZE,
    z: 15.8 * TILE_SIZE,
    rotY: 1.2
  },
  {
    id: "blood_f1_crypt",
    floor: 0,
    kind: "blood_decal",
    x: 11 * TILE_SIZE,
    z: 2.8 * TILE_SIZE,
    rotY: -0.7
  },
  // Floor 1 Windows & Sconces
  { id: "win_n1", floor: 0, kind: "window_north", x: 10 * TILE_SIZE, z: 1 * TILE_SIZE + 0.02, rotY: 0 },
  { id: "win_n2", floor: 0, kind: "window_north", x: 12 * TILE_SIZE, z: 1 * TILE_SIZE + 0.02, rotY: 0 },
  { id: "win_w1", floor: 0, kind: "window_west", x: 1 * TILE_SIZE + 0.02, z: 7.5 * TILE_SIZE, rotY: Math.PI / 2 },
  { id: "win_e1", floor: 0, kind: "window_east", x: 21 * TILE_SIZE - 0.02, z: 7.5 * TILE_SIZE, rotY: -Math.PI / 2 },
  { id: "sc_foyer_l", floor: 0, kind: "sconce", x: 8.6 * TILE_SIZE, z: 25 * TILE_SIZE - 0.04, rotY: Math.PI },
  { id: "sc_foyer_r", floor: 0, kind: "sconce", x: 13.4 * TILE_SIZE, z: 25 * TILE_SIZE - 0.04, rotY: Math.PI },
  { id: "sc_stair_w", floor: 0, kind: "sconce", x: 6.4 * TILE_SIZE, z: 18 * TILE_SIZE + 0.04, rotY: 0 },
  { id: "sc_stair_e", floor: 0, kind: "sconce", x: 15.6 * TILE_SIZE, z: 18 * TILE_SIZE + 0.04, rotY: 0 },
  { id: "sc_foyer_nw", floor: 0, kind: "sconce", x: 8.4 * TILE_SIZE, z: 19 * TILE_SIZE + 0.04, rotY: 0 },
  { id: "sc_foyer_ne", floor: 0, kind: "sconce", x: 13.6 * TILE_SIZE, z: 19 * TILE_SIZE + 0.04, rotY: 0 },
  { id: "pnt_1", floor: 0, kind: "painting", x: 8.4 * TILE_SIZE, z: 22 * TILE_SIZE + 0.03, rotY: 0 },
  { id: "pnt_2", floor: 0, kind: "painting", x: 15.6 * TILE_SIZE, z: 22 * TILE_SIZE + 0.03, rotY: 0 },
  { id: "pnt_3", floor: 0, kind: "painting", x: 14 * TILE_SIZE - 0.03, z: 20.8 * TILE_SIZE, rotY: -Math.PI / 2 },
  // ---- FLOOR 2 ----
  { id: "chand_f2_over", floor: 1, kind: "chandelier", x: 11 * TILE_SIZE, z: 22 * TILE_SIZE, rotY: 0 },
  { id: "chand_f2_belfry", floor: 1, kind: "chandelier", x: 11 * TILE_SIZE, z: 7.5 * TILE_SIZE, rotY: 0 },
  { id: "chand_f2_blood", floor: 1, kind: "chandelier", x: 11 * TILE_SIZE, z: 2.5 * TILE_SIZE, rotY: 0 },
  { id: "run_f2_spine", floor: 1, kind: "runner_ns", x: 11 * TILE_SIZE, z: 13 * TILE_SIZE, rotY: 0 },
  {
    id: "statue_f2",
    floor: 1,
    kind: "statue",
    x: 11 * TILE_SIZE,
    z: 7.5 * TILE_SIZE,
    rotY: Math.PI,
    blocksMovement: true,
    colliderW: 1.4,
    colliderD: 1.4
  },
  {
    id: "crib_nursery",
    floor: 1,
    kind: "crib",
    x: 3.8 * TILE_SIZE,
    z: 7.4 * TILE_SIZE,
    rotY: 0.25,
    blocksMovement: true,
    colliderW: 1.6,
    colliderD: 1
  },
  {
    id: "book_f2_attic",
    floor: 1,
    kind: "bookshelf",
    x: 3.2 * TILE_SIZE,
    z: 1 * TILE_SIZE + 0.3,
    rotY: 0,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 0.7
  },
  {
    id: "book_f2_study",
    floor: 1,
    kind: "bookshelf",
    x: 17.5 * TILE_SIZE,
    z: 1 * TILE_SIZE + 0.3,
    rotY: 0,
    blocksMovement: true,
    colliderW: 2.6,
    colliderD: 0.7
  },
  {
    id: "sofa_f2_dressing",
    floor: 1,
    kind: "sofa",
    x: 9.8 * TILE_SIZE,
    z: 14.8 * TILE_SIZE,
    rotY: Math.PI / 2,
    blocksMovement: true,
    colliderW: 2.4,
    colliderD: 0.95
  },
  {
    id: "blood_f2_1",
    floor: 1,
    kind: "blood_decal",
    x: 11 * TILE_SIZE,
    z: 2.6 * TILE_SIZE,
    rotY: 0.2
  },
  {
    id: "blood_f2_2",
    floor: 1,
    kind: "blood_decal",
    x: 17.8 * TILE_SIZE,
    z: 15.6 * TILE_SIZE,
    rotY: -0.9
  },
  {
    id: "blood_f2_3",
    floor: 1,
    kind: "blood_decal",
    x: 3.4 * TILE_SIZE,
    z: 7.8 * TILE_SIZE,
    rotY: 1.5
  },
  // Tall glowing moonlit Gothic windows across Floor 2 South/North walls
  { id: "win_f2_n1", floor: 1, kind: "window_north", x: 10 * TILE_SIZE, z: 1 * TILE_SIZE + 0.02, rotY: 0 },
  { id: "win_f2_n2", floor: 1, kind: "window_north", x: 12 * TILE_SIZE, z: 1 * TILE_SIZE + 0.02, rotY: 0 },
  { id: "win_f2_s1", floor: 1, kind: "window_north", x: 10.2 * TILE_SIZE, z: 25 * TILE_SIZE - 0.02, rotY: Math.PI },
  { id: "win_f2_s2", floor: 1, kind: "window_north", x: 11.8 * TILE_SIZE, z: 25 * TILE_SIZE - 0.02, rotY: Math.PI },
  { id: "sc_f2_sw", floor: 1, kind: "sconce", x: 6.4 * TILE_SIZE, z: 12 * TILE_SIZE + 0.04, rotY: 0 },
  { id: "sc_f2_se", floor: 1, kind: "sconce", x: 15.6 * TILE_SIZE, z: 12 * TILE_SIZE + 0.04, rotY: 0 },
  { id: "pnt_f2_1", floor: 1, kind: "painting", x: 14 * TILE_SIZE - 0.03, z: 20.6 * TILE_SIZE, rotY: -Math.PI / 2 },
  { id: "pnt_f2_2", floor: 1, kind: "painting", x: 1 * TILE_SIZE + 0.03, z: 7.5 * TILE_SIZE, rotY: Math.PI / 2 }
];
function buildPropColliders() {
  const rects = [];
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
      maxZ: p.z + rz
    });
  }
  return rects;
}
var PROP_COLLIDERS = buildPropColliders();

// src/game/collision.ts
function getDoorCollider(d) {
  const halfLen = d.width * 0.5;
  const halfThick = 0.22;
  if (d.axis === "x") {
    return {
      floor: d.floor,
      minX: d.x - halfLen,
      maxX: d.x + halfLen,
      minZ: d.z - halfThick,
      maxZ: d.z + halfThick
    };
  }
  return {
    floor: d.floor,
    minX: d.x - halfThick,
    maxX: d.x + halfThick,
    minZ: d.z - halfLen,
    maxZ: d.z + halfLen
  };
}
var DOOR_COLLIDERS = MANOR_DOORS.map((d) => ({ def: d, rect: getDoorCollider(d) }));
function resolveCircleAABB(pos, radius, rect) {
  const closestX = Math.max(rect.minX, Math.min(pos.x, rect.maxX));
  const closestZ = Math.max(rect.minZ, Math.min(pos.z, rect.maxZ));
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return;
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    pos.x += dx / dist * push;
    pos.z += dz / dist * push;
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
function resolveMovement(x, z, radius, exitUnlocked = false, floor = 0, openDoorIds) {
  const pos = { x, z };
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
          maxZ: (r + 1) * TILE_SIZE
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
function hasLineOfSight(ax, az, bx, bz, exitUnlocked = false, floor = 0, openDoorIds) {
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
function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

// src/game/jeffAI.ts
var JEFF_RADIUS = 0.55;
var JEFF_CATCH_RADIUS = 1.72;
function createInitialJeffState() {
  return {
    floor: JEFF_SPAWN_FLOOR,
    x: JEFF_SPAWN.x,
    y: JEFF_SPAWN_FLOOR * FLOOR_HEIGHT,
    z: JEFF_SPAWN.z,
    yaw: Math.PI,
    mode: "patrol",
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
    walkPhase: 0
  };
}
function findNextWaypoint(fromFloor, fromX, fromZ, toFloor, toX, toZ) {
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
  const key = (f, c, r) => `${f}:${c},${r}`;
  const heur = (f, c, r) => Math.abs(goalCol - c) + Math.abs(goalRow - r) + Math.abs(toFloor - f) * 5;
  const open = [
    { f: fromFloor, c: startCol, r: startRow, g: 0, h: heur(fromFloor, startCol, startRow) }
  ];
  const cameFrom = /* @__PURE__ */ new Map();
  const gScore = /* @__PURE__ */ new Map([[key(fromFloor, startCol, startRow), 0]]);
  const closed = /* @__PURE__ */ new Set();
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];
  let foundKey = null;
  let guard = 0;
  while (open.length > 0 && guard++ < 1200) {
    open.sort((a, b) => a.g + a.h - (b.g + b.h));
    const cur = open.shift();
    const ck = key(cur.f, cur.c, cur.r);
    if (cur.f === toFloor && cur.c === goalCol && cur.r === goalRow) {
      foundKey = ck;
      break;
    }
    if (closed.has(ck)) continue;
    closed.add(ck);
    const neighbors = [];
    for (const [dc, dr] of dirs) {
      const nc = cur.c + dc;
      const nr = cur.r + dr;
      if (!isCellSolid(nc, nr, false, cur.f)) {
        neighbors.push({ f: cur.f, c: nc, r: nr });
      }
    }
    const ch = getFloorGrid(cur.f)[cur.r]?.[cur.c];
    if (ch === "S") {
      const otherFloor = cur.f === 0 ? 1 : 0;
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
  const [fStr, coords] = stepKey.split(":");
  const [wc, wr] = coords.split(",").map(Number);
  return {
    floor: Number(fStr),
    x: (wc + 0.5) * TILE_SIZE,
    z: (wr + 0.5) * TILE_SIZE
  };
}
function applyStunToJeff(state, duration) {
  state.mode = "stunned";
  state.stunTimer = Math.max(state.stunTimer, duration);
  state.windupTimer = 0;
  state.spottedHidingSpotId = null;
  state.alertLevel = 0.25;
}
function alertJeffToNoise(state, x, z, radius = 28, floor = 0, urgent = false) {
  if (state.mode === "stunned" || state.mode === "attack_windup") {
    return false;
  }
  if (!urgent && state.mode === "chase") {
    return false;
  }
  if (urgent && state.mode === "chase") {
    const chaseDist = Math.hypot(state.targetX - state.x, state.targetZ - state.z, (state.targetFloor - state.floor) * 6);
    if (chaseDist < 6) return false;
  }
  const d = Math.hypot(x - state.x, z - state.z, (floor - state.floor) * 6);
  if (d > radius) return false;
  state.mode = "investigate";
  state.targetFloor = floor;
  state.targetX = x;
  state.targetZ = z;
  state.searchTimer = urgent ? 6.5 : 4.5;
  state.alertLevel = urgent ? 1 : Math.max(state.alertLevel, 0.6);
  return true;
}
function stepJeffAI(state, players, dt, escapeItemsFound, gracePeriodActive = false, openDoorIds) {
  const result = {
    caughtPlayerId: null,
    spottedPlayerId: null,
    footstepTriggered: false,
    enteredChase: false,
    windupStarted: false
  };
  if (state.mode === "stunned") {
    state.stunTimer -= dt;
    if (state.stunTimer <= 0) {
      state.stunTimer = 0;
      state.mode = "search";
      state.searchTimer = 3.5;
    }
    return result;
  }
  const aggressionBoost = 1 + escapeItemsFound * 0.085;
  const patrolSpeed = 2.8 * aggressionBoost;
  const investigateSpeed = 3.9 * aggressionBoost;
  const chaseSpeed = 5.75 * aggressionBoost;
  let bestTarget = null;
  let bestDist = Infinity;
  if (!gracePeriodActive) {
    for (const p of players) {
      if (!p.alive || p.escaped) continue;
      const pFloor = p.floor ?? 0;
      if (p.hidingSpotId && state.spottedHidingSpotId !== p.hidingSpotId) {
        continue;
      }
      const dy = Math.abs((p.y ?? pFloor * FLOOR_HEIGHT) - state.y);
      const samePlane = pFloor === state.floor || dy < 2.2;
      const d2 = Math.hypot(p.x - state.x, p.z - state.z);
      const los = samePlane && hasLineOfSight(state.x, state.z, p.x, p.z, false, state.floor, openDoorIds);
      if (!los) continue;
      const dirToPlayerYaw = Math.atan2(-(p.x - state.x), -(p.z - state.z));
      const fovDiff = Math.abs(angleDiff(state.yaw, dirToPlayerYaw));
      const baseSightRange = p.flashlightOn ? 24 : p.isCrouching ? 9.5 : 15;
      const sightRange = baseSightRange * (1 + escapeItemsFound * 0.06);
      const canSee = d2 <= sightRange && (fovDiff < 1.25 || d2 < 5.5);
      const canHear = !p.hidingSpotId && (p.isSprinting ? d2 < 18 : !p.isCrouching && d2 < 7.5);
      if ((canSee || canHear || p.hidingSpotId && state.spottedHidingSpotId === p.hidingSpotId) && d2 < bestDist) {
        bestDist = d2;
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
    if (state.mode !== "attack_windup" && state.mode !== "attack") {
      if (bestDist <= JEFF_CATCH_RADIUS) {
        state.mode = "attack_windup";
        state.windupTimer = 0.24;
        result.windupStarted = true;
      } else {
        state.mode = "chase";
        if (prevMode !== "chase") {
          result.enteredChase = true;
        }
      }
    }
  } else {
    state.alertLevel = clamp(state.alertLevel - dt * 0.3, 0, 1);
    if (state.mode === "chase") {
      state.mode = "search";
      state.searchTimer = 4.6;
    }
  }
  if (state.mode === "attack_windup") {
    state.windupTimer -= dt;
    const desiredYaw = Math.atan2(-(state.targetX - state.x), -(state.targetZ - state.z));
    state.yaw += angleDiff(state.yaw, desiredYaw) * Math.min(1, dt * 16);
    if (state.windupTimer <= 0) {
      const target = players.find((p) => p.id === state.targetPlayerId && p.alive && !p.escaped);
      if (target) {
        const dy = Math.abs((target.y ?? (target.floor ?? 0) * FLOOR_HEIGHT) - state.y);
        const d2 = Math.hypot(target.x - state.x, target.z - state.z);
        if (d2 <= JEFF_CATCH_RADIUS + 0.95 && dy < 2.2) {
          state.mode = "attack";
          result.caughtPlayerId = target.id;
          return result;
        }
      }
      state.mode = "chase";
    }
    return result;
  }
  if (state.mode === "attack") {
    state.mode = "patrol";
  }
  let moveSpeed = patrolSpeed;
  if (state.mode === "chase") moveSpeed = chaseSpeed;
  else if (state.mode === "investigate") {
    moveSpeed = state.alertLevel >= 0.95 ? chaseSpeed * 0.94 : investigateSpeed;
  } else if (state.mode === "search") {
    moveSpeed = patrolSpeed * 0.95;
    state.searchTimer -= dt;
  }
  const distToTarget = Math.hypot(state.targetX - state.x, state.targetZ - state.z);
  const sameFloorTarget = state.floor === state.targetFloor;
  if (sameFloorTarget && distToTarget < 1.2) {
    if (state.mode === "patrol") {
      state.patrolIndex = (state.patrolIndex + 1) % JEFF_PATROL_POINTS.length;
      const next = JEFF_PATROL_POINTS[state.patrolIndex];
      state.targetFloor = next.floor;
      state.targetX = next.x;
      state.targetZ = next.z;
    } else if (state.mode === "investigate") {
      state.mode = "search";
      state.searchTimer = 3.5;
    } else if (state.mode === "search" && state.searchTimer <= 0) {
      state.mode = "patrol";
      state.spottedHidingSpotId = null;
      state.targetPlayerId = null;
      const next = JEFF_PATROL_POINTS[state.patrolIndex];
      state.targetFloor = next.floor;
      state.targetX = next.x;
      state.targetZ = next.z;
    }
  } else if (state.mode === "search" && state.searchTimer <= 0) {
    state.mode = "patrol";
    state.spottedHidingSpotId = null;
    state.targetPlayerId = null;
  }
  const wp = findNextWaypoint(state.floor, state.x, state.z, state.targetFloor, state.targetX, state.targetZ);
  const dx = wp.x - state.x;
  const dz = wp.z - state.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.08 && !(state.mode === "search" && sameFloorTarget && distToTarget < 1.1)) {
    const step = Math.min(d, moveSpeed * dt);
    const nx = state.x + dx / d * step;
    const nz = state.z + dz / d * step;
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
    state.yaw += angleDiff(state.yaw, desiredYaw) * Math.min(1, dt * (state.mode === "chase" ? 11.5 : 7.5));
    state.walkPhase += moved * (state.mode === "chase" ? 3.2 : 2.2);
    state.lastStepDist += moved;
    const strideLen = state.mode === "chase" ? 1.25 : 1.85;
    if (state.lastStepDist >= strideLen) {
      state.lastStepDist = 0;
      result.footstepTriggered = true;
    }
  } else if (state.mode === "search") {
    state.yaw += Math.sin(state.searchTimer * 2.1) * dt * 1.25;
  }
  return result;
}

// src/game/gameRules.ts
function isEscapeItem(kind) {
  return ESCAPE_ITEM_ORDER.includes(kind);
}
function canUnlockExit(collected) {
  return ESCAPE_ITEM_ORDER.every((item) => collected.includes(item));
}
function doesWeaponHitJeff(playerX, playerZ, playerYaw, jeff, weapon, playerFloor = 0) {
  if (jeff.mode === "stunned" && jeff.stunTimer > 1.2) return false;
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
function generateRoomCode(seed) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    const r = seed !== void 0 ? Math.abs(Math.sin(seed + i * 19.37)) : Math.random();
    code += chars[Math.floor(r * chars.length) % chars.length];
  }
  return code;
}

// server.ts
var PLAYER_COLORS = ["#7aa7c7", "#c7a474", "#86b891", "#b8839a"];
var WORLD_MAX_X = GRID_COLS * TILE_SIZE;
var WORLD_MAX_Z = GRID_ROWS * TILE_SIZE;
function pickAvailableColor(room) {
  const used = /* @__PURE__ */ new Set();
  for (const p of room.players.values()) used.add(p.color);
  return PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];
}
function createInitialOpenDoors() {
  const s = /* @__PURE__ */ new Set();
  for (const d of MANOR_DOORS) {
    if (d.defaultOpen) s.add(d.id);
  }
  return s;
}
var rooms = /* @__PURE__ */ new Map();
var socketMeta = /* @__PURE__ */ new Map();
function send(ws, msg) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}
function broadcast(room, msg) {
  const payload = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.socket.readyState === WebSocket.OPEN) {
      p.socket.send(payload);
    }
  }
}
function getMembersList(room) {
  return Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    isHost: p.id === room.hostId,
    alive: p.alive,
    escaped: p.escaped
  }));
}
function sanitizePlayerName(raw) {
  if (typeof raw !== "string") return "Survivor";
  const cleaned = raw.trim().replace(/[^\w\s-]/g, "").slice(0, 18);
  return cleaned || "Survivor";
}
function makeRoomCode() {
  for (let i = 0; i < 40; i++) {
    const code = generateRoomCode();
    if (!rooms.has(code)) return code;
  }
  return `M${Date.now().toString(36).slice(-3).toUpperCase()}`;
}
function leaveCurrentRoom(ws) {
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
    type: "room:members",
    hostId: room.hostId,
    members: getMembersList(room)
  });
}
async function main() {
  const app = express();
  const port = Number(process.env.PORT) || 3e3;
  const isProd = process.env.NODE_ENV === "production";
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  const socketAlive = /* @__PURE__ */ new WeakMap();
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
      }
    }
  }, 3e4);
  wss.on("close", () => clearInterval(heartbeat));
  wss.on("connection", (ws) => {
    socketAlive.set(ws, true);
    ws.on("pong", () => socketAlive.set(ws, true));
    ws.on("message", (data) => {
      let msg;
      try {
        msg = JSON.parse(String(data));
      } catch {
        send(ws, { type: "error", message: "Invalid message payload." });
        return;
      }
      if (msg.type === "room:create") {
        leaveCurrentRoom(ws);
        const code = makeRoomCode();
        const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
        const name = sanitizePlayerName(msg.name);
        const room2 = {
          code,
          hostId: playerId,
          started: false,
          graceTimer: 12,
          players: /* @__PURE__ */ new Map(),
          takenPickups: /* @__PURE__ */ new Set(),
          openDoors: createInitialOpenDoors(),
          escapeItems: [],
          exitUnlocked: false,
          jeff: createInitialJeffState(),
          lastBroadcast: 0
        };
        const player2 = {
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
          lastNoiseAt: 0
        };
        room2.players.set(playerId, player2);
        rooms.set(code, room2);
        socketMeta.set(ws, { roomCode: code, playerId });
        send(ws, {
          type: "room:joined",
          code,
          playerId,
          hostId: room2.hostId,
          members: getMembersList(room2),
          started: false
        });
        return;
      }
      if (msg.type === "room:join") {
        leaveCurrentRoom(ws);
        const code = String(msg.code || "").trim().toUpperCase().slice(0, 6);
        const room2 = rooms.get(code);
        if (!room2) {
          send(ws, { type: "error", message: `Room "${code}" not found.` });
          return;
        }
        if (room2.players.size >= 4) {
          send(ws, { type: "error", message: "Room is full (4 survivors max)." });
          return;
        }
        const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
        const name = sanitizePlayerName(msg.name);
        const color = pickAvailableColor(room2);
        const offset = room2.players.size % 4 * 1.1 - 1.1;
        const player2 = {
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
          alive: !room2.started,
          escaped: false,
          activeWeapon: null,
          isCrouching: false,
          isSprinting: false,
          socket: ws,
          lastNoiseAt: 0
        };
        room2.players.set(playerId, player2);
        socketMeta.set(ws, { roomCode: code, playerId });
        send(ws, {
          type: "room:joined",
          code,
          playerId,
          hostId: room2.hostId,
          members: getMembersList(room2),
          started: room2.started
        });
        broadcast(room2, {
          type: "room:members",
          hostId: room2.hostId,
          members: getMembersList(room2)
        });
        if (room2.started) {
          send(ws, {
            type: "game:started",
            takenPickups: Array.from(room2.takenPickups),
            escapeItems: room2.escapeItems,
            exitUnlocked: room2.exitUnlocked,
            openDoors: Array.from(room2.openDoors),
            jeff: room2.jeff
          });
        }
        return;
      }
      if (msg.type === "room:leave") {
        leaveCurrentRoom(ws);
        return;
      }
      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const player = room.players.get(meta.playerId);
      if (!player) return;
      if (msg.type === "game:start") {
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
          p.x = PLAYER_SPAWN.x + idx % 4 * 1.1 - 1.1;
          p.y = 1.65;
          p.z = PLAYER_SPAWN.z;
          p.yaw = 0;
          idx++;
        }
        broadcast(room, {
          type: "game:started",
          takenPickups: [],
          escapeItems: [],
          exitUnlocked: false,
          openDoors: Array.from(room.openDoors),
          jeff: room.jeff
        });
        return;
      }
      if (msg.type === "player:update") {
        if (!player.alive || player.escaped) return;
        if (msg.floor === 0 || msg.floor === 1) player.floor = msg.floor;
        if (typeof msg.x === "number" && Number.isFinite(msg.x)) {
          player.x = Math.max(0, Math.min(WORLD_MAX_X, msg.x));
        }
        if (typeof msg.y === "number" && Number.isFinite(msg.y)) {
          player.y = Math.max(0, Math.min(FLOOR_HEIGHT * 2 + 4, msg.y));
        }
        if (typeof msg.z === "number" && Number.isFinite(msg.z)) {
          player.z = Math.max(0, Math.min(WORLD_MAX_Z + 40, msg.z));
        }
        if (typeof msg.yaw === "number" && Number.isFinite(msg.yaw)) player.yaw = msg.yaw;
        player.flashlightOn = Boolean(msg.flashlightOn);
        player.battery = Math.max(0, Math.min(100, Number(msg.battery) || 0));
        player.hidingSpotId = typeof msg.hidingSpotId === "string" ? msg.hidingSpotId : null;
        player.activeWeapon = msg.activeWeapon ?? null;
        player.isCrouching = Boolean(msg.isCrouching);
        player.isSprinting = Boolean(msg.isSprinting);
        return;
      }
      if (msg.type === "pickup:take") {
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
          type: "pickup:taken",
          pickupId: msg.pickupId,
          byPlayerId: player.id,
          byPlayerName: player.name,
          escapeItems: room.escapeItems,
          exitUnlocked: room.exitUnlocked
        });
        return;
      }
      if (msg.type === "weapon:stun") {
        if (!room.started || !player.alive || player.escaped) return;
        const spec = WEAPON_CATALOG[msg.weapon];
        if (!spec) return;
        if (doesWeaponHitJeff(player.x, player.z, player.yaw, room.jeff, msg.weapon, player.floor)) {
          applyStunToJeff(room.jeff, spec.stunDuration);
          broadcast(room, {
            type: "jeff:stunned",
            duration: spec.stunDuration,
            byPlayerName: player.name,
            weapon: msg.weapon
          });
        } else {
          alertJeffToNoise(room.jeff, player.x, player.z, 28, player.floor);
        }
        return;
      }
      if (msg.type === "door:toggle") {
        if (!room.started || !player.alive || player.escaped) return;
        const door = MANOR_DOORS.find((d) => d.id === msg.doorId);
        if (!door || door.floor !== player.floor) return;
        if (Math.hypot(door.x - player.x, door.z - player.z) > door.width * 0.5 + 3.8) return;
        if (msg.open) room.openDoors.add(door.id);
        else room.openDoors.delete(door.id);
        broadcast(room, {
          type: "door:changed",
          doorId: door.id,
          open: Boolean(msg.open),
          byJeff: false,
          byPlayerName: player.name
        });
        return;
      }
      if (msg.type === "player:noise") {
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
            type: "voice:heard",
            playerId: player.id,
            playerName: player.name,
            scream: isScream,
            floor: player.floor,
            x: player.x,
            z: player.z
          });
        }
        return;
      }
      if (msg.type === "rtc:signal") {
        if (typeof msg.to !== "string") return;
        const target = room.players.get(msg.to);
        if (!target || target.id === player.id) return;
        try {
          const encodedLen = JSON.stringify(msg.signal ?? null).length;
          if (encodedLen > 16384) return;
        } catch {
          return;
        }
        send(target.socket, {
          type: "rtc:signal",
          from: player.id,
          signal: msg.signal
        });
        return;
      }
      if (msg.type === "exit:escape") {
        if (!room.started || !room.exitUnlocked || !player.alive || player.escaped) return;
        player.escaped = true;
        broadcast(room, {
          type: "player:escaped",
          playerId: player.id,
          playerName: player.name
        });
      }
    });
    ws.on("close", () => {
      leaveCurrentRoom(ws);
    });
  });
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
            type: "door:changed",
            doorId,
            open: true,
            byJeff: true
          });
        }
      }
      if (stepRes.caughtPlayerId) {
        const victim = room.players.get(stepRes.caughtPlayerId);
        if (victim && victim.alive && !victim.escaped) {
          victim.alive = false;
          broadcast(room, {
            type: "player:caught",
            playerId: victim.id,
            playerName: victim.name
          });
        }
      }
      if (now - room.lastBroadcast >= 100) {
        room.lastBroadcast = now;
        const players = targets.map((p) => ({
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
          isSprinting: p.isSprinting
        }));
        broadcast(room, {
          type: "world:state",
          players,
          jeff: room.jeff,
          takenPickups: Array.from(room.takenPickups),
          escapeItems: room.escapeItems,
          openDoors: Array.from(room.openDoors),
          exitUnlocked: room.exitUnlocked
        });
      }
    }
  }, 50);
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== "true" },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output missing.");
      }
    });
  }
  server.listen(port, "0.0.0.0", () => {
    console.log(`Blackwood Manor server running on http://localhost:${port}`);
  });
}
main().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
