import * as THREE from 'three';

export interface TexturePack {
  wallpaperAlbedo: THREE.CanvasTexture;
  wallpaperBump: THREE.CanvasTexture;
  woodFloorAlbedo: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  marbleFloorAlbedo: THREE.CanvasTexture;
  stoneFloorAlbedo: THREE.CanvasTexture;
  carpetAlbedo: THREE.CanvasTexture;
  ceilingAlbedo: THREE.CanvasTexture;
  darkOakAlbedo: THREE.CanvasTexture;
  darkOakBump: THREE.CanvasTexture;
  jeffFaceAlbedo: THREE.CanvasTexture;
  jeffHoodieAlbedo: THREE.CanvasTexture;
  jeffClothBump: THREE.CanvasTexture;
  windowGlassAlbedo: THREE.CanvasTexture;
  paintingTextures: THREE.CanvasTexture[];
  contactShadowTex: THREE.CanvasTexture;
  flameGlowTex: THREE.CanvasTexture;
  clockDialTex: THREE.CanvasTexture;
  woodRoughnessMap: THREE.CanvasTexture;
  veinedMarbleAlbedo: THREE.CanvasTexture;
  velvetTuftAlbedo: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function createWallpaper(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Dark aged Victorian green-charcoal base
  ctx.fillStyle = '#262925';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle vertical stripes
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(20, 18, 15, 0.36)';
    ctx.fillRect(x, 0, 22, 512);
    bctx.fillStyle = '#5c5c5c';
    bctx.fillRect(x, 0, 22, 512);
  }

