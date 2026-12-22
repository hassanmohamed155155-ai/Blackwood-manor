import * as THREE from 'three';
import type { DoorDef, HidingSpotDef, PickupKind, PropDef, StairDef, WeaponKind } from '../game/types';
import { FLOOR_HEIGHT, WALL_HEIGHT } from '../game/mansionLayout';
import type { TexturePack } from './textures';

export interface JeffRig {
  root: THREE.Group;
  headPivot: THREE.Group;
  torsoPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  knifeGroup: THREE.Group;
  stunHalo: THREE.Mesh;
  eyeGlowMat: THREE.MeshStandardMaterial;
}

export interface SurvivorRig {
  root: THREE.Group;
  head: THREE.Mesh;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftHipPivot: THREE.Group;
  rightHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftShoulderPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  flashlightGroup: THREE.Group;
  beamCone: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
  labelSprite: THREE.Sprite;
  lastLabel: string;
  walkPhase: number;
  prevX: number;
  prevZ: number;
  hasPrevPos: boolean;
}

export interface RoomDoorRig {
  def: DoorDef;
  root: THREE.Group;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  openProgress: number;
  targetOpen: boolean;
}

export interface HidingSpotRig {
  root: THREE.Group;
  doorLeft?: THREE.Object3D;
  doorRight?: THREE.Object3D;
  lid?: THREE.Object3D;
  openProgress: number;
}

export interface ExitDoorRig {
  root: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  chainGroup: THREE.Group;
  planksGroup: THREE.Group;
  lockIndicators: THREE.Mesh[];
  portalGlow: THREE.Mesh;
  openAmount: number;
}

function makeContactShadow(tex: THREE.CanvasTexture, radius = 0.72): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}

/**
 * Unsettling, elongated 3D sculpt of Jeff the Killer using Three.js primitives.
 * Lanky thin limbs, hunched rounded shoulders, subtly distorted pale cranium,
 * deep sunken dark eye sockets holding small glowing white emissive spheres,
 * wide dark jagged grin, and rough tattered dark cloth materials with procedural noise.
 * Grounded at bottom-center (y = 0). Faces -Z (forward).
 */
