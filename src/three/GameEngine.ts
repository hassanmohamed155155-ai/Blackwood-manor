import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ESCAPE_ITEM_ORDER,
  EXIT_DOOR_POS,
  FLOOR_HEIGHT,
  GRID_COLS,
  GRID_ROWS,
  HIDING_SPOTS,
  INITIAL_PICKUPS,
  MANOR_DOORS,
  MANOR_GRID_F2,
  MANSION_PROPS,
  PLAYER_SPAWN,
  PLAYER_SPAWN_YAW,
  ROOMS,
  STAIRWELLS,
  TILE_SIZE,
  WALL_HEIGHT,
  WEAPON_CATALOG,
  getFloorGrid,
  getFloorSurface,
  getRoomIdAt,
  getRoomNameAt,
} from '../game/mansionLayout';
import { clamp, hasLineOfSight, resolveMovement } from '../game/collision';
import {
  alertJeffToNoise,
  applyStunToJeff,
  createInitialJeffState,
  stepJeffAI,
} from '../game/jeffAI';
import {
  BATTERY_MAX,
  STAMINA_MAX,
  addBatteryCharge,
  canUnlockExit,
  computeDangerLevel,
  doesWeaponHitJeff,
  isEscapeItem,
  isWeaponKind,
  updateBattery,
  updateStamina,
} from '../game/gameRules';
import type {
  EscapeItemKind,
  FloorIndex,
  GamePhase,
  HidingSpotDef,
  HudSnapshot,
  JeffState,
  PickupDef,
  PlayerNetState,
  WeaponKind,
} from '../game/types';
import { createTexturePack, type TexturePack } from './textures';
import {
  buildEscapeGrounds,
  buildExitDoorModel,
  buildHidingSpotModel,
  buildJeffModel,
  buildPickupModel,
  buildPropModel,
  buildRoomDoorModel,
  buildStairSignpost,
  buildStaircaseModel,
  buildSurvivorModel,
  buildViewmodel,
  updateSurvivorLabel,
  type ExitDoorRig,
  type HidingSpotRig,
  type JeffRig,
  type RoomDoorRig,
  type SurvivorRig,
} from './models';
import { HorrorAudio } from '../audio/HorrorAudio';
import { createDefaultSettings, type GraphicsSettings } from '../game/settings';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onNetPlayerUpdate?: (state: {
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
  }) => void;
  onNetPickup?: (pickupId: string) => void;
  onNetStun?: (weapon: WeaponKind, targetX: number, targetZ: number) => void;
  onNetNoise?: (floor: FloorIndex, level: number, scream: boolean, source?: 'voice' | 'action') => void;
  onNetDoorToggle?: (doorId: string, open: boolean) => void;
  onNetEscape?: () => void;
  onToggleMic?: () => void;
}

const PLAYER_RADIUS = 0.44;
const STAND_EYE_Y = 1.66;
const CROUCH_EYE_Y = 1.02;

// Zero-GC reusable scratch math objects
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _dummyMat = new THREE.Matrix4();

export class GameEngine {
  private mount: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures!: TexturePack;
  private audio = new HorrorAudio();

  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  // World rigs
  private jeffRig!: JeffRig;
  private exitDoorRig!: ExitDoorRig;
  private hidingRigs = new Map<string, HidingSpotRig>();
  private doorRigs = new Map<string, RoomDoorRig>();
  private openDoorIds = new Set<string>();
  private pickupMeshes = new Map<string, { def: PickupDef; group: THREE.Group; baseY: number }>();
  private survivorRigs = new Map<string, SurvivorRig>();
  private flickerLights: Array<{
    light: THREE.PointLight;
    baseIntensity: number;
    seed: number;
    floor: FloorIndex;
    priority: number;
  }> = [];
  private flickerFlames: Array<{ mesh: THREE.Mesh; baseScale: number; seed: number; floor: FloorIndex }> = [];
  private floorProps: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private floorHiding: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private floorDoors: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private pendulums: Array<{
    pivot: THREE.Object3D;
    minuteHand?: THREE.Object3D;
    hourHand?: THREE.Object3D;
    worldX: number;
    worldY: number;
    worldZ: number;
  }> = [];
  private escapeGroundsGroup!: THREE.Group;
  private escapeSwayTrees: THREE.Object3D[] = [];
  private escapeLanternFlames: THREE.Mesh[] = [];
  private readonly activeRemoteIds = new Set<string>();
  private lastCullFloor: FloorIndex = 0;
  private lastCullExterior = false;
  private lastCullBothFloors = false;
  private dustPoints!: THREE.Points;

  // Player lighting & viewmodel
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private moonDir!: THREE.DirectionalLight;
  private envTexture: THREE.Texture | null = null;
  private volumetricBeamMesh!: THREE.Mesh;
  private volumetricBeamMat!: THREE.ShaderMaterial;
  private jeffTitleLight!: THREE.PointLight;
  private scareLight!: THREE.PointLight;
  private flashStrobeLight!: THREE.PointLight;
  private viewmodel!: ReturnType<typeof buildViewmodel>;
  private settings: GraphicsSettings = createDefaultSettings();
  private lastLightAnchorX = -999;
  private lastLightAnchorZ = -999;
  private avgFrameMs = 16.6;
  private dynScaleMult = 1.0;
  private slowFrameAccum = 0;
  private nextCreakTime = 12;
  private nextWhisperTime = 20;
  private nextLightningTime = 22;
  private nextScrapeTime = 18;
  private nextKnockTime = 28;
  private nextChuckleTime = 14;
  private flashBuzzCooldown = 0;
  private jeffBeamFlickerTimer = 0;
  private jeffBeamCooldown = 0;
  private jeffHeadSnapTimer = 0;
  private jeffHeadSnapAngle = 0;
  private nextJeffBreathTime = 3.5;
  private nextJeffMpStepTime = 0;
  private lastJeffMode: string = 'patrol';
  private panicFovOffset = 0;
  private nextClockTickTime = 0;
  private clockTickFlip = false;
  private nextClockChimeTime = 30;
  private lightningTimer = 0;

  // Pooled particle buffer for weapon stun sparks
  private sparkPositions: Float32Array;
  private sparkVels: Float32Array;
  private sparkLives: Float32Array;
  private sparkGeo!: THREE.BufferGeometry;

  // Core simulation state
  private phase: GamePhase = 'title';
  private phaseTimer = 0;
  private elapsedSec = 0;
  private graceTimer = 10;

  private playerFloor: FloorIndex = 0;
  private playerX = PLAYER_SPAWN.x;
  private playerZ = PLAYER_SPAWN.z;
  private playerY = STAND_EYE_Y;
  private playerYaw = PLAYER_SPAWN_YAW;
  private playerPitch = 0;
  private walkBobPhase = 0;
  private lastPlayerStep = 0;

  private battery = BATTERY_MAX;
  private flashlightOn = true;
  private stamina = STAMINA_MAX;
  private staminaTrail = STAMINA_MAX;
  private isCrouching = false;
  private isSprinting = false;
  private actionNoise = 0;
  private actionScreamCooldown = 0;
  private hidingSpot: HidingSpotDef | null = null;
  private preHidePos = { x: PLAYER_SPAWN.x, z: PLAYER_SPAWN.z };

  private escapeItems: EscapeItemKind[] = [];
  private takenPickups = new Set<string>();
  private exitUnlocked = false;
  private exploredRooms = new Set<string>(['foyer']);

  private weapons: Array<{ kind: WeaponKind; charges: number }> = [];
  private activeWeaponIdx = -1;
  private weaponCooldown = 0;
  private weaponRecoil = 0;

  private jeff: JeffState = createInitialJeffState();
  private netJeffTarget: JeffState | null = null;
  private isMultiplayer = false;
  private roomCode: string | null = null;
  private localPlayerId: string | null = null;
  private remotePlayers: PlayerNetState[] = [];
  private netSendAccum = 0;

  // Stats & feedback
  private stunsLanded = 0;
  private batteriesUsed = 0;
  private timesHidden = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private statusMessage: string | null = null;
  private statusMessageTimer = 0;
  private lastHudPush = 0;
  private introPlayedSound = false;
  private flashIntensity = 0;

  // Input state
  private keys = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private pointerLocked = false;
  private isDragging = false;
  private activeLookPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private initialized = false;
  private resizeObserver: ResizeObserver;