  // Damask diamond floral motif
  ctx.strokeStyle = 'rgba(130, 118, 92, 0.24)';
  ctx.fillStyle = 'rgba(110, 102, 82, 0.16)';
  ctx.lineWidth = 2;
  bctx.fillStyle = '#9b9b9b';
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 128 + (row % 2 === 0 ? 64 : 0);
      const cy = row * 128 + 64;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 34);
      ctx.quadraticCurveTo(cx + 22, cy - 12, cx + 18, cy);
      ctx.quadraticCurveTo(cx + 22, cy + 12, cx, cy + 34);
      ctx.quadraticCurveTo(cx - 22, cy + 12, cx - 18, cy);
      ctx.quadraticCurveTo(cx - 22, cy - 12, cx, cy - 34);
      ctx.fill();
      ctx.stroke();

      bctx.beginPath();
      bctx.arc(cx, cy, 14, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  // Lower dark mahogany wainscoting (bottom 26% of wall)
  const wainscotY = 376;
  ctx.fillStyle = '#1f1611';
  ctx.fillRect(0, wainscotY, 512, 512 - wainscotY);
  // Chair rail molding
  ctx.fillStyle = '#3a291f';
  ctx.fillRect(0, wainscotY - 8, 512, 12);
  ctx.fillStyle = '#0e0a07';
  ctx.fillRect(0, wainscotY + 4, 512, 4);
  bctx.fillStyle = '#d8d8d8';
  bctx.fillRect(0, wainscotY - 8, 512, 12);

  // Recessed wood panels on wainscoting
  for (let px = 16; px < 512; px += 128) {
    ctx.strokeStyle = '#3b2b21';
    ctx.lineWidth = 4;
    ctx.strokeRect(px, wainscotY + 20, 96, 98);
    ctx.fillStyle = '#17100c';
    ctx.fillRect(px + 6, wainscotY + 26, 84, 86);
    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 5;
    bctx.strokeRect(px, wainscotY + 20, 96, 98);
  }

  // Crown molding at top
  ctx.fillStyle = '#2d251e';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillStyle = '#14110e';
  ctx.fillRect(0, 22, 512, 6);

  // Grime, water stains & age speckles
  const topGrad = ctx.createLinearGradient(0, 22, 0, 170);
  topGrad.addColorStop(0, 'rgba(10, 8, 6, 0.55)');
  topGrad.addColorStop(1, 'rgba(10, 8, 6, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 22, 512, 148);

  const botGrad = ctx.createLinearGradient(0, wainscotY - 90, 0, wainscotY);
  botGrad.addColorStop(0, 'rgba(10, 8, 6, 0)');
  botGrad.addColorStop(1, 'rgba(12, 10, 8, 0.65)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, wainscotY - 90, 512, 90);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = Math.random() * 3 + 0.5;
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.16})`;
    ctx.fillRect(x, y, r, r * 2);
  }

  return [
    configureTex(c, true, aniso, 1, 1, true),
    configureTex(bc, false, aniso, 1, 1, true),
  ];
}

function createWoodFloor(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  ctx.fillStyle = '#2d1e15';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const shade = Math.floor(Math.random() * 20 - 10);
      ctx.fillStyle = `rgb(${54 + shade}, ${35 + Math.floor(shade * 0.6)}, ${23 + Math.floor(shade * 0.4)})`;
      ctx.fillRect(x + 2, y + 2, 252, plankH - 4);

      // Grain streaks
      for (let g = 0; g < 18; g++) {
        const gy = y + 3 + Math.random() * (plankH - 6);
        ctx.fillStyle = `rgba(18, 10, 5, ${0.12 + Math.random() * 0.22})`;
        ctx.fillRect(x + 2, gy, 252, 1.5);
        bctx.fillStyle = `rgba(60,60,60,0.3)`;
        bctx.fillRect(x + 2, gy, 252, 1.5);
      }

      // Plank seams
      ctx.fillStyle = '#120b07';
      ctx.fillRect(x, y, 256, 3);
      ctx.fillRect(x, y, 3, plankH);
      bctx.fillStyle = '#202020';
      bctx.fillRect(x, y, 256, 4);
      bctx.fillRect(x, y, 4, plankH);
    }
  }

  return [
    configureTex(c, true, aniso, 16, 16, true),
    configureTex(bc, false, aniso, 16, 16, true),
  ];
}

function createMarbleFloor(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const sz = 128;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const dark = (r + col) % 2 === 0;
      ctx.fillStyle = dark ? '#202226' : '#858078';
      ctx.fillRect(col * sz, r * sz, sz, sz);

      // Subtle marble veins
      ctx.strokeStyle = dark ? 'rgba(95,98,108,0.22)' : 'rgba(55,50,45,0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(col * sz + Math.random() * 40, r * sz);
      ctx.bezierCurveTo(
        col * sz + 60,
        r * sz + 45,
        col * sz + 30,
        r * sz + 90,
        col * sz + 110,
        r * sz + sz
      );
      ctx.stroke();

      ctx.strokeStyle = '#0e0f12';
      ctx.lineWidth = 3;
      ctx.strokeRect(col * sz, r * sz, sz, sz);
    }
  }
  // Age grime
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = `rgba(12, 10, 8, ${Math.random() * 0.14})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 5, 5);
  }
  return configureTex(c, true, aniso, 2, 2, true);
}

function createStoneFloor(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#1b1d1f';
  ctx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      const v = 38 + Math.floor(Math.random() * 18);
      ctx.fillStyle = `rgb(${v}, ${v + 1}, ${v + 3})`;
      ctx.fillRect(col * 128 + 4, r * 128 + 4, 120, 120);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.22})`;
        ctx.fillRect(col * 128 + 4 + Math.random() * 116, r * 128 + 4 + Math.random() * 116, 4, 4);
      }
    }
  }
  return configureTex(c, true, aniso, 2, 2, true);
}

function createCarpet(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#4e1318';
  ctx.fillRect(0, 0, 256, 512);

  // Vertical-only gold filigree side borders (seamless UV wrap along runner length)
  ctx.fillStyle = '#9c7c48';
  ctx.fillRect(7, 0, 10, 512);
  ctx.fillRect(239, 0, 10, 512);
  ctx.fillStyle = '#24080a';
  ctx.fillRect(24, 0, 4, 512);
  ctx.fillRect(228, 0, 4, 512);

  // Diamond center pattern
  ctx.fillStyle = '#2f0a0e';
  for (let y = 64; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(128, y - 42);
    ctx.lineTo(176, y);
    ctx.lineTo(128, y + 42);
    ctx.lineTo(80, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8b6d3f';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.14})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 3, 3);
  }
  return configureTex(c, true, aniso, 1, 8, true);
}

function createCeiling(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#1f1d1b';
  ctx.fillRect(0, 0, 512, 512);
  // Coffered beams
  ctx.strokeStyle = '#2e251f';
  ctx.lineWidth = 22;
  ctx.strokeRect(0, 0, 512, 512);
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`;
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, Math.random() * 14 + 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTex(c, true, aniso, 11, 11, true);
}