export function buildJeffModel(textures: TexturePack): JeffRig {
  const root = new THREE.Group();

  // Weathered, rough, noise-bumped tattered grey cloth materials (zero smooth plastic look)
  const hoodieMat = new THREE.MeshStandardMaterial({
    map: textures.jeffHoodieAlbedo,
    bumpMap: textures.jeffClothBump,
    bumpScale: 0.042,
    color: 0xd4d7dc,
    roughness: 0.94,
    metalness: 0.02,
  });
  const hoodieTatterMat = new THREE.MeshStandardMaterial({
    map: textures.jeffHoodieAlbedo,
    bumpMap: textures.jeffClothBump,
    bumpScale: 0.04,
    color: 0xaeb2b8,
    roughness: 0.96,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    bumpMap: textures.jeffClothBump,
    bumpScale: 0.032,
    color: 0x16161a,
    roughness: 0.96,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    bumpMap: textures.jeffClothBump,
    bumpScale: 0.018,
    color: 0x0c0b0e,
    roughness: 0.88,
    metalness: 0.04,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x121011,
    roughness: 0.96,
    metalness: 0.01,
  });
  const hoodShadowMat = new THREE.MeshStandardMaterial({
    color: 0x0b0b0e,
    roughness: 0.98,
    side: THREE.DoubleSide,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    bumpMap: textures.jeffClothBump,
    bumpScale: 0.03,
    color: 0x565a60,
    roughness: 0.96,
    metalness: 0.01,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.jeffFaceAlbedo,
    color: 0xf4efe8,
    roughness: 0.72,
    metalness: 0.02,
    emissive: new THREE.Color(0x282120),
    emissiveIntensity: 0.48,
  });
  const paleSkinMat = new THREE.MeshStandardMaterial({
    color: 0xd9d2c9,
    roughness: 0.74,
    metalness: 0.02,
    bumpMap: textures.jeffClothBump,
    bumpScale: 0.008,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.78,
    metalness: 0.08,
  });
  const socketPitMat = new THREE.MeshBasicMaterial({
    color: 0x010102,
  });
  const socketRimMat = new THREE.MeshStandardMaterial({
    color: 0x140b0e,
    roughness: 0.94,
  });
  // Small eerie glowing white spheres tucked deep inside hollowed dark sockets
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xf4f8ff),
    emissiveIntensity: 2.35,
    roughness: 0.15,
    metalness: 0.0,
  });
  const mouthCavityMat = new THREE.MeshBasicMaterial({ color: 0x040102 });
  const bloodWetMat = new THREE.MeshStandardMaterial({
    color: 0x5c0509,
    roughness: 0.28,
    metalness: 0.08,
  });
  const bloodFingerMat = new THREE.MeshStandardMaterial({
    color: 0x5e1014,
    roughness: 0.62,
  });
  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xd5ccb2,
    roughness: 0.42,
    metalness: 0.02,
  });
  const metalEyeletMat = new THREE.MeshStandardMaterial({
    color: 0x5b5d62,
    metalness: 0.78,
    roughness: 0.44,
  });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xa4a7ad, roughness: 0.94 });

  root.add(makeContactShadow(textures.contactShadowTex, 0.86));

  // Unnaturally long, thin legs
  const thighGeo = new THREE.CapsuleGeometry(0.064, 0.42, 6, 12);
  const shinGeo = new THREE.CapsuleGeometry(0.052, 0.39, 6, 12);
  const kneeFoldGeo = new THREE.TorusGeometry(0.054, 0.011, 5, 10);
  const bootShaftGeo = new THREE.CylinderGeometry(0.068, 0.06, 0.17, 12);
  const bootCollarGeo = new THREE.TorusGeometry(0.068, 0.013, 5, 12);
  const soleGeo = new THREE.BoxGeometry(0.145, 0.036, 0.32);
  const footGeo = new THREE.BoxGeometry(0.128, 0.082, 0.28);
  const toeCapGeo = new THREE.SphereGeometry(0.065, 10, 8);
  const laceGeo = new THREE.BoxGeometry(0.06, 0.01, 0.012);

  const makeLeg = (xOff: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, 1.07, 0);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.26;
    hip.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.52, 0);
    hip.add(kneePivot);

    const kneeFold = new THREE.Mesh(kneeFoldGeo, pantsMat);
    kneeFold.rotation.x = Math.PI / 2;
    kneeFold.position.set(0, -0.02, -0.01);
    kneePivot.add(kneeFold);

    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.position.y = -0.23;
    kneePivot.add(shin);

    const bootShaft = new THREE.Mesh(bootShaftGeo, bootMat);
    bootShaft.position.y = -0.43;
    kneePivot.add(bootShaft);

    const bootCollar = new THREE.Mesh(bootCollarGeo, bootMat);
    bootCollar.rotation.x = Math.PI / 2;
    bootCollar.position.y = -0.35;
    kneePivot.add(bootCollar);

    const sole = new THREE.Mesh(soleGeo, soleMat);
    sole.position.set(0, -0.535, -0.06);
    kneePivot.add(sole);

    const foot = new THREE.Mesh(footGeo, bootMat);
    foot.position.set(0, -0.49, -0.05);
    kneePivot.add(foot);

    const toeCap = new THREE.Mesh(toeCapGeo, bootMat);
    toeCap.scale.set(1.0, 0.65, 1.2);
    toeCap.position.set(0, -0.495, -0.17);
    kneePivot.add(toeCap);

    for (let l = 0; l < 3; l++) {
      const lace = new THREE.Mesh(laceGeo, soleMat);
      lace.position.set(0, -0.39 - l * 0.036, -0.072);
      kneePivot.add(lace);
    }

    return { hip, kneePivot };
  };
  const legL = makeLeg(-0.118);
  const legR = makeLeg(0.118);
  root.add(legL.hip, legR.hip);

  // Hunched, gaunt torso with arched upper back & tattered hanging hem strips
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.07, 0);
  torsoPivot.rotation.x = 0.24;
  root.add(torsoPivot);

  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.16, 6, 12), pantsMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.84, 1, 0.8);
  pelvis.position.y = 0.04;
  torsoPivot.add(pelvis);

  const waistRib = new THREE.Mesh(new THREE.CylinderGeometry(0.206, 0.195, 0.14, 14), ribMat);
  waistRib.scale.set(1.06, 1, 0.78);
  waistRib.position.y = 0.105;
  torsoPivot.add(waistRib);

  const torsoProfile = [
    new THREE.Vector2(0.205, 0.08),
    new THREE.Vector2(0.214, 0.28),
    new THREE.Vector2(0.248, 0.56),
    new THREE.Vector2(0.292, 0.72),
    new THREE.Vector2(0.248, 0.81),
    new THREE.Vector2(0.172, 0.865),
  ];
  const chest = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 20), hoodieMat);
  chest.scale.set(1.08, 1, 0.78);
  torsoPivot.add(chest);

  // Distinct hunched upper-back spine arch
  const hunch = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), hoodieMat);
  hunch.scale.set(0.96, 0.88, 0.92);
  hunch.position.set(0, 0.70, 0.095);
  torsoPivot.add(hunch);

  // Narrow forward-rolled hunched shoulder yoke
  const shoulderYoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.114, 0.44, 6, 12), hoodieMat);
  shoulderYoke.rotation.z = Math.PI / 2;
  shoulderYoke.scale.set(0.94, 1.0, 0.9);
  shoulderYoke.position.set(0, 0.75, -0.028);
  torsoPivot.add(shoulderYoke);

  // Jagged tattered hem shreds draping irregularly down over the hips
  const tatterGeo = new THREE.ConeGeometry(0.068, 0.26, 4);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const shred = new THREE.Mesh(tatterGeo, hoodieTatterMat);
    shred.position.set(Math.cos(ang) * 0.215, 0.025 - (i % 3) * 0.032, Math.sin(ang) * 0.155);
    shred.rotation.set(Math.PI + (i % 2 === 0 ? 0.16 : -0.12), ang, (i % 3 - 1) * 0.14);
    shred.scale.set(1.1 + (i % 2) * 0.42, 0.92 + (i % 3) * 0.36, 0.34);
    torsoPivot.add(shred);
  }

  // Torn kangaroo pocket
  const pocketShape = new THREE.Shape();
  pocketShape.moveTo(-0.155, 0);
  pocketShape.lineTo(0.155, 0);
  pocketShape.lineTo(0.172, 0.13);
  pocketShape.lineTo(0.105, 0.175);
  pocketShape.lineTo(-0.105, 0.175);
  pocketShape.lineTo(-0.172, 0.13);
  pocketShape.closePath();
  const pocket = new THREE.Mesh(
    new THREE.ExtrudeGeometry(pocketShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    }),
    hoodieTatterMat
  );
  pocket.position.set(0, 0.18, -0.175);
  pocket.rotation.x = 0.05;
  torsoPivot.add(pocket);

  // Bunched dark draped hood cowl + uneven frayed drawstrings
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.176, 0.072, 10, 18), hoodieTatterMat);
  collar.rotation.x = Math.PI / 2 + 0.42;
  collar.position.set(0, 0.81, 0.022);
  torsoPivot.add(collar);

  const eyeletGeo = new THREE.TorusGeometry(0.013, 0.004, 5, 10);
  const agletGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.026, 6);
  [-0.068, 0.068].forEach((cx, i) => {
    const eyelet = new THREE.Mesh(eyeletGeo, metalEyeletMat);
    eyelet.position.set(cx, 0.76, -0.155);
    torsoPivot.add(eyelet);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 0.76, -0.155),
      new THREE.Vector3(cx + (i === 0 ? -0.028 : 0.024), 0.58, -0.214),
      new THREE.Vector3(cx + (i === 0 ? -0.012 : 0.018), 0.39 + i * 0.065, -0.228),
    ]);
    torsoPivot.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.009, 5, false), cordMat));

    const aglet = new THREE.Mesh(agletGeo, metalEyeletMat);
    aglet.position.set(cx + (i === 0 ? -0.012 : 0.018), 0.38 + i * 0.065, -0.228);
    torsoPivot.add(aglet);
  });

  // Head pivot jutting forward from hunched neck
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.87, -0.095);
  headPivot.scale.setScalar(0.96);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.08, 0.24, 10), paleSkinMat);
  neck.position.set(0, 0.04, 0.018);
  neck.rotation.x = 0.22;
  headPivot.add(neck);

  // Pale, subtly distorted elongated cranium (mild organic vertex warp)
  const skullGeo = new THREE.SphereGeometry(0.186, 22, 18);
  const posAttr = skullGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const warp = Math.sin(vy * 14 + vz * 8) * 0.009 + Math.cos(vx * 18) * 0.006;
    const asym = vy < 0 ? 0.86 : 1.04;
    posAttr.setXYZ(i, vx * asym + warp * 0.55, vy + (vx > 0 ? 0.006 : -0.004), vz + warp * 0.45);
  }
  skullGeo.computeVertexNormals();

  const skull = new THREE.Mesh(skullGeo, paleSkinMat);
  skull.scale.set(0.84, 1.18, 0.96);
  skull.position.y = 0.23;
  headPivot.add(skull);

  // Elongated gaunt chin & sharp sunken cheekbones
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), paleSkinMat);
  chin.scale.set(0.76, 1.24, 0.88);
  chin.position.set(0.004, 0.062, -0.072);
  headPivot.add(chin);

  [-0.095, 0.095].forEach((cx, idx) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), paleSkinMat);
    cheek.position.set(cx, 0.188 + idx * 0.004, -0.128);
    cheek.scale.set(1.06, 0.62, 0.72);
    headPivot.add(cheek);
  });

  // Prominent crooked brow ridges casting shadow into sunken eye sockets
  [-0.058, 0.058].forEach((bx, idx) => {
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx * 0.22, 0.288, -0.182),
      new THREE.Vector3(bx, 0.312 + idx * 0.005, -0.19),
      new THREE.Vector3(bx * 1.85, 0.282, -0.148),
    ]);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 6, 0.017, 5, false), paleSkinMat);
    brow.rotation.z = idx === 0 ? -0.11 : 0.09;
    headPivot.add(brow);
  });

  const noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.105, 5), paleSkinMat);
  noseBridge.position.set(0.002, 0.205, -0.192);
  noseBridge.rotation.set(-0.34, 0, 0.06);
  noseBridge.scale.set(0.76, 1, 1.15);
  headPivot.add(noseBridge);

  // Pale weathered face mask wrapping front hemisphere
  const faceMesh = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.193,
      24,
      18,
      Math.PI * 0.12,
      Math.PI * 0.76,
      Math.PI * 0.12,
      Math.PI * 0.76
    ),
    faceMat
  );
  faceMesh.scale.set(0.87, 1.18, 0.98);
  faceMesh.rotation.y = Math.PI;
  faceMesh.position.y = 0.23;
  headPivot.add(faceMesh);

  // Deep sunken dark eye sockets + small piercing glowing white emissive spheres inside!
  const socketRimGeo = new THREE.TorusGeometry(0.039, 0.015, 7, 14);
  const socketPitGeo = new THREE.SphereGeometry(0.038, 12, 10);
  const eyeGlowGeo = new THREE.SphereGeometry(0.0115, 10, 8);
  [-0.058, 0.058].forEach((ex, idx) => {
    const ey = 0.252 + (idx === 0 ? -0.004 : 0.004);
    const socketRim = new THREE.Mesh(socketRimGeo, socketRimMat);
    socketRim.scale.set(1.08, 0.9, 1.15);
    socketRim.position.set(ex, ey, -0.171);
    headPivot.add(socketRim);

    const pit = new THREE.Mesh(socketPitGeo, socketPitMat);
    pit.scale.set(0.98, 0.88, 0.64);
    pit.position.set(ex, ey, -0.168);
    headPivot.add(pit);

    // Small glowing white emissive pinpoint staring out of the dark void socket
    const eyeGlow = new THREE.Mesh(eyeGlowGeo, eyeGlowMat);
    eyeGlow.position.set(ex, ey, -0.186);
    headPivot.add(eyeGlow);
  });

  // Wide dark jagged grin cavity + torn crimson seams + sharp irregular triangular teeth!
  const mouthAbyss = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 8), mouthCavityMat);
  mouthAbyss.scale.set(1.18, 0.34, 0.45);
  mouthAbyss.position.set(0, 0.122, -0.146);
  headPivot.add(mouthAbyss);

  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, 0.192, -0.088),
    new THREE.Vector3(-0.095, 0.138, -0.17),
    new THREE.Vector3(0, 0.13, -0.19),
    new THREE.Vector3(0.095, 0.138, -0.17),
    new THREE.Vector3(0.17, 0.192, -0.088),
  ]);
  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.17, 0.192, -0.088),
    new THREE.Vector3(-0.092, 0.104, -0.168),
    new THREE.Vector3(0, 0.084, -0.184),
    new THREE.Vector3(0.092, 0.104, -0.168),
    new THREE.Vector3(0.17, 0.192, -0.088),
  ]);
  headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(upperLipCurve, 18, 0.012, 6, false), bloodWetMat));
  headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(lowerLipCurve, 18, 0.012, 6, false), bloodWetMat));

  // Jagged uneven needle/fang teeth spanning the wide dark grin
  const jaggedToothGeo = new THREE.ConeGeometry(0.009, 0.026, 4);
  for (let i = -4; i <= 4; i++) {
    const angle = i * 0.2;
    const tx = Math.sin(angle) * 0.134;
    const tz = -0.18 + Math.abs(i) * 0.013;
    const jag = Math.abs(i % 2) * 0.008;

    const uTooth = new THREE.Mesh(jaggedToothGeo, toothMat);
    uTooth.rotation.x = Math.PI;
    uTooth.rotation.z = (i % 3 - 1) * 0.16;
    uTooth.position.set(tx, 0.12 + Math.abs(i) * 0.006, tz);
    uTooth.scale.set(0.95, 0.9 + jag * 32, 0.85);
    headPivot.add(uTooth);

    const lTooth = new THREE.Mesh(jaggedToothGeo, toothMat);
    lTooth.rotation.z = ((i + 1) % 3 - 1) * 0.18;
    lTooth.position.set(tx, 0.096 + Math.abs(i) * 0.006, tz + 0.002);
    lTooth.scale.set(0.9, 0.85 + (0.008 - jag) * 28, 0.85);
    headPivot.add(lTooth);
  }

  // Dark tattered hood cowl + pitch shadow interior
  const hoodGeo = new THREE.SphereGeometry(0.258, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const hoodMesh = new THREE.Mesh(hoodGeo, hoodieTatterMat);
  hoodMesh.scale.set(0.96, 1.12, 1.12);
  hoodMesh.position.set(0, 0.254, 0.082);
  hoodMesh.rotation.x = 0.64;
  headPivot.add(hoodMesh);

  const innerHood = new THREE.Mesh(
    new THREE.SphereGeometry(0.242, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.61),
    hoodShadowMat
  );
  innerHood.scale.set(0.95, 1.1, 1.1);
  innerHood.position.set(0, 0.254, 0.075);
  innerHood.rotation.x = 0.64;
  headPivot.add(innerHood);

  // Straggling greasy jet-black hair locks framing pale face without covering glowing eyes/grin
  for (let i = 0; i < 30; i++) {
    const t = (i / 29) * 2 - 1;
    const sign = t >= 0 ? 1 : -1;
    const absT = Math.abs(t);
    const layer = (i % 3) * 0.011;
    const spreadX = Math.max(0.114, 0.114 + absT * 0.088) * sign + sign * layer * 0.35;
    const zBase = -0.104 + absT * 0.175 + layer * 0.4;
    const len = 0.25 + absT * 0.28 + (i % 4) * 0.032;
    const sway = Math.sin(i * 2.1) * 0.026;
    const strandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(spreadX * 0.82, 0.448, zBase + 0.032),
      new THREE.Vector3(spreadX * 1.12 + sway * 0.35, 0.285 - absT * 0.03, zBase + 0.008),
      new THREE.Vector3(spreadX * 1.26 + sway, 0.42 - len, zBase + 0.024),
    ]);
    headPivot.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(strandCurve, 7, 0.013 + absT * 0.004, 5, false),
        hairMat
      )
    );
  }

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.44),
    hairMat
  );
  hairCap.scale.set(0.87, 1.12, 1.0);
  hairCap.position.set(0, 0.255, 0.016);
  headPivot.add(hairCap);

  // Unnervingly long, thin arms with hunched forward shoulder pivots & tattered sleeve shreds
  const upperArmGeo = new THREE.CapsuleGeometry(0.056, 0.33, 6, 10);
  const forearmGeo = new THREE.CapsuleGeometry(0.046, 0.35, 6, 10);
  const cuffGeo = new THREE.CylinderGeometry(0.048, 0.042, 0.068, 10);
  const palmGeo = new THREE.SphereGeometry(0.046, 10, 8);
  const fingerGeo = new THREE.CapsuleGeometry(0.0075, 0.058, 4, 5);
  const sleeveTatterGeo = new THREE.ConeGeometry(0.028, 0.11, 3);

  const shoulderCapGeo = new THREE.SphereGeometry(0.088, 10, 8);

  const makeArm = (xOff: number, isRight: boolean) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xOff, 0.725, -0.042);

    const shoulderCap = new THREE.Mesh(shoulderCapGeo, hoodieMat);
    shoulderCap.scale.set(0.95, 1.05, 0.92);
    shoulder.add(shoulderCap);

    const upper = new THREE.Mesh(upperArmGeo, hoodieMat);
    upper.position.y = -0.22;
    shoulder.add(upper);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.44, 0);
    shoulder.add(elbowPivot);

    const forearm = new THREE.Mesh(forearmGeo, hoodieMat);
    forearm.position.set(0, -0.22, 0);
    elbowPivot.add(forearm);

    const cuff = new THREE.Mesh(cuffGeo, ribMat);
    cuff.position.set(0, -0.42, 0);
    elbowPivot.add(cuff);

    // Tattered sleeve strips around cuff
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2;
      const strip = new THREE.Mesh(sleeveTatterGeo, hoodieTatterMat);
      strip.position.set(Math.cos(a) * 0.042, -0.45, Math.sin(a) * 0.042);
      strip.rotation.set(Math.PI, a, (s % 2 === 0 ? 1 : -1) * 0.25);
      strip.scale.set(1, 0.9 + (s % 2) * 0.35, 0.3);
      elbowPivot.add(strip);
    }

    const palm = new THREE.Mesh(palmGeo, paleSkinMat);
    palm.scale.set(0.76, 1.18, 0.5);
    palm.position.set(0, -0.485, -0.012);
    elbowPivot.add(palm);

    const thumb = new THREE.Mesh(fingerGeo, isRight ? bloodFingerMat : paleSkinMat);
    thumb.scale.set(1.05, 0.85, 1.05);
    thumb.position.set(isRight ? -0.04 : 0.04, -0.495, -0.025);
    thumb.rotation.z = isRight ? 0.52 : -0.52;
    elbowPivot.add(thumb);

    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(fingerGeo, isRight ? bloodFingerMat : paleSkinMat);
      finger.position.set(-0.024 + f * 0.016, -0.555, isRight ? -0.028 : -0.022);
      finger.rotation.x = isRight ? 1.15 : 0.32;
      elbowPivot.add(finger);
    }

    return { shoulder, elbowPivot };
  };
  const armL = makeArm(-0.262, false);
  const armR = makeArm(0.262, true);
  torsoPivot.add(armL.shoulder, armR.shoulder);

  // Curved riveted butcher knife with dark wet blood cutting edge
  const knifeGroup = new THREE.Group();
  knifeGroup.position.set(0.02, -0.51, -0.055);
  knifeGroup.rotation.set(-Math.PI * 0.42, 0.14, -0.22);
  knifeGroup.scale.setScalar(1.24);
  armR.elbowPivot.add(knifeGroup);

  const gripMat = new THREE.MeshStandardMaterial({ color: 0x24130c, roughness: 0.72, metalness: 0.06 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcad3de,
    metalness: 0.92,
    roughness: 0.22,
  });
  const brassRivetMat = new THREE.MeshStandardMaterial({ color: 0xb28e48, metalness: 0.88, roughness: 0.32 });

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.175, 0.05), gripMat);
  handle.position.y = -0.042;
  knifeGroup.add(handle);

  const tang = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.18, 0.055), steelMat);
  tang.position.y = -0.042;
  knifeGroup.add(tang);

  const rivetGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.038, 6);
  [-0.09, -0.045, 0.0].forEach((ry) => {
    const rivet = new THREE.Mesh(rivetGeo, brassRivetMat);
    rivet.rotation.z = Math.PI / 2;
    rivet.position.set(0, ry, 0);
    knifeGroup.add(rivet);
  });

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.076), steelMat);
  guard.position.set(0, 0.048, -0.008);
  knifeGroup.add(guard);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.092, 0);
  bladeShape.quadraticCurveTo(0.088, 0.22, 0.045, 0.36);
  bladeShape.quadraticCurveTo(0.018, 0.43, 0.004, 0.48);
  bladeShape.lineTo(0, 0.48);
  bladeShape.closePath();

  const bladeMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.0028,
      bevelSegments: 2,
    }),
    steelMat
  );
  bladeMesh.position.set(-0.004, 0.056, -0.028);
  bladeMesh.rotation.y = Math.PI / 2;
  knifeGroup.add(bladeMesh);

  const bloodEdgeShape = new THREE.Shape();
  bloodEdgeShape.moveTo(0.068, 0.08);
  bloodEdgeShape.lineTo(0.091, 0.08);
  bloodEdgeShape.quadraticCurveTo(0.088, 0.22, 0.046, 0.36);
  bloodEdgeShape.quadraticCurveTo(0.018, 0.43, 0.004, 0.482);
  bloodEdgeShape.quadraticCurveTo(0.008, 0.38, 0.036, 0.28);
  bloodEdgeShape.quadraticCurveTo(0.062, 0.18, 0.068, 0.08);
  bloodEdgeShape.closePath();
  const bloodEdge = new THREE.Mesh(
    new THREE.ExtrudeGeometry(bloodEdgeShape, { depth: 0.011, bevelEnabled: false }),
    bloodWetMat
  );
  bloodEdge.position.set(-0.0055, 0.056, -0.028);
  bloodEdge.rotation.y = Math.PI / 2;
  knifeGroup.add(bloodEdge);

  const bloodDrop = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), bloodWetMat);
  bloodDrop.position.set(0, 0.535, -0.024);
  bloodDrop.scale.set(0.78, 1.45, 0.78);
  knifeGroup.add(bloodDrop);

  // Electric stun ring shown only when Jeff is stunned
  const stunHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.02, 6, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd26e, transparent: true, opacity: 0.9 })
  );
  stunHalo.rotation.x = Math.PI / 2;
  stunHalo.position.y = 0.59;
  stunHalo.visible = false;
  headPivot.add(stunHalo);

  return {
    root,
    headPivot,
    torsoPivot,
    leftArmPivot: armL.shoulder,
    rightArmPivot: armR.shoulder,
    leftElbowPivot: armL.elbowPivot,
    rightElbowPivot: armR.elbowPivot,
    leftLegPivot: legL.hip,
    rightLegPivot: legR.hip,
    leftKneePivot: legL.kneePivot,
    rightKneePivot: legR.kneePivot,
    knifeGroup,
    stunHalo,
    eyeGlowMat,
  };
}

/**
 * Desaturates and darkens incoming player color hex into a realistic muted hoodie tone
 * so every joined multiplayer survivor stands out naturally inside the dark manor.
 */
function muteHoodieColor(colorHex: string): THREE.Color {
  const col = new THREE.Color(colorHex);
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  col.setHSL(hsl.h, Math.min(0.34, Math.max(0.14, hsl.s * 0.58)), Math.min(0.42, Math.max(0.24, hsl.l * 0.62)));
  return col;
}

let _cachedClothBump: THREE.CanvasTexture | null = null;
function getSurvivorClothBump(): THREE.CanvasTexture {
  if (_cachedClothBump) return _cachedClothBump;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(128, 128);
  let seed = 7391;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const idx = (y * 128 + x) * 4;
      const weave = ((x + y) % 2) * 14 + Math.sin(y * 0.45) * 8;
      const grain = (rand() - 0.5) * 34;
      const v = Math.max(0, Math.min(255, Math.round(128 + weave + grain)));
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  _cachedClothBump = tex;
  return tex;
}

/**
 * Jeff-grade sculpted humanoid survivor rig featuring weathered noise-bumped cloth,
 * full articulated torso/head/elbow/knee pivots, draped layered hood & drawstring aglets,
 * survival backpack with bedroll & brass buckles, utility belt, sculpted face & hair strands,
 * detailed cuffed hands gripping a tactical 3D flashlight, and layered sneakers.
 */