  constructor(mount: HTMLElement, callbacks: EngineCallbacks) {
    this.mount = mount;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const isTouchCap = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !isTouchCap,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    // Cap DPR tightly on all devices so Retina/phones don't render 4x pixels per frame
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 0.9 : Math.min(window.devicePixelRatio, isTouchCap ? 1.0 : 1.15)
    );
    this.renderer.shadowMap.enabled = false;
    this.renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    mount.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030407);
    this.scene.fog = new THREE.FogExp2(0x030407, 0.058);

    // Defer RoomEnvironment IBL creation solely to Ultra preset — skipping IBL indoors
    // slashes per-pixel fragment shader cost AND deepens Victorian horror shadow contrast!
    this.scene.environment = null;

    this.camera = new THREE.PerspectiveCamera(
      66,
      (mount.clientWidth || window.innerWidth) / Math.max(1, mount.clientHeight || window.innerHeight),
      0.08,
      46
    );
    this.scene.add(this.camera);

    // Pre-allocate spark ring buffer (80 sparks)
    this.sparkPositions = new Float32Array(80 * 3);
    this.sparkVels = new Float32Array(80 * 3);
    this.sparkLives = new Float32Array(80);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(mount);
    document.body.dataset.state = 'loading';
  }

  /**
   * Builds textures, two-story manor geometry, actors, weapons, and pre-warms
   * WebGL shaders across yielded animation frames so the loading screen renders
   * real progress smoothly on every device.
   */
  async init(
    onProgress: (pct: number, label: string) => void,
    initialSettings: GraphicsSettings
  ): Promise<void> {
    if (this.initialized || this.disposed) return;

    const nextPaint = () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => window.setTimeout(resolve, 0));
      });

    this.settings = { ...initialSettings };
    onProgress(12, 'Preparing renderer & environment');
    await nextPaint();
    if (this.disposed) return;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    onProgress(28, 'Generating manor textures & surfaces');
    await nextPaint();
    if (this.disposed) return;
    this.textures = createTexturePack(maxAniso);

    onProgress(48, 'Raising walls, halls & grand staircases');
    await nextPaint();
    if (this.disposed) return;
    this.buildLighting();
    this.buildManorShell();

    onProgress(68, 'Furnishing rooms, hiding spots & grounds');
    await nextPaint();
    if (this.disposed) return;
    this.buildManorPropsAndGrounds();

    onProgress(84, 'Awakening Jeff the Killer');
    await nextPaint();
    if (this.disposed) return;
    this.buildActorsAndViewmodel();
    this.buildSparks();
    this.bindEvents();
    this.applyGraphicsSettings(initialSettings);

    onProgress(95, 'Compiling shaders');
    await nextPaint();
    if (this.disposed) return;
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Draw one hidden warm-up frame so textures & buffers are uploaded before revealing
    this.renderer.render(this.scene, this.camera);

    this.initialized = true;
    document.body.dataset.state = 'title';
    onProgress(100, 'Entering Blackwood Manor');
    this.pushHud(true);

    // Start loop (afterDraw paced on software WebGL)
    this.lastTime = performance.now();
    if (this.isSoftwareGl) {
      this.tick();
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private buildLighting(): void {
    // Deeper, scarier horror contrast; folds subtle close corner fill into HemisphereLight
    // so we eliminate an always-on camera PointLight shader loop from every pixel!
    const hemi = new THREE.HemisphereLight(0x2d4268, 0x100c09, 0.2);
    hemi.position.set(0, 14, 0);
    this.scene.add(hemi);

    // Moonlight directional key (enabled ONLY outdoors during escape — hidden indoors!)
    this.moonDir = new THREE.DirectionalLight(0x5c7eb4, 0.14);
    this.moonDir.position.set(16, 22, -10);
    this.moonDir.visible = false;
    this.scene.add(this.moonDir);

    // Player flashlight SpotLight attached to camera (dramatic focused beam!)
    this.flashlight = new THREE.SpotLight(0xfff1d2, 62, 34, Math.PI / 5.8, 0.52, 1.45);
    this.flashlight.position.set(0.22, -0.14, -0.12);
    this.flashlight.castShadow = false;
    this.camera.add(this.flashlight);

    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.04, -10);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Soft Fresnel + longitudinal-fade volumetric flashlight beam (low-poly smooth cone!)
    const beamLen = 9.5;
    const beamGeo = new THREE.ConeGeometry(2.3, beamLen, 14, 4, true);
    beamGeo.translate(0, -beamLen / 2, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.volumetricBeamMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffe9be) },
        uOpacity: { value: 0.13 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalV = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vec3 n = normalize(vNormalV);
          vec3 v = normalize(vViewPos);
          float fresnel = pow(abs(dot(n, v)), 2.4);
          // Cone uv.y = 1.0 at apex (lens), 0.0 at far rim
          float distFromLens = 1.0 - vUv.y;
          float fadeNear = smoothstep(0.0, 0.18, distFromLens);
          float fadeFar = pow(clamp(vUv.y, 0.0, 1.0), 1.9);
          float alpha = fresnel * fadeNear * fadeFar * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.volumetricBeamMesh = new THREE.Mesh(beamGeo, this.volumetricBeamMat);
    this.volumetricBeamMesh.position.set(0.24, -0.18, -0.32);
    this.volumetricBeamMesh.rotation.set(0.01, 0.04, 0);
    this.camera.add(this.volumetricBeamMesh);

    // Moody rim/key light dedicated to revealing Jeff's sculpted face on Title & Intro (visible=false during gameplay!)
    this.jeffTitleLight = new THREE.PointLight(0xd9e4f5, 0, 7.2, 1.9);
    this.jeffTitleLight.position.set(11 * TILE_SIZE + 0.52, 2.02, 20.92 * TILE_SIZE);
    this.jeffTitleLight.visible = false;
    this.scene.add(this.jeffTitleLight);

    // Dedicated jump-scare illumination light (visible=false outside jumpscare!)
    this.scareLight = new THREE.PointLight(0xffece6, 0, 8, 1.4);
    this.scareLight.visible = false;
    this.camera.add(this.scareLight);

    // Weapon flash / lightning strobe light (visible=false when idle!)
    this.flashStrobeLight = new THREE.PointLight(0xffd2a0, 0, 32, 1.2);
    this.flashStrobeLight.visible = false;
    this.camera.add(this.flashStrobeLight);

    // Strategic flickering room lights spanning BOTH Floor 1 and Floor 2
    const keyRooms = ['f1_foyer', 'f1_parlor', 'f1_atrium', 'f1_chapel', 'f2_overlook', 'f2_belfry'];
    ROOMS.forEach((r, idx) => {
      if (!r.lightPos || !keyRooms.includes(r.id)) return;
      const light = new THREE.PointLight(r.lightColor ?? 0xffb366, r.lightIntensity ?? 12, 22, 1.65);
      light.position.set(r.lightPos.x, r.floor * FLOOR_HEIGHT + 3.1, r.lightPos.z);
      this.scene.add(light);
      this.flickerLights.push({
        light,
        baseIntensity: r.lightIntensity ?? 12,
        seed: idx * 3.17,
        floor: r.floor,
        priority: r.id === 'f1_foyer' || r.id === 'f2_overlook' ? 1 : 3,
      });
    });
  }

  private buildManorShell(): void {
    const totalW = GRID_COLS * TILE_SIZE;
    const totalD = GRID_ROWS * TILE_SIZE;

    const floorMatWood = new THREE.MeshStandardMaterial({
      map: this.textures.woodFloorAlbedo,
      bumpMap: this.textures.woodFloorBump,
      roughnessMap: this.textures.woodRoughnessMap,
      bumpScale: 0.032,
      color: 0xffffff,
      roughness: 0.76,
      metalness: 0.08,
    });
    const baseFloor = new THREE.Mesh(new THREE.PlaneGeometry(totalW, totalD), floorMatWood);
    baseFloor.rotation.x = -Math.PI / 2;
    baseFloor.position.set(totalW / 2, 0, totalD / 2);
    baseFloor.receiveShadow = true;
    this.scene.add(baseFloor);

    // Floor 2 slab constructed per non-'S' tile so the twin grand stairwells open cleanly between floors!
    const f2TileCells: Array<{ c: number; r: number }> = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (MANOR_GRID_F2[r][c] !== 'S') {
          f2TileCells.push({ c, r });
        }
      }
    }
    const f2SlabGeo = new THREE.BoxGeometry(TILE_SIZE, 0.22, TILE_SIZE);
    const f2SlabMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodFloorAlbedo,
      color: 0xd8cfc2,
      roughness: 0.82,
      metalness: 0.05,
    });
    const f2SlabInst = new THREE.InstancedMesh(f2SlabGeo, f2SlabMat, f2TileCells.length);
    f2TileCells.forEach(({ c, r }, i) => {
      _dummyMat.makeTranslation((c + 0.5) * TILE_SIZE, FLOOR_HEIGHT - 0.11, (r + 0.5) * TILE_SIZE);
      f2SlabInst.setMatrixAt(i, _dummyMat);
    });
    f2SlabInst.instanceMatrix.needsUpdate = true;
    f2SlabInst.computeBoundingSphere();
    this.scene.add(f2SlabInst);

    // Room-specific floor overlays (marble, stone) on BOTH Floor 1 and Floor 2
    const marbleMat = new THREE.MeshStandardMaterial({
      map: this.textures.marbleFloorAlbedo,
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneFloorAlbedo,
      color: 0xffffff,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    for (const r of ROOMS) {
      if (r.floorType === 'wood' || r.floorType === 'carpet') continue;
      const rw = (r.maxCol - r.minCol + 1) * TILE_SIZE;
      const rd = (r.maxRow - r.minRow + 1) * TILE_SIZE;
      const mat = r.floorType === 'marble' ? marbleMat : stoneMat;
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), mat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(
        (r.minCol + r.maxCol + 1) * 0.5 * TILE_SIZE,
        r.floor * FLOOR_HEIGHT + 0.015,
        (r.minRow + r.maxRow + 1) * 0.5 * TILE_SIZE
      );
      patch.receiveShadow = true;
      this.scene.add(patch);
    }

    // Coffered ceiling topping Floor 2
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(totalW, totalD),
      new THREE.MeshStandardMaterial({
        map: this.textures.ceilingAlbedo,
        color: 0xffffff,
        roughness: 0.9,
      })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(totalW / 2, FLOOR_HEIGHT + WALL_HEIGHT, totalD / 2);
    this.scene.add(ceiling);

    // Instanced solid manor walls for BOTH floors in a single draw call!
    const wallCells: Array<{ f: FloorIndex; c: number; r: number }> = [];
    for (const f of [0, 1] as FloorIndex[]) {
      const grid = getFloorGrid(f);
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (grid[r][c] === '#') wallCells.push({ f, c, r });
        }
      }
    }
    const wallGeo = new THREE.BoxGeometry(TILE_SIZE, WALL_HEIGHT, TILE_SIZE);
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.wallpaperAlbedo,
      bumpMap: this.textures.wallpaperBump,
      bumpScale: 0.04,
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.04,
    });
    const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, wallCells.length);
    wallInst.receiveShadow = true;
    wallCells.forEach(({ f, c, r }, i) => {
      _dummyMat.makeTranslation(
        (c + 0.5) * TILE_SIZE,
        f * FLOOR_HEIGHT + WALL_HEIGHT / 2,
        (r + 0.5) * TILE_SIZE
      );
      wallInst.setMatrixAt(i, _dummyMat);
    });
    wallInst.instanceMatrix.needsUpdate = true;
    wallInst.computeBoundingSphere();
    this.scene.add(wallInst);

    // Single-draw-call architectural oak corner pilasters flanking doorways across both floors
    const pilasterCoords: Array<{ x: number; y: number; z: number }> = [];
    for (const f of [0, 1] as FloorIndex[]) {
      const grid = getFloorGrid(f);
      for (let r = 1; r < GRID_ROWS - 1; r++) {
        for (let c = 1; c < GRID_COLS - 1; c++) {
          if (grid[r][c] !== '#') continue;
          const nOpen = grid[r - 1][c] !== '#';
          const sOpen = grid[r + 1][c] !== '#';
          const wOpen = grid[r][c - 1] !== '#';
          const eOpen = grid[r][c + 1] !== '#';
          const openCount = Number(nOpen) + Number(sOpen) + Number(wOpen) + Number(eOpen);
          if (openCount >= 2) {
            const cx = (c + 0.5) * TILE_SIZE;
            const cz = (r + 0.5) * TILE_SIZE;
            const off = TILE_SIZE * 0.5 + 0.02;
            const cy = f * FLOOR_HEIGHT + WALL_HEIGHT / 2;
            if (nOpen && eOpen) pilasterCoords.push({ x: cx + off, y: cy, z: cz - off });
            if (nOpen && wOpen) pilasterCoords.push({ x: cx - off, y: cy, z: cz - off });
            if (sOpen && eOpen) pilasterCoords.push({ x: cx + off, y: cy, z: cz + off });
            if (sOpen && wOpen) pilasterCoords.push({ x: cx - off, y: cy, z: cz + off });
          }
        }
      }
    }
    if (pilasterCoords.length > 0) {
      const pilGeo = new THREE.BoxGeometry(0.18, WALL_HEIGHT, 0.18);
      const pilMat = new THREE.MeshStandardMaterial({
        map: this.textures.darkOakAlbedo,
        bumpMap: this.textures.darkOakBump,
        bumpScale: 0.02,
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.06,
      });
      const pilInst = new THREE.InstancedMesh(pilGeo, pilMat, pilasterCoords.length);
      pilasterCoords.forEach((pt, i) => {
        _dummyMat.makeTranslation(pt.x, pt.y, pt.z);
        pilInst.setMatrixAt(i, _dummyMat);
      });
      pilInst.instanceMatrix.needsUpdate = true;
      pilInst.computeBoundingSphere();
      this.scene.add(pilInst);
    }

    // Twin Grand Victorian Oak Staircases connecting Floor 1 <-> Floor 2
    STAIRWELLS.forEach((stair, idx) => {
      const st = buildStaircaseModel(stair, this.textures);
      this.scene.add(st.group);
      this.flickerLights.push({
        light: st.botLight,
        baseIntensity: 18,
        seed: 11 + idx * 5.3,
        floor: 0,
        priority: 0,
      });
      this.flickerLights.push({
        light: st.topLight,
        baseIntensity: 17,
        seed: 17 + idx * 5.7,
        floor: 1,
        priority: 0,
      });
    });

    // Overhead gilded signposts guiding players straight from the Grand Foyer & Upper Hall to both staircases
    const signF1 = buildStairSignpost(11 * TILE_SIZE, 3.45, 17.5 * TILE_SIZE, '←  STAIRS TO 2F  →');
    this.scene.add(signF1.group);
    this.flickerLights.push({ light: signF1.light, baseIntensity: 12, seed: 23, floor: 0, priority: 2 });

    const signF2 = buildStairSignpost(11 * TILE_SIZE, FLOOR_HEIGHT + 3.45, 12.5 * TILE_SIZE, '←  STAIRS TO 1F  →');
    this.scene.add(signF2.group);
    this.flickerLights.push({ light: signF2.light, baseIntensity: 12, seed: 29, floor: 1, priority: 2 });

    // Sort lights once by priority so staircases & main halls stay lit even on minimal/balanced budgets
    this.flickerLights.sort((a, b) => a.priority - b.priority);

    // Crimson crossway carpets visibly connecting the central halls straight into both staircases on 1F & 2F
    const crossCarpetMat = new THREE.MeshStandardMaterial({
      map: this.textures.carpetAlbedo,
      color: 0xffffff,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const crossF1 = new THREE.Mesh(new THREE.PlaneGeometry(23.6, 2.0), crossCarpetMat);
    crossF1.rotation.x = -Math.PI / 2;
    crossF1.position.set(11 * TILE_SIZE, 0.022, 17.5 * TILE_SIZE);
    const crossF2 = crossF1.clone();
    crossF2.position.set(11 * TILE_SIZE, FLOOR_HEIGHT + 0.022, 12.5 * TILE_SIZE);
    this.scene.add(crossF1, crossF2);
  }

  private buildManorPropsAndGrounds(): void {
    const totalW = GRID_COLS * TILE_SIZE;
    const totalD = GRID_ROWS * TILE_SIZE;

    // Moonlit Gothic exterior escape grounds (hidden while indoors to skip ~170 meshes & 3 lights!)
    const escapeGrounds = buildEscapeGrounds(
      totalW,
      totalD,
      EXIT_DOOR_POS.x,
      EXIT_DOOR_POS.z,
      this.textures
    );
    this.escapeGroundsGroup = escapeGrounds.group;
    this.escapeSwayTrees = escapeGrounds.swayTrees;
    this.escapeLanternFlames = escapeGrounds.lanternFlames;
    this.scene.add(escapeGrounds.group);

    // Architectural props grouped per floor so the inactive floor is completely culled while indoors!
    this.scene.add(this.floorProps[0], this.floorProps[1]);
    for (const p of MANSION_PROPS) {
      const built = buildPropModel(p, this.textures);
      this.floorProps[p.floor].add(built.group);
      if (built.flickerFlame) {
        this.flickerFlames.push({
          mesh: built.flickerFlame,
          baseScale: built.flickerFlame.scale.y,
          seed: Math.random() * 100,
          floor: p.floor,
        });
      }
      if (built.pendulum) {
        this.pendulums.push({
          pivot: built.pendulum,
          minuteHand: built.minuteHand,
          hourHand: built.hourHand,
          worldX: p.x,
          worldY: p.floor * FLOOR_HEIGHT + 1.8,
          worldZ: p.z,
        });
      }
    }

    // Grand Front Exit Double Doors
    this.exitDoorRig = buildExitDoorModel(EXIT_DOOR_POS.x, EXIT_DOOR_POS.z, this.textures);
    this.scene.add(this.exitDoorRig.root);

    // Interactive hinged double doors across both floors
    this.scene.add(this.floorDoors[0], this.floorDoors[1]);
    for (const door of MANOR_DOORS) {
      const rig = buildRoomDoorModel(door, this.textures);
      this.doorRigs.set(door.id, rig);
      this.floorDoors[door.floor].add(rig.root);
      if (door.defaultOpen) {
        this.openDoorIds.add(door.id);
        rig.targetOpen = true;
        rig.openProgress = 1;
        rig.leftPivot.rotation.y = -Math.PI * 0.46;
        rig.rightPivot.rotation.y = Math.PI * 0.46;
      }
    }

    // 24 Hiding Spots (including walk-in closet rooms) grouped per floor for zero-cost inactive-floor culling
    this.scene.add(this.floorHiding[0], this.floorHiding[1]);
    for (const spot of HIDING_SPOTS) {
      const rig = buildHidingSpotModel(spot, this.textures);
      this.hidingRigs.set(spot.id, rig);
      this.floorHiding[spot.floor].add(rig.root);
    }

    // Pickups lying flush on the floor at their exact floor elevation
    for (const p of INITIAL_PICKUPS) {
      const mesh = buildPickupModel(p.kind);
      const baseY = p.floor * FLOOR_HEIGHT + p.y;
      mesh.position.set(p.x, baseY, p.z);
      this.pickupMeshes.set(p.id, { def: p, group: mesh, baseY });
      this.scene.add(mesh);
    }

    // Drifting ambient dust motes across BOTH stories
    const count = 300;
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pts[i * 3] = TILE_SIZE + Math.random() * (totalW - TILE_SIZE * 2);
      pts[i * 3 + 1] = 0.35 + Math.random() * (FLOOR_HEIGHT * 2 - 0.8);
      pts[i * 3 + 2] = TILE_SIZE + Math.random() * (totalD - TILE_SIZE * 2);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0xd8cdb8,
        size: 0.06,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    this.scene.add(this.dustPoints);
  }

  private buildActorsAndViewmodel(): void {
    this.jeffRig = buildJeffModel(this.textures);
    this.scene.add(this.jeffRig.root);

    this.viewmodel = buildViewmodel();
    this.camera.add(this.viewmodel.root);
    this.viewmodel.root.visible = false;
  }

  private buildSparks(): void {
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffd078,
      size: 0.16,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const points = new THREE.Points(this.sparkGeo, mat);
    points.frustumCulled = false;
    this.scene.add(points);
  }

  private spawnSparks(x: number, y: number, z: number, count = 24): void {
    let spawned = 0;
    for (let i = 0; i < this.sparkLives.length && spawned < count; i++) {
      this.sparkPositions[i * 3] = x;
      this.sparkPositions[i * 3 + 1] = y;
      this.sparkPositions[i * 3 + 2] = z;
      this.sparkVels[i * 3] = (Math.random() - 0.5) * 6;
      this.sparkVels[i * 3 + 1] = 1.5 + Math.random() * 4;
      this.sparkVels[i * 3 + 2] = (Math.random() - 0.5) * 6;
      this.sparkLives[i] = 0.35 + Math.random() * 0.35;
      spawned++;
    }
    this.sparkGeo.attributes.position.needsUpdate = true;
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.isDragging = false;
    this.activeLookPointerId = null;
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.phase === 'intro') {
      this.skipCutscene();
      return;
    }
    if (this.phase !== 'playing') return;

    if (e.pointerType !== 'touch' && e.button === 0 && this.pointerLocked) {
      this.tryUseWeapon();
      return;
    }

    if (this.activeLookPointerId !== null) return;
    this.isDragging = true;
    this.activeLookPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    // Try pointer lock only on desktop mouse click (never on touch screens!)
    if (e.pointerType === 'mouse' && !this.pointerLocked && this.renderer.domElement.requestPointerLock) {
      try {
        const res = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Fallback drag look remains active
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing' || this.hidingSpot) {
      // Allow subtle peek head turn while hiding
      if (
        this.phase === 'playing' &&
        this.hidingSpot &&
        (this.pointerLocked || (this.isDragging && this.activeLookPointerId === e.pointerId))
      ) {
        const dx = this.pointerLocked ? e.movementX : e.clientX - this.lastPointerX;
        this.lastPointerX = e.clientX;
        this.playerYaw = clamp(
          this.playerYaw - dx * 0.0022,
          this.hidingSpot.facingYaw - 0.55,
          this.hidingSpot.facingYaw + 0.55
        );
      }
      return;
    }
    const sens = this.settings.mouseSensitivity;
    if (this.pointerLocked) {
      this.playerYaw -= e.movementX * 0.0023 * sens;
      this.playerPitch = clamp(this.playerPitch - e.movementY * 0.0021 * sens, -0.78, 0.78);
    } else if (this.isDragging && this.activeLookPointerId === e.pointerId) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.playerYaw -= dx * 0.0046 * sens;
      this.playerPitch = clamp(this.playerPitch - dy * 0.0038 * sens, -0.78, 0.78);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activeLookPointerId === e.pointerId) {
      this.isDragging = false;
      this.activeLookPointerId = null;
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    const isRepeat = e.repeat;
    this.keys.add(code);

    if (this.phase === 'intro') {
      if (code === 'Space' || code === 'Enter' || code === 'Escape') {
        e.preventDefault();
        this.skipCutscene();
      }
      return;
    }

    if (code === 'KeyM' && !isRepeat) {
      this.toggleMute();
      return;
    }

    if (code === 'KeyV' && !isRepeat && this.callbacks.onToggleMic) {
      this.callbacks.onToggleMic();
      return;
    }

    if ((code === 'KeyP' || code === 'Escape') && !isRepeat) {
      if (this.phase === 'playing') {
        this.pauseGame();
        return;
      } else if (this.phase === 'paused') {
        this.resumeGame();
        return;
      }
    }

    if (this.phase !== 'playing' || isRepeat) return;

    if (code === 'KeyF') {
      this.toggleFlashlight();
    } else if (code === 'KeyE') {
      this.tryInteract();
    } else if (code === 'KeyQ' || code === 'Space') {
      if (code === 'Space') e.preventDefault();
      this.tryUseWeapon();
    } else if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Digit4') {
      const idx = Number(code.slice(5)) - 1;
      if (idx < this.weapons.length) {
        this.activeWeaponIdx = idx;
        this.updateViewmodelWeapon();
        this.pushHud(true);
      }
    } else if (code === 'KeyC' || code === 'ControlLeft') {
      this.isCrouching = !this.isCrouching;
      this.pushHud(true);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleResize(): void {
    const w = this.mount.clientWidth || window.innerWidth;
    const h = Math.max(1, this.mount.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (!this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // ---- Public API called by React ----

  startSolo(skipIntro = false): void {
    if (!skipIntro) {
      this.audio.unlock();
    }
    this.isMultiplayer = false;
    this.roomCode = null;
    this.remotePlayers = [];
    this.clearSurvivorRigs();
    this.resetMatchState();

    if (skipIntro) {
      this.setPhase('playing');
    } else {
      this.introPlayedSound = false;
      this.setPhase('intro');
    }
  }

  startMultiplayer(
    roomCode: string,
    localPlayerId: string,
    initialJeff: JeffState,
    taken: string[],
    escapeItems: EscapeItemKind[],
    exitUnlocked: boolean,
    openDoors?: string[]
  ): void {
    this.audio.unlock();
    this.isMultiplayer = true;
    this.roomCode = roomCode;
    this.localPlayerId = localPlayerId;
    this.resetMatchState();
    this.jeff = { ...initialJeff };
    this.netJeffTarget = { ...initialJeff };
    this.escapeItems = [...escapeItems];
    this.exitUnlocked = exitUnlocked;
    if (openDoors) this.syncOpenDoors(openDoors);
    taken.forEach((id) => {
      this.takenPickups.add(id);
      const entry = this.pickupMeshes.get(id);
      if (entry) entry.group.visible = false;
    });
    this.introPlayedSound = false;
    this.setPhase('intro');
  }

  applyWorldState(
    players: PlayerNetState[],
    jeff: JeffState,
    takenPickups: string[],
    escapeItems: EscapeItemKind[],
    exitUnlocked: boolean,
    openDoors?: string[]
  ): void {
    this.remotePlayers = players.filter((p) => p.id !== this.localPlayerId);
    this.netJeffTarget = jeff;
    this.escapeItems = [...escapeItems];
    this.exitUnlocked = exitUnlocked;
    if (openDoors) this.syncOpenDoors(openDoors);
    takenPickups.forEach((id) => {
      if (!this.takenPickups.has(id)) {
        this.takenPickups.add(id);
        const entry = this.pickupMeshes.get(id);
        if (entry) entry.group.visible = false;
      }
    });
  }

  syncOpenDoors(openIds: string[]): void {
    this.openDoorIds = new Set(openIds);
    this.doorRigs.forEach((rig, id) => {
      rig.targetOpen = this.openDoorIds.has(id);
    });
  }

  applyDoorChanged(doorId: string, open: boolean, byJeff: boolean): void {
    const rig = this.doorRigs.get(doorId);
    if (!rig) return;
    const wasOpen = this.openDoorIds.has(doorId);
    if (open) this.openDoorIds.add(doorId);
    else this.openDoorIds.delete(doorId);
    rig.targetOpen = open;
    if (wasOpen !== open) {
      const dx = rig.def.x - this.playerX;
      const dz = rig.def.z - this.playerZ;
      const dy = rig.def.floor * FLOOR_HEIGHT - this.playerFloor * FLOOR_HEIGHT;
      const dist = Math.hypot(dx, dy * 1.2, dz);
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);
      const pan = dist > 0.15 ? (dx * rightX + dz * rightZ) / dist : 0;
      if (byJeff) {
        this.audio.playDoorSlam(dist, pan);
        this.audio.playDoorCreak(true, dist, pan);
        if (dist < 18) this.showStatus('A door slams open nearby...');
      } else {
        this.audio.playDoorCreak(open, dist, pan);
      }
    }
  }

  playRemoteJeffScream(floor: FloorIndex, x: number, z: number): void {
    const dx = this.jeff.x - this.playerX;
    const dz = this.jeff.z - this.playerZ;
    const dy = (this.jeff.floor - this.playerFloor) * FLOOR_HEIGHT;
    const dist = Math.hypot(dx, dy * 1.1, dz);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);
    const pan = dist > 0.15 ? (dx * rightX + dz * rightZ) / dist : 0;
    this.audio.playJeffScream(dist, pan);
    this.jeffHeadSnapTimer = 1.4;
    if (floor === this.playerFloor && Math.hypot(x - this.playerX, z - this.playerZ) < 16) {
      this.trauma = Math.min(1, this.trauma + 0.25);
    }
  }

  notifyPickupTaken(pickupId: string, byName: string, escapeItems: EscapeItemKind[], exitUnlocked: boolean): void {
    if (!this.takenPickups.has(pickupId)) {
      this.takenPickups.add(pickupId);
      const entry = this.pickupMeshes.get(pickupId);
      if (entry) entry.group.visible = false;
    }
    this.escapeItems = [...escapeItems];
    this.exitUnlocked = exitUnlocked;
    const def = INITIAL_PICKUPS.find((p) => p.id === pickupId);
    if (def && isEscapeItem(def.kind)) {
      this.showStatus(`${byName} found ${def.label}`);
      this.audio.playPickup(true);
    }
    this.updateExitDoorIndicators();
    this.pushHud(true);
  }

  notifyJeffStunned(duration: number, byName: string, weapon: WeaponKind): void {
    applyStunToJeff(this.jeff, duration);
    this.spawnSparks(this.jeff.x, 1.4, this.jeff.z, 26);
    this.audio.playWeapon(weapon, true);
    this.showStatus(`${byName} stunned Jeff (${duration.toFixed(1)}s)`);
    this.pushHud(true);
  }

  triggerLocalJumpscare(): void {
    if (this.phase === 'jumpscare' || this.phase === 'caught' || this.phase === 'escaped') return;
    document.exitPointerLock?.();
    this.hidingSpot = null;
    this.audio.playJumpscare();
    this.trauma = 1;
    this.setPhase('jumpscare');
  }

  triggerEscapeCutscene(): void {
    if (this.phase === 'escape' || this.phase === 'escaped') return;
    document.exitPointerLock?.();
    this.audio.playEscapeCutscene();
    this.exitUnlocked = true;
    this.setPhase('escape');
  }

  skipToEscaped(): void {
    document.exitPointerLock?.();
    this.exitUnlocked = true;
    this.volumetricBeamMesh.visible = false;
    this.flashlight.intensity = 0;
    this.flashlight.visible = false;
    this.exitDoorRig.openAmount = 1;
    this.exitDoorRig.leftDoorPivot.rotation.y = -1.45;
    this.exitDoorRig.rightDoorPivot.rotation.y = 1.45;
    this.exitDoorRig.portalGlow.visible = true;
    this.setPhase('escaped');
  }

  previewStairs(): void {
    this.startSolo(true);
    this.playerFloor = 0;
    this.playerX = 22.5;
    this.playerZ = 53.6;
    this.playerY = STAND_EYE_Y;
    this.playerYaw = 0; // looking straight North up stair_west!
    this.playerPitch = 0.12;
    this.syncLightAndExteriorVisibility();
    this.pushHud(true);
  }

  previewFloor2(): void {
    this.startSolo(true);
    this.playerFloor = 1;
    this.playerX = 22.5;
    this.playerZ = 36.6;
    this.playerY = FLOOR_HEIGHT + STAND_EYE_Y;
    this.playerYaw = Math.PI; // looking straight South down stair_west!
    this.playerPitch = -0.14;
    this.syncLightAndExteriorVisibility();
    this.pushHud(true);
  }

  skipCutscene(): void {
    if (this.phase === 'intro') {
      this.playerX = PLAYER_SPAWN.x;
      this.playerZ = PLAYER_SPAWN.z;
      this.playerY = STAND_EYE_Y;
      this.playerYaw = PLAYER_SPAWN_YAW;
      this.playerPitch = 0;
      this.setPhase('playing');
    }
  }

  pauseGame(): void {
    if (this.phase !== 'playing') return;
    document.exitPointerLock?.();
    this.keys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.isDragging = false;
    this.activeLookPointerId = null;
    this.setPhase('paused');
  }

  resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.keys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.setPhase('playing');
  }

  returnToTitle(): void {
    document.exitPointerLock?.();
    this.keys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.isDragging = false;
    this.activeLookPointerId = null;
    this.resetMatchState();
    this.isMultiplayer = false;
    this.roomCode = null;
    this.clearSurvivorRigs();
    this.setPhase('title');
  }

  toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHud(true);
  }

  // ---- Mobile virtual joystick & touch button API ----

  setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = clamp(x, -1, 1);
    this.virtualMoveY = clamp(y, -1, 1);
  }

  setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  triggerInteract(): void {
    this.audio.unlock();
    if (this.phase === 'playing') this.tryInteract();
  }

  triggerToggleFlashlight(): void {
    this.audio.unlock();
    if (this.phase === 'playing') this.toggleFlashlight();
  }

  triggerToggleCrouch(): void {
    this.audio.unlock();
    if (this.phase !== 'playing') return;
    this.isCrouching = !this.isCrouching;
    this.pushHud(true);
  }

  triggerUseWeapon(): void {
    this.audio.unlock();
    if (this.phase === 'playing') this.tryUseWeapon();
  }

  private addActionNoise(amount: number, cap = 1): void {
    if (this.phase !== 'playing') return;
    if (this.actionNoise < cap) {
      this.actionNoise = Math.min(cap, this.actionNoise + amount);
    }
    if (this.actionNoise >= 0.72 && this.actionScreamCooldown <= 0) {
      this.actionScreamCooldown = 2.6;
      this.triggerLoudAlert(this.actionNoise, 'action');
    }
  }

  private triggerLoudAlert(level: number, source: 'voice' | 'action'): void {
    const dx = this.jeff.x - this.playerX;
    const dz = this.jeff.z - this.playerZ;
    const dy = (this.jeff.floor - this.playerFloor) * FLOOR_HEIGHT;
    const dist = Math.hypot(dx, dy * 1.1, dz);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);
    const pan = dist > 0.15 ? (dx * rightX + dz * rightZ) / dist : 0;
    this.audio.playJeffScream(dist, pan);
    this.trauma = Math.min(1, this.trauma + 0.34);
    this.jeffHeadSnapTimer = 1.5;

    if (this.isMultiplayer && this.callbacks.onNetNoise) {
      this.callbacks.onNetNoise(this.playerFloor, Math.max(0.75, level), true, source);
      this.showStatus(source === 'voice' ? 'HE HEARD YOU SCREAM!' : 'TOO LOUD — HE HEARD YOU!');
      this.pushHud(true);
      return;
    }

    alertJeffToNoise(this.jeff, this.playerX, this.playerZ, 130, this.playerFloor, true);
    this.showStatus(source === 'voice' ? 'HE HEARD YOU SCREAM!' : 'TOO LOUD — HE HEARD YOU!');
    this.pushHud(true);
  }

  triggerVoiceNoise(level: number, scream: boolean): void {
    if (this.phase !== 'playing') return;
    if (scream) {
      this.triggerLoudAlert(level, 'voice');
      return;
    }
    if (this.isMultiplayer && this.callbacks.onNetNoise) {
      this.callbacks.onNetNoise(this.playerFloor, level, false, 'voice');
      this.showStatus('Keep your voice down — Jeff can hear you.');
      this.pushHud(true);
      return;
    }
    const heard = alertJeffToNoise(this.jeff, this.playerX, this.playerZ, 38, this.playerFloor, false);
    if (heard) {
      this.jeffHeadSnapTimer = 1.0;
      this.showStatus('Too loud — he heard your voice!');
      this.pushHud(true);
    }
  }

  private updateEffectivePixelRatio(): void {
    const isTouchCap = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    const presetCap =
      this.settings.preset === 'ultra'
        ? 1.35
        : this.settings.preset === 'high'
        ? isTouchCap
          ? 1.0
          : 1.15
        : this.settings.preset === 'medium'
        ? 0.9
        : 0.72;
    const rawTarget = Math.min(window.devicePixelRatio, presetCap) * this.settings.renderScale * this.dynScaleMult;
    const clamped = this.isSoftwareGl ? Math.min(0.95, Math.max(0.65, rawTarget)) : Math.min(1.35, Math.max(0.62, rawTarget));
    if (Math.abs(this.renderer.getPixelRatio() - clamped) > 0.03) {
      this.renderer.setPixelRatio(clamped);
    }
  }

  applyGraphicsSettings(next: GraphicsSettings): void {
    this.settings = { ...next };
    this.dynScaleMult = 1.0;
    this.slowFrameAccum = 0;

    // Resolution scaling (capped strictly for huge cross-device FPS win)
    this.updateEffectivePixelRatio();

    // Only build & bind expensive PMREM RoomEnvironment IBL when explicitly on Ultra
    if (next.preset === 'ultra') {
      if (!this.envTexture) {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      }
      this.scene.environment = this.envTexture;
      if ('environmentIntensity' in this.scene) {
        (this.scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.28;
      }
    } else {
      this.scene.environment = null;
    }

    // Unused shadow maps stay disabled (zero lights cast real-time shadows)
    this.renderer.shadowMap.enabled = false;

    // Camera FOV
    if (Math.abs(this.camera.fov - next.fov) > 0.1) {
      this.camera.fov = next.fov;
      this.camera.updateProjectionMatrix();
    }

    // Atmospheric fog density (deeper cold dread indoors; crisp moonlit exterior)
    if (this.scene.fog instanceof THREE.FogExp2 && this.phase !== 'escape' && this.phase !== 'escaped') {
      this.scene.fog.color.setHex(0x030407);
      this.scene.fog.density =
        next.fogAtmosphere === 'low' ? 0.04 : next.fogAtmosphere === 'dense' ? 0.072 : 0.058;
    }

    // Floor-scoped dynamic room/stair lights budget + floor props/hiding/exterior culling
    this.syncLightAndExteriorVisibility();

    // Dust motes draw range optimization
    if (this.dustPoints) {
      if (next.dustParticles === 'off') {
        this.dustPoints.visible = false;
      } else {
        this.dustPoints.visible = true;
        this.dustPoints.geometry.setDrawRange(0, next.dustParticles === 'half' ? 110 : 220);
      }
    }

    // Volumetric beam toggle
    if (this.volumetricBeamMesh) {
      this.volumetricBeamMesh.visible =
        next.volumetricBeam && this.flashlightOn && this.phase === 'playing' && !this.hidingSpot;
    }

    // Audio master volume
    this.audio.setMasterVolume(next.masterVolume);
  }

  private getExteriorNeeded(): boolean {
    return (
      this.phase === 'escape' ||
      this.phase === 'escaped' ||
      (this.exitUnlocked && this.playerFloor === 0 && this.playerZ > EXIT_DOOR_POS.z - 16)
    );
  }

  private isNearStairwell(): boolean {
    for (let i = 0; i < STAIRWELLS.length; i++) {
      const s = STAIRWELLS[i];
      if (
        this.playerX >= s.minX - 4.0 &&
        this.playerX <= s.maxX + 4.0 &&
        this.playerZ >= s.topZ - 4.5 &&
        this.playerZ <= s.bottomZ + 4.5
      ) {
        return true;
      }
    }
    return false;
  }

  private syncLightAndExteriorVisibility(): void {
    const showExterior = this.getExteriorNeeded();
    if (this.escapeGroundsGroup) {
      this.escapeGroundsGroup.visible = showExterior;
    }
    if (this.moonDir) {
      this.moonDir.visible = showExterior;
    }
    // Tighter indoor far plane (fog hides everything beyond ~42m!) cuts overdraw & transform work
    const desiredFar = showExterior ? 124 : 46;
    if (Math.abs(this.camera.far - desiredFar) > 0.5) {
      this.camera.far = desiredFar;
      this.camera.updateProjectionMatrix();
    }

    const activeFloor: FloorIndex =
      this.phase === 'title' || this.phase === 'intro' || this.phase === 'escape' || this.phase === 'escaped'
        ? 0
        : this.playerFloor;

    const showBothFloors = this.phase === 'playing' && this.isNearStairwell();
    this.floorProps[0].visible = showBothFloors || activeFloor === 0;
    this.floorProps[1].visible = showBothFloors || activeFloor === 1;
    this.floorHiding[0].visible = showBothFloors || activeFloor === 0;
    this.floorHiding[1].visible = showBothFloors || activeFloor === 1;
    this.floorDoors[0].visible = showBothFloors || activeFloor === 0;
    this.floorDoors[1].visible = showBothFloors || activeFloor === 1;

    // Pick only the nearest PointLights on the active floor (cuts per-pixel light count by ~50%!)
    const lightLimit =
      this.phase === 'escape' || this.phase === 'escaped'
        ? 1
        : this.settings.dynamicLights === 'minimal'
        ? 1
        : this.settings.dynamicLights === 'balanced'
        ? 2
        : 3;

    const anchorX = this.phase === 'title' ? 11 * TILE_SIZE : this.playerX;
    const anchorZ = this.phase === 'title' ? 20.5 * TILE_SIZE : this.playerZ;
    const candidates: Array<{ entry: GameEngine['flickerLights'][number]; score: number }> = [];
    for (let i = 0; i < this.flickerLights.length; i++) {
      const entry = this.flickerLights[i];
      entry.light.visible = false;
      if (entry.floor !== activeFloor) continue;
      const dx = entry.light.position.x - anchorX;
      const dz = entry.light.position.z - anchorZ;
      const distSq = dx * dx + dz * dz;
      candidates.push({ entry, score: distSq + entry.priority * 18 });
    }
    candidates.sort((a, b) => a.score - b.score);
    for (let i = 0; i < Math.min(lightLimit, candidates.length); i++) {
      candidates[i].entry.light.visible = true;
    }

    this.lastLightAnchorX = anchorX;
    this.lastLightAnchorZ = anchorZ;
    this.lastCullFloor = activeFloor;
    this.lastCullExterior = showExterior;
    this.lastCullBothFloors = showBothFloors;
  }

  showStatus(msg: string): void {
    this.statusMessage = msg;
    this.statusMessageTimer = 3.2;
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    this.phaseTimer = 0;
    this.scareLight.intensity = 0;
    this.scareLight.visible = next === 'jumpscare';
    this.viewmodel.root.visible = next === 'playing' && !this.hidingSpot;

    if (next === 'title') document.body.dataset.state = 'title';
    else if (next === 'playing' || next === 'intro') document.body.dataset.state = 'playing';
    else if (next === 'paused') document.body.dataset.state = 'paused';
    else document.body.dataset.state = 'gameover';

    if (next === 'escape' || next === 'escaped') {
      if (this.scene.background instanceof THREE.Color) this.scene.background.setHex(0x091122);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x0b152a);
        this.scene.fog.density = 0.014;
      }
    } else {
      if (this.scene.background instanceof THREE.Color) this.scene.background.setHex(0x030407);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x030407);
        this.scene.fog.density =
          this.settings.fogAtmosphere === 'low'
            ? 0.04
            : this.settings.fogAtmosphere === 'dense'
            ? 0.072
            : 0.058;
      }
    }

    if (next === 'playing') {
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
    this.syncLightAndExteriorVisibility();
    this.pushHud(true);
  }

  private resetMatchState(): void {
    this.playerFloor = 0;
    this.playerX = PLAYER_SPAWN.x;
    this.playerZ = PLAYER_SPAWN.z;
    this.playerY = STAND_EYE_Y;
    this.playerYaw = PLAYER_SPAWN_YAW;
    this.playerPitch = 0;
    this.battery = BATTERY_MAX;
    this.flashlightOn = true;
    this.stamina = STAMINA_MAX;
    this.staminaTrail = STAMINA_MAX;
    this.isCrouching = false;
    this.isSprinting = false;
    this.actionNoise = 0;
    this.actionScreamCooldown = 0;
    this.hidingSpot = null;
    this.escapeItems = [];
    this.takenPickups.clear();
    this.exitUnlocked = false;
    this.openDoorIds.clear();
    for (const d of MANOR_DOORS) {
      const rig = this.doorRigs.get(d.id);
      if (d.defaultOpen) {
        this.openDoorIds.add(d.id);
        if (rig) {
          rig.targetOpen = true;
          rig.openProgress = 1;
          rig.leftPivot.rotation.y = -Math.PI * 0.46;
          rig.rightPivot.rotation.y = Math.PI * 0.46;
        }
      } else if (rig) {
        rig.targetOpen = false;
        rig.openProgress = 0;
        rig.leftPivot.rotation.y = 0;
        rig.rightPivot.rotation.y = 0;
      }
    }
    this.exploredRooms = new Set(['f1_foyer']);
    this.weapons = [];
    this.activeWeaponIdx = -1;
    this.weaponCooldown = 0;
    this.weaponRecoil = 0;
    this.stunsLanded = 0;
    this.batteriesUsed = 0;
    this.timesHidden = 0;
    this.elapsedSec = 0;
    this.nextClockTickTime = 0;
    this.nextClockChimeTime = 30;
    this.nextWhisperTime = 20;
    this.nextScrapeTime = 18;
    this.nextKnockTime = 28;
    this.nextChuckleTime = 14;
    this.flashBuzzCooldown = 0;
    this.jeffBeamFlickerTimer = 0;
    this.jeffBeamCooldown = 0;
    this.jeffHeadSnapTimer = 0;
    this.jeffHeadSnapAngle = 0;
    this.nextJeffBreathTime = 3.5;
    this.nextJeffMpStepTime = 0;
    this.lastJeffMode = 'patrol';
    this.panicFovOffset = 0;
    this.lightningTimer = 0;
    this.flashlight.visible = true;
    this.flashStrobeLight.visible = false;
    this.graceTimer = 11;
    this.trauma = 0;
    this.flashIntensity = 0;
    this.statusMessage = null;
    this.jeff = createInitialJeffState();
    this.netJeffTarget = null;
    this.exitDoorRig.openAmount = 0;
    this.exitDoorRig.leftDoorPivot.rotation.y = 0;
    this.exitDoorRig.rightDoorPivot.rotation.y = 0;
    this.exitDoorRig.chainGroup.visible = true;
    this.exitDoorRig.planksGroup.visible = true;
    this.exitDoorRig.portalGlow.visible = false;
    this.updateExitDoorIndicators();

    this.pickupMeshes.forEach((entry) => {
      entry.group.visible = true;
    });
    this.hidingRigs.forEach((rig) => {
      rig.openProgress = 0;
    });
    this.updateViewmodelWeapon();
  }

  private clearSurvivorRigs(): void {
    this.survivorRigs.forEach((rig) => this.scene.remove(rig.root));
    this.survivorRigs.clear();
  }

  private updateExitDoorIndicators(): void {
    this.exitDoorRig.lockIndicators.forEach((lamp, i) => {
      const mat = lamp.material as THREE.MeshStandardMaterial;
      const unlocked = i < this.escapeItems.length;
      mat.color.setHex(unlocked ? 0x52c778 : 0x5c1114);
      mat.emissive.setHex(unlocked ? 0x2ca854 : 0x99161b);
    });
    if (this.exitUnlocked) {
      this.exitDoorRig.chainGroup.visible = false;
      this.exitDoorRig.planksGroup.visible = false;
      this.exitDoorRig.portalGlow.visible = true;
    }
  }

  private toggleFlashlight(): void {
    if (!this.flashlightOn && this.battery <= 0) {
      this.showStatus('Battery depleted — find a D-Cell cell.');
      this.pushHud(true);
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick();
    this.pushHud(true);
  }

  private updateViewmodelWeapon(): void {
    const active = this.weapons[this.activeWeaponIdx]?.kind ?? null;
    (Object.keys(this.viewmodel.weaponMeshes) as WeaponKind[]).forEach((k) => {
      this.viewmodel.weaponMeshes[k].visible = k === active;
    });
  }

  private tryUseWeapon(): void {
    if (this.hidingSpot || this.activeWeaponIdx < 0 || this.weaponCooldown > 0) return;
    const slot = this.weapons[this.activeWeaponIdx];
    if (!slot || slot.charges <= 0) return;

    const spec = WEAPON_CATALOG[slot.kind];
    this.weaponCooldown = spec.cooldown;
    this.weaponRecoil = 1.0;
    this.flashIntensity = slot.kind === 'flashbulb' || slot.kind === 'flare_gun' ? 28 : 10;
    this.flashStrobeLight.color.setHex(
      slot.kind === 'taser' ? 0x70b8ff : slot.kind === 'flare_gun' ? 0xff6e3a : 0xfff5dc
    );
    this.trauma = Math.min(1, this.trauma + 0.35);

    if (slot.kind !== 'bat') {
      slot.charges -= 1;
      if (slot.charges <= 0) {
        this.weapons.splice(this.activeWeaponIdx, 1);
        this.activeWeaponIdx = this.weapons.length > 0 ? 0 : -1;
        this.updateViewmodelWeapon();
      }
    }

    const hit = doesWeaponHitJeff(
      this.playerX,
      this.playerZ,
      this.playerYaw,
      this.jeff,
      slot.kind,
      this.playerFloor
    );
    this.audio.playWeapon(slot.kind, hit);
    this.addActionNoise(0.84, 1);

    if (hit) {
      this.stunsLanded += 1;
      this.hitstopTimer = 0.055;
      this.spawnSparks(this.jeff.x, this.jeff.y + 1.35, this.jeff.z, 26);
      if (this.isMultiplayer && this.callbacks.onNetStun) {
        this.callbacks.onNetStun(slot.kind, this.jeff.x, this.jeff.z);
      } else {
        applyStunToJeff(this.jeff, spec.stunDuration);
      }
      this.showStatus(`Jeff stunned (${spec.stunDuration.toFixed(1)}s)`);
    } else {
      if (!this.isMultiplayer) {
        alertJeffToNoise(this.jeff, this.playerX, this.playerZ, 30, this.playerFloor);
      }
      this.showStatus(spec.isRanged ? 'Missed — he heard that!' : 'Swung wide!');
    }

    this.pushHud(true);
  }

  private getNearestInteractable(): {
    type: 'pickup' | 'hide' | 'exit' | 'door';
    id?: string;
    key: string;
    text: string;
    subtext?: string;
    dist: number;
  } | null {
    if (this.hidingSpot) {
      return {
        type: 'hide',
        id: this.hidingSpot.id,
        key: 'E',
        text: `Exit ${this.hidingSpot.label}`,
        dist: 0,
      };
    }

    // Check pickups within 2.6m on the same floor
    let bestPickup: PickupDef | null = null;
    let bestPDist = 2.6;
    for (const [id, entry] of this.pickupMeshes.entries()) {
      if (this.takenPickups.has(id) || entry.def.floor !== this.playerFloor) continue;
      const d = Math.hypot(entry.def.x - this.playerX, entry.def.z - this.playerZ);
      if (d < bestPDist) {
        bestPDist = d;
        bestPickup = entry.def;
      }
    }
    if (bestPickup) {
      const sub = isWeaponKind(bestPickup.kind)
        ? WEAPON_CATALOG[bestPickup.kind].shortDesc
        : isEscapeItem(bestPickup.kind)
        ? 'Escape Item'
        : '+45% Flashlight';
      return {
        type: 'pickup',
        id: bestPickup.id,
        key: 'E',
        text: `Take ${bestPickup.label}`,
        subtext: sub,
        dist: bestPDist,
      };
    }

    // Check front exit doors within 3.6m (Floor 1 only)
    if (this.playerFloor === 0) {
      const exitDist = Math.hypot(EXIT_DOOR_POS.x - this.playerX, EXIT_DOOR_POS.z - 0.6 - this.playerZ);
      if (exitDist < 3.6) {
        if (this.exitUnlocked) {
          return {
            type: 'exit',
            key: 'E',
            text: 'Open Front Doors & Escape',
            dist: exitDist,
          };
        }
        return {
          type: 'exit',
          key: 'E',
          text: `Front Doors Locked (${this.escapeItems.length}/${ESCAPE_ITEM_ORDER.length})`,
          subtext: 'Search both floors for Skeleton Key, Brass Fuse, Shears & Prybar',
          dist: exitDist,
        };
      }
    }

    // Check hiding spots within 2.65m on the same floor
    let bestSpot: HidingSpotDef | null = null;
    let bestSDist = 2.65;
    for (const s of HIDING_SPOTS) {
      if (s.floor !== this.playerFloor) continue;
      const d = Math.hypot(s.exitX - this.playerX, s.exitZ - this.playerZ);
      if (d < bestSDist) {
        bestSDist = d;
        bestSpot = s;
      }
    }
    if (bestSpot) {
      return {
        type: 'hide',
        id: bestSpot.id,
        key: 'E',
        text: `Hide in ${bestSpot.label}`,
        subtext: 'Conceals from Jeff if unseen',
        dist: bestSDist,
      };
    }

    // Check hinged room doors on the same floor
    let bestDoorId: string | null = null;
    let bestDoorDist = Infinity;
    let bestDoorOpen = false;
    let bestDoorLabel = '';
    for (const door of MANOR_DOORS) {
      if (door.floor !== this.playerFloor) continue;
      const d = Math.hypot(door.x - this.playerX, door.z - this.playerZ);
      const maxReach = door.width * 0.5 + 1.85;
      if (d < maxReach && d < bestDoorDist) {
        bestDoorDist = d;
        bestDoorId = door.id;
        bestDoorOpen = this.openDoorIds.has(door.id);
        bestDoorLabel = door.label;
      }
    }
    if (bestDoorId) {
      return {
        type: 'door',
        id: bestDoorId,
        key: 'E',
        text: bestDoorOpen ? `Close ${bestDoorLabel}` : `Open ${bestDoorLabel}`,
        subtext: 'Doors creak — Jeff can open them too',
        dist: bestDoorDist,
      };
    }

    return null;
  }

  private tryInteract(): void {
    const target = this.getNearestInteractable();
    if (!target) return;

    if (target.type === 'door' && target.id) {
      const open = !this.openDoorIds.has(target.id);
      if (open) this.openDoorIds.add(target.id);
      else this.openDoorIds.delete(target.id);
      const rig = this.doorRigs.get(target.id);
      if (rig) rig.targetOpen = open;
      this.audio.playDoorCreak(open, 0.5, 0);
      this.addActionNoise(0.32, 0.92);
      if (this.isMultiplayer && this.callbacks.onNetDoorToggle) {
        this.callbacks.onNetDoorToggle(target.id, open);
      }
      this.pushHud(true);
      return;
    }

    if (target.type === 'hide' && target.id) {
      this.audio.playHideCreak();
      this.addActionNoise(0.18, 0.65);
      if (this.hidingSpot) {
        this.playerX = this.preHidePos.x;
        this.playerZ = this.preHidePos.z;
        this.playerY = this.playerFloor * FLOOR_HEIGHT + STAND_EYE_Y;
        this.hidingSpot = null;
        this.viewmodel.root.visible = true;
      } else {
        const spot = HIDING_SPOTS.find((s) => s.id === target.id);
        if (!spot) return;
        this.preHidePos = { x: this.playerX, z: this.playerZ };
        this.hidingSpot = spot;
        this.playerFloor = spot.floor;
        this.playerX = spot.insideX;
        this.playerZ = spot.insideZ;
        this.playerY = spot.floor * FLOOR_HEIGHT + (spot.kind === 'bed' || spot.kind === 'chest' ? 0.65 : 1.48);
        this.playerYaw = spot.facingYaw;
        this.playerPitch = 0;
        this.flashlightOn = false;
        this.timesHidden += 1;
        this.viewmodel.root.visible = false;
      }
      this.pushHud(true);
      return;
    }

    if (target.type === 'pickup' && target.id) {
      const entry = this.pickupMeshes.get(target.id);
      if (!entry || this.takenPickups.has(target.id)) return;
      const def = entry.def;
      this.takenPickups.add(target.id);
      entry.group.visible = false;

      if (def.kind === 'battery') {
        this.battery = addBatteryCharge(this.battery);
        this.batteriesUsed += 1;
        this.audio.playPickup(false);
        this.showStatus('Battery cell installed (+45%)');
      } else if (isEscapeItem(def.kind)) {
        if (!this.escapeItems.includes(def.kind)) {
          this.escapeItems.push(def.kind);
          this.exitUnlocked = canUnlockExit(this.escapeItems);
          this.updateExitDoorIndicators();
        }
        this.audio.playPickup(true);
        this.addActionNoise(0.46, 0.96);
        if (this.exitUnlocked) {
          this.showStatus('All items found! Return to the Front Doors.');
        } else {
          this.showStatus(`Found ${def.label} (${this.escapeItems.length}/4)`);
        }
        if (!this.isMultiplayer) {
          alertJeffToNoise(this.jeff, def.x, def.z, 32, def.floor);
        }
      } else if (isWeaponKind(def.kind)) {
        const spec = WEAPON_CATALOG[def.kind];
        const existing = this.weapons.find((w) => w.kind === def.kind);
        if (existing) existing.charges = Math.min(spec.maxCharges, existing.charges + spec.maxCharges);
        else this.weapons.push({ kind: def.kind, charges: spec.maxCharges });
        this.activeWeaponIdx = this.weapons.findIndex((w) => w.kind === def.kind);
        this.updateViewmodelWeapon();
        this.audio.playPickup(false);
        this.addActionNoise(0.24, 0.78);
        this.showStatus(`Equipped ${spec.label}`);
      }

      if (this.isMultiplayer && this.callbacks.onNetPickup) {
        this.callbacks.onNetPickup(def.id);
      }
      this.pushHud(true);
      return;
    }

    if (target.type === 'exit') {
      if (!this.exitUnlocked) {
        this.showStatus(`Need ${4 - this.escapeItems.length} more item(s) to unlock.`);
        this.audio.playHideCreak();
        this.pushHud(true);
        return;
      }
      if (this.isMultiplayer && this.callbacks.onNetEscape) {
        this.callbacks.onNetEscape();
      }
      this.triggerEscapeCutscene();
    }
  }

  // ---- Main Simulation & Render Loop ----

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
    } else {
      this.updateSimulation(dt, now * 0.001);
    }

    const activeFloorNow: FloorIndex =
      this.phase === 'title' || this.phase === 'intro' || this.phase === 'escape' || this.phase === 'escaped'
        ? 0
        : this.playerFloor;
    const bothFloorsNow = this.phase === 'playing' && this.isNearStairwell();
    // Re-cull floor/exterior & nearest room lights when moving > 3.2m
    const movedFromLightAnchor =
      this.phase === 'playing' &&
      (this.playerX - this.lastLightAnchorX) ** 2 + (this.playerZ - this.lastLightAnchorZ) ** 2 > 10.5;
    if (
      activeFloorNow !== this.lastCullFloor ||
      this.getExteriorNeeded() !== this.lastCullExterior ||
      bothFloorsNow !== this.lastCullBothFloors ||
      movedFromLightAnchor
    ) {
      this.syncLightAndExteriorVisibility();
    }

    this.updateAmbientVisuals(now * 0.001, dt);
    this.renderer.render(this.scene, this.camera);

    // Gentle adaptive frame-time governor keeps low-end devices smooth automatically
    if (!this.isSoftwareGl && this.phase === 'playing') {
      const frameMs = rawDt * 1000;
      if (frameMs > 4 && frameMs < 200) {
        this.avgFrameMs = this.avgFrameMs * 0.92 + frameMs * 0.08;
        if (this.avgFrameMs > 31 && this.dynScaleMult > 0.68) {
          this.slowFrameAccum += rawDt;
          if (this.slowFrameAccum > 1.8) {
            this.slowFrameAccum = 0;
            this.dynScaleMult = Math.max(0.68, this.dynScaleMult - 0.1);
            this.updateEffectivePixelRatio();
          }
        } else {
          this.slowFrameAccum = Math.max(0, this.slowFrameAccum - rawDt * 0.5);
        }
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private updateSimulation(dt: number, t: number): void {
    this.phaseTimer += dt;
    if (this.statusMessageTimer > 0) {
      this.statusMessageTimer -= dt;
      if (this.statusMessageTimer <= 0) this.statusMessage = null;
    }
    if (this.flashIntensity > 0) {
      this.flashIntensity = Math.max(0, this.flashIntensity - dt * 62);
      this.flashStrobeLight.intensity = this.flashIntensity;
      this.flashStrobeLight.visible = this.flashIntensity > 0.05;
    } else if (this.lightningTimer <= 0 && this.phase !== 'intro') {
      this.flashStrobeLight.visible = false;
    }
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
    }

    if (this.phase === 'title') {
      // Dramatic live Grand Entry & Foyer framing Jeff prominently between Grandfather Clock, Sofa & Fireplace
      const driftX = Math.sin(t * 0.19) * 0.65;
      this.camera.position.set(11 * TILE_SIZE + driftX, 1.62 + Math.sin(t * 0.35) * 0.04, 22.05 * TILE_SIZE);
      this.camera.lookAt(11 * TILE_SIZE, 1.32, 19.8 * TILE_SIZE);
      this.flashlight.visible = true;
      this.flashlight.intensity = 16;
      this.jeffTitleLight.visible = true;
      this.jeffTitleLight.intensity = 11.2 + Math.sin(t * 2.1) * 1.2;
      this.volumetricBeamMesh.visible = false;

      // Smooth unsettling idle weight shift, erratic shoulder heave, two-stage head twitch & slow knife tilt check
      const erraticBreath = Math.sin(t * 1.55) * 0.6 + Math.sin(t * 3.4) * 0.25 + Math.sin(t * 0.68) * 0.22;
      const swayShift = Math.sin(t * 0.58) * 0.045;
      const twitchCycle = Math.sin(t * 1.87) * Math.sin(t * 0.67);
      const sharpTwitch = Math.pow(Math.max(0, twitchCycle), 12) * 0.28;
      const microJitter = Math.sin(t * 31) * Math.max(0, twitchCycle - 0.58) * 0.095;
      const knifeInspect = Math.pow(Math.max(0, Math.sin(t * 0.42 - 0.6)), 3);

      this.jeffRig.root.position.set(11 * TILE_SIZE + swayShift, Math.abs(Math.sin(t * 0.58)) * -0.025, 20.32 * TILE_SIZE);
      this.jeffRig.root.rotation.y = Math.PI + 0.05 + Math.sin(t * 0.29) * 0.045;
      this.jeffRig.torsoPivot.rotation.set(
        0.24 + erraticBreath * 0.052 + knifeInspect * 0.04,
        Math.sin(t * 0.36) * 0.055 - knifeInspect * 0.08,
        Math.sin(t * 0.58) * 0.038
      );
      this.jeffRig.headPivot.rotation.set(
        -0.18 + erraticBreath * 0.032 + knifeInspect * 0.05,
        Math.sin(t * 0.62) * 0.1 + sharpTwitch * 0.95 + microJitter,
        0.19 + Math.sin(t * 0.43) * 0.05 + sharpTwitch * 1.2
      );
      this.jeffRig.leftArmPivot.rotation.set(
        0.2 + erraticBreath * 0.055 - Math.sin(t * 0.58) * 0.05,
        0,
        -0.16 - Math.max(0, erraticBreath) * 0.04
      );
      this.jeffRig.leftElbowPivot.rotation.set(-0.34 - erraticBreath * 0.045, 0, 0);
      // Periodically raises and rotates the curved blood-edged butcher knife to catch the chandelier light
      this.jeffRig.rightArmPivot.rotation.set(
        0.54 + erraticBreath * 0.05 + knifeInspect * 0.48,
        -0.12 + knifeInspect * 0.18,
        0.42 - knifeInspect * 0.14
      );
      this.jeffRig.rightElbowPivot.rotation.set(
        -0.84 - knifeInspect * 0.42 + Math.sin(t * 0.85) * 0.05,
        0,
        -0.1 + knifeInspect * 0.16
      );
      this.jeffRig.knifeGroup.rotation.set(
        0.06 + knifeInspect * 0.28 + Math.sin(t * 0.9) * 0.04,
        0.24 + knifeInspect * 0.4,
        Math.sin(t * 0.72) * 0.12 - knifeInspect * 0.32
      );
      this.jeffRig.leftLegPivot.rotation.x = 0.09 + Math.sin(t * 0.58) * 0.03;
      this.jeffRig.rightLegPivot.rotation.x = -0.06 - Math.sin(t * 0.58) * 0.03;
      this.jeffRig.leftKneePivot.rotation.x = 0.15 + Math.abs(Math.sin(t * 0.58)) * 0.05;
      this.jeffRig.rightKneePivot.rotation.x = 0.1 + Math.abs(Math.sin(t * 0.58)) * 0.04;
      this.jeffRig.eyeGlowMat.emissiveIntensity = 2.15 + Math.sin(t * 6.5) * 0.35 + sharpTwitch * 2.5;
      this.jeffRig.stunHalo.visible = false;
      this.audio.updateTension(0, false, false);
      return;
    }

    if (this.phase === 'intro') {
      if (!this.introPlayedSound) {
        this.introPlayedSound = true;
        this.audio.playIntroThunderAndSlam();
      }
      this.volumetricBeamMesh.visible = false;
      const p = clamp(this.phaseTimer / 5.4, 0, 1);
      if (p < 0.45) {
        const k = p / 0.45;
        const ease = 1 - Math.pow(1 - k, 3);
        this.camera.position.set(
          11 * TILE_SIZE + Math.sin(t * 1.4) * 0.06,
          1.75 - ease * 0.09,
          24.4 * TILE_SIZE - ease * 4.0
        );
        this.camera.lookAt(11 * TILE_SIZE, 1.65, 14 * TILE_SIZE);
        this.flashlight.intensity = 30;
        this.jeffTitleLight.visible = true;
        this.jeffTitleLight.intensity = 5;
        this.jeffRig.root.position.set(11 * TILE_SIZE, 0, 16.5 * TILE_SIZE);
        this.jeffRig.root.rotation.y = Math.PI;
        this.jeffRig.torsoPivot.rotation.x = 0.18;
        this.jeffRig.headPivot.rotation.z = 0.14;
      } else if (p < 0.72) {
        const flashOn = Math.sin(this.phaseTimer * 28) > 0.3;
        this.flashStrobeLight.visible = flashOn;
        this.flashStrobeLight.intensity = flashOn ? 24 : 2;
        this.flashStrobeLight.color.setHex(0xb8d4ff);
        this.jeffTitleLight.visible = true;
        this.jeffTitleLight.intensity = flashOn ? 16 : 2;
        this.camera.position.set(11 * TILE_SIZE, 1.66, 22.8 * TILE_SIZE);
        this.camera.lookAt(11 * TILE_SIZE, 1.62, 16.5 * TILE_SIZE);
        this.jeffRig.root.position.set(11 * TILE_SIZE, 0, 16.5 * TILE_SIZE);
        this.jeffRig.root.rotation.y = Math.PI;
        this.jeffRig.rightArmPivot.rotation.x = 1.15;
        this.jeffRig.rightElbowPivot.rotation.x = -0.85;
        this.jeffRig.headPivot.rotation.z = Math.sin(t * 18) * 0.12;
      } else {
        this.jeffTitleLight.intensity = 0;
        this.jeffTitleLight.visible = false;
        this.jeffRig.root.position.set(this.jeff.x, this.jeff.y, this.jeff.z);
        this.camera.position.set(PLAYER_SPAWN.x, STAND_EYE_Y, PLAYER_SPAWN.z);
        this.camera.lookAt(PLAYER_SPAWN.x, STAND_EYE_Y, PLAYER_SPAWN.z - 8);
        this.flashlight.intensity = 48;
        this.flashStrobeLight.intensity = 0;
        this.flashStrobeLight.visible = false;
      }
      if (this.phaseTimer >= 5.4) {
        this.skipCutscene();
      }
      return;
    }

    if (this.phase === 'jumpscare') {
      const shakeAmt = 0.14;
      const sx = (Math.random() - 0.5) * shakeAmt;
      const sy = (Math.random() - 0.5) * shakeAmt;
      const lungeDist = Math.max(0.52, 1.4 - this.phaseTimer * 4.0);
      this.volumetricBeamMesh.visible = false;
      this.jeffTitleLight.intensity = 0;
      this.jeffTitleLight.visible = false;
      this.scareLight.visible = true;
      this.camera.position.set(this.playerX + sx, this.playerY + sy, this.playerZ);
      this.camera.rotation.set(0, this.playerYaw, (Math.random() - 0.5) * 0.16);

      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      const lungeBob = Math.sin(this.phaseTimer * 26) * 0.06;
      this.jeffRig.root.position.set(
        this.playerX + fwdX * lungeDist,
        this.playerFloor * FLOOR_HEIGHT + lungeBob,
        this.playerZ + fwdZ * lungeDist
      );
      this.jeffRig.root.rotation.y = this.playerYaw + Math.PI;
      const slash = Math.sin(this.phaseTimer * 24);
      this.jeffRig.torsoPivot.rotation.set(0.38 + Math.abs(slash) * 0.1, slash * 0.22, Math.cos(t * 28) * 0.08);
      this.jeffRig.headPivot.rotation.set(-0.18 + Math.sin(t * 54) * 0.16, Math.sin(t * 42) * 0.22, Math.sin(t * 46) * 0.18);
      this.jeffRig.rightArmPivot.rotation.set(1.52 + slash * 0.85, slash * 0.25, -0.22);
      this.jeffRig.rightElbowPivot.rotation.set(-0.52 - slash * 0.52, 0, 0);
      this.jeffRig.leftArmPivot.rotation.set(1.18 - slash * 0.5, 0, 0.3);
      this.jeffRig.leftElbowPivot.rotation.set(-0.82 + slash * 0.2, 0, 0);
      this.jeffRig.knifeGroup.rotation.set(0.12, 0, Math.sin(t * 28) * 0.24);
      this.jeffRig.eyeGlowMat.emissiveIntensity = Math.sin(this.phaseTimer * 48) > 0 ? 5.2 : 1.4;
      this.jeffRig.stunHalo.visible = false;

      this.scareLight.intensity = Math.sin(this.phaseTimer * 52) > -0.2 ? 36 : 9;
      this.scareLight.color.setHex(Math.sin(this.phaseTimer * 30) > 0 ? 0xffeded : 0xff2b33);

      if (this.phaseTimer >= 1.95) {
        this.setPhase('caught');
      }
      return;
    }

    if (this.phase === 'escape') {
      // Sprint out past the stone portico along the curving cobblestone path framed by swaying Gothic trees!
      this.exitDoorRig.openAmount = Math.min(1, this.exitDoorRig.openAmount + dt * 0.9);
      this.exitDoorRig.leftDoorPivot.rotation.y = -this.exitDoorRig.openAmount * 1.45;
      this.exitDoorRig.rightDoorPivot.rotation.y = this.exitDoorRig.openAmount * 1.45;
      this.exitDoorRig.portalGlow.visible = true;
      this.volumetricBeamMesh.visible = false;

      const p = clamp(this.phaseTimer / 4.8, 0, 1);
      if (p < 0.48) {
        const k = p / 0.48;
        this.camera.position.set(
          EXIT_DOOR_POS.x + Math.sin(k * 1.8) * 0.45,
          1.72 + Math.sin(k * Math.PI * 6) * 0.08,
          EXIT_DOOR_POS.z - 2.0 + k * 15.0
        );
        this.camera.lookAt(EXIT_DOOR_POS.x + 1.2, 2.4, EXIT_DOOR_POS.z + 32);
        this.flashlight.intensity = 22 * (1 - k);
      } else {
        // Dramatic pullback looking back up the cobblestone path flanked by tall swaying trees toward the manor & Jeff
        const k = (p - 0.48) / 0.52;
        this.camera.position.set(
          EXIT_DOOR_POS.x + Math.sin(k * 1.1) * 1.8,
          2.6 + k * 2.2,
          EXIT_DOOR_POS.z + 17.5 + k * 12.5
        );
        this.camera.lookAt(EXIT_DOOR_POS.x, 3.6, EXIT_DOOR_POS.z - 1.5);
        this.jeffRig.root.position.set(EXIT_DOOR_POS.x, 0, EXIT_DOOR_POS.z - 0.8);
        this.jeffRig.root.rotation.y = Math.PI;
        this.jeffRig.rightArmPivot.rotation.set(1.25, 0, 0.2);
      }

      if (this.phaseTimer >= 4.8) {
        this.setPhase('escaped');
      }
      return;
    }

    if (this.phase === 'escaped') {
      // Keep showing the moonlit exterior manor, winding path & swaying trees behind the Escape end screen!
      this.camera.position.set(
        EXIT_DOOR_POS.x + Math.sin(t * 0.16) * 2.4,
        4.4 + Math.sin(t * 0.25) * 0.25,
        EXIT_DOOR_POS.z + 29.0
      );
      this.camera.lookAt(EXIT_DOOR_POS.x, 3.6, EXIT_DOOR_POS.z - 1.0);
      this.exitDoorRig.openAmount = 1;
      this.exitDoorRig.leftDoorPivot.rotation.y = -1.45;
      this.exitDoorRig.rightDoorPivot.rotation.y = 1.45;
      this.exitDoorRig.portalGlow.visible = true;
      this.jeffRig.root.position.set(EXIT_DOOR_POS.x, 0, EXIT_DOOR_POS.z - 0.8);
      this.jeffRig.root.rotation.y = Math.PI;
      this.audio.updateTension(0, false, false);
      return;
    }

    if (this.phase !== 'playing') {
      this.audio.updateTension(0, false, false);
      return;
    }

    // ---- ACTIVE GAMEPLAY ----
    this.elapsedSec += dt;
    if (this.jeffTitleLight.visible) {
      this.jeffTitleLight.intensity = 0;
      this.jeffTitleLight.visible = false;
    }
    if (this.graceTimer > 0) this.graceTimer = Math.max(0, this.graceTimer - dt);
    if (this.weaponCooldown > 0) this.weaponCooldown = Math.max(0, this.weaponCooldown - dt);
    if (this.weaponRecoil > 0) this.weaponRecoil = Math.max(0, this.weaponRecoil - dt * 5);
    if (this.flashBuzzCooldown > 0) this.flashBuzzCooldown = Math.max(0, this.flashBuzzCooldown - dt);
    if (this.actionScreamCooldown > 0) this.actionScreamCooldown = Math.max(0, this.actionScreamCooldown - dt);
    if (this.actionNoise > 0) {
      const decay = this.isCrouching ? 0.44 : this.isSprinting ? 0.14 : 0.28;
      this.actionNoise = Math.max(0, this.actionNoise - decay * dt);
    }

    // Random atmospheric horror wood creaks, whispers, knife scrapes, door knocks, lightning & Grandfather Clock
    if (this.elapsedSec >= this.nextCreakTime) {
      this.audio.playDistantCreak();
      this.nextCreakTime = this.elapsedSec + 10 + Math.random() * 14;
    }
    if (this.elapsedSec >= this.nextWhisperTime) {
      this.audio.playWhisperCreep();
      this.nextWhisperTime = this.elapsedSec + 18 + Math.random() * 18;
    }
    if (this.elapsedSec >= this.nextScrapeTime) {
      this.audio.playKnifeScrape((Math.random() - 0.5) * 1.6, 0.08 + Math.random() * 0.04);
      this.nextScrapeTime = this.elapsedSec + 18 + Math.random() * 20;
    }
    if (this.elapsedSec >= this.nextKnockTime) {
      this.audio.playDoorKnock();
      this.nextKnockTime = this.elapsedSec + 26 + Math.random() * 26;
    }
    if (this.elapsedSec >= this.nextChuckleTime && this.jeff.floor === this.playerFloor && this.jeff.mode !== 'stunned') {
      const dxJ = this.jeff.x - this.playerX;
      const dzJ = this.jeff.z - this.playerZ;
      const dJ = Math.hypot(dxJ, dzJ);
      if (dJ < 22) {
        const rightX = Math.cos(this.playerYaw);
        const rightZ = -Math.sin(this.playerYaw);
        const panJ = dJ > 0.2 ? (dxJ * rightX + dzJ * rightZ) / dJ : 0;
        this.audio.playJeffChuckle(dJ, panJ);
      }
      this.nextChuckleTime = this.elapsedSec + 11 + Math.random() * 13;
    }
    if (this.elapsedSec >= this.nextClockTickTime && this.pendulums.length > 0) {
      this.nextClockTickTime = this.elapsedSec + 1.0;
      this.clockTickFlip = !this.clockTickFlip;
      let nearestDist = Infinity;
      let bestClock = this.pendulums[0];
      for (const c of this.pendulums) {
        const d = Math.hypot(c.worldX - this.playerX, c.worldY - this.playerY, c.worldZ - this.playerZ);
        if (d < nearestDist) {
          nearestDist = d;
          bestClock = c;
        }
      }
      const dx = bestClock.worldX - this.playerX;
      const dz = bestClock.worldZ - this.playerZ;
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);
      const pan = nearestDist > 0.2 ? (dx * rightX + dz * rightZ) / nearestDist : 0;
      this.audio.playClockTick(this.clockTickFlip, nearestDist, pan);
    }
    if (this.elapsedSec >= this.nextClockChimeTime && this.pendulums.length > 0) {
      this.nextClockChimeTime = this.elapsedSec + 42 + Math.random() * 18;
      const c = this.pendulums[0];
      const d = Math.hypot(c.worldX - this.playerX, c.worldY - this.playerY, c.worldZ - this.playerZ);
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);
      const pan = d > 0.2 ? ((c.worldX - this.playerX) * rightX + (c.worldZ - this.playerZ) * rightZ) / d : 0;
      this.audio.playClockChime(d, pan);
    }
    if (this.elapsedSec >= this.nextLightningTime) {
      this.lightningTimer = 0.44;
      this.audio.playLightningCrack();
      this.nextLightningTime = this.elapsedSec + 22 + Math.random() * 20;
    }
    if (this.lightningTimer > 0) {
      this.lightningTimer -= dt;
      const pulse = Math.sin(this.lightningTimer * 38) > 0.15 ? 18 : 2;
      this.flashStrobeLight.color.setHex(0x9fc2ff);
      this.flashStrobeLight.intensity = Math.max(this.flashIntensity, pulse);
      this.flashStrobeLight.visible = true;
    } else if (this.flashIntensity <= 0.01) {
      this.flashStrobeLight.intensity = 0;
      this.flashStrobeLight.visible = false;
    }

    // Keyboard turn fallback (ArrowLeft / ArrowRight)
    if (!this.hidingSpot) {
      if (this.keys.has('ArrowLeft')) this.playerYaw += dt * 2.1;
      if (this.keys.has('ArrowRight')) this.playerYaw -= dt * 2.1;
    }

    // Movement input (blends keyboard WASD/Arrows and mobile virtual joystick)
    let inputF = 0;
    let inputR = 0;
    if (!this.hidingSpot) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputF += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputF -= 1;
      if (this.keys.has('KeyD')) inputR += 1;
      if (this.keys.has('KeyA')) inputR -= 1;
      inputF += this.virtualMoveY;
      inputR += this.virtualMoveX;
    }
    const inputMag = Math.hypot(inputF, inputR);
    const moving = inputMag > 0.05;

    // Stamina & sprint
    const wantsSprint =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint) &&
      moving &&
      !this.isCrouching &&
      !this.hidingSpot;
    const stamRes = updateStamina(this.stamina, wantsSprint, moving, dt);
    this.stamina = stamRes.stamina;
    this.isSprinting = wantsSprint && stamRes.canSprint;
    this.staminaTrail = THREE.MathUtils.damp(this.staminaTrail, this.stamina, 2.8, dt);

    if (moving) {
      const clampedMag = Math.min(1, inputMag);
      const nf = (inputF / inputMag) * clampedMag;
      const nr = (inputR / inputMag) * clampedMag;
      const speed = this.isSprinting ? 5.95 : this.isCrouching ? 2.15 : 3.6;

      const fwdX = -Math.sin(this.playerYaw);
      const fwdZ = -Math.cos(this.playerYaw);
      const rightX = Math.cos(this.playerYaw);
      const rightZ = -Math.sin(this.playerYaw);

      const dx = (fwdX * nf + rightX * nr) * speed * dt;
      const dz = (fwdZ * nf + rightZ * nr) * speed * dt;
      const res = resolveMovement(
        this.playerX + dx,
        this.playerZ + dz,
        PLAYER_RADIUS,
        this.exitUnlocked,
        this.playerFloor,
        this.openDoorIds
      );
      const movedDist = Math.hypot(res.x - this.playerX, res.z - this.playerZ);
      this.playerX = res.x;
      this.playerZ = res.z;

      const surface = getFloorSurface(this.playerX, this.playerZ, this.playerFloor);
      this.playerFloor = surface.floor;

      this.walkBobPhase += movedDist * (this.isSprinting ? 3.2 : 2.35);
      this.lastPlayerStep += movedDist;
      const stepStride = this.isSprinting ? 1.55 : this.isCrouching ? 1.1 : 1.35;
      if (this.lastPlayerStep >= stepStride) {
        this.lastPlayerStep = 0;
        this.audio.playFootstep(this.isSprinting, this.isCrouching);
        if (this.isSprinting) {
          this.addActionNoise(0.24, 0.94);
        } else if (this.isCrouching) {
          this.addActionNoise(0.03, 0.18);
        } else {
          this.addActionNoise(0.09, 0.44);
        }
      }

      const rId = getRoomIdAt(this.playerX, this.playerZ, this.playerFloor);
      if (rId && !this.exploredRooms.has(rId)) {
        this.exploredRooms.add(rId);
        this.audio.playRoomSting((Math.random() - 0.5) * 0.5);
      }

      // Walk through unlocked exit door (Floor 1) to escape!
      if (this.playerFloor === 0 && this.exitUnlocked && this.playerZ > EXIT_DOOR_POS.z - 0.1) {
        if (this.isMultiplayer && this.callbacks.onNetEscape) {
          this.callbacks.onNetEscape();
        }
        this.triggerEscapeCutscene();
        return;
      }
    }

    // Smooth vertical stair climb + crouch eye height + bob + camera shake
    const surfaceNow = getFloorSurface(this.playerX, this.playerZ, this.playerFloor);
    const eyeOff = this.hidingSpot
      ? this.hidingSpot.kind === 'bed' || this.hidingSpot.kind === 'chest'
        ? 0.68
        : 1.48
      : this.isCrouching
      ? CROUCH_EYE_Y
      : STAND_EYE_Y;
    this.playerY = THREE.MathUtils.damp(this.playerY, surfaceNow.y + eyeOff, 11, dt);

    // Subtle panic FOV zoom & dread breathing sway when Jeff chases or stalks close
    const jeffDistSameFloor =
      this.jeff.floor === this.playerFloor
        ? Math.hypot(this.jeff.x - this.playerX, this.jeff.z - this.playerZ)
        : 999;
    const targetPanicFov =
      this.jeff.mode === 'chase' ? 6.5 : jeffDistSameFloor < 10 ? (1 - jeffDistSameFloor / 10) * 3.0 : 0;
    this.panicFovOffset = THREE.MathUtils.damp(this.panicFovOffset, targetPanicFov, 4.5, dt);
    const desiredFov = this.settings.fov + this.panicFovOffset;
    if (Math.abs(this.camera.fov - desiredFov) > 0.08) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    const bobY = moving ? Math.sin(this.walkBobPhase) * (this.isSprinting ? 0.068 : 0.036) : Math.sin(t * 1.4) * 0.008;
    const chaseTremor = this.jeff.mode === 'chase' ? 0.022 : jeffDistSameFloor < 9 ? 0.008 : 0;
    const shakeSq = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * (shakeSq * 0.16 + chaseTremor);
    const shakeY = (Math.random() - 0.5) * (shakeSq * 0.16 + chaseTremor);

    this.camera.position.set(this.playerX + shakeX, this.playerY + bobY + shakeY, this.playerZ);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.playerYaw;
    this.camera.rotation.x = this.playerPitch;
    this.camera.rotation.z =
      (moving ? Math.cos(this.walkBobPhase * 0.5) * 0.015 : Math.sin(t * 1.1) * 0.004) +
      (this.jeff.mode === 'chase' ? Math.sin(t * 9.5) * 0.014 : 0);

    // Viewmodel sway & recoil (aligned with grounded gloved flashlight grip)
    this.viewmodel.flashlight.position.y = -0.255 + Math.sin(this.walkBobPhase) * 0.015;
    this.viewmodel.flashlight.rotation.x = 0.05 + (this.isSprinting ? -0.18 : 0);
    this.viewmodel.weaponMount.position.y = -0.32 + Math.sin(this.walkBobPhase + 0.8) * 0.015;
    this.viewmodel.weaponMount.rotation.x = this.weaponRecoil * 0.45;
    this.viewmodel.weaponMount.position.z = -0.5 + this.weaponRecoil * 0.14;

    // Flashlight battery drain, proximity interference, & direct beam-hit reaction on Jeff!
    if (this.jeffBeamFlickerTimer > 0) this.jeffBeamFlickerTimer = Math.max(0, this.jeffBeamFlickerTimer - dt);
    if (this.jeffBeamCooldown > 0) this.jeffBeamCooldown = Math.max(0, this.jeffBeamCooldown - dt);
    if (this.jeffHeadSnapTimer > 0) this.jeffHeadSnapTimer = Math.max(0, this.jeffHeadSnapTimer - dt);

    const batRes = updateBattery(this.battery, this.flashlightOn, dt);
    this.battery = batRes.battery;
    this.flashlightOn = batRes.flashlightOn;
    let interferenceMult = 1;

    // Detect when the player's flashlight beam sweeps directly across Jeff (unobstructed!)
    if (
      this.flashlightOn &&
      !this.hidingSpot &&
      this.jeff.mode !== 'stunned' &&
      this.jeff.floor === this.playerFloor &&
      jeffDistSameFloor < 19
    ) {
      const dxJ = this.jeff.x - this.playerX;
      const dzJ = this.jeff.z - this.playerZ;
      const distXZ = Math.hypot(dxJ, dzJ);
      if (distXZ > 0.3) {
        const fwdX = -Math.sin(this.playerYaw);
        const fwdZ = -Math.cos(this.playerYaw);
        const dot = (dxJ * fwdX + dzJ * fwdZ) / distXZ;
        if (
          dot > 0.86 &&
          this.jeffBeamCooldown <= 0 &&
          hasLineOfSight(this.playerX, this.playerZ, this.jeff.x, this.jeff.z, this.exitUnlocked, this.playerFloor, this.openDoorIds)
        ) {
          this.jeffBeamFlickerTimer = 0.46;
          this.jeffBeamCooldown = 3.2;
          const rightX = Math.cos(this.playerYaw);
          const rightZ = -Math.sin(this.playerYaw);
          const pan = (dxJ * rightX + dzJ * rightZ) / distXZ;
          this.audio.playJeffBeamReaction(pan);
          this.trauma = Math.min(1, this.trauma + 0.16);
        }
      }
    }

    if (this.flashlightOn && this.jeff.mode !== 'stunned' && jeffDistSameFloor < 13.5) {
      const proximity = 1 - jeffDistSameFloor / 13.5;
      const flickerGate = Math.sin(t * 23) * Math.sin(t * 41);
      if (flickerGate > 0.72 - proximity * 0.25) {
        interferenceMult = Math.random() > 0.35 ? 0.14 : 0.45;
        if (this.flashBuzzCooldown <= 0) {
          this.audio.playFlashBuzz(0.045 + proximity * 0.055);
          this.flashBuzzCooldown = 0.22 + Math.random() * 0.25;
        }
      }
    }
    // Brief creepy shadow flicker when flashlight beam hits Jeff
    if (this.jeffBeamFlickerTimer > 0) {
      const strobe = Math.sin(t * 68) * Math.sin(t * 43);
      interferenceMult *= strobe > -0.15 ? 0.08 : 0.78;
    }

    const finalFlashMult = batRes.flickerMultiplier * interferenceMult;
    this.flashlight.intensity = this.flashlightOn ? 62 * finalFlashMult : 0;
    this.flashlight.visible = this.flashlightOn;
    this.volumetricBeamMesh.visible = this.settings.volumetricBeam && this.flashlightOn && !this.hidingSpot;
    this.volumetricBeamMat.uniforms.uOpacity.value = 0.13 * finalFlashMult;

    // Jeff AI step (local in solo, smooth interpolation from server in multiplayer)
    if (this.isMultiplayer) {
      if (this.netJeffTarget) {
        this.jeff.floor = this.netJeffTarget.floor;
        this.jeff.x = THREE.MathUtils.damp(this.jeff.x, this.netJeffTarget.x, 9, dt);
        this.jeff.y = THREE.MathUtils.damp(this.jeff.y, this.netJeffTarget.y, 9, dt);
        this.jeff.z = THREE.MathUtils.damp(this.jeff.z, this.netJeffTarget.z, 9, dt);
        this.jeff.yaw = this.netJeffTarget.yaw;
        this.jeff.mode = this.netJeffTarget.mode;
        this.jeff.stunTimer = this.netJeffTarget.stunTimer;
        this.jeff.walkPhase += dt * (this.jeff.mode === 'chase' ? 10 : 3.5);
      }
      this.netSendAccum += dt;
      if (this.netSendAccum >= 0.095 && this.callbacks.onNetPlayerUpdate) {
        this.netSendAccum = 0;
        this.callbacks.onNetPlayerUpdate({
          floor: this.playerFloor,
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          yaw: this.playerYaw,
          flashlightOn: this.flashlightOn,
          battery: this.battery,
          hidingSpotId: this.hidingSpot?.id ?? null,
          activeWeapon: this.weapons[this.activeWeaponIdx]?.kind ?? null,
          isCrouching: this.isCrouching,
          isSprinting: this.isSprinting,
        });
      }
    } else {
      const res = stepJeffAI(
        this.jeff,
        [
          {
            id: 'local',
            floor: this.playerFloor,
            x: this.playerX,
            y: surfaceNow.y,
            z: this.playerZ,
            flashlightOn: this.flashlightOn,
            isCrouching: this.isCrouching,
            isSprinting: this.isSprinting,
            hidingSpotId: this.hidingSpot?.id ?? null,
            alive: true,
            escaped: false,
          },
        ],
        dt,
        this.escapeItems.length,
        this.graceTimer > 0,
        this.openDoorIds
      );

      if (res.openedDoorIds && res.openedDoorIds.length > 0) {
        for (const dId of res.openedDoorIds) {
          this.openDoorIds.add(dId);
          const rig = this.doorRigs.get(dId);
          if (rig) {
            rig.targetOpen = true;
            const dx = rig.def.x - this.playerX;
            const dz = rig.def.z - this.playerZ;
            const dy = (rig.def.floor - this.playerFloor) * FLOOR_HEIGHT;
            const dist = Math.hypot(dx, dy * 1.2, dz);
            const rightX = Math.cos(this.playerYaw);
            const rightZ = -Math.sin(this.playerYaw);
            const pan = dist > 0.15 ? (dx * rightX + dz * rightZ) / dist : 0;
            this.audio.playDoorSlam(dist, pan);
            this.audio.playDoorCreak(true, dist, pan);
            if (dist < 18) this.showStatus('A door slams open nearby...');
          }
        }
      }

      if (res.enteredChase) {
        this.audio.playSpottedSting();
        this.trauma = Math.min(1, this.trauma + 0.52);
        this.jeffHeadSnapTimer = 1.45;
        this.showStatus('RUN — HE SEES YOU!');
      }
      if (res.footstepTriggered) {
        const dx = this.jeff.x - this.playerX;
        const dy = this.jeff.y - surfaceNow.y;
        const dz = this.jeff.z - this.playerZ;
        const floorDiff = Math.abs(this.jeff.floor - this.playerFloor);
        const dist = Math.hypot(dx, dy * 1.4, dz);
        const rightX = Math.cos(this.playerYaw);
        const rightZ = -Math.sin(this.playerYaw);
        const pan = dist > 0.1 ? (dx * rightX + dz * rightZ) / dist : 0;
        this.audio.playJeffFootstep(dist, pan, floorDiff);
      }
      if (res.caughtPlayerId === 'local') {
        this.triggerLocalJumpscare();
        return;
      }
    }

    // Multiplayer spot head-snap & uneven roaming footsteps audible across either floor
    if (this.isMultiplayer && this.jeff.mode === 'chase' && this.lastJeffMode !== 'chase') {
      this.jeffHeadSnapTimer = 1.45;
    }
    this.lastJeffMode = this.jeff.mode;

    const jDx = this.jeff.x - this.playerX;
    const jDy = this.jeff.y - surfaceNow.y;
    const jDz = this.jeff.z - this.playerZ;
    const jFloorDiff = Math.abs(this.jeff.floor - this.playerFloor);
    const jDist3D = Math.hypot(jDx, jDy * 1.35, jDz);
    const jRightX = Math.cos(this.playerYaw);
    const jRightZ = -Math.sin(this.playerYaw);
    const jPan = jDist3D > 0.1 ? (jDx * jRightX + jDz * jRightZ) / jDist3D : 0;

    if (this.isMultiplayer && this.jeff.mode !== 'stunned' && this.jeff.mode !== 'search' && t >= this.nextJeffMpStepTime) {
      this.audio.playJeffFootstep(jDist3D, jPan, jFloorDiff);
      const baseStep = this.jeff.mode === 'chase' ? 0.28 : 0.62;
      const limpOffset = (Math.sin(t * 2.3) > 0 ? 0.12 : -0.07) * (this.jeff.mode === 'chase' ? 0.35 : 1);
      this.nextJeffMpStepTime = t + Math.max(0.2, baseStep + limpOffset);
    }

    // Low raspy breathing getting louder as Jeff roams closer on either floor
    if (this.jeff.mode !== 'stunned' && t >= this.nextJeffBreathTime) {
      const maxBreathDist = jFloorDiff > 0 ? 17 : 22;
      if (jDist3D < maxBreathDist) {
        this.audio.playJeffRaspyBreath(jDist3D, jPan, jFloorDiff);
      }
      const closeFactor = Math.max(0, 1 - jDist3D / maxBreathDist);
      this.nextJeffBreathTime = t + Math.max(1.45, 3.35 - closeFactor * 1.65);
    }

    // Expressive multi-joint 3D Jeff procedural horror animation!
    this.jeffRig.root.position.set(this.jeff.x, this.jeff.y, this.jeff.z);
    this.jeffRig.root.rotation.y = this.jeff.yaw;
    const ph = this.jeff.walkPhase;
    const erraticBreath = Math.sin(t * 1.9) * 0.65 + Math.sin(t * 4.3) * 0.25 + Math.sin(t * 0.8) * 0.2;
    const twitchGate = Math.sin(t * 2.15) * Math.sin(t * 0.83);
    const sharpTwitch = Math.pow(Math.max(0, twitchGate), 14) * 0.22;
    const beamJolt = this.jeffBeamFlickerTimer > 0 ? Math.sin(t * 58) * 0.18 : 0;

    // Eye glow flickers eerily when hit by the player's flashlight beam
    this.jeffRig.eyeGlowMat.emissiveIntensity =
      this.jeffBeamFlickerTimer > 0
        ? (Math.sin(t * 64) > 0 ? 4.2 : 0.45)
        : 2.15 + Math.sin(t * 5.8) * 0.35 + (this.jeff.mode === 'chase' ? 0.65 : 0);

    // Quick head snap target angle toward player's camera when Jeff spots them
    const toPlayerYaw = Math.atan2(this.playerX - this.jeff.x, this.playerZ - this.jeff.z) + Math.PI;
    let relHeadYaw = toPlayerYaw - this.jeff.yaw;
    while (relHeadYaw > Math.PI) relHeadYaw -= Math.PI * 2;
    while (relHeadYaw < -Math.PI) relHeadYaw += Math.PI * 2;
    relHeadYaw = THREE.MathUtils.clamp(relHeadYaw, -1.05, 1.05);
    const snapWeight = Math.min(1, this.jeffHeadSnapTimer / 0.55);
    this.jeffHeadSnapAngle = THREE.MathUtils.damp(
      this.jeffHeadSnapAngle,
      this.jeffHeadSnapTimer > 0 ? relHeadYaw : 0,
      this.jeffHeadSnapTimer > 0 ? 22 : 6,
      dt
    );

    if (this.jeff.mode === 'stunned') {
      // Staggered trembling recoil clutching his head while knife arm hangs slack
      const stagger = Math.sin(t * 4.8);
      this.jeffRig.root.position.y = this.jeff.y - 0.08 + Math.abs(stagger) * 0.04;
      this.jeffRig.stunHalo.visible = true;
      this.jeffRig.stunHalo.rotation.z = t * 5.2;
      this.jeffRig.torsoPivot.rotation.set(
        -0.18 + Math.sin(t * 22) * 0.06,
        stagger * 0.14 + Math.sin(t * 14) * 0.06,
        Math.cos(t * 5.2) * 0.1
      );
      this.jeffRig.headPivot.rotation.set(0.24 + Math.sin(t * 18) * 0.08, Math.sin(t * 16) * 0.26, Math.sin(t * 12) * 0.3);
      this.jeffRig.leftArmPivot.rotation.set(2.15 + Math.sin(t * 12) * 0.1, 0, 0.28);
      this.jeffRig.leftElbowPivot.rotation.set(-1.32, 0, 0);
      this.jeffRig.rightArmPivot.rotation.set(0.12 + Math.sin(t * 18) * 0.14, 0, -0.24);
      this.jeffRig.rightElbowPivot.rotation.set(-0.22, 0, 0);
      this.jeffRig.leftLegPivot.rotation.x = 0.2;
      this.jeffRig.rightLegPivot.rotation.x = -0.18;
      this.jeffRig.leftKneePivot.rotation.x = 0.28;
      this.jeffRig.rightKneePivot.rotation.x = 0.3;
      this.jeffRig.knifeGroup.rotation.set(0.2, 0, Math.sin(t * 16) * 0.14);
    } else if (this.jeff.mode === 'chase' || this.jeff.mode === 'attack_windup' || this.jeff.mode === 'attack') {
      this.jeffRig.stunHalo.visible = false;
      const swingL = Math.sin(ph);
      const swingR = -swingL;
      const windup = this.jeff.mode === 'attack_windup';
      const attacking = this.jeff.mode === 'attack';
      // Weightful vertical stride bounce as he pounds down the corridor
      const strideBob = attacking ? -0.06 : Math.abs(Math.cos(ph)) * 0.095 - 0.04;
      this.jeffRig.root.position.y = this.jeff.y + strideBob;

      // Aggressive deep forward sprint lean, coiled windup, or vicious diagonal slash strike
      const slashProg = attacking ? Math.sin(t * 28) : 0;
      this.jeffRig.torsoPivot.rotation.set(
        (windup ? 0.42 : attacking ? 0.58 : 0.52) + erraticBreath * 0.032,
        windup ? -0.34 : attacking ? 0.38 : Math.sin(ph) * 0.2,
        Math.sin(ph) * 0.08
      );
      this.jeffRig.headPivot.rotation.set(
        (windup ? -0.28 : -0.36) + beamJolt * 0.5,
        this.jeffHeadSnapAngle * (0.45 + snapWeight * 0.55) + Math.sin(t * 17) * 0.09 + beamJolt,
        Math.sin(t * 22) * 0.14 + sharpTwitch * 0.72
      );
      this.jeffRig.leftLegPivot.rotation.x = windup ? -0.32 : swingL * 1.08;
      this.jeffRig.rightLegPivot.rotation.x = windup ? 0.42 : swingR * 1.08;
      this.jeffRig.leftKneePivot.rotation.x = windup ? 0.44 : Math.max(0, -swingL) * 1.2 + 0.18;
      this.jeffRig.rightKneePivot.rotation.x = windup ? 0.32 : Math.max(0, -swingR) * 1.2 + 0.18;
      this.jeffRig.leftArmPivot.rotation.set(
        windup ? 0.75 : -swingL * 1.0 + 0.42,
        0,
        -0.2
      );
      this.jeffRig.leftElbowPivot.rotation.set(-1.02 - Math.max(0, swingL) * 0.52, 0, 0);
      this.jeffRig.rightArmPivot.rotation.set(
        windup ? 2.58 : attacking ? 1.12 + slashProg * 0.5 : 1.78 + Math.sin(ph * 0.7) * 0.34,
        windup ? -0.28 : attacking ? 0.36 : 0,
        windup ? 0.42 : attacking ? -0.26 : 0.24
      );
      this.jeffRig.rightElbowPivot.rotation.set(
        windup ? -1.35 : attacking ? -0.45 : -0.84 - Math.cos(ph) * 0.16,
        0,
        0
      );
      this.jeffRig.knifeGroup.rotation.set(windup ? 0.22 : attacking ? -0.18 : 0.06, 0, Math.sin(ph * 0.5) * 0.18);
    } else if (this.jeff.mode === 'search') {
      // Predatory crouching sweep peering slowly left & right across shadows
      const sweep = Math.sin(t * 1.05);
      this.jeffRig.root.position.y = this.jeff.y - 0.1 + erraticBreath * 0.018;
      this.jeffRig.stunHalo.visible = false;
      this.jeffRig.torsoPivot.rotation.set(
        0.3 + erraticBreath * 0.048,
        sweep * 0.28,
        sweep * 0.05
      );
      this.jeffRig.headPivot.rotation.set(
        -0.12 + erraticBreath * 0.025,
        sweep * 0.58 + sharpTwitch + beamJolt,
        0.16 + sweep * 0.08 + sharpTwitch * 0.9
      );
      this.jeffRig.leftArmPivot.rotation.set(0.38 + erraticBreath * 0.04, 0, -0.14);
      this.jeffRig.leftElbowPivot.rotation.set(-0.62, 0, 0);
      this.jeffRig.rightArmPivot.rotation.set(0.92 + erraticBreath * 0.04, -0.15, 0.2);
      this.jeffRig.rightElbowPivot.rotation.set(-0.92, 0, 0);
      this.jeffRig.knifeGroup.rotation.set(0.08, 0.18, Math.sin(t * 1.1) * 0.12);
      this.jeffRig.leftLegPivot.rotation.x = 0.24;
      this.jeffRig.rightLegPivot.rotation.x = -0.12;
      this.jeffRig.leftKneePivot.rotation.x = 0.36;
      this.jeffRig.rightKneePivot.rotation.x = 0.26;
    } else {
      // Heavy uneven weight-shifting stalking limp for patrol & investigate
      const isInv = this.jeff.mode === 'investigate';
      const swingAmp = isInv ? 0.58 : 0.42;
      const limp = Math.sin(ph) * swingAmp;
      const opp = -limp;
      // Dip noticeably on the dragging leg for an unsettling limping silhouette
      const limpDip = Math.max(0, Math.sin(ph)) * 0.065;
      const stepLift = Math.abs(Math.cos(ph)) * 0.045;
      this.jeffRig.root.position.y = this.jeff.y + stepLift - limpDip;

      this.jeffRig.stunHalo.visible = false;
      this.jeffRig.torsoPivot.rotation.set(
        (isInv ? 0.31 : 0.23) + erraticBreath * 0.042 + limpDip * 0.65,
        Math.sin(ph) * 0.11,
        Math.sin(ph) * 0.065 + limpDip * 0.45
      );
      this.jeffRig.headPivot.rotation.set(
        (isInv ? -0.15 : -0.08) + erraticBreath * 0.025,
        Math.sin(t * 0.92) * (isInv ? 0.28 : 0.14) + sharpTwitch + beamJolt,
        0.16 + Math.sin(ph) * 0.04 + sharpTwitch * 0.95
      );
      this.jeffRig.leftLegPivot.rotation.x = limp * 1.08;
      this.jeffRig.rightLegPivot.rotation.x = opp * 0.88;
      this.jeffRig.leftKneePivot.rotation.x = Math.max(0, -limp) * 0.82 + 0.1;
      this.jeffRig.rightKneePivot.rotation.x = Math.max(0, -opp) * 0.52 + 0.14;
      this.jeffRig.leftArmPivot.rotation.set(-limp * 0.72 + 0.1, 0, -0.1);
      this.jeffRig.leftElbowPivot.rotation.set(-0.38 - Math.max(0, limp) * 0.18, 0, 0);
      this.jeffRig.rightArmPivot.rotation.set(
        isInv ? 1.02 + Math.sin(ph) * 0.14 : 0.48 + Math.sin(ph) * 0.24,
        0,
        0.18
      );
      this.jeffRig.rightElbowPivot.rotation.set(isInv ? -0.84 : -0.48 - Math.abs(Math.sin(ph)) * 0.12, 0, 0);
      this.jeffRig.knifeGroup.rotation.set(isInv ? 0.08 : 0.02, 0, Math.sin(ph) * 0.08);
    }

    // Update danger audio across both floors
    const danger = computeDangerLevel(this.playerX, this.playerZ, this.jeff, Boolean(this.hidingSpot), this.playerFloor);
    this.audio.updateTension(danger, Boolean(this.hidingSpot), true);

    // Sync exit door swing if unlocked
    if (this.exitUnlocked) {
      this.exitDoorRig.openAmount = THREE.MathUtils.damp(this.exitDoorRig.openAmount, 0.38, 2.5, dt);
      this.exitDoorRig.leftDoorPivot.rotation.y = -this.exitDoorRig.openAmount * 1.4;
      this.exitDoorRig.rightDoorPivot.rotation.y = this.exitDoorRig.openAmount * 1.4;
    }

    // Throttled HUD updates (~10Hz)
    if (performance.now() - this.lastHudPush >= 95) {
      this.pushHud(false);
    }
  }

  private updateAmbientVisuals(t: number, dt: number): void {
    // Flickering chandelier, stair & signpost lights (skip culled lights!)
    for (let i = 0; i < this.flickerLights.length; i++) {
      const fl = this.flickerLights[i];
      if (!fl.light.visible) continue;
      const wave = 0.88 + Math.sin(t * 5.2 + fl.seed) * 0.08 + Math.sin(t * 13.7 + fl.seed) * 0.04;
      fl.light.intensity = fl.baseIntensity * wave;
    }
    for (let i = 0; i < this.flickerFlames.length; i++) {
      const fm = this.flickerFlames[i];
      if (!this.floorProps[fm.floor].visible) continue;
      fm.mesh.scale.y = fm.baseScale * (0.85 + Math.sin(t * 14 + fm.seed) * 0.22);
    }
    // Swinging grandfather clock lyre pendulums & ticking hands (skip off-floor clocks)
    for (let i = 0; i < this.pendulums.length; i++) {
      const clk = this.pendulums[i];
      if (Math.abs(clk.worldY - this.playerY) > FLOOR_HEIGHT + 1.5) continue;
      clk.pivot.rotation.z = Math.sin(t * Math.PI) * 0.24;
      if (clk.minuteHand) clk.minuteHand.rotation.z = -t * 0.045;
      if (clk.hourHand) clk.hourHand.rotation.z = -t * 0.0038 - 1.1;
    }
    // Gentle eerie wind sway across exterior Gothic escape trees & gate lanterns (only when visible!)
    if (this.escapeGroundsGroup?.visible) {
      for (let i = 0; i < this.escapeSwayTrees.length; i++) {
        this.escapeSwayTrees[i].rotation.z = Math.sin(t * 0.65 + i * 0.9) * 0.025;
      }
      for (let i = 0; i < this.escapeLanternFlames.length; i++) {
        const s = 0.88 + Math.sin(t * 11 + i * 3) * 0.16;
        this.escapeLanternFlames[i].scale.setScalar(s);
      }
    }

    // Escape items and pickups rest still & flat on the floor (no mid-air floating or spinning)

    // Interactive room doors smoothly swing open/closed
    this.doorRigs.forEach((rig) => {
      const target = rig.targetOpen ? 1 : 0;
      if (Math.abs(rig.openProgress - target) < 0.002) {
        rig.openProgress = target;
        return;
      }
      rig.openProgress = THREE.MathUtils.damp(rig.openProgress, target, 7.5, dt);
      const ang = rig.openProgress * Math.PI * 0.46;
      rig.leftPivot.rotation.y = -ang;
      rig.rightPivot.rotation.y = ang;
    });

    // Hiding spot doors smoothly swing open when player is close/entering (skip idle shut doors!)
    this.hidingRigs.forEach((rig, id) => {
      const targetOpen = this.hidingSpot?.id === id ? 0.14 : 0;
      if (rig.openProgress < 0.001 && targetOpen === 0) return;
      rig.openProgress = THREE.MathUtils.damp(rig.openProgress, targetOpen, 7, dt);
      if (rig.doorLeft) rig.doorLeft.rotation.y = -rig.openProgress * 1.25;
      if (rig.doorRight) rig.doorRight.rotation.y = rig.openProgress * 1.25;
      if (rig.lid) rig.lid.rotation.x = -rig.openProgress * 1.2;
    });

    // Update multiplayer teammate avatars (reuse Set to avoid per-frame GC allocation!)
    this.activeRemoteIds.clear();
    for (const p of this.remotePlayers) {
      if (!p.alive || p.escaped || p.hidingSpotId) continue;
      this.activeRemoteIds.add(p.id);
      let rig = this.survivorRigs.get(p.id);
      if (!rig) {
        rig = buildSurvivorModel(this.textures, p.color, p.name);
        this.survivorRigs.set(p.id, rig);
        this.scene.add(rig.root);
      }
      updateSurvivorLabel(rig, p.name);
      rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x || p.x, p.x, 10, dt);
      rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, p.floor * FLOOR_HEIGHT, 10, dt);
      rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z || p.z, p.z, 10, dt);
      rig.root.rotation.y = p.yaw;
      rig.beamCone.visible = p.flashlightOn;

      // Fluid Jeff-level multi-joint locomotion (hips, knees, shoulders, elbows, torso lean, head bob)
      const moved = rig.hasPrevPos
        ? Math.hypot(rig.root.position.x - rig.prevX, rig.root.position.z - rig.prevZ) / Math.max(0.001, dt)
        : 0;
      rig.prevX = rig.root.position.x;
      rig.prevZ = rig.root.position.z;
      rig.hasPrevPos = true;
      const isMoving = moved > 0.22;
      if (isMoving) {
        rig.walkPhase += dt * (p.isSprinting ? 12.2 : p.isCrouching ? 5.6 : 7.6);
      }
      const swingAmt = isMoving ? (p.isSprinting ? 0.68 : p.isCrouching ? 0.28 : 0.4) : 0;
      const targetL = Math.sin(rig.walkPhase) * swingAmt;
      const targetR = -targetL;
      const bendL = isMoving ? Math.max(0, Math.cos(rig.walkPhase)) * (p.isSprinting ? 0.85 : 0.46) : p.isCrouching ? 0.55 : 0;
      const bendR = isMoving ? Math.max(0, -Math.cos(rig.walkPhase)) * (p.isSprinting ? 0.85 : 0.46) : p.isCrouching ? 0.55 : 0;

      rig.leftHipPivot.rotation.x = THREE.MathUtils.damp(rig.leftHipPivot.rotation.x, targetL - (p.isCrouching ? 0.42 : 0), 12, dt);
      rig.rightHipPivot.rotation.x = THREE.MathUtils.damp(rig.rightHipPivot.rotation.x, targetR - (p.isCrouching ? 0.42 : 0), 12, dt);
      rig.leftKneePivot.rotation.x = THREE.MathUtils.damp(rig.leftKneePivot.rotation.x, bendL, 14, dt);
      rig.rightKneePivot.rotation.x = THREE.MathUtils.damp(rig.rightKneePivot.rotation.x, bendR, 14, dt);

      rig.leftShoulderPivot.rotation.x = THREE.MathUtils.damp(rig.leftShoulderPivot.rotation.x, -targetL * 0.85, 12, dt);
      rig.leftElbowPivot.rotation.x = THREE.MathUtils.damp(
        rig.leftElbowPivot.rotation.x,
        isMoving ? -0.35 - Math.max(0, targetL) * 0.38 : -0.18,
        12,
        dt
      );
      // Right arm holds the 3D flashlight aimed forward with realistic elbow brace
      rig.rightShoulderPivot.rotation.x = THREE.MathUtils.damp(
        rig.rightShoulderPivot.rotation.x,
        Math.PI * 0.4 + (isMoving ? Math.sin(rig.walkPhase * 2) * 0.045 : Math.sin(t * 1.45) * 0.018),
        12,
        dt
      );
      rig.rightElbowPivot.rotation.x = THREE.MathUtils.damp(rig.rightElbowPivot.rotation.x, -0.18, 12, dt);

      // Subtle torso forward lean, crouch drop & breathing
      const torsoLean = p.isCrouching ? 0.28 : isMoving ? (p.isSprinting ? 0.19 : 0.07) : 0.02;
      rig.torsoPivot.rotation.x = THREE.MathUtils.damp(rig.torsoPivot.rotation.x, torsoLean, 9, dt);
      rig.torsoPivot.rotation.y = THREE.MathUtils.damp(
        rig.torsoPivot.rotation.y,
        isMoving ? Math.sin(rig.walkPhase) * (p.isSprinting ? 0.11 : 0.06) : 0,
        10,
        dt
      );
      rig.torsoPivot.position.y = THREE.MathUtils.damp(
        rig.torsoPivot.position.y,
        (p.isCrouching ? -0.26 : 0) + (isMoving ? Math.abs(Math.sin(rig.walkPhase)) * 0.035 : Math.sin(t * 1.8) * 0.012),
        10,
        dt
      );
      rig.headPivot.rotation.x = THREE.MathUtils.damp(rig.headPivot.rotation.x, -torsoLean * 0.65, 9, dt);
      rig.headPivot.rotation.y = THREE.MathUtils.damp(rig.headPivot.rotation.y, Math.sin(t * 0.7) * 0.04, 6, dt);
    }
    if (this.survivorRigs.size > 0) {
      this.survivorRigs.forEach((rig, id) => {
        if (!this.activeRemoteIds.has(id)) {
          this.scene.remove(rig.root);
          this.survivorRigs.delete(id);
        }
      });
    }

    // Update stun sparks
    let sparksDirty = false;
    for (let i = 0; i < this.sparkLives.length; i++) {
      if (this.sparkLives[i] <= 0) continue;
      this.sparkLives[i] -= dt;
      this.sparkVels[i * 3 + 1] -= 10 * dt;
      this.sparkPositions[i * 3] += this.sparkVels[i * 3] * dt;
      this.sparkPositions[i * 3 + 1] += this.sparkVels[i * 3 + 1] * dt;
      this.sparkPositions[i * 3 + 2] += this.sparkVels[i * 3 + 2] * dt;
      if (this.sparkLives[i] <= 0) {
        this.sparkPositions[i * 3 + 1] = -99;
      }
      sparksDirty = true;
    }
    if (sparksDirty) this.sparkGeo.attributes.position.needsUpdate = true;

    // Subtle dust drift
    this.dustPoints.position.y = Math.sin(t * 0.35) * 0.22;
    void _vecA;
    void _vecB;
  }

  private pushHud(force: boolean): void {
    this.lastHudPush = performance.now();
    const prompt = this.phase === 'playing' ? this.getNearestInteractable() : null;
    const activeWep = this.weapons[this.activeWeaponIdx];
    const danger =
      this.phase === 'playing'
        ? computeDangerLevel(this.playerX, this.playerZ, this.jeff, Boolean(this.hidingSpot), this.playerFloor)
        : 0;

    const snap: HudSnapshot = {
      phase: this.phase,
      floor: this.playerFloor,
      battery: this.battery,
      flashlightOn: this.flashlightOn,
      stamina: this.stamina,
      staminaTrail: this.staminaTrail,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      actionNoise: this.actionNoise,
      hidingSpotId: this.hidingSpot?.id ?? null,
      hidingSpotLabel: this.hidingSpot?.label ?? null,
      escapeItems: [...this.escapeItems],
      escapeTotal: ESCAPE_ITEM_ORDER.length,
      weapon: activeWep
        ? {
            kind: activeWep.kind,
            label: WEAPON_CATALOG[activeWep.kind].label,
            shortDesc: WEAPON_CATALOG[activeWep.kind].shortDesc,
            charges: activeWep.charges,
            maxCharges: WEAPON_CATALOG[activeWep.kind].maxCharges,
            cooldownRemaining: this.weaponCooldown,
          }
        : null,
      inventoryWeapons: this.weapons.map((w) => ({
        kind: w.kind,
        label: WEAPON_CATALOG[w.kind].label,
        charges: w.charges,
      })),
      interactPrompt: prompt
        ? { key: prompt.key, text: prompt.text, subtext: prompt.subtext }
        : null,
      roomName: getRoomNameAt(this.playerX, this.playerZ, this.playerFloor),
      jeffDistance: Math.hypot(
        this.jeff.x - this.playerX,
        this.jeff.y - this.playerFloor * FLOOR_HEIGHT,
        this.jeff.z - this.playerZ
      ),
      jeffMode: this.jeff.mode,
      jeffStunRemaining: this.jeff.stunTimer,
      dangerLevel: danger,
      elapsedSec: this.elapsedSec,
      stunsLanded: this.stunsLanded,
      batteriesUsed: this.batteriesUsed,
      isMuted: this.audio.isMuted(),
      pointerLocked: this.pointerLocked,
      isMultiplayer: this.isMultiplayer,
      roomCode: this.roomCode,
      players: this.remotePlayers,
      statusMessage: this.statusMessage,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      jeffX: this.jeff.x,
      jeffZ: this.jeff.z,
      exploredRooms: Array.from(this.exploredRooms),
      exitUnlocked: this.exitUnlocked,
      endStats:
        this.phase === 'caught' || this.phase === 'escaped'
          ? {
              outcome: this.phase,
              elapsedSec: this.elapsedSec,
              itemsFound: this.escapeItems.length,
              stunsLanded: this.stunsLanded,
              batteriesUsed: this.batteriesUsed,
              timesHidden: this.timesHidden,
            }
          : null,
    };
    if (force || !this.disposed) {
      this.callbacks.onHudUpdate(snap);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    document.exitPointerLock?.();
    this.textures?.dispose();
    this.envTexture?.dispose();
    this.envTexture = null;
    this.audio.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.mount) {
      this.mount.removeChild(dom);
    }
  }
}