function createDarkOak(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#362216';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 256;
    ctx.fillStyle = `rgba(18, 10, 5, ${0.15 + Math.random() * 0.25})`;
    ctx.fillRect(0, y, 256, 1 + Math.random() * 3);
    bctx.fillStyle = `rgba(45,45,45,0.4)`;
    bctx.fillRect(0, y, 256, 1.5);
  }
  return [
    configureTex(c, true, aniso, 1, 1, true),
    configureTex(bc, false, aniso, 1, 1, true),
  ];
}

/**
 * Iconic terrifying Jeff the Killer face texture:
 * burned alabaster-white skin, deep black charred eyelids, wide unblinking
 * bloodshot eyes, ear-to-ear carved crimson smile with exposed teeth lines.
 */
function createJeffFace(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);

  // Sickly bleached-porcelain burned skin with cool bruised shadow falloff
  const grad = ctx.createRadialGradient(256, 228, 28, 256, 256, 268);
  grad.addColorStop(0, '#f3efe7');
  grad.addColorStop(0.55, '#d9d1c7');
  grad.addColorStop(0.84, '#a69a92');
  grad.addColorStop(1, '#6f6462');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Mottled chemical-burn scarring and subtle cool temple bruise contours
  for (let i = 0; i < 85; i++) {
    const shade = i % 3 === 0 ? 'rgba(92, 74, 72, 0.08)' : 'rgba(130, 118, 108, 0.06)';
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, Math.random() * 24 + 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep hollowed sunken pitch-black sockets (pure void so glowing white eyes pierce out!)
  const drawEye = (cx: number, cy: number) => {
    const sock = ctx.createRadialGradient(cx, cy + 2, 14, cx, cy + 2, 78);
    sock.addColorStop(0, '#010102');
    sock.addColorStop(0.55, '#070406');
    sock.addColorStop(0.78, 'rgba(28, 16, 18, 0.72)');
    sock.addColorStop(1, 'rgba(38, 24, 24, 0)');
    ctx.fillStyle = sock;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 68, 60, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sunken bruised soot tears & hollows dripping down cheekbones
    const under = ctx.createLinearGradient(cx, cy + 28, cx, cy + 104);
    under.addColorStop(0, 'rgba(12, 7, 10, 0.85)');
    under.addColorStop(1, 'rgba(12, 7, 10, 0)');
    ctx.fillStyle = under;
    ctx.fillRect(cx - 46, cy + 22, 92, 82);

    // Subtle raw rim inside the hollow pit
    ctx.strokeStyle = 'rgba(72, 10, 14, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 39, 32, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Deep pitch interior
    ctx.fillStyle = '#020203';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 37, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  drawEye(184, 202);
  drawEye(328, 202);

  // Gaunt sunken cheek & temple shading for skull-like adult bone structure
  for (const side of [-1, 1]) {
    const hollow = ctx.createRadialGradient(256 + side * 124, 276, 10, 256 + side * 124, 276, 68);
    hollow.addColorStop(0, 'rgba(36, 26, 28, 0.56)');
    hollow.addColorStop(1, 'rgba(36, 26, 28, 0)');
    ctx.fillStyle = hollow;
    ctx.beginPath();
    ctx.ellipse(256 + side * 124, 276, 64, 52, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted nasal bridge shading + shadowed dark nostrils
  const noseShade = ctx.createLinearGradient(236, 210, 276, 210);
  noseShade.addColorStop(0, 'rgba(54, 42, 42, 0.45)');
  noseShade.addColorStop(0.45, 'rgba(248, 244, 238, 0.28)');
  noseShade.addColorStop(0.55, 'rgba(248, 244, 238, 0.28)');
  noseShade.addColorStop(1, 'rgba(54, 42, 42, 0.45)');
  ctx.fillStyle = noseShade;
  ctx.beginPath();
  ctx.moveTo(246, 208);
  ctx.lineTo(232, 286);
  ctx.lineTo(280, 286);
  ctx.lineTo(266, 208);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#140b0c';
  ctx.beginPath();
  ctx.ellipse(244, 290, 6.2, 4.4, -0.35, 0, Math.PI * 2);
  ctx.ellipse(268, 290, 6.2, 4.4, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Sharp furrowed burn creases across brow
  ctx.strokeStyle = 'rgba(40, 30, 30, 0.38)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(154 + i * 12, 126 + i * 11);
    ctx.quadraticCurveTo(256, 114 + i * 12, 358 - i * 12, 126 + i * 11);
    ctx.stroke();
  }

  // Jagged ear-to-ear dark void grin with bruised flesh & uneven sharp tooth lines
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#210407';
  ctx.lineWidth = 54;
  ctx.beginPath();
  ctx.moveTo(58, 272);
  ctx.quadraticCurveTo(256, 476, 454, 272);
  ctx.stroke();

  ctx.strokeStyle = '#5c060c';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(68, 278);
  ctx.quadraticCurveTo(256, 464, 444, 278);
  ctx.stroke();

  ctx.strokeStyle = '#040102';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(92, 298);
  ctx.quadraticCurveTo(256, 442, 420, 298);
  ctx.stroke();

  // Jagged sharp irregular teeth silhouettes along upper & lower abyss edges
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = 114 + t * 284;
    const curveY = 332 + Math.sin(t * Math.PI) * 44;
    const jitter = ((i * 11) % 5) - 2;
    const h = 11 + ((i * 7) % 9);
    ctx.fillStyle = i % 2 === 0 ? '#d8d0bc' : '#afa691';
    ctx.beginPath();
    ctx.moveTo(x - 7, curveY - 14 + jitter);
    ctx.lineTo(x + 7, curveY - 14 + jitter);
    ctx.lineTo(x + (i % 2 === 0 ? -1 : 1), curveY - 14 + h + jitter);
    ctx.closePath();
    ctx.fill();
  }

  // Feathered dried blood drips from cheek slash corners
  ctx.fillStyle = '#58050a';
  for (const bx of [98, 128, 166, 212, 298, 344, 388, 412]) {
    const by = bx < 185 || bx > 330 ? 308 : 386;
    const len = 18 + Math.random() * 58;
    const w = 2.0 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.moveTo(bx - w, by);
    ctx.lineTo(bx + w, by);
    ctx.lineTo(bx + w * 0.35, by + len);
    ctx.arc(bx, by + len, w * 0.62, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }

  return configureTex(c, true, aniso, 1, 1, false);
}

function createJeffHoodie(aniso: number): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);

  // Weathered tattered ash-grey cotton fleece (reads unmistakably grey even in dark manor lighting)
  ctx.fillStyle = '#7e8185';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Subtle cross-hatch fabric weave & rough micro-noise speckles
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(38,40,44,0.18)' : 'rgba(182,185,190,0.11)';
    ctx.fillRect(0, y, 512, 1.6);
    bctx.fillStyle = y % 6 === 0 ? 'rgba(42,42,42,0.45)' : 'rgba(205,205,205,0.28)';
    bctx.fillRect(0, y, 512, 1.5);
  }
  for (let x = 0; x < 512; x += 4) {
    bctx.fillStyle = x % 8 === 0 ? 'rgba(60,60,60,0.25)' : 'rgba(190,190,190,0.18)';
    bctx.fillRect(x, 0, 1.5, 512);
  }

  // Heavy organic grime grain & frayed mottling noise
  for (let i = 0; i < 1600; i++) {
    const nx = (i * 97 + (i % 13) * 41) % 512;
    const ny = (i * 193 + (i % 29) * 23) % 512;
    const nr = 1 + (i % 4);
    const dark = i % 2 === 0;
    ctx.fillStyle = dark ? 'rgba(44,46,50,0.2)' : 'rgba(168,172,178,0.15)';
    ctx.fillRect(nx, ny, nr, nr + (i % 3));
    bctx.fillStyle = dark ? 'rgba(30,30,30,0.34)' : 'rgba(220,220,220,0.24)';
    bctx.fillRect(nx, ny, nr, nr);
  }

  // Soft vertical cloth drape folds (deep weathered crease shadows)
  for (let i = 0; i < 18; i++) {
    const fx = i * 29 + Math.sin(i * 1.9) * 10;
    const fold = ctx.createLinearGradient(fx - 16, 0, fx + 16, 0);
    fold.addColorStop(0, 'rgba(34,36,40,0)');
    fold.addColorStop(0.5, `rgba(30,32,36,${0.22 + (i % 3) * 0.08})`);
    fold.addColorStop(1, 'rgba(34,36,40,0)');
    ctx.fillStyle = fold;
    ctx.fillRect(fx - 16, 0, 32, 512);

    const bfold = bctx.createLinearGradient(fx - 16, 0, fx + 16, 0);
    bfold.addColorStop(0, 'rgba(128,128,128,0)');
    bfold.addColorStop(0.5, 'rgba(24,24,24,0.42)');
    bfold.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = bfold;
    bctx.fillRect(fx - 16, 0, 32, 512);
  }

  // Grime, mud & soot darkening toward hem & seams
  const grime = ctx.createLinearGradient(0, 220, 0, 512);
  grime.addColorStop(0, 'rgba(42,44,48,0)');
  grime.addColorStop(0.68, 'rgba(38,40,44,0.34)');
  grime.addColorStop(1, 'rgba(28,30,34,0.62)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 220, 512, 292);

  // Subtle tattered rip gashes & frayed thread slashes
  ctx.strokeStyle = 'rgba(8,6,8,0.85)';
  ctx.lineWidth = 3.5;
  bctx.strokeStyle = 'rgba(0,0,0,0.9)';
  bctx.lineWidth = 5;
  const rips: Array<[number, number, number, number]> = [
    [118, 220, 162, 248],
    [320, 180, 376, 198],
    [186, 390, 232, 412],
    [298, 340, 342, 372],
    [76, 442, 134, 460],
    [390, 428, 446, 452],
  ];
  rips.forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 + 8);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(x1, y1);
    bctx.lineTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 + 8);
    bctx.lineTo(x2, y2);
    bctx.stroke();
  });

  // Dark soaked dried blood smears and splatters
  const drawOrganicStain = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    const g = ctx.createRadialGradient(cx, cy, rx * 0.15, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, `rgba(54, 4, 7, ${alpha})`);
    g.addColorStop(0.55, `rgba(74, 8, 11, ${alpha * 0.72})`);
    g.addColorStop(1, 'rgba(38, 4, 6, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (Math.random() - 0.5) * 0.6, 0, Math.PI * 2);
    ctx.fill();

    for (let d = 0; d < 6; d++) {
      const dx = cx + (Math.random() - 0.5) * rx * 1.25;
      const dl = 20 + Math.random() * 82;
      ctx.fillStyle = `rgba(56, 5, 8, ${alpha * 0.85})`;
      ctx.fillRect(dx, cy, 2 + Math.random() * 2.5, dl);
    }

    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = Math.random() * Math.max(rx, ry) * 2.1;
      const sr = 1 + Math.random() * 4;
      ctx.fillStyle = Math.random() > 0.35 ? 'rgba(72, 6, 9, 0.82)' : 'rgba(26, 3, 5, 0.78)';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawOrganicStain(236, 166, 42, 48, 0.84);
  drawOrganicStain(274, 224, 28, 36, 0.72);
  drawOrganicStain(158, 290, 26, 38, 0.74);
  drawOrganicStain(354, 250, 22, 32, 0.65);
  drawOrganicStain(258, 388, 34, 28, 0.62);

  return [
    configureTex(c, true, aniso, 1, 1, true),
    configureTex(bc, false, aniso, 2, 2, true),
  ];
}