export function buildSurvivorModel(textures: TexturePack, colorHex: string, name: string): SurvivorRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(textures.contactShadowTex, 0.6));

  const clothBump = getSurvivorClothBump();
  const hoodieCol = muteHoodieColor(colorHex);
  const hoodieDarkCol = hoodieCol.clone().multiplyScalar(0.72);
  const hoodieTrimCol = hoodieCol.clone().multiplyScalar(0.58);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: hoodieCol,
    bumpMap: clothBump,
    bumpScale: 0.022,
    roughness: 0.91,
    metalness: 0.02,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: hoodieDarkCol,
    bumpMap: clothBump,
    bumpScale: 0.02,
    roughness: 0.94,
    metalness: 0.02,
  });
  const foldMat = new THREE.MeshStandardMaterial({
    color: hoodieTrimCol,
    roughness: 0.95,
  });
  const pantMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    bumpMap: clothBump,
    bumpScale: 0.018,
    roughness: 0.92,
    metalness: 0.03,
  });
  const sneakerMat = new THREE.MeshStandardMaterial({ color: 0x26282e, roughness: 0.84, metalness: 0.05 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xa49f96, roughness: 0.93 });
  const laceMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb2, roughness: 0.9 });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x3b332a,
    bumpMap: clothBump,
    bumpScale: 0.025,
    roughness: 0.93,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.68, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb08b46, roughness: 0.32, metalness: 0.86 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc8a182, roughness: 0.68 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.86 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xd8d3cc, roughness: 0.35 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x181310, roughness: 0.25 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xb3aca2, roughness: 0.88 });
  const torchMetalMat = new THREE.MeshStandardMaterial({ color: 0x20242b, roughness: 0.32, metalness: 0.86 });
  const torchLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d4,
    emissive: new THREE.Color(0xffe6a6),
    emissiveIntensity: 1.9,
    roughness: 0.14,
  });

  // Articulated legs: hip -> thigh -> kneePivot -> shin -> detailed layered sneaker
  const upperLegGeo = new THREE.CapsuleGeometry(0.074, 0.25, 6, 12);
  const lowerLegGeo = new THREE.CapsuleGeometry(0.06, 0.25, 6, 12);
  const kneeCapGeo = new THREE.SphereGeometry(0.066, 8, 8);
  const shoeUpperGeo = new THREE.BoxGeometry(0.118, 0.074, 0.22);
  const shoeToeGeo = new THREE.SphereGeometry(0.059, 10, 8);
  const shoeSoleGeo = new THREE.BoxGeometry(0.128, 0.028, 0.258);
  const laceBarGeo = new THREE.BoxGeometry(0.076, 0.01, 0.014);

  const makeSurvivorLeg = (xOff: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, 0.89, 0);

    const thigh = new THREE.Mesh(upperLegGeo, pantMat);
    thigh.position.y = -0.2;
    hip.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.42, 0);
    hip.add(kneePivot);

    const kneeCap = new THREE.Mesh(kneeCapGeo, pantMat);
    kneePivot.add(kneeCap);

    const shin = new THREE.Mesh(lowerLegGeo, pantMat);
    shin.position.y = -0.18;
    kneePivot.add(shin);

    // Rolled ankle cuff
    const ankleCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.048, 10), foldMat);
    ankleCuff.position.y = -0.36;
    kneePivot.add(ankleCuff);

    // Layered sneaker (treaded sole, upper, toe cap, crossed lace bars)
    const sole = new THREE.Mesh(shoeSoleGeo, soleMat);
    sole.position.set(0, -0.448, -0.045);
    kneePivot.add(sole);

    const upper = new THREE.Mesh(shoeUpperGeo, sneakerMat);
    upper.position.set(0, -0.405, -0.035);
    kneePivot.add(upper);

    const toe = new THREE.Mesh(shoeToeGeo, sneakerMat);
    toe.scale.set(0.98, 0.62, 1.15);
    toe.position.set(0, -0.412, -0.13);
    kneePivot.add(toe);

    for (let l = 0; l < 3; l++) {
      const lace = new THREE.Mesh(laceBarGeo, laceMat);
      lace.position.set(0, -0.366, -0.035 - l * 0.026);
      kneePivot.add(lace);
    }

    return { hip, kneePivot };
  };

  const legL = makeSurvivorLeg(-0.106);
  const legR = makeSurvivorLeg(0.106);
  root.add(legL.hip, legR.hip);

  // Pelvis & leather utility belt with brass buckle & side pouch
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.145, 0.215), pantMat);
  pelvis.position.set(0, 0.915, 0);
  root.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.196, 0.196, 0.042, 16), leatherMat);
  belt.scale.set(1.06, 1, 0.72);
  belt.position.set(0, 0.955, 0);
  root.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.046, 0.022), brassMat);
  buckle.position.set(0, 0.955, -0.148);
  root.add(buckle);

  const hipPouch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.105, 0.068), packMat);
  hipPouch.position.set(-0.19, 0.935, 0.02);
  root.add(hipPouch);

  // Articulated upper torso pivot for natural breathing, walk twist & sprint lean
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.96, 0);
  root.add(torsoPivot);

  const waistBand = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.188, 0.08, 16), cuffMat);
  waistBand.scale.set(1.06, 1, 0.72);
  waistBand.position.set(0, 0.035, 0);
  torsoPivot.add(waistBand);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.195, 0.34, 8, 16), bodyMat);
  torso.scale.set(1.12, 1, 0.74);
  torso.position.set(0, 0.28, 0);
  torsoPivot.add(torso);

  const shoulderBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.35, 6, 12), bodyMat);
  shoulderBridge.rotation.z = Math.PI / 2;
  shoulderBridge.position.set(0, 0.48, 0);
  torsoPivot.add(shoulderBridge);

  // Subtle vertical zipper seam & kangaroo pocket
  const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.44, 0.014), foldMat);
  zipLine.position.set(0, 0.26, -0.148);
  torsoPivot.add(zipLine);

  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.145, 0.048), cuffMat);
  pocket.position.set(0, 0.145, -0.145);
  torsoPivot.add(pocket);

  // Draped hood collar + gathered hood fabric + drawstrings with brass aglets
  const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.144, 0.058, 10, 18), bodyMat);
  hoodCollar.rotation.x = Math.PI / 2 + 0.3;
  hoodCollar.position.set(0, 0.535, 0.025);
  torsoPivot.add(hoodCollar);

  const hoodBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    cuffMat
  );
  hoodBack.scale.set(1.02, 0.78, 1.08);
  hoodBack.position.set(0, 0.51, 0.11);
  hoodBack.rotation.x = -1.15;
  torsoPivot.add(hoodBack);

  [-0.048, 0.048].forEach((dx, i) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.19 - i * 0.02, 6), cordMat);
    cord.position.set(dx, 0.42, -0.155);
    cord.rotation.x = -0.12;
    torsoPivot.add(cord);
    const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 6), brassMat);
    aglet.position.set(dx, 0.325 + i * 0.02, -0.166);
    torsoPivot.add(aglet);
  });

  // Survival canvas backpack with rolled blanket, straps & brass buckles
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.28, 0.195);
  const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.16), packMat);
  const packFlap = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.13, 0.175), leatherMat);
  packFlap.position.set(0, 0.13, 0.008);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.32, 10), new THREE.MeshStandardMaterial({ color: 0x3f473c, roughness: 0.96 }));
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.24, 0.01);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.05), leatherMat);
  packPocket.position.set(0, -0.08, 0.088);
  packGroup.add(packMain, packFlap, bedroll, packPocket);
  [-0.09, 0.09].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.42, 0.03), leatherMat);
    strap.position.set(sx, 0.08, -0.09);
    const pBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.018), brassMat);
    pBuckle.position.set(sx, 0.075, 0.092);
    packGroup.add(strap, pBuckle);
  });
  torsoPivot.add(packGroup);

  // Articulated head pivot with sculpted jawline, ears, brows, eyes & layered hair locks
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.12, 10), skinMat);
  neck.position.set(0, 0.04, 0);
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.set(0, 0.165, 0);
  headPivot.add(head);

  // Sculpted jaw & nose
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.085, 0.115), skinMat);
  jaw.position.set(0, 0.078, -0.038);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.046, 6), skinMat);
  nose.rotation.x = -Math.PI * 0.44;
  nose.position.set(0, 0.145, -0.142);
  headPivot.add(jaw, nose);

  // Ears
  [-0.132, 0.132].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), skinMat);
    ear.scale.set(0.45, 1.15, 0.72);
    ear.position.set(ex, 0.152, 0.01);
    headPivot.add(ear);
  });

  // Expressive eyes & dark brows
  [-0.048, 0.048].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), eyeWhiteMat);
    eye.position.set(ex, 0.172, -0.125);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), pupilMat);
    pupil.position.set(ex, 0.172, -0.142);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.011, 0.016), hairMat);
    brow.position.set(ex, 0.2, -0.126);
    brow.rotation.z = ex < 0 ? 0.1 : -0.1;
    headPivot.add(eye, pupil, brow);
  });

  // Layered hair cap + swept forehead locks
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.153, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.scale.set(0.95, 1.05, 1.03);
  hair.position.set(0, 0.18, 0.016);
  headPivot.add(hair);
  for (let h = 0; h < 6; h++) {
    const hx = -0.08 + h * 0.032;
    const strand = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.075, 0.026), hairMat);
    strand.position.set(hx, 0.245, -0.118 + Math.abs(hx) * 0.35);
    strand.rotation.set(-0.22, 0, hx * 1.4);
    headPivot.add(strand);
  }

  // Articulated arms: shoulderPivot -> upper arm -> elbowPivot -> forearm -> cuff -> sculpted hand
  const shoulderCapGeo = new THREE.SphereGeometry(0.076, 10, 8);
  const armSleeveGeo = new THREE.CapsuleGeometry(0.06, 0.23, 6, 12);
  const forearmGeo = new THREE.CapsuleGeometry(0.048, 0.21, 6, 12);
  const cuffGeo = new THREE.CylinderGeometry(0.046, 0.04, 0.052, 10);
  const handGeo = new THREE.SphereGeometry(0.042, 10, 8);
  const fingerGeo = new THREE.CapsuleGeometry(0.007, 0.034, 4, 5);

  const buildHand = (parent: THREE.Object3D, grip: boolean, yOff: number) => {
    const palm = new THREE.Mesh(handGeo, skinMat);
    palm.scale.set(0.84, 1.08, 0.68);
    palm.position.set(0, yOff, 0);
    parent.add(palm);
    for (let f = 0; f < 4; f++) {
      const fin = new THREE.Mesh(fingerGeo, skinMat);
      fin.position.set(-0.021 + f * 0.014, yOff - 0.042, grip ? -0.024 : -0.012);
      fin.rotation.x = grip ? 1.1 : 0.28;
      parent.add(fin);
    }
    const thumb = new THREE.Mesh(fingerGeo, skinMat);
    thumb.position.set(grip ? -0.036 : 0.036, yOff - 0.01, -0.022);
    thumb.rotation.z = grip ? 0.65 : -0.5;
    parent.add(thumb);
  };

  // Left arm
  const leftShoulderPivot = new THREE.Group();
  leftShoulderPivot.position.set(-0.258, 0.465, 0);
  leftShoulderPivot.add(new THREE.Mesh(shoulderCapGeo, bodyMat));
  const lUpper = new THREE.Mesh(armSleeveGeo, bodyMat);
  lUpper.position.y = -0.145;
  leftShoulderPivot.add(lUpper);

  const leftElbowPivot = new THREE.Group();
  leftElbowPivot.position.set(0, -0.295, 0);
  const lFore = new THREE.Mesh(forearmGeo, bodyMat);
  lFore.position.y = -0.13;
  const lCuff = new THREE.Mesh(cuffGeo, cuffMat);
  lCuff.position.y = -0.255;
  leftElbowPivot.add(lFore, lCuff);
  buildHand(leftElbowPivot, false, -0.305);
  leftShoulderPivot.add(leftElbowPivot);
  torsoPivot.add(leftShoulderPivot);

  // Right arm holding tactical 3D flashlight forward (-Z)
  const rightShoulderPivot = new THREE.Group();
  rightShoulderPivot.position.set(0.258, 0.465, 0);
  rightShoulderPivot.rotation.x = Math.PI * 0.44;
  rightShoulderPivot.add(new THREE.Mesh(shoulderCapGeo, bodyMat));
  const rUpper = new THREE.Mesh(armSleeveGeo, bodyMat);
  rUpper.position.y = -0.145;
  rightShoulderPivot.add(rUpper);

  const rightElbowPivot = new THREE.Group();
  rightElbowPivot.position.set(0, -0.295, 0);
  const rFore = new THREE.Mesh(forearmGeo, bodyMat);
  rFore.position.y = -0.13;
  const rCuff = new THREE.Mesh(cuffGeo, cuffMat);
  rCuff.position.y = -0.255;
  rightElbowPivot.add(rFore, rCuff);
  buildHand(rightElbowPivot, true, -0.305);

  // Detailed anodized aluminum 3D flashlight anchored inside right hand
  const flashlightGroup = new THREE.Group();
  flashlightGroup.position.set(0, -0.325, -0.025);
  flashlightGroup.rotation.x = -Math.PI * 0.44;

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.2, 10), torchMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0, -0.045);
  const gripRing = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.045, 10), leatherMat);
  gripRing.rotation.x = Math.PI / 2;
  gripRing.position.set(0, 0, -0.01);
  const headBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, 0.072, 12), torchMetalMat);
  headBezel.rotation.x = Math.PI / 2;
  headBezel.position.set(0, 0, -0.165);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.033, 12), torchLensMat);
  lens.rotation.y = Math.PI;
  lens.position.set(0, 0, -0.203);
  flashlightGroup.add(barrel, gripRing, headBezel, lens);

  // Soft volumetric beam cone originating from flashlight lens
  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.12, 4.6, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff0c8,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  beamCone.rotation.x = Math.PI / 2;
  beamCone.position.set(0, 0, -2.5);
  flashlightGroup.add(beamCone);

  rightElbowPivot.add(flashlightGroup);
  rightShoulderPivot.add(rightElbowPivot);
  torsoPivot.add(rightShoulderPivot);

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  const labelSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
  );
  labelSprite.scale.set(1.6, 0.4, 1);
  labelSprite.position.y = 2.08;
  root.add(labelSprite);

  const rig: SurvivorRig = {
    root,
    head,
    torsoPivot,
    headPivot,
    leftLeg: legL.hip,
    rightLeg: legR.hip,
    leftHipPivot: legL.hip,
    rightHipPivot: legR.hip,
    leftKneePivot: legL.kneePivot,
    rightKneePivot: legR.kneePivot,
    leftShoulderPivot,
    rightShoulderPivot,
    leftElbowPivot,
    rightElbowPivot,
    flashlightGroup,
    beamCone,
    bodyMat,
    labelCanvas,
    labelTex,
    labelSprite,
    lastLabel: '',
    walkPhase: 0,
    prevX: 0,
    prevZ: 0,
    hasPrevPos: false,
  };
  updateSurvivorLabel(rig, name);
  return rig;
}

export function updateSurvivorLabel(rig: SurvivorRig, name: string): void {
  if (rig.lastLabel === name) return;
  rig.lastLabel = name;
  const ctx = rig.labelCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);
  ctx.font = '600 26px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(0,0,0,0.9)';
  ctx.lineWidth = 6;
  ctx.strokeText(name, 128, 32);
  ctx.fillStyle = '#e9e4db';
  ctx.fillText(name, 128, 32);
  rig.labelTex.needsUpdate = true;
}

/**
 * Detailed interactive hiding spots (Wardrobes, Lockers, Beds, Chests).
 */
export function buildHidingSpotModel(def: HidingSpotDef, textures: TexturePack): HidingSpotRig {
  const root = new THREE.Group();
  root.position.set(def.x, def.floor * FLOOR_HEIGHT, def.z);
  // Orient front facing out along facingYaw (local front = -Z)
  root.rotation.y = def.facingYaw;

  const oakMat = new THREE.MeshStandardMaterial({
    map: textures.darkOakAlbedo,
    bumpMap: textures.darkOakBump,
    bumpScale: 0.03,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.06,
  });
  const darkInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x0b0807,
    roughness: 0.95,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb08b46,
    metalness: 0.85,
    roughness: 0.28,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b4248,
    metalness: 0.72,
    roughness: 0.45,
  });

  if (def.kind === 'wardrobe') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.55, 0.1), oakMat);
    back.position.set(0, 1.32, 0.42);
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.55, 0.94), oakMat);
    leftSide.position.set(-0.7, 1.32, 0);
    const rightSide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.55, 0.94), oakMat);
    rightSide.position.set(0.7, 1.32, 0);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 1.08), oakMat);
    top.position.set(0, 2.6, -0.02);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.16), oakMat);
    crown.position.set(0, 2.71, -0.04);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 1.02), oakMat);
    base.position.set(0, 0.15, 0);
    const interior = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.32, 0.75), darkInteriorMat);
    interior.position.set(0, 1.32, 0.02);
    root.add(back, leftSide, rightSide, top, crown, base, interior);

    // Turned carved bun feet
    for (const fx of [-0.68, 0.68]) {
      for (const fz of [-0.38, 0.38]) {
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), oakMat);
        foot.scale.set(1.1, 0.85, 1.1);
        foot.position.set(fx, 0.06, fz);
        root.add(foot);
      }
    }

    // Hinged doors with raised Victorian molding panels & brass escutcheons
    const addRaisedPanels = (parent: THREE.Object3D, centerX: number) => {
      for (const py of [0.58, -0.42]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.78, 0.04), oakMat);
        panel.position.set(centerX, py, -0.042);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.02), oakMat);
        trim.position.set(centerX, py, -0.025);
        parent.add(trim, panel);
      }
    };

    const doorLeft = new THREE.Group();
    doorLeft.position.set(-0.65, 1.36, -0.45);
    const dlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.64, 2.28, 0.06), oakMat);
    dlMesh.position.x = 0.32;
    const handleL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), brassMat);
    handleL.position.set(0.56, 0, -0.065);
    const plateL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.015), brassMat);
    plateL.position.set(0.56, -0.02, -0.035);
    doorLeft.add(dlMesh, handleL, plateL);
    addRaisedPanels(doorLeft, 0.32);

    const doorRight = new THREE.Group();
    doorRight.position.set(0.65, 1.36, -0.45);
    const drMesh = new THREE.Mesh(new THREE.BoxGeometry(0.64, 2.28, 0.06), oakMat);
    drMesh.position.x = -0.32;
    const handleR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), brassMat);
    handleR.position.set(-0.56, 0, -0.065);
    const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.015), brassMat);
    plateR.position.set(-0.56, -0.02, -0.035);
    doorRight.add(drMesh, handleR, plateR);
    addRaisedPanels(doorRight, -0.32);

    root.add(doorLeft, doorRight);
    return { root, doorLeft, doorRight, openProgress: 0 };
  }

  if (def.kind === 'locker') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.25, 0.78), ironMat);
    body.position.set(0, 1.125, 0.05);
    const doorLeft = new THREE.Group();
    doorLeft.position.set(-0.42, 1.12, -0.36);
    const dl = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.15, 0.05), ironMat);
    dl.position.x = 0.42;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.05), brassMat);
    handle.position.set(0.75, 0.05, -0.05);
    doorLeft.add(dl, handle);
    for (let i = 0; i < 4; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.025, 0.06), darkInteriorMat);
      vent.position.set(0.42, 0.65 - i * 0.08, -0.01);
      doorLeft.add(vent);
    }
    root.add(body, doorLeft);
    return { root, doorLeft, openProgress: 0 };
  }

  if (def.kind === 'bed') {
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.36, 2.15),
      new THREE.MeshStandardMaterial({ color: 0x5c1f24, roughness: 0.92 })
    );
    mattress.position.set(0, 0.72, 0);
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.14, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x9b9488, roughness: 0.95 })
    );
    sheet.position.set(0, 0.88, 0.68);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.16, 2.24), oakMat);
    frame.position.set(0, 0.52, 0);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.55, 0.14), oakMat);
    headboard.position.set(0, 0.95, 1.08);
    const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 2.25, 8);
    for (const px of [-0.9, 0.9]) {
      for (const pz of [-1.06, 1.06]) {
        const post = new THREE.Mesh(postGeo, oakMat);
        post.position.set(px, 1.125, pz);
        root.add(post);
      }
    }
    // Space beneath bed looks dark & inviting to crawl under
    const shadowVoid = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.44, 2.02), darkInteriorMat);
    shadowVoid.position.set(0, 0.22, 0);
    root.add(mattress, sheet, frame, headboard, shadowVoid);
    return { root, openProgress: 0 };
  }

  if (def.kind === 'closet') {
    // Enclosed walk-in wooden hiding room / coat closet with louvered peephole door!
    const roomW = 1.92;
    const roomH = 2.95;
    const roomD = 1.32;
    const back = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, 0.14), oakMat);
    back.position.set(0, roomH / 2, roomD * 0.5 - 0.06);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, roomH, roomD), oakMat);
    sideL.position.set(-roomW * 0.5 + 0.07, roomH / 2, 0);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.14, roomH, roomD), oakMat);
    sideR.position.set(roomW * 0.5 - 0.07, roomH / 2, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.18, 0.18, roomD + 0.14), oakMat);
    roof.position.set(0, roomH + 0.08, -0.02);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.28, 0.12, roomD + 0.22), oakMat);
    crown.position.set(0, roomH + 0.2, -0.04);
    const interiorBack = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.24, roomH - 0.12, 0.92), darkInteriorMat);
    interiorBack.position.set(0, roomH / 2, 0.08);
    // Front door framing posts + header
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.28, roomH, 0.16), oakMat);
    jambL.position.set(-roomW * 0.5 + 0.18, roomH / 2, -roomD * 0.5 + 0.06);
    const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.28, roomH, 0.16), oakMat);
    jambR.position.set(roomW * 0.5 - 0.18, roomH / 2, -roomD * 0.5 + 0.06);
    const header = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.42, 0.18), oakMat);
    header.position.set(0, roomH - 0.2, -roomD * 0.5 + 0.06);
    // Subtle dark coat rod silhouette inside
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.36, 0.08, 0.6), oakMat);
    shelf.position.set(0, 2.08, 0.2);
    root.add(back, sideL, sideR, roof, crown, interiorBack, jambL, jambR, header, shelf);

    // Hinged closet door with upper louvered peephole slats & brass handle
    const doorLeft = new THREE.Group();
    doorLeft.position.set(-0.66, 1.28, -roomD * 0.5 + 0.02);
    const dSlab = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.52, 0.08), oakMat);
    dSlab.position.x = 0.66;
    const panelLow = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.92, 0.04), oakMat);
    panelLow.position.set(0.66, -0.52, -0.045);
    const louverFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.72, 0.04), darkInteriorMat);
    louverFrame.position.set(0.66, 0.54, -0.036);
    for (let s = 0; s < 5; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.045, 0.05), oakMat);
      slat.position.set(0.66, 0.28 + s * 0.13, -0.052);
      slat.rotation.x = 0.35;
      doorLeft.add(slat);
    }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), brassMat);
    knob.position.set(1.14, -0.05, -0.085);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.018), brassMat);
    plate.position.set(1.14, -0.07, -0.046);
    doorLeft.add(dSlab, panelLow, louverFrame, knob, plate);
    root.add(doorLeft);
    return { root, doorLeft, openProgress: 0 };
  }

  // Carved reliquary chest
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.78, 0.86), oakMat);
  base.position.set(0, 0.39, 0);
  const lid = new THREE.Group();
  lid.position.set(0, 0.78, 0.42);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 0.88), oakMat);
  lidMesh.position.set(0, 0.11, -0.42);
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.06), brassMat);
  clasp.position.set(0, 0.02, -0.87);
  lid.add(lidMesh, clasp);
  root.add(base, lid);
  return { root, lid, openProgress: 0 };
}

/**
 * Interactive paneled Victorian oak room door with heavy jambs, forged hinges & brass handles.
 * Players press E to open/close, and Jeff pushes through closed doors automatically!
 */
export function buildRoomDoorModel(def: DoorDef, textures: TexturePack): RoomDoorRig {
  const root = new THREE.Group();
  root.position.set(def.x, def.floor * FLOOR_HEIGHT, def.z);
  if (def.axis === 'z') root.rotation.y = Math.PI / 2;

  const oakMat = new THREE.MeshStandardMaterial({
    map: textures.darkOakAlbedo,
    bumpMap: textures.darkOakBump,
    bumpScale: 0.032,
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x261a14,
    roughness: 0.8,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb89248,
    metalness: 0.88,
    roughness: 0.28,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x26282e,
    metalness: 0.82,
    roughness: 0.4,
  });

  const doorH = 3.25;
  const halfW = def.width * 0.5;
  const leafW = halfW - 0.14;

  // Heavy molded doorframe jambs & overhead transom beam
  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.26, WALL_HEIGHT, 0.48), trimMat);
  leftJamb.position.set(-halfW + 0.04, WALL_HEIGHT / 2, 0);
  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.26, WALL_HEIGHT, 0.48), trimMat);
  rightJamb.position.set(halfW - 0.04, WALL_HEIGHT / 2, 0);
  const transom = new THREE.Mesh(new THREE.BoxGeometry(def.width + 0.14, WALL_HEIGHT - doorH, 0.46), trimMat);
  transom.position.set(0, doorH + (WALL_HEIGHT - doorH) / 2, 0);
  root.add(leftJamb, rightJamb, transom);

  const buildLeaf = (isLeft: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(isLeft ? -halfW + 0.14 : halfW - 0.14, 0, 0);
    const dir = isLeft ? 1 : -1;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(leafW, doorH, 0.14), oakMat);
    slab.position.set(dir * leafW * 0.5, doorH / 2, 0);
    pivot.add(slab);

    // Raised panels front & back
    const pw = Math.max(0.45, leafW * 0.62);
    for (const side of [-0.075, 0.075]) {
      for (const py of [0.85, 2.25]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(pw, 1.0, 0.03), trimMat);
        panel.position.set(dir * leafW * 0.5, py, side);
        pivot.add(panel);
      }
      // Brass door handle & plate
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.02), brassMat);
      plate.position.set(dir * (leafW - 0.22), 1.18, side * 1.1);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.034, 0.075), brassMat);
      lever.position.set(dir * (leafW - 0.27), 1.2, side * 1.6);
      pivot.add(plate, lever);
    }

    // Iron strap hinges
    [0.65, 2.55].forEach((hy) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.18), ironMat);
      strap.position.set(dir * 0.28, hy, 0);
      pivot.add(strap);
    });

    return pivot;
  };

  const leftPivot = buildLeaf(true);
  const rightPivot = buildLeaf(false);
  const startOpen = Boolean(def.defaultOpen);
  if (startOpen) {
    leftPivot.rotation.y = -Math.PI * 0.46;
    rightPivot.rotation.y = Math.PI * 0.46;
  }
  root.add(leftPivot, rightPivot);

  return {
    def,
    root,
    leftPivot,
    rightPivot,
    openProgress: startOpen ? 1 : 0,
    targetOpen: startOpen,
  };
}

/**
 * Towering Grand Exit Front Double Doors with locks matching the 4 escape items.
 */