function createWindowGlass(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#365078');
  grad.addColorStop(0.45, '#1d2f4d');
  grad.addColorStop(1, '#0b111c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Moon disc halo
  const moon = ctx.createRadialGradient(128, 128, 10, 128, 128, 95);
  moon.addColorStop(0, 'rgba(220, 234, 255, 0.9)');
  moon.addColorStop(0.35, 'rgba(130, 165, 215, 0.35)');
  moon.addColorStop(1, 'rgba(40, 65, 110, 0)');
  ctx.fillStyle = moon;
  ctx.fillRect(0, 0, 256, 512);

  // Twisted dead tree branches silhouetted outside
  ctx.strokeStyle = '#07090f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(20, 512);
  ctx.quadraticCurveTo(90, 320, 155, 190);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(100, 310);
  ctx.lineTo(220, 250);
  ctx.moveTo(135, 235);
  ctx.lineTo(65, 175);
  ctx.stroke();

  // Rain streaks
  ctx.strokeStyle = 'rgba(200, 220, 245, 0.22)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 60; i++) {
    const rx = Math.random() * 256;
    const ry = Math.random() * 480;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 5, ry + 26);
    ctx.stroke();
  }

  return configureTex(c, true, aniso, 1, 1, false);
}

function createPaintings(aniso: number): THREE.CanvasTexture[] {
  const palette = [
    ['#1d1410', '#4f2c1f', '#b59d82'],
    ['#0e1318', '#2a343d', '#9ba3ad'],
    ['#1f1012', '#521d20', '#c4b09a'],
  ];
  return palette.map(([bg, coat, face], idx) => {
    const [c, ctx] = makeCanvas(256, 320);
    const g = ctx.createRadialGradient(128, 120, 10, 128, 160, 190);
    g.addColorStop(0, coat);
    g.addColorStop(1, bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 320);

    // Eerie silhouetted Victorian portrait bust
    ctx.fillStyle = '#0c090a';
    ctx.beginPath();
    ctx.ellipse(128, 285, 92, 95, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pale face
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.ellipse(128, 128, 42, 54, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shadowed hollowed eyes
    ctx.fillStyle = idx === 2 ? '#59080c' : '#090708';
    ctx.beginPath();
    ctx.ellipse(110, 120, 8, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(146, 120, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Scratch marks across canvas
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 60 + idx * 20);
    ctx.lineTo(210, 220 - idx * 10);
    ctx.stroke();

    return configureTex(c, true, aniso, 1, 1, false);
  });
}

function createContactShadow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createFlameGlow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 236, 175, 0.95)');
  g.addColorStop(0.24, 'rgba(255, 168, 72, 0.55)');
  g.addColorStop(0.58, 'rgba(180, 74, 20, 0.16)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createClockDial(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 124);
  g.addColorStop(0, '#ded1b4');
  g.addColorStop(0.85, '#b8a686');
  g.addColorStop(1, '#7a694e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#211912';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 98, 0, Math.PI * 2);
  ctx.stroke();

  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#1b140f';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  romans.forEach((r, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(r, 128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80);
  });

  // Hands frozen near midnight (00:00)
  ctx.strokeStyle = '#140f0c';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128, 72);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(148, 52);
  ctx.stroke();

  return configureTex(c, true, aniso, 1, 1, false);
}

function createWoodRoughness(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#929292';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 256;
    const v = 90 + Math.floor(Math.random() * 95);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 2 + Math.random() * 5);
  }
  return configureTex(c, false, aniso, 16, 16, true);
}

function createVeinedMarble(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5c5854';
  ctx.fillRect(0, 0, 512, 512);

  // Warm mottled stone clouds
  for (let i = 0; i < 42; i++) {
    const x = (i * 173) % 512;
    const y = (i * 293) % 512;
    const r = 45 + (i % 6) * 28;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const tone = i % 2 === 0 ? 'rgba(130, 124, 116, 0.24)' : 'rgba(38, 35, 33, 0.28)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Flowing dark charcoal and faint pale mineral veins
  for (let v = 0; v < 18; v++) {
    ctx.beginPath();
    let vx = (v * 67) % 512;
    let vy = 0;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 16; s++) {
      vx += Math.sin(s * 0.9 + v * 1.7) * 28 + (v % 2 === 0 ? 12 : -10);
      vy += 34;
      ctx.lineTo(vx, vy);
    }
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(205, 198, 188, 0.16)' : 'rgba(24, 21, 20, 0.34)';
    ctx.lineWidth = v % 4 === 0 ? 2.8 : 1.3;
    ctx.stroke();
  }

  return configureTex(c, true, aniso, 1, 1, true);
}