export function buildExitDoorModel(
  x: number,
  z: number,
  textures: TexturePack
): ExitDoorRig {
  const root = new THREE.Group();
  root.position.set(x, 0, z - 0.15);

  const oakMat = new THREE.MeshStandardMaterial({
    map: textures.darkOakAlbedo,
    bumpMap: textures.darkOakBump,
    bumpScale: 0.04,
    color: 0xffffff,
    roughness: 0.75,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x26282e,
    metalness: 0.88,
    roughness: 0.34,
  });
  const plankMat = new THREE.MeshStandardMaterial({
    color: 0x5c422a,
    roughness: 0.9,
  });

  // Stone surround frame
  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.55, WALL_HEIGHT, 0.7), ironMat);
  leftJamb.position.set(-2.9, WALL_HEIGHT / 2, 0);
  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.55, WALL_HEIGHT, 0.7), ironMat);
  rightJamb.position.set(2.9, WALL_HEIGHT / 2, 0);
  const header = new THREE.Mesh(new THREE.BoxGeometry(6.35, 0.75, 0.78), ironMat);
  header.position.set(0, 3.65, 0);
  root.add(leftJamb, rightJamb, header);

  // Double heavy paneled oak doors with forged iron strap hinges & brass ring knockers
  const brassKnockerMat = new THREE.MeshStandardMaterial({ color: 0xc29c4c, metalness: 0.92, roughness: 0.24 });
  const addDoorHardware = (pivot: THREE.Group, isLeft: boolean) => {
    const cx = isLeft ? 1.29 : -1.29;
    const knockerX = isLeft ? 2.15 : -2.15;
    const hingeStartX = isLeft ? 0.48 : -0.48;
    // Recessed vertical framing stile + center raised molding frame
    const molding = new THREE.Mesh(new THREE.BoxGeometry(1.78, 2.52, 0.045), oakMat);
    molding.position.set(cx, 1.68, -0.095);
    pivot.add(molding);
    // Forged iron strap hinges
    [0.72, 2.55].forEach((hy) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.11, 0.04), ironMat);
      strap.position.set(hingeStartX, hy, -0.11);
      pivot.add(strap);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 8), ironMat);
      pin.position.set(isLeft ? 0.02 : -0.02, hy, -0.1);
      pivot.add(pin);
    });
    // Brass escutcheon plate + heavy ring knocker
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14), brassKnockerMat);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(knockerX, 1.48, -0.11);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 8, 16), brassKnockerMat);
    ring.position.set(knockerX, 1.42, -0.13);
    pivot.add(plate, ring);
  };

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(-2.6, 0, 0);
  const ld = new THREE.Mesh(new THREE.BoxGeometry(2.58, 3.3, 0.18), oakMat);
  ld.position.set(1.29, 1.65, 0);
  const knobL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), brassKnockerMat);
  knobL.position.set(2.25, 1.15, -0.14);
  leftDoorPivot.add(ld, knobL);
  addDoorHardware(leftDoorPivot, true);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(2.6, 0, 0);
  const rd = new THREE.Mesh(new THREE.BoxGeometry(2.58, 3.3, 0.18), oakMat);
  rd.position.set(-1.29, 1.65, 0);
  const knobR = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), brassKnockerMat);
  knobR.position.set(-2.25, 1.15, -0.14);
  rightDoorPivot.add(rd, knobR);
  addDoorHardware(rightDoorPivot, false);
  root.add(leftDoorPivot, rightDoorPivot);

  // Decorative iron transom fanlight bars across header arch
  for (let t = -3; t <= 3; t++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 6), ironMat);
    spoke.position.set(t * 0.62, 3.65, -0.36);
    spoke.rotation.z = t * 0.12;
    root.add(spoke);
  }

  // Heavy chains & wooden barricade planks
  const chainGroup = new THREE.Group();
  for (let i = -8; i <= 8; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 12), ironMat);
    link.position.set(i * 0.14, 1.25 + Math.abs(i) * 0.02, -0.2);
    link.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
    chainGroup.add(link);
  }
  const padlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.34, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xa4803d, metalness: 0.85, roughness: 0.3 })
  );
  padlock.position.set(0, 1.15, -0.25);
  chainGroup.add(padlock);
  root.add(chainGroup);

  const planksGroup = new THREE.Group();
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 0.09), plankMat);
  p1.position.set(0, 2.15, -0.19);
  p1.rotation.z = 0.09;
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 0.09), plankMat);
  p2.position.set(0, 0.65, -0.19);
  p2.rotation.z = -0.07;
  planksGroup.add(p1, p2);
  root.add(planksGroup);

  // 4 glowing lock indicator lamps above the door (turn green/gold as items are collected!)
  const lockIndicators: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0x5c1114,
        emissive: 0x99161b,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );
    lamp.position.set(-1.35 + i * 0.9, 3.62, -0.45);
    root.add(lamp);
    lockIndicators.push(lamp);
  }

  // Subtle moonlit mist visible when doors swing open (keeps trees & cobblestone path clearly visible!)
  const portalGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.1, 3.3),
    new THREE.MeshBasicMaterial({
      color: 0x8cb8ef,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  portalGlow.position.set(0, 1.65, 0.35);
  portalGlow.visible = false;
  root.add(portalGlow);

  return {
    root,
    leftDoorPivot,
    rightDoorPivot,
    chainGroup,
    planksGroup,
    lockIndicators,
    portalGlow,
    openAmount: 0,
  };
}

/**
 * Distinct 3D collectible meshes matching HUD icons 1-to-1.
 */
export function buildPickupModel(kind: PickupKind): THREE.Group {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({
    color: 0xe0b254,
    metalness: 0.92,
    roughness: 0.2,
    emissive: 0x6b4b12,
    emissiveIntensity: 0.65,
  });
  const redMetal = new THREE.MeshStandardMaterial({
    color: 0xc23535,
    metalness: 0.45,
    roughness: 0.38,
    emissive: 0x4f0e0e,
    emissiveIntensity: 0.45,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0xd0d6de,
    metalness: 0.92,
    roughness: 0.22,
    emissive: 0x263240,
    emissiveIntensity: 0.35,
  });

  if (kind === 'gate_key') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.025, 10, 20), brass);
    bow.position.x = -0.14;
    const bowJewel = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 14), brass);
    bowJewel.position.x = -0.14;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12), brass);
    collar.rotation.z = Math.PI / 2;
    collar.position.x = -0.02;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 10), brass);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 0.08;
    const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.085, 0.022), brass);
    tooth1.position.set(0.2, -0.048, 0);
    const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.062, 0.022), brass);
    tooth2.position.set(0.13, -0.036, 0);
    g.add(bow, bowJewel, collar, shaft, tooth1, tooth2);
  } else if (kind === 'power_fuse') {
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.28, 16),
      new THREE.MeshStandardMaterial({ color: 0xeaf0f6, transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.15 })
    );
    const filament = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd27a })
    );
    const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.08, 16), brass);
    cap1.position.y = 0.16;
    const cap2 = cap1.clone();
    cap2.position.y = -0.16;
    g.rotation.z = Math.PI / 4;
    g.add(glass, filament, cap1, cap2);
  } else if (kind === 'bolt_cutters') {
    const h1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.42, 10), redMetal);
    h1.position.set(-0.065, -0.08, 0);
    h1.rotation.z = 0.16;
    const h2 = h1.clone();
    h2.position.x = 0.065;
    h2.rotation.z = -0.16;
    const pivotBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.062, 10), brass);
    pivotBolt.rotation.x = Math.PI / 2;
    pivotBolt.position.y = 0.11;
    const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.16, 0.042), steel);
    jawL.position.set(-0.038, 0.18, 0);
    jawL.rotation.z = -0.22;
    const jawR = jawL.clone();
    jawR.position.x = 0.038;
    jawR.rotation.z = 0.22;
    g.add(h1, h2, pivotBolt, jawL, jawR);
  } else if (kind === 'crowbar') {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 8), redMetal);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.024, 6, 12, Math.PI), steel);
    hook.position.set(0.09, 0.28, 0);
    g.rotation.z = -0.35;
    g.add(bar, hook);
  } else if (kind === 'battery') {
    const cell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x26292e, metalness: 0.35, roughness: 0.45 })
    );
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.067, 0.067, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0xd9a13b, emissive: 0x6b4b0c, emissiveIntensity: 0.8, roughness: 0.3 })
    );
    band.position.y = 0.05;
    const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 10), steel);
    nub.position.y = 0.125;
    g.add(cell, band, nub);
  } else if (kind === 'flare_gun') {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.06), redMetal);
    grip.position.set(0, -0.06, 0.06);
    grip.rotation.x = 0.25;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 10), redMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.05, -0.07);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 10), brass);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.05, -0.22);
    g.add(grip, barrel, bore);
  } else if (kind === 'taser') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.56, 10), new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.5, metalness: 0.6 }));
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.08, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x68baff, emissive: 0x2c86eb, emissiveIntensity: 1.4 })
    );
    tip.position.y = 0.29;
    g.rotation.z = 0.3;
    g.add(shaft, tip);
  } else if (kind === 'flashbulb') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.11), new THREE.MeshStandardMaterial({ color: 0x282729, metalness: 0.6, roughness: 0.35 }));
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 12), steel);
    lens.rotation.x = Math.PI / 2;
    lens.position.z = -0.07;
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.025, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0x8f7438, emissiveIntensity: 0.9 }));
    dish.rotation.x = Math.PI / 2;
    dish.position.set(0.08, 0.13, -0.03);
    g.add(body, lens, dish);
  } else if (kind === 'bat') {
    const bat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.022, 0.88, 10),
      new THREE.MeshStandardMaterial({ color: 0x8d633d, roughness: 0.62, metalness: 0.05 })
    );
    const tape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.024, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.95 })
    );
    tape.position.y = -0.3;
    g.rotation.z = -0.55;
    g.add(bat, tape);
  }

  // Lay escape items, weapons & batteries FLAT on the floor so players have to sweep with their flashlight!
  if (kind === 'gate_key') {
    g.rotation.set(-Math.PI / 2, 0, 0.48);
  } else if (kind === 'power_fuse') {
    g.rotation.set(0, 0.35, Math.PI / 2);
  } else if (kind === 'bolt_cutters') {
    g.rotation.set(-Math.PI / 2, 0, -0.62);
  } else if (kind === 'crowbar') {
    g.rotation.set(-Math.PI / 2, 0, 0.92);
  } else if (kind === 'bat') {
    g.rotation.set(-Math.PI / 2, 0, 0.38);
  } else if (kind === 'taser') {
    g.rotation.set(-Math.PI / 2, 0, -0.42);
  } else if (kind === 'flare_gun') {
    g.rotation.set(0, 0.85, Math.PI / 2);
  } else if (kind === 'flashbulb') {
    g.rotation.set(0, 0.65, 0);
  } else if (kind === 'battery') {
    g.rotation.set(0, 0.4, Math.PI / 2);
  }

  // Faint floor glint so escape items & weapons stay genuinely hidden until swept with the flashlight
  const ringColor = kind === 'battery' ? 0xc79e54 : kind === 'flare_gun' || kind === 'taser' || kind === 'flashbulb' || kind === 'bat' ? 0x628eb5 : 0xd4a456;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.11, 0.145, 16),
    new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  const wrap = new THREE.Group();
  wrap.add(g, ring);

  return wrap;
}

/**
 * First-person camera viewmodel: detailed flashlight + active weapon holder.
 */
export function buildViewmodel(): {
  root: THREE.Group;
  flashlight: THREE.Group;
  weaponMount: THREE.Group;
  weaponMeshes: Record<WeaponKind, THREE.Group>;
} {
  const root = new THREE.Group();

  // Studio-grade tactical anodized aluminum flashlight viewmodel
  const flashlight = new THREE.Group();
  flashlight.position.set(0.32, -0.255, -0.44);
  flashlight.rotation.set(0.05, 0.09, -0.05);

  const anodizedMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d24,
    metalness: 0.86,
    roughness: 0.28,
  });
  const knurlMat = new THREE.MeshStandardMaterial({
    color: 0x101115,
    metalness: 0.22,
    roughness: 0.86,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xbec5d0,
    metalness: 0.96,
    roughness: 0.14,
  });

  // LatheGeometry stepped barrel silhouette
  const bodyPts = [
    new THREE.Vector2(0.022, -0.14),
    new THREE.Vector2(0.026, -0.12),
    new THREE.Vector2(0.024, 0.06),
    new THREE.Vector2(0.028, 0.08),
    new THREE.Vector2(0.036, 0.115),
    new THREE.Vector2(0.044, 0.145),
    new THREE.Vector2(0.044, 0.185),
    new THREE.Vector2(0.039, 0.188),
  ];
  const latheBody = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 24), anodizedMat);
  latheBody.rotation.x = -Math.PI / 2;
  flashlight.add(latheBody);

  // Rubberized grip rings
  for (let i = 0; i < 4; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.0255, 0.0028, 8, 22), knurlMat);
    band.position.z = 0.075 - i * 0.024;
    flashlight.add(band);
  }

  // Machined heat-sink cooling fins near head neck
  for (let f = 0; f < 4; f++) {
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.032 + f * 0.0022, 0.032 + f * 0.0022, 0.006, 22), anodizedMat);
    fin.rotation.x = Math.PI / 2;
    fin.position.z = -0.095 - f * 0.013;
    flashlight.add(fin);
  }

  // Crenellated strike-bezel crown notches
  const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(0.0425, 0.0042, 8, 24), chromeMat);
  bezelRing.position.z = -0.186;
  flashlight.add(bezelRing);
  for (let n = 0; n < 6; n++) {
    const a = (n / 6) * Math.PI * 2;
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, 0.01), chromeMat);
    notch.position.set(Math.cos(a) * 0.042, Math.sin(a) * 0.042, -0.191);
    notch.rotation.z = a + Math.PI / 2;
    flashlight.add(notch);
  }

  // Concave metallic reflector dish + glowing warm bulb + recessed glass lens
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.037, 0.011, 0.042, 22, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xe6eaf0, metalness: 0.98, roughness: 0.08, side: THREE.BackSide })
  );
  dish.rotation.x = Math.PI / 2;
  dish.position.z = -0.165;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.01, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff5d1 })
  );
  bulb.position.z = -0.155;
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.0375, 22),
    new THREE.MeshStandardMaterial({ color: 0xfff7e0, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.15 })
  );
  lens.position.z = -0.184;
  lens.rotation.y = Math.PI;
  flashlight.add(dish, bulb, lens);

  // Side thumb power switch + metallic pocket clip
  const swCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12), chromeMat);
  swCollar.position.set(0, 0.029, -0.068);
  const swBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.009, 12), new THREE.MeshStandardMaterial({ color: 0x8f2024, roughness: 0.55 }));
  swBtn.position.set(0, 0.032, -0.068);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.004, 0.095), chromeMat);
  clip.position.set(0.027, 0.008, 0.045);
  flashlight.add(swCollar, swBtn, clip);

  // Tailcap lanyard ring
  const lanyardRing = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0022, 6, 14), chromeMat);
  lanyardRing.position.set(0, -0.014, 0.148);
  flashlight.add(lanyardRing);

  // Grounded gloved hand wrapping naturally around grip rings + dark coat cuff
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1b1919, roughness: 0.84, metalness: 0.06 });
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.045, 6, 12), gloveMat);
  palm.position.set(0.026, -0.024, 0.015);
  palm.rotation.set(Math.PI / 2 - 0.18, 0, -0.22);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.048, 6, 10), gloveMat);
  thumb.position.set(0.006, 0.024, -0.034);
  thumb.rotation.x = Math.PI / 2 - 0.12;
  for (let fi = 0; fi < 3; fi++) {
    const fingerWrap = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.009, 6, 12, Math.PI * 1.15), gloveMat);
    fingerWrap.position.set(-0.004, -0.004, 0.028 - fi * 0.022);
    fingerWrap.rotation.z = Math.PI * 0.55;
    flashlight.add(fingerWrap);
  }
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.058, 0.24, 14),
    new THREE.MeshStandardMaterial({ color: 0x202229, roughness: 0.92 })
  );
  sleeve.rotation.x = Math.PI / 2 + 0.14;
  sleeve.position.set(0.042, -0.055, 0.175);
  flashlight.add(palm, thumb, sleeve);
  root.add(flashlight);

  // Left-hand weapon mount
  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.34, -0.32, -0.5);
  root.add(weaponMount);

  const weaponMeshes: Record<WeaponKind, THREE.Group> = {
    flare_gun: buildPickupModel('flare_gun'),
    taser: buildPickupModel('taser'),
    flashbulb: buildPickupModel('flashbulb'),
    bat: buildPickupModel('bat'),
  };
  (Object.keys(weaponMeshes) as WeaponKind[]).forEach((k) => {
    const m = weaponMeshes[k];
    // Remove ground ring from viewmodel
    const last = m.children[m.children.length - 1];
    if (last instanceof THREE.Mesh && last.geometry instanceof THREE.RingGeometry) {
      m.remove(last);
    }
    m.visible = false;
    m.scale.setScalar(k === 'bat' ? 0.65 : 0.9);
    weaponMount.add(m);
  });

  return { root, flashlight, weaponMount, weaponMeshes };
}