function createVelvetTuft(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#5e141c';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle woven velvet sheen bands
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(135, 38, 48, 0.16)' : 'rgba(36, 4, 8, 0.18)';
    ctx.fillRect(0, y, 256, 2);
  }

  // Chesterfield diamond stitching creases
  const step = 64;
  ctx.strokeStyle = 'rgba(24, 4, 7, 0.55)';
  ctx.lineWidth = 3;
  for (let i = -256; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 256, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }

  // Soft pillowed highlights inside each diamond
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const cx = col * step + (row % 2 === 0 ? 0 : step / 2);
      const cy = row * (step / 2);
      const g = ctx.createRadialGradient(cx, cy - 4, 2, cx, cy, 24);
      g.addColorStop(0, 'rgba(168, 52, 62, 0.25)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureTex(c, true, aniso, 2, 1, true);
}

export function createTexturePack(rawAnisotropy: number): TexturePack {
  const anisotropy = Math.min(4, Math.max(1, rawAnisotropy));
  const [wallpaperAlbedo, wallpaperBump] = createWallpaper(anisotropy);
  const [woodFloorAlbedo, woodFloorBump] = createWoodFloor(anisotropy);
  const marbleFloorAlbedo = createMarbleFloor(anisotropy);
  const stoneFloorAlbedo = createStoneFloor(anisotropy);
  const carpetAlbedo = createCarpet(anisotropy);
  const ceilingAlbedo = createCeiling(anisotropy);
  const [darkOakAlbedo, darkOakBump] = createDarkOak(anisotropy);
  const jeffFaceAlbedo = createJeffFace(anisotropy);
  const [jeffHoodieAlbedo, jeffClothBump] = createJeffHoodie(anisotropy);
  const windowGlassAlbedo = createWindowGlass(anisotropy);
  const paintingTextures = createPaintings(anisotropy);
  const contactShadowTex = createContactShadow();
  const flameGlowTex = createFlameGlow();
  const clockDialTex = createClockDial(anisotropy);
  const woodRoughnessMap = createWoodRoughness(anisotropy);
  const veinedMarbleAlbedo = createVeinedMarble(anisotropy);
  const velvetTuftAlbedo = createVelvetTuft(anisotropy);

  const all: THREE.Texture[] = [
    wallpaperAlbedo,
    wallpaperBump,
    woodFloorAlbedo,
    woodFloorBump,
    marbleFloorAlbedo,
    stoneFloorAlbedo,
    carpetAlbedo,
    ceilingAlbedo,
    darkOakAlbedo,
    darkOakBump,
    jeffFaceAlbedo,
    jeffHoodieAlbedo,
    jeffClothBump,
    windowGlassAlbedo,
    contactShadowTex,
    flameGlowTex,
    clockDialTex,
    woodRoughnessMap,
    veinedMarbleAlbedo,
    velvetTuftAlbedo,
    ...paintingTextures,
  ];

  return {
    wallpaperAlbedo,
    wallpaperBump,
    woodFloorAlbedo,
    woodFloorBump,
    marbleFloorAlbedo,
    stoneFloorAlbedo,
    carpetAlbedo,
    ceilingAlbedo,
    darkOakAlbedo,
    darkOakBump,
    jeffFaceAlbedo,
    jeffHoodieAlbedo,
    jeffClothBump,
    windowGlassAlbedo,
    paintingTextures,
    contactShadowTex,
    flameGlowTex,
    clockDialTex,
    woodRoughnessMap,
    veinedMarbleAlbedo,
    velvetTuftAlbedo,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