/**
 * Architectural mansion props (chandeliers, tables, bookshelves, windows, sconces, etc.)
 */
export function buildPropModel(def: PropDef, textures: TexturePack): {
  group: THREE.Group;
  flickerFlame?: THREE.Mesh;
  pendulum?: THREE.Object3D;
  minuteHand?: THREE.Object3D;
  hourHand?: THREE.Object3D;
} {
  const g = new THREE.Group();
  g.position.set(def.x, def.floor * FLOOR_HEIGHT, def.z);
  g.rotation.y = def.rotY;

  const oakMat = new THREE.MeshStandardMaterial({
    map: textures.darkOakAlbedo,
    bumpMap: textures.darkOakBump,
    bumpScale: 0.03,
    color: 0xffffff,
    roughness: 0.72,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x202124, metalness: 0.85, roughness: 0.38 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xba9449, metalness: 0.88, roughness: 0.25 });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.veinedMarbleAlbedo,
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.06,
  });

  const makeFlameHalo = (x: number, y: number, z: number, scale = 0.72) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.flameGlowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.7,
      })
    );
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    return sp;
  };

  if (def.kind === 'chandelier') {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.35, 8), ironMat);
    chain.position.y = WALL_HEIGHT - 0.68;
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 12), brassMat);
    canopy.position.y = WALL_HEIGHT - 0.07;
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), brassMat);
    hub.position.y = WALL_HEIGHT - 1.32;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 10), brassMat);
    finial.rotation.x = Math.PI;
    finial.position.y = WALL_HEIGHT - 1.56;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.036, 10, 26), ironMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = WALL_HEIGHT - 1.25;
    g.add(chain, canopy, hub, finial, ring);
    let flickerFlame: THREE.Mesh | undefined;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cx = Math.cos(a) * 0.86;
      const cz = Math.sin(a) * 0.86;
      // Curved wrought-iron scrollwork arm
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, WALL_HEIGHT - 1.36, 0),
        new THREE.Vector3(cx * 0.55, WALL_HEIGHT - 1.48, cz * 0.55),
        new THREE.Vector3(cx, WALL_HEIGHT - 1.25, cz),
      ]);
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 10, 0.016, 6, false), ironMat);
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.04, 0.03, 10), brassMat);
      saucer.position.set(cx, WALL_HEIGHT - 1.21, cz);
      const candle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.044, 0.22, 8),
        new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.58 })
      );
      candle.position.set(cx, WALL_HEIGHT - 1.09, cz);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.032, 0.13, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd27a })
      );
      flame.position.set(cx, WALL_HEIGHT - 0.92, cz);
      const halo = makeFlameHalo(cx, WALL_HEIGHT - 0.92, cz, 0.58);
      if (i === 0) flickerFlame = flame;
      g.add(arm, saucer, candle, flame, halo);
    }
    return { group: g, flickerFlame };
  }

  if (def.kind === 'runner_ns') {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 70),
      new THREE.MeshStandardMaterial({ map: textures.carpetAlbedo, color: 0xffffff, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.032;
    g.add(m);
    return { group: g };
  }

  if (def.kind === 'runner_ew') {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 2.2),
      new THREE.MeshStandardMaterial({ map: textures.carpetAlbedo, color: 0xffffff, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.024;
    g.add(m);
    return { group: g };
  }

  if (def.kind === 'table_dining') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.11, 1.42), oakMat);
    top.position.y = 0.85;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.14, 1.15), oakMat);
    apron.position.y = 0.74;
    g.add(top, apron);
    // Turned LatheGeometry legs
    const legPts = [
      new THREE.Vector2(0.055, 0),
      new THREE.Vector2(0.04, 0.16),
      new THREE.Vector2(0.072, 0.34),
      new THREE.Vector2(0.042, 0.56),
      new THREE.Vector2(0.068, 0.76),
    ];
    const legGeo = new THREE.LatheGeometry(legPts, 10);
    for (const lx of [-1.98, 1.98]) {
      for (const lz of [-0.52, 0.52]) {
        const leg = new THREE.Mesh(legGeo, oakMat);
        leg.position.set(lx, 0, lz);
        g.add(leg);
      }
    }
    // Silver candelabra + plates
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.12, 0.44, 10), brassMat);
    stem.position.y = 1.12;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.12, 6), new THREE.MeshBasicMaterial({ color: 0xffc65e }));
    flame.position.y = 1.4;
    const halo = makeFlameHalo(0, 1.4, 0, 0.65);
    g.add(stem, flame, halo);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.25, metalness: 0.08 });
    for (const cx of [-1.4, 0, 1.4]) {
      for (const side of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.02, 12), plateMat);
        plate.position.set(cx, 0.915, side * 0.42);
        g.add(plate);
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.48), oakMat);
        seat.position.set(cx, 0.48, side * 0.98);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.92, 0.06), oakMat);
        back.position.set(cx, 0.94, side * 1.2);
        g.add(seat, back);
      }
    }
    return { group: g, flickerFlame: flame };
  }

  if (def.kind === 'statue') {
    const marbleWhite = new THREE.MeshStandardMaterial({ color: 0xbab3a8, roughness: 0.32, metalness: 0.08 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 1.48), stoneMat);
    base.position.y = 0.11;
    const baseMold = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 1.28), stoneMat);
    baseMold.position.y = 0.29;
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.92, 18), stoneMat);
    plinth.position.y = 0.82;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 1.36), stoneMat);
    cap.position.y = 1.36;
    const torsoPts = [
      new THREE.Vector2(0.14, 0),
      new THREE.Vector2(0.46, 0.18),
      new THREE.Vector2(0.49, 0.65),
      new THREE.Vector2(0.28, 0.98),
      new THREE.Vector2(0.14, 1.05),
    ];
    const bustBody = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 20), marbleWhite);
    bustBody.position.y = 1.44;
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.065, 8, 18), marbleWhite);
    sash.position.set(0, 1.98, 0);
    sash.rotation.set(0.45, 0.3, 0.62);
    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.46, 8, 14), marbleWhite);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.y = 2.08;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.125, 0.2, 12), marbleWhite);
    neck.position.y = 2.3;
    const bustHead = new THREE.Mesh(new THREE.SphereGeometry(0.225, 22, 18), marbleWhite);
    bustHead.scale.set(0.86, 1.12, 0.96);
    bustHead.position.y = 2.55;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 5), marbleWhite);
    nose.position.set(0, 2.53, -0.22);
    nose.rotation.x = -0.35;
    g.add(base, baseMold, plinth, cap, bustBody, sash, shoulders, neck, bustHead, nose);
    return { group: g };
  }

  if (def.kind === 'bookshelf') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.54, 3.16, 0.56), oakMat);
    frame.position.y = 1.58;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.16, 0.74), oakMat);
    crown.position.y = 3.22;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.08, 0.66), oakMat);
    cornice.position.y = 3.12;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.2, 0.68), oakMat);
    base.position.y = 0.1;
    // Side carved pilasters
    for (const px of [-1.22, 1.22]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.04, 0.12), oakMat);
      pil.position.set(px, 1.62, -0.26);
      g.add(pil);
    }
    g.add(frame, crown, cornice, base);
    const bookColors = [0x4f1d1f, 0x1c2f42, 0x263b26, 0x624a28, 0x3a283d, 0x5c3624];
    for (let row = 0; row < 4; row++) {
      const shelfY = 0.52 + row * 0.65;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.06, 0.56), oakMat);
      shelf.position.set(0, shelfY, -0.04);
      g.add(shelf);
      for (let b = 0; b < 9; b++) {
        const h = 0.34 + ((row * 3 + b * 7) % 10) * 0.017;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.175, h, 0.36),
          new THREE.MeshStandardMaterial({ color: bookColors[(row * 7 + b) % bookColors.length], roughness: 0.78 })
        );
        book.position.set(-0.98 + b * 0.245, shelfY + 0.03 + h * 0.5, -0.14);
        if (b === 4 && row % 2 === 0) book.rotation.z = 0.16;
        // Gold spine band
        if ((row + b) % 2 === 0) {
          const band = new THREE.Mesh(new THREE.BoxGeometry(0.178, 0.025, 0.02), brassMat);
          band.position.set(book.position.x, book.position.y + 0.08, -0.325);
          band.rotation.z = book.rotation.z;
          g.add(band);
        }
        g.add(book);
      }
    }
    return { group: g };
  }

  if (def.kind === 'fireplace') {
    const stoneTrim = new THREE.MeshStandardMaterial({ color: 0x5a5652, roughness: 0.76, metalness: 0.06 });
    const surround = new THREE.Mesh(new THREE.BoxGeometry(2.68, 2.26, 0.66), stoneMat);
    surround.position.y = 1.13;
    const hearth = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.38, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x100806, roughness: 0.96 })
    );
    hearth.position.set(0, 0.72, -0.02);
    // Stepped classical pilasters flanking firebox
    for (const px of [-1.04, 1.04]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.1, 0.18), stoneTrim);
      col.position.set(px, 1.08, -0.34);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.24), stoneTrim);
      cap.position.set(px, 2.14, -0.36);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.24), stoneTrim);
      plinth.position.set(px, 0.18, -0.36);
      g.add(col, cap, plinth);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.3, 0.2), stoneTrim);
    lintel.position.set(0, 1.56, -0.33);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.18, 0.92), oakMat);
    shelf.position.set(0, 2.34, -0.08);
    // Dentil trim blocks beneath mantel shelf
    for (let d = -6; d <= 6; d++) {
      const dentil = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.1), oakMat);
      dentil.position.set(d * 0.21, 2.22, -0.44);
      g.add(dentil);
    }
    const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.12, 1.38), stoneTrim);
    baseSlab.position.set(0, 0.06, -0.42);
    // Wrought-iron fire grate bars
    for (let b = -2; b <= 2; b++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), ironMat);
      bar.position.set(b * 0.22, 0.26, -0.32);
      bar.rotation.x = 0.22;
      g.add(bar);
    }
    const grateRail = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 0.04), ironMat);
    grateRail.position.set(0, 0.28, -0.36);
    // Charred firewood logs + glowing ember bed
    const logMat = new THREE.MeshStandardMaterial({ color: 0x1c110a, roughness: 0.95 });
    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.92, 8), logMat);
    log1.rotation.z = Math.PI / 2 - 0.14;
    log1.position.set(0, 0.21, -0.14);
    const log2 = log1.clone();
    log2.rotation.z = Math.PI / 2 + 0.2;
    log2.position.set(0.05, 0.3, -0.1);
    const emberBed = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.08, 0.4),
      new THREE.MeshBasicMaterial({ color: 0x9e2a0c })
    );
    emberBed.position.set(0, 0.15, -0.16);
    // Brass fireplace poker stand beside right pilaster
    const toolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.05, 10), brassMat);
    toolBase.position.set(1.52, 0.14, -0.45);
    const toolPole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.85, 6), ironMat);
    toolPole.position.set(1.52, 0.56, -0.45);
    const toolTop = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), brassMat);
    toolTop.position.set(1.52, 1.0, -0.45);
    // Animated dual-layer fire tongue + warm glow halo
    const embers = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.68, 8),
      new THREE.MeshBasicMaterial({ color: 0xff7b26 })
    );
    embers.position.set(0, 0.48, -0.14);
    const coreFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.17, 0.42, 7),
      new THREE.MeshBasicMaterial({ color: 0xffd56a })
    );
    coreFlame.position.set(0, 0.4, -0.16);
    const halo = makeFlameHalo(0, 0.54, -0.28, 1.65);
    g.add(surround, hearth, lintel, shelf, baseSlab, grateRail, log1, log2, emberBed, toolBase, toolPole, toolTop, embers, coreFlame, halo);
    return { group: g, flickerFlame: embers };
  }

  if (def.kind === 'sofa') {
    const velvet = new THREE.MeshStandardMaterial({
      map: textures.velvetTuftAlbedo,
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.05,
    });
    const pillowMat = new THREE.MeshStandardMaterial({
      color: 0x7a5b2b,
      roughness: 0.78,
      metalness: 0.04,
    });
    const trimRail = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.09, 0.94), oakMat);
    trimRail.position.y = 0.2;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 0.88), velvet);
    base.position.y = 0.36;
    // Two plump separate seat cushions
    for (const cx of [-0.54, 0.54]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 0.72), velvet);
      cushion.position.set(cx, 0.55, -0.05);
      g.add(cushion);
    }
    // Tilted antique gold-brocade throw pillows tucked into rolled arms
    [-0.76, 0.76].forEach((px, idx) => {
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.14), pillowMat);
      pillow.position.set(px, 0.76, 0.04);
      pillow.rotation.set(-0.22, idx === 0 ? 0.34 : -0.34, idx === 0 ? 0.18 : -0.18);
      g.add(pillow);
    });
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.72, 0.24), velvet);
    back.position.set(0, 0.8, 0.33);
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.32, 14), velvet);
    crest.rotation.z = Math.PI / 2;
    crest.position.set(0, 1.14, 0.33);
    // Chesterfield diamond-tuft dimple buttons along backrest
    for (const bx of [-0.72, -0.24, 0.24, 0.72]) {
      for (const by of [0.76, 0.96]) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), brassMat);
        btn.position.set(bx, by, 0.21);
        g.add(btn);
      }
    }
    // Rolled arms + brass nailhead studs
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.94, 14), velvet);
    armL.rotation.x = Math.PI / 2;
    armL.position.set(-1.07, 0.66, 0);
    const armR = armL.clone();
    armR.position.x = 1.07;
    for (const ax of [-1.07, 1.07]) {
      const nail = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 16), brassMat);
      nail.position.set(ax, 0.66, -0.47);
      g.add(nail);
    }
    // Turned brass/oak legs
    for (const lx of [-0.96, 0.96]) {
      for (const lz of [-0.34, 0.34]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.028, 0.18, 10), brassMat);
        leg.position.set(lx, 0.09, lz);
        g.add(leg);
      }
    }
    g.add(trimRail, base, back, crest, armL, armR);
    return { group: g };
  }

  if (def.kind === 'clock') {
    const darkWalnut = new THREE.MeshStandardMaterial({
      map: textures.darkOakAlbedo,
      bumpMap: textures.darkOakBump,
      bumpScale: 0.035,
      color: 0x7c5a3e,
      roughness: 0.56,
      metalness: 0.08,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b0c,
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      metalness: 0.2,
    });
    // Turned bun feet + stepped molded plinth base
    for (const fx of [-0.36, 0.36]) {
      for (const fz of [-0.2, 0.2]) {
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), darkWalnut);
        foot.scale.set(1.1, 0.65, 1.1);
        foot.position.set(fx, 0.044, fz);
        g.add(foot);
      }
    }
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.6), darkWalnut);
    plinth.position.y = 0.14;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.38, 0.54), darkWalnut);
    base.position.y = 0.39;
    const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.07, 0.58), oakMat);
    baseTrim.position.y = 0.6;
    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.48, 0.42), darkWalnut);
    waist.position.y = 1.36;
    // Recessed mahogany waist door + brass lock knob + dark backing cavity
    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 1.12, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x080605 })
    );
    cavity.position.set(0, 1.36, -0.2);
    const doorFrameT = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.06), oakMat);
    doorFrameT.position.set(0, 1.94, -0.22);
    const doorFrameB = doorFrameT.clone();
    doorFrameB.position.y = 0.78;
    const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.22, 0.06), oakMat);
    doorFrameL.position.set(-0.24, 1.36, -0.22);
    const doorFrameR = doorFrameL.clone();
    doorFrameR.position.x = 0.24;
    const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), brassMat);
    doorKnob.position.set(-0.22, 1.36, -0.26);

    // Two hanging brass cylindrical counterweights on thin chains inside waist
    [-0.1, 0.1].forEach((wx, idx) => {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.72 + idx * 0.16, 4), brassMat);
      chain.position.set(wx, 1.56 - idx * 0.08, -0.215);
      const wt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.2, 10), brassMat);
      wt.position.set(wx, 1.16 - idx * 0.16, -0.215);
      g.add(chain, wt);
    });

    // Swinging ornate brass lyre pendulum pivoted from top anchor
    const pendulumPivot = new THREE.Group();
    pendulumPivot.position.set(0, 1.88, -0.232);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.78, 6), brassMat);
    rod.position.y = -0.39;
    const lyreL = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 5), brassMat);
    lyreL.position.set(-0.032, -0.68, 0);
    lyreL.rotation.z = -0.14;
    const lyreR = lyreL.clone();
    lyreR.position.x = 0.032;
    lyreR.rotation.z = 0.14;
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.034, 18), brassMat);
    bob.rotation.x = Math.PI / 2;
    bob.position.y = -0.82;
    pendulumPivot.add(rod, lyreL, lyreR, bob);

    const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.12), glassMat);
    glassPane.position.set(0, 1.36, -0.248);
    glassPane.rotation.y = Math.PI;

    // Hood housing + Corinthian fluted brass side pillars
    const hoodBase = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.09, 0.52), oakMat);
    hoodBase.position.y = 2.12;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.88, 0.5), darkWalnut);
    hood.position.y = 2.58;
    for (const px of [-0.39, 0.39]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.86, 10), brassMat);
      col.position.set(px, 2.58, -0.24);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.06, 10), brassMat);
      cap.position.set(px, 2.98, -0.24);
      const bot = cap.clone();
      bot.position.y = 2.18;
      g.add(col, cap, bot);
    }

    // Ornate swan-neck pediment crown + 3 gleaming brass flame finials
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.6), oakMat);
    crown.position.y = 3.06;
    const swanL = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 16, Math.PI * 0.72), darkWalnut);
    swanL.position.set(-0.24, 3.12, -0.02);
    swanL.rotation.z = Math.PI * 0.14;
    const swanR = swanL.clone();
    swanR.position.x = 0.24;
    swanR.rotation.y = Math.PI;
    [
      { x: 0, y: 3.36, s: 1.15 },
      { x: -0.44, y: 3.22, s: 0.78 },
      { x: 0.44, y: 3.22, s: 0.78 },
    ].forEach(({ x, y, s }) => {
      const urn = new THREE.Mesh(new THREE.SphereGeometry(0.042 * s, 10, 8), brassMat);
      urn.position.set(x, y, -0.02);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025 * s, 0.14 * s, 8), brassMat);
      tip.position.set(x, y + 0.09 * s, -0.02);
      g.add(urn, tip);
    });

    // Arched moonphase clock dial + bezel + animated moving hands!
    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.265, 28),
      new THREE.MeshStandardMaterial({
        map: textures.clockDialTex,
        color: 0xffffff,
        emissive: 0x3b2c1a,
        emissiveIntensity: 0.35,
        roughness: 0.28,
      })
    );
    dial.position.set(0, 2.54, -0.258);
    dial.rotation.y = Math.PI;
    const moonArch = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 18, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x1e2c45, emissive: 0x121e33, emissiveIntensity: 0.5, roughness: 0.35 })
    );
    moonArch.position.set(0, 2.75, -0.257);
    moonArch.rotation.y = Math.PI;
    const moonOrb = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 14),
      new THREE.MeshBasicMaterial({ color: 0xf4dca2 })
    );
    moonOrb.position.set(0.04, 2.81, -0.261);
    moonOrb.rotation.y = Math.PI;
    const dialBezel = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.022, 8, 26), brassMat);
    dialBezel.position.set(0, 2.54, -0.264);

    // Moving hands anchored cleanly at dial center
    const handMat = new THREE.MeshBasicMaterial({ color: 0x0b0a0a });
    const hourHand = new THREE.Group();
    hourHand.position.set(0, 2.54, -0.268);
    const hMesh = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.13, 0.008), handMat);
    hMesh.position.y = 0.055;
    hourHand.add(hMesh);
    const minuteHand = new THREE.Group();
    minuteHand.position.set(0, 2.54, -0.273);
    const mMesh = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.008), handMat);
    mMesh.position.y = 0.088;
    minuteHand.add(mMesh);

    g.add(
      plinth, base, baseTrim, waist, cavity,
      doorFrameT, doorFrameB, doorFrameL, doorFrameR, doorKnob,
      pendulumPivot, glassPane, hoodBase, hood, crown, swanL, swanR,
      dial, moonArch, moonOrb, dialBezel, hourHand, minuteHand
    );
    return { group: g, pendulum: pendulumPivot, minuteHand, hourHand };
  }

  if (def.kind === 'desk' || def.kind === 'workbench') {
    const w = def.kind === 'workbench' ? 2.6 : 1.9;
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.9), oakMat);
    top.position.y = 0.82;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.8, 0.8), oakMat);
    p1.position.set(-w * 0.42, 0.4, 0);
    const p2 = p1.clone();
    p2.position.x = w * 0.42;
    g.add(top, p1, p2);
    return { group: g };
  }

  if (def.kind === 'kitchen_island') {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.92, 1.18), stoneMat);
    counter.position.y = 0.46;
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.1, 1.3), oakMat);
    top.position.y = 0.96;
    g.add(counter, top);
    return { group: g };
  }

  if (def.kind === 'piano') {
    const blackWood = new THREE.MeshStandardMaterial({ color: 0x0d0c0f, roughness: 0.16, metalness: 0.3 });
    const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xede6d8, roughness: 0.26 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.44, 1.38), blackWood);
    body.position.y = 0.92;
    // Open angled grand lid with brass prop stick
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 1.36), blackWood);
    lid.position.set(0.28, 1.48, 0.0);
    lid.rotation.z = 0.44;
    const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 6), brassMat);
    prop.position.set(0.65, 1.38, -0.35);
    prop.rotation.z = -0.18;
    // Keyboard bed + individual white & black keys
    const keyBed = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.09, 0.34), blackWood);
    keyBed.position.set(0, 0.78, -0.76);
    for (let k = 0; k < 14; k++) {
      const wKey = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.036, 0.24), ivoryMat);
      wKey.position.set(-0.58 + k * 0.09, 0.84, -0.77);
      g.add(wKey);
      if (k % 7 !== 2 && k % 7 !== 6 && k < 13) {
        const bKey = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.14), blackWood);
        bKey.position.set(-0.535 + k * 0.09, 0.865, -0.72);
        g.add(bKey);
      }
    }
    // Music stand with sheet paper
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.32, 0.03), blackWood);
    stand.position.set(0, 1.24, -0.45);
    stand.rotation.x = -0.22;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.26), ivoryMat);
    sheet.position.set(0, 1.25, -0.47);
    sheet.rotation.x = -0.22;
    sheet.rotation.y = Math.PI;
    // Brass foot pedals
    const lyre = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.08), blackWood);
    lyre.position.set(0, 0.36, -0.42);
    for (const px of [-0.09, 0, 0.09]) {
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.18), brassMat);
      pedal.position.set(px, 0.08, -0.48);
      g.add(pedal);
    }
    for (const lx of [-0.66, 0.66]) {
      for (const lz of [-0.52, 0.52]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.74, 10), blackWood);
        leg.position.set(lx, 0.37, lz);
        g.add(leg);
      }
    }
    g.add(body, lid, prop, keyBed, stand, sheet, lyre);
    return { group: g };
  }

  if (def.kind === 'window_north' || def.kind === 'window_west' || def.kind === 'window_east') {
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 2.75),
      new THREE.MeshBasicMaterial({ map: textures.windowGlassAlbedo, color: 0xffffff })
    );
    glass.position.set(0, 2.35, 0.08);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.9, 0.16), oakMat);
    frameL.position.set(-1.1, 2.35, 0.1);
    const frameR = frameL.clone();
    frameR.position.x = 1.1;
    const frameT = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.18, 0.18), oakMat);
    frameT.position.set(0, 3.74, 0.1);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.75, 0.12), oakMat);
    mullionV.position.set(0, 2.35, 0.11);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.12), oakMat);
    mullionH.position.set(0, 2.5, 0.11);
    g.add(glass, frameL, frameR, frameT, mullionV, mullionH);
    return { group: g };
  }

  if (def.kind === 'sconce') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.05), brassMat);
    plate.position.set(0, 2.25, 0.06);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.15, 0.07),
      new THREE.Vector3(0, 2.12, 0.19),
      new THREE.Vector3(0, 2.26, 0.27),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.018, 6, false), brassMat);
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.044, 0.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xe8ddc6, roughness: 0.6 })
    );
    candle.position.set(0, 2.36, 0.27);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.13, 6), new THREE.MeshBasicMaterial({ color: 0xffd06e }));
    flame.position.set(0, 2.52, 0.27);
    const halo = makeFlameHalo(0, 2.52, 0.27, 0.85);
    g.add(plate, arm, candle, flame, halo);
    return { group: g, flickerFlame: flame };
  }

  if (def.kind === 'painting') {
    const texIdx = Math.abs(def.id.charCodeAt(def.id.length - 1)) % textures.paintingTextures.length;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.72, 0.1), brassMat);
    frame.position.set(0, 2.1, 0.08);
    const canvas = new THREE.Mesh(
      new THREE.PlaneGeometry(1.22, 1.52),
      new THREE.MeshStandardMaterial({ map: textures.paintingTextures[texIdx], color: 0xffffff, roughness: 0.62 })
    );
    canvas.position.set(0, 2.1, 0.14);
    g.add(frame, canvas);
    return { group: g };
  }

  if (def.kind === 'blood_decal') {
    const bloodMat = new THREE.MeshStandardMaterial({
      color: 0x4a0508,
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), bloodMat);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(1.25, 0.82, 1);
    pool.position.y = 0.022;
    g.add(pool);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const r = 0.75 + (i % 3) * 0.28;
      const drop = new THREE.Mesh(new THREE.CircleGeometry(0.11 + (i % 2) * 0.08, 10), bloodMat);
      drop.rotation.x = -Math.PI / 2;
      drop.position.set(Math.cos(a) * r, 0.023, Math.sin(a) * r * 0.75);
      g.add(drop);
    }
    return { group: g };
  }

  if (def.kind === 'crib') {
    const oldWood = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.86 });
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.14, 0.82),
      new THREE.MeshStandardMaterial({ color: 0x8d8272, roughness: 0.95 })
    );
    mattress.position.y = 0.48;
    const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.9), oldWood);
    baseFrame.position.y = 0.39;
    g.add(mattress, baseFrame);
    // Corner posts + wooden vertical crib bars
    for (const px of [-0.72, 0.72]) {
      for (const pz of [-0.42, 0.42]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.15, 8), oldWood);
        post.position.set(px, 0.575, pz);
        g.add(post);
      }
    }
    for (const sideZ of [-0.42, 0.42]) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.055, 0.05), oldWood);
      topRail.position.set(0, 1.06, sideZ);
      g.add(topRail);
      for (let b = -5; b <= 5; b++) {
        const slat = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.64, 6), oldWood);
        slat.position.set(b * 0.125, 0.72, sideZ);
        g.add(slat);
      }
    }
    return { group: g };
  }

  return { group: g };
}

function createPlaqueTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1b130e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#c79e58';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ctx.strokeStyle = '#6f552b';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
  ctx.fillStyle = '#f2d391';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Suspended dark-oak and brass overhead directional signpost guiding players straight to the 2nd floor stairs.
 */
export function buildStairSignpost(
  x: number,
  y: number,
  z: number,
  text: string
): { group: THREE.Group; light: THREE.PointLight } {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb89248, metalness: 0.88, roughness: 0.28 });

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.58, 0.12), oakMat);
  g.add(board);

  const faceTex = createPlaqueTexture(text);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissive: 0x6b5024,
    emissiveMap: faceTex,
    emissiveIntensity: 0.65,
    roughness: 0.45,
  });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 0.48), faceMat);
  front.position.z = 0.065;
  const back = front.clone();
  back.position.z = -0.065;
  back.rotation.y = Math.PI;
  g.add(front, back);

  const rodGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.15, 6);
  for (const sx of [-1.05, 1.05]) {
    const rod = new THREE.Mesh(rodGeo, brassMat);
    rod.position.set(sx, 0.78, 0);
    g.add(rod);
  }

  const signGlow = new THREE.PointLight(0xffb866, 12, 12, 1.7);
  signGlow.position.set(0, -0.35, 0.55);
  g.add(signGlow);

  return { group: g, light: signGlow };
}

/**
 * Grand Victorian oak staircase connecting Floor 1 (y = 0) smoothly to Floor 2 (y = FLOOR_HEIGHT).
 * Includes warm coach-lantern newel posts, directional gilded plaques, and landing lights so
 * both staircases stand out immediately down the corridor.
 */
export function buildStaircaseModel(
  stair: StairDef,
  textures: TexturePack
): { group: THREE.Group; botLight: THREE.PointLight; topLight: THREE.PointLight } {
  const g = new THREE.Group();
  const oakMat = new THREE.MeshStandardMaterial({
    map: textures.darkOakAlbedo,
    bumpMap: textures.darkOakBump,
    bumpScale: 0.03,
    color: 0xffffff,
    roughness: 0.7,
  });
  const carpetMat = new THREE.MeshStandardMaterial({
    map: textures.carpetAlbedo,
    color: 0xffffff,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb89248, metalness: 0.88, roughness: 0.28 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffcf77 });

  const width = stair.maxX - stair.minX;
  const cx = (stair.minX + stair.maxX) * 0.5;
  const run = stair.bottomZ - stair.topZ;
  const steps = 20;
  const stepH = FLOOR_HEIGHT / steps;
  const stepD = run / steps;

  const treadGeo = new THREE.BoxGeometry(width - 0.04, stepH, stepD + 0.05);
  const runnerGeo = new THREE.BoxGeometry(width * 0.58, 0.02, stepD + 0.03);
  for (let i = 0; i < steps; i++) {
    const ty = (i + 1) * stepH;
    const tz = stair.bottomZ - (i + 0.5) * stepD;
    const tread = new THREE.Mesh(treadGeo, oakMat);
    tread.position.set(cx, ty - stepH * 0.5, tz);
    g.add(tread);

    const runner = new THREE.Mesh(runnerGeo, carpetMat);
    runner.position.set(cx, ty + 0.01, tz);
    g.add(runner);
  }

  // Sloped handrails + vertical brass balusters aligned flush on both sides (shared geometries!)
  const railLen = Math.hypot(run, FLOOR_HEIGHT);
  const railPitch = Math.atan2(FLOOR_HEIGHT, run);
  const railGeo = new THREE.CylinderGeometry(0.048, 0.048, railLen, 8);
  const balusterGeo = new THREE.CylinderGeometry(0.026, 0.03, 0.96, 6);
  for (const side of [-1, 1]) {
    const rx = cx + side * (width * 0.46);
    const rail = new THREE.Mesh(railGeo, oakMat);
    rail.position.set(rx, FLOOR_HEIGHT * 0.5 + 0.96, (stair.bottomZ + stair.topZ) * 0.5);
    rail.rotation.x = -(Math.PI / 2 - railPitch);
    g.add(rail);

    for (let b = 0; b <= 10; b++) {
      const t = b / 10;
      const post = new THREE.Mesh(balusterGeo, brassMat);
      post.position.set(rx, t * FLOOR_HEIGHT + 0.48, stair.bottomZ - t * run);
      g.add(post);
    }
  }

  // Oak newel posts topped with glowing brass coach lanterns at BOTH bottom (1F) and top (2F)
  const postGeo = new THREE.BoxGeometry(0.24, 1.24, 0.24);
  const capGeo = new THREE.BoxGeometry(0.28, 0.08, 0.28);
  const lanternGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const finialGeo = new THREE.ConeGeometry(0.15, 0.16, 4);
  for (const end of [
    { z: stair.bottomZ + 0.08, y: 0 },
    { z: stair.topZ - 0.08, y: FLOOR_HEIGHT },
  ]) {
    for (const side of [-1, 1]) {
      const nx = cx + side * (width * 0.45);
      const post = new THREE.Mesh(postGeo, oakMat);
      post.position.set(nx, end.y + 0.62, end.z);
      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(nx, end.y + 1.28, end.z);
      const lantern = new THREE.Mesh(lanternGeo, flameMat);
      lantern.position.set(nx, end.y + 1.44, end.z);
      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(nx, end.y + 1.6, end.z);
      finial.rotation.y = Math.PI / 4;
      g.add(post, cap, lantern, finial);
    }
  }

  // Framed oak archway headers with gilded plaques: "↑  2ND FLOOR" (1F) and "↓  1ST FLOOR" (2F)
  const upTex = createPlaqueTexture('↑  2ND FLOOR');
  const upMat = new THREE.MeshStandardMaterial({
    map: upTex,
    emissive: 0x705323,
    emissiveMap: upTex,
    emissiveIntensity: 0.72,
    roughness: 0.42,
  });
  const downTex = createPlaqueTexture('↓  1ST FLOOR');
  const downMat = new THREE.MeshStandardMaterial({
    map: downTex,
    emissive: 0x705323,
    emissiveMap: downTex,
    emissiveIntensity: 0.72,
    roughness: 0.42,
  });

  const frameGeo = new THREE.BoxGeometry(width - 0.1, 0.56, 0.14);
  const faceGeo = new THREE.PlaneGeometry(width - 0.34, 0.44);
  const upFrame = new THREE.Mesh(frameGeo, oakMat);
  upFrame.position.set(cx, 3.62, stair.bottomZ + 0.08);
  const upFace = new THREE.Mesh(faceGeo, upMat);
  upFace.position.set(cx, 3.62, stair.bottomZ + 0.16);
  g.add(upFrame, upFace);

  const downFrame = new THREE.Mesh(frameGeo, oakMat);
  downFrame.position.set(cx, FLOOR_HEIGHT + 3.62, stair.topZ - 0.08);
  const downFace = new THREE.Mesh(faceGeo, downMat);
  downFace.position.set(cx, FLOOR_HEIGHT + 3.62, stair.topZ - 0.16);
  downFace.rotation.y = Math.PI;
  g.add(downFrame, downFace);

  // Two floor-scoped warm lights (toggled by player floor in GameEngine so only active floor evaluates them!)
  const botLight = new THREE.PointLight(0xffb45c, 18, 17, 1.5);
  botLight.position.set(cx, 2.75, stair.bottomZ + 0.5);
  const topLight = new THREE.PointLight(0xffb45c, 17, 16, 1.5);
  topLight.position.set(cx, FLOOR_HEIGHT + 2.75, stair.topZ - 0.5);
  g.add(botLight, topLight);

  return { group: g, botLight, topLight };
}

/**
 * Towering moonlit Gothic exterior scene revealed when escaping Blackwood Manor:
 * stone manor façade with glowing upper windows, winding cobblestone path,
 * swaying gnarled pine & deadwood trees flanking both sides, wrought-iron gate,
 * flickering lanterns, misty ground, and a glowing full moon.
 */
export function buildEscapeGrounds(
  totalW: number,
  totalD: number,
  exitX: number,
  exitZ: number,
  textures: TexturePack
): {
  group: THREE.Group;
  swayTrees: THREE.Object3D[];
  lanternFlames: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const swayTrees: THREE.Object3D[] = [];
  const lanternFlames: THREE.Mesh[] = [];

  // Misty dark moonlit forest ground stretching far past the path
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 110),
    new THREE.MeshStandardMaterial({ color: 0x0d1318, roughness: 0.98 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(exitX, -0.05, exitZ + 44);
  group.add(ground);

  // Towering dark Gothic manor exterior South façade + pitched slate roof
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.veinedMarbleAlbedo,
    color: 0x4b4a54,
    roughness: 0.84,
  });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.72 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x141518, metalness: 0.82, roughness: 0.36 });
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffb357 });
  const moonWinMat = new THREE.MeshBasicMaterial({ color: 0x8bb4e6 });

  const facadeH = FLOOR_HEIGHT * 2 + 1.8;
  // Left & right flanking wings around the central open doorway cutout (cols 10..11 = 6m wide)
  const wingW = (totalW - 6.0) * 0.5;
  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(wingW, facadeH, 1.2), stoneMat);
  leftWing.position.set(wingW * 0.5, facadeH * 0.5, totalD + 0.55);
  const rightWing = leftWing.clone();
  rightWing.position.x = totalW - wingW * 0.5;
  const upperCenter = new THREE.Mesh(new THREE.BoxGeometry(6.4, facadeH - 3.9, 1.2), stoneMat);
  upperCenter.position.set(exitX, 3.9 + (facadeH - 3.9) * 0.5, totalD + 0.55);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(totalW + 4, 3.2, 6.0), slateMat);
  roof.position.set(exitX, facadeH + 1.3, totalD - 1.2);
  group.add(leftWing, rightWing, upperCenter, roof);

  // Stone entry portico columns & steps framing the doorway
  for (const sx of [-3.4, 3.4]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.4, 12), stoneMat);
    col.position.set(exitX + sx, 2.2, totalD + 2.2);
    group.add(col);
  }
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.5, 3.2), stoneMat);
  porticoRoof.position.set(exitX, 4.5, totalD + 1.6);
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 1.9), stoneMat);
  step1.position.set(exitX, 0.02, totalD + 1.0);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.1, 2.8), stoneMat);
  step2.position.set(exitX, -0.02, totalD + 1.6);
  group.add(porticoRoof, step1, step2);

  // Eerie lit & moonlit exterior façade windows
  for (const wx of [-16, -9, 9, 16, 0]) {
    const isCenter = wx === 0;
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(isCenter ? 2.1 : 1.7, 2.7),
      wx === 9 || wx === -16 ? warmWinMat : moonWinMat
    );
    win.position.set(exitX + wx, FLOOR_HEIGHT + 2.35, totalD + 1.18);
    group.add(win);
  }

  // Winding cobblestone/gravel path leading straight from manor steps into the dark forest!
  const pathMat = new THREE.MeshStandardMaterial({
    map: textures.stoneFloorAlbedo,
    color: 0x7b8390,
    roughness: 0.9,
  });
  for (let i = 0; i < 18; i++) {
    const pz = exitZ + 2.4 + i * 2.55;
    const curveX = Math.sin(i * 0.28) * (i * 0.18);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(4.6 - i * 0.04, 0.08, 2.68),
      pathMat
    );
    slab.position.set(exitX + curveX, -0.02, pz);
    slab.rotation.y = Math.cos(i * 0.28) * 0.08;
    group.add(slab);

    // Subtle stone curb boulders edging the path
    if (i % 2 === 0) {
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.72), stoneMat);
        curb.position.set(exitX + curveX + side * (2.5 - i * 0.02), 0.05, pz);
        group.add(curb);
      }
    }
  }

  // Twin stone gate pillars with warm flickering wrought-iron lanterns framing the path
  // Low wrought-iron fence flanking the gate pillars (shared picket geometry)
  const picketGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.0, 6);
  const railGeo = new THREE.BoxGeometry(9.0, 0.1, 0.1);
  const pillarGeo = new THREE.BoxGeometry(1.15, 3.2, 1.15);
  const capGeo = new THREE.BoxGeometry(1.42, 0.26, 1.42);
  const lanternFrameGeo = new THREE.BoxGeometry(0.48, 0.62, 0.48);
  const flameGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc668 });
  for (const side of [-1, 1]) {
    const gx = exitX + side * 4.4;
    const gz = exitZ + 12.2;
    const pillar = new THREE.Mesh(pillarGeo, stoneMat);
    pillar.position.set(gx, 1.6, gz);
    const cap = new THREE.Mesh(capGeo, stoneMat);
    cap.position.set(gx, 3.28, gz);
    const lanternFrame = new THREE.Mesh(lanternFrameGeo, ironMat);
    lanternFrame.position.set(gx, 3.7, gz);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(gx, 3.68, gz);
    lanternFlames.push(flame);
    const lLight = new THREE.PointLight(0xffa94d, 26, 26, 1.5);
    lLight.position.set(gx, 3.8, gz);
    group.add(pillar, cap, lanternFrame, flame, lLight);

    for (let f = 1; f <= 8; f++) {
      const picket = new THREE.Mesh(picketGeo, ironMat);
      picket.position.set(gx + side * (1.2 + f * 0.95), 1.0, gz);
      group.add(picket);
    }
    const rail = new THREE.Mesh(railGeo, ironMat);
    rail.position.set(gx + side * 5.0, 1.75, gz);
    group.add(rail);
  }

  // Tall gnarled pine & bare Gothic trees lining BOTH sides of the path (shared geometries!)
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x261e1a, roughness: 0.94 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x162e24, roughness: 0.9 });
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.44, 1, 7);
  const limbGeo = new THREE.CylinderGeometry(0.05, 0.13, 1, 5);
  const coneGeos = [0, 1, 2, 3].map(
    (tier) => new THREE.ConeGeometry(2.8 - tier * 0.56, 3.2 - tier * 0.35, 7)
  );

  for (let i = 0; i < 34; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const tz = exitZ + 3.8 + row * 2.9 + (i % 3) * 0.5;
    const curveX = Math.sin(row * 0.25) * (row * 0.18);
    const tx = exitX + curveX + side * (7.0 + (i % 4) * 2.5 + (row % 2) * 1.6);

    const tree = new THREE.Group();
    tree.position.set(tx, -0.04, tz);
    const h = 7.5 + ((i * 19) % 5) * 1.45;
    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.scale.set(1, h, 1);
    trunk.position.y = h * 0.5;
    trunk.rotation.z = ((i % 5) - 2) * 0.025;
    tree.add(trunk);

    if (i % 3 === 0) {
      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2 + i;
        const limbLen = 2.1 + (b % 3) * 0.7;
        const limb = new THREE.Mesh(limbGeo, barkMat);
        limb.scale.set(1, limbLen, 1);
        limb.position.set(Math.cos(ang) * 0.75, h * (0.58 + b * 0.07), Math.sin(ang) * 0.75);
        limb.rotation.z = Math.cos(ang) * 0.85;
        limb.rotation.x = Math.sin(ang) * 0.85;
        tree.add(limb);
      }
    } else {
      for (let tier = 0; tier < 4; tier++) {
        const cone = new THREE.Mesh(coneGeos[tier], pineMat);
        cone.position.y = h * 0.36 + tier * 1.85;
        cone.rotation.y = tier * 0.5;
        tree.add(cone);
      }
    }

    swayTrees.push(tree);
    group.add(tree);
  }

  // Soft moonlit full moon disc & cool blue key fill illuminating the trees & path
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 24),
    new THREE.MeshBasicMaterial({ color: 0xdce8fa })
  );
  moon.position.set(exitX - 18, 22, totalD - 22);
  moon.lookAt(exitX, 2, exitZ + 28);
  group.add(moon);

  const moonLight = new THREE.DirectionalLight(0x9bc0f0, 3.2);
  moonLight.position.set(exitX - 14, 24, exitZ + 38);
  moonLight.target.position.set(exitX, 0, exitZ + 8);
  group.add(moonLight, moonLight.target);

  // Culled completely while indoors so GameEngine only renders exterior meshes & lights during escape!
  group.visible = false;

  return { group, swayTrees, lanternFlames };
}
