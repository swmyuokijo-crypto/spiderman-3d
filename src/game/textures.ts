import * as THREE from 'three';

export interface FacadeTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughness: number;
  metalness: number;
}

export interface CityTextures {
  facades: FacadeTextureSet[];
  road: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  roadJunction: THREE.CanvasTexture;
  roadJunctionRoughness: THREE.CanvasTexture;
  roadNormal: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  rooftop: THREE.CanvasTexture;
  parkGrass: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  steamPuff: THREE.CanvasTexture;
  lightPool: THREE.CanvasTexture;
  headlightCone: THREE.CanvasTexture;
  // Suit fabrics for Advanced 2.0, Symbiote, Miles Morales
  suitRed: THREE.CanvasTexture;
  suitBlue: THREE.CanvasTexture;
  suitSymbiote: THREE.CanvasTexture;
  suitMilesBlack: THREE.CanvasTexture;
  suitMilesRed: THREE.CanvasTexture;
  suitNormal: THREE.CanvasTexture;
  webWingAlpha: THREE.CanvasTexture;
  webSplat: THREE.CanvasTexture;
  billboards: THREE.CanvasTexture[];
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(tex: THREE.CanvasTexture, maxAniso: number, isColor: boolean, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, maxAniso);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFacadeSet(
  seed: number,
  style: 'glassBlue' | 'glassTeal' | 'artDeco' | 'brick' | 'modernDark' | 'concrete',
  maxAniso: number
): FacadeTextureSet {
  const rand = seededRandom(seed);
  const w = 512;
  const h = 1024;
  const [albedoC, aCtx] = makeCanvas(w, h);
  const [emissiveC, eCtx] = makeCanvas(w, h);
  const [bumpC, bCtx] = makeCanvas(w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  let cols = 8;
  let rows = 20;
  let roughness = 0.28;
  let metalness = 0.65;
  let frameColor = '#212936';
  let baseColor = '#1c2a3a';

  if (style === 'glassBlue') {
    baseColor = '#1f3652';
    frameColor = '#111c2b';
    roughness = 0.14;
    metalness = 0.84;
    cols = 10;
    rows = 22;
  } else if (style === 'glassTeal') {
    baseColor = '#193b44';
    frameColor = '#0f2329';
    roughness = 0.16;
    metalness = 0.8;
    cols = 8;
    rows = 20;
  } else if (style === 'artDeco') {
    baseColor = '#a4947e';
    frameColor = '#7d6f5b';
    roughness = 0.68;
    metalness = 0.14;
    cols = 8;
    rows = 18;
  } else if (style === 'brick') {
    baseColor = '#7a4234';
    frameColor = '#562b20';
    roughness = 0.84;
    metalness = 0.06;
    cols = 6;
    rows = 14;
  } else if (style === 'modernDark') {
    baseColor = '#1d222b';
    frameColor = '#101319';
    roughness = 0.22;
    metalness = 0.7;
    cols = 10;
    rows = 24;
  } else {
    baseColor = '#6b7078';
    frameColor = '#4a4e56';
    roughness = 0.76;
    metalness = 0.1;
    cols = 6;
    rows = 16;
  }

  aCtx.fillStyle = frameColor;
  aCtx.fillRect(0, 0, w, h);

  // Subtle architectural stone/panel weathering variation
  for (let y = 0; y < h; y += 8) {
    const shade = (rand() - 0.5) * 18;
    aCtx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
    aCtx.fillRect(0, y, w, 4);
  }

  if (style === 'brick') {
    aCtx.strokeStyle = 'rgba(26,12,8,0.28)';
    aCtx.lineWidth = 2;
    for (let y = 0; y < h; y += 12) {
      aCtx.beginPath();
      aCtx.moveTo(0, y);
      aCtx.lineTo(w, y);
      aCtx.stroke();
    }
  }

  const cellW = w / cols;
  const cellH = h / rows;
  const padX = style.startsWith('glass') ? 4 : 9;
  const padY = style.startsWith('glass') ? 6 : 11;

  // Vertical Art Deco limestone pilasters
  if (style === 'artDeco') {
    for (let c = 0; c <= cols; c++) {
      aCtx.fillStyle = '#c4b39a';
      aCtx.fillRect(c * cellW - 4, 0, 8, h);
      bCtx.fillStyle = '#d8d8d8';
      bCtx.fillRect(c * cellW - 4, 0, 8, h);
    }
  }

  for (let r = 0; r < rows; r++) {
    const floorLitBias = rand() < 0.28 ? 0.72 : 0.26;
    // Spandrel structural floor band
    aCtx.fillStyle = baseColor;
    aCtx.fillRect(0, r * cellH, w, Math.max(4, padY - 1));

    // Mechanical dark louver floor every 12 floors
    const isMechFloor = style.startsWith('glass') && r > 0 && r % 12 === 0;
    if (isMechFloor) {
      aCtx.fillStyle = '#121822';
      aCtx.fillRect(0, r * cellH, w, cellH);
      continue;
    }

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + padX;
      const wy = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;

      // Sky-reflecting glass gradient + subtle diagonal curtain glint
      const grad = aCtx.createLinearGradient(wx, wy, wx + ww * 0.4, wy + wh);
      if (style.startsWith('glass') || style === 'modernDark') {
        const tint = rand() * 0.2;
        grad.addColorStop(0, `rgba(${115 + tint * 95}, ${158 + tint * 75}, ${212 + tint * 40}, 0.96)`);
        grad.addColorStop(0.5, `rgba(${32 + tint * 35}, ${54 + tint * 38}, ${86 + tint * 40}, 0.98)`);
        grad.addColorStop(1, `rgba(14, 22, 34, 1.0)`);
      } else {
        grad.addColorStop(0, '#3e536b');
        grad.addColorStop(1, '#141e28');
      }
      aCtx.fillStyle = grad;
      aCtx.fillRect(wx, wy, ww, wh);

      // Subtle window mullion divider inside wide panes
      if (ww > 34) {
        aCtx.fillStyle = 'rgba(15,20,28,0.45)';
        aCtx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      }

      // Recessed bump channel
      bCtx.fillStyle = '#2d2d2d';
      bCtx.fillRect(wx, wy, ww, wh);

      // Metallic sill glint
      aCtx.fillStyle = 'rgba(255,255,255,0.18)';
      aCtx.fillRect(wx, wy + wh - 2, ww, 2);

      // Warm/cool interior office glow + furniture silhouettes for ultra-realistic night skyline!
      if (rand() < floorLitBias) {
        const paletteRoll = rand();
        const lum = 0.58 + rand() * 0.42;
        let er = 255;
        let eg = 212;
        let eb = 132;
        if (paletteRoll > 0.72) {
          er = 165;
          eg = 218;
          eb = 255;
        } else if (paletteRoll > 0.9) {
          er = 255;
          eg = 175;
          eb = 128;
        }
        eCtx.fillStyle = `rgb(${Math.round(er * lum)},${Math.round(eg * lum)},${Math.round(eb * lum)})`;
        eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);

        // Ceiling strip glow + blind/desk silhouette
        if (rand() < 0.5) {
          eCtx.fillStyle = 'rgba(0,0,0,0.48)';
          const bh = wh * (0.28 + rand() * 0.3);
          eCtx.fillRect(wx + 2, wy + wh - bh, ww - 4, bh);
        }
        if (rand() < 0.3) {
          eCtx.fillStyle = 'rgba(0,0,0,0.35)';
          eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.28);
        }
      }
    }
  }

  // Vertical street-canyon Ambient Occlusion darkening at building base + crisp cornice shadow bands
  const baseAoGrad = aCtx.createLinearGradient(0, h, 0, h * 0.72);
  baseAoGrad.addColorStop(0, 'rgba(6, 9, 14, 0.72)');
  baseAoGrad.addColorStop(0.45, 'rgba(8, 12, 18, 0.28)');
  baseAoGrad.addColorStop(1, 'rgba(8, 12, 18, 0.0)');
  aCtx.fillStyle = baseAoGrad;
  aCtx.fillRect(0, h * 0.72, w, h * 0.28);

  const topAoGrad = aCtx.createLinearGradient(0, 0, 0, h * 0.09);
  topAoGrad.addColorStop(0, 'rgba(6, 9, 14, 0.42)');
  topAoGrad.addColorStop(1, 'rgba(6, 9, 14, 0.0)');
  aCtx.fillStyle = topAoGrad;
  aCtx.fillRect(0, 0, w, h * 0.09);

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), maxAniso, true, 1, 1),
    emissiveMap: configureTexture(new THREE.CanvasTexture(emissiveC), maxAniso, true, 1, 1),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpC), maxAniso, false, 1, 1),
    roughness,
    metalness,
  };
}

function createRoadTextures(maxAniso: number): { map: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [rc, rCtx] = makeCanvas(512, 512);
  const rand = seededRandom(404);

  ctx.fillStyle = '#20242b';
  ctx.fillRect(0, 0, 512, 512);

  // Base dry asphalt roughness (0.85 = gray ~217)
  rCtx.fillStyle = '#d9d9d9';
  rCtx.fillRect(0, 0, 512, 512);

  // Fine aggregate micro-grain
  for (let i = 0; i < 9500; i++) {
    const v = 24 + Math.floor(rand() * 30);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  // Subtle elongated tire-track polish & realistic damp patches (no polka-dot spots!)
  rCtx.fillStyle = 'rgba(135,135,135,0.45)';
  rCtx.fillRect(88, 0, 70, 512);
  rCtx.fillRect(354, 0, 70, 512);

  for (let p = 0; p < 10; p++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const rx = 28 + rand() * 44;
    const ry = 70 + rand() * 110;
    const g = rCtx.createRadialGradient(px, py, 8, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(95,95,95,0.38)');
    g.addColorStop(1, 'rgba(217,217,217,0)');
    rCtx.save();
    rCtx.translate(px, py);
    rCtx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  }

  // Subtle tire wear lanes
  ctx.fillStyle = 'rgba(10,12,16,0.28)';
  ctx.fillRect(92, 0, 62, 512);
  ctx.fillRect(358, 0, 62, 512);

  // Crisp double yellow center line
  ctx.fillStyle = '#e5b126';
  ctx.fillRect(246, 0, 7, 512);
  ctx.fillRect(260, 0, 7, 512);

  // Dashed lane lines
  ctx.fillStyle = '#dde2ea';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(124, y + 18, 6, 58);
    ctx.fillRect(382, y + 18, 6, 58);
  }

  // Bold white NYC zebra crosswalk stripes
  ctx.fillStyle = 'rgba(235,240,246,0.82)';
  for (let x = 28; x < 484; x += 48) {
    ctx.fillRect(x, 8, 24, 34);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 1, 1),
    roughness: configureTexture(new THREE.CanvasTexture(rc), maxAniso, false, 1, 1),
  };
}

function createRoadJunctionTextures(maxAniso: number): { map: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [rc, rCtx] = makeCanvas(512, 512);
  const rand = seededRandom(419);

  // Match exact road asphalt base (#20242b) and aggregate micro-grain without dashed lane lines
  ctx.fillStyle = '#20242b';
  ctx.fillRect(0, 0, 512, 512);

  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9800; i++) {
    const v = 24 + Math.floor(rand() * 30);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  // Subtle worn cross-traffic tire polish & damp asphalt patches
  for (let p = 0; p < 14; p++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const rad = 34 + rand() * 72;
    const g = rCtx.createRadialGradient(px, py, 6, px, py, rad);
    g.addColorStop(0, 'rgba(92,92,92,0.42)');
    g.addColorStop(1, 'rgba(212,212,212,0)');
    rCtx.fillStyle = g;
    rCtx.beginPath();
    rCtx.arc(px, py, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Very subtle dark manhole cover in corner of intersection
  const mhX = 164;
  const mhY = 348;
  ctx.fillStyle = '#181b21';
  ctx.beginPath();
  ctx.arc(mhX, mhY, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#333944';
  ctx.lineWidth = 2;
  ctx.stroke();

  return {
    map: configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 1, 1),
    roughness: configureTexture(new THREE.CanvasTexture(rc), maxAniso, false, 1, 1),
  };
}

function createFoliageTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(733);
  ctx.fillStyle = '#7c8c68';
  ctx.fillRect(0, 0, 256, 256);
  // Layered mottled leaf clusters for realistic organic tree canopies (no plastic sphere shading!)
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 4 + rand() * 11;
    const lum = 88 + Math.floor(rand() * 118);
    ctx.fillStyle = `rgba(${lum - 8}, ${Math.min(255, lum + 12)}, ${Math.max(40, lum - 28)}, 0.58)`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.55 + rand() * 0.45), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = `rgba(22, 34, 18, ${0.18 + rand() * 0.24})`;
    ctx.beginPath();
    ctx.arc(rand() * 256, rand() * 256, 3 + rand() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 2, 2);
}

function createSidewalkTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(505);
  ctx.fillStyle = '#8d9096';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 122 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v},${v - 2},0.32)`;
    ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  ctx.strokeStyle = 'rgba(48,52,58,0.52)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 4, 4);
}

function createRooftopTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(606);
  ctx.fillStyle = '#4f545c';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const v = 58 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  ctx.strokeStyle = 'rgba(28,32,38,0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 248);
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 2, 2);
}

function createParkGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(707);
  ctx.fillStyle = '#3c6e34';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const g = 90 + Math.floor(rand() * 54);
    const r = 44 + Math.floor(rand() * 26);
    const b = 34 + Math.floor(rand() * 20);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 4, 4);
}

function createSuitTexture(baseHex: string, webColor: string, accentHex: string | null, maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);

  // Subtle fabric panel shading gradient so suit doesn't read flat
  const panelGrad = ctx.createLinearGradient(0, 0, S, S);
  panelGrad.addColorStop(0, 'rgba(255,255,255,0.045)');
  panelGrad.addColorStop(0.5, 'rgba(0,0,0,0.03)');
  panelGrad.addColorStop(1, 'rgba(255,255,255,0.04)');
  ctx.fillStyle = panelGrad;
  ctx.fillRect(0, 0, S, S);

  // Ultra-fine micro-hex athletic carbon weave for realistic close-up cloth feel
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 0.85;
  for (let y = 0; y < S; y += 8) {
    for (let x = 0; x < S; x += 8) {
      const ox = ((y / 8) % 2) * 4;
      ctx.beginPath();
      ctx.moveTo(x + ox + 2, y);
      ctx.lineTo(x + ox + 6, y);
      ctx.lineTo(x + ox + 8, y + 4);
      ctx.lineTo(x + ox + 6, y + 8);
      ctx.lineTo(x + ox + 2, y + 8);
      ctx.lineTo(x + ox, y + 4);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Subtle dark diagonal tactical seam lines
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1.4;
  for (let i = -S; i < S * 2; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S * 0.5, S);
    ctx.stroke();
  }

  // Razor-fine raised web-line pattern (no chunky cartoon grid!)
  ctx.strokeStyle = webColor;
  ctx.lineWidth = 1.35;
  for (let y = 0; y <= S; y += 42) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= S; x += 42) {
      ctx.quadraticCurveTo(x + 21, y + 5, x + 42, y);
    }
    ctx.stroke();
  }
  for (let x = 0; x <= S; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 6, S * 0.33, x - 4, S * 0.66, x, S);
    ctx.stroke();
  }

  if (accentHex) {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.24;
    for (let i = -S; i < S * 2; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + S, S);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 2, 2);
}

function createWebSplatTexture(): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;
  ctx.clearRect(0, 0, S, S);

  // Soft translucent white silk splat center
  const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 58);
  rad.addColorStop(0, 'rgba(255,255,255,0.95)');
  rad.addColorStop(0.35, 'rgba(240,248,255,0.62)');
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(cx, cy, 58, 0, Math.PI * 2);
  ctx.fill();

  // Radial silk anchor strands gripping concrete/glass facade
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  const spokes = 12;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2 + Math.sin(i * 3.1) * 0.14;
    const len = 72 + ((i * 29) % 44);
    ctx.lineWidth = i % 2 === 0 ? 4.2 : 2.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(
      cx + Math.cos(a + 0.08) * len * 0.52,
      cy + Math.sin(a + 0.08) * len * 0.52,
      cx + Math.cos(a) * len,
      cy + Math.sin(a) * len
    );
    ctx.stroke();
  }

  // Concentric anchor web rings
  ctx.lineWidth = 1.6;
  for (const r of [24, 44, 66]) {
    ctx.beginPath();
    for (let i = 0; i <= spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const rr = r + (i % 2 === 0 ? 4 : -3);
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWebWingTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Translucent web membrane triangle
  ctx.fillStyle = 'rgba(235, 245, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(256, 12);
  ctx.quadraticCurveTo(180, 140, 18, 256);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Cross web ribs
  ctx.lineWidth = 2;
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(256 * (1 - t * 0.65), 12 + t * 230);
    ctx.stroke();
  }
  for (let r = 40; r <= 220; r += 36) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.05, Math.PI * 0.45);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterNormalTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(808);
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 12) {
      const wave = Math.sin(x * 0.08 + y * 0.06) * 20 + (rand() - 0.5) * 14;
      const r = Math.max(0, Math.min(255, 128 + wave));
      const g = Math.max(0, Math.min(255, 128 + Math.cos(y * 0.1 + x * 0.05) * 24));
      ctx.fillStyle = `rgb(${r},${g},245)`;
      ctx.fillRect(x, y, 14, 5);
    }
  }
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, false, 12, 12);
}

function createBillboardTexture(
  bg1: string,
  bg2: string,
  accent: string,
  headline: string,
  sub: string,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, bg1);
  grad.addColorStop(1, bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(445, 128, 100, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(headline, 28, 120);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 24px sans-serif';
  ctx.fillText(sub, 30, 168);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  return tex;
}

function createRoadNormalTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(909);
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, 256, 256);
  // Crisp micro-aggregate asphalt grain normal perturbation
  for (let i = 0; i < 6200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = Math.floor(108 + rand() * 40);
    const g = Math.floor(108 + rand() * 40);
    ctx.fillStyle = `rgb(${r},${g},248)`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle sealed asphalt cracks
  ctx.strokeStyle = 'rgb(96, 96, 232)';
  ctx.lineWidth = 1.5;
  for (let cr = 0; cr < 5; cr++) {
    let px = rand() * 256;
    let py = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let s = 0; s < 7; s++) {
      px += (rand() - 0.5) * 32;
      py += 16 + rand() * 20;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, false, 1, 1);
}

function createSidewalkBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(912);
  ctx.fillStyle = '#9a9a9a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const v = 135 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 3;
  for (let p = 0; p <= 256; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, false, 4, 4);
}

function createSuitNormalTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, S, S);
  // Crisp micro-hex weave relief matching 512px suit texture
  ctx.strokeStyle = '#9a9aff';
  ctx.lineWidth = 0.9;
  for (let y = 0; y < S; y += 8) {
    for (let x = 0; x < S; x += 8) {
      ctx.strokeRect(x + ((y / 8) % 2) * 4, y, 6, 6);
    }
  }
  // Fine raised web seam relief
  ctx.strokeStyle = '#6262f2';
  ctx.lineWidth = 1.6;
  for (let y = 0; y <= S; y += 42) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= S; x += 42) {
      ctx.quadraticCurveTo(x + 21, y + 5, x + 42, y);
    }
    ctx.stroke();
  }
  for (let x = 0; x <= S; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 6, S * 0.33, x - 4, S * 0.66, x, S);
    ctx.stroke();
  }
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, false, 2, 2);
}

function createSteamPuffTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(235, 244, 255, 0.55)');
  g.addColorStop(0.45, 'rgba(218, 232, 248, 0.24)');
  g.addColorStop(1, 'rgba(210, 224, 240, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLightPoolTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 228, 168, 0.65)');
  g.addColorStop(0.4, 'rgba(255, 200, 120, 0.26)');
  g.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHeadlightConeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  const g = ctx.createLinearGradient(64, 0, 64, 256);
  g.addColorStop(0, 'rgba(255, 248, 214, 0.52)');
  g.addColorStop(0.45, 'rgba(255, 236, 178, 0.16)');
  g.addColorStop(1, 'rgba(255, 230, 160, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(86, 0);
  ctx.lineTo(124, 256);
  ctx.lineTo(4, 256);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCityTextures(maxAniso: number): CityTextures {
  const facades: FacadeTextureSet[] = [
    createFacadeSet(101, 'glassBlue', maxAniso),
    createFacadeSet(202, 'glassTeal', maxAniso),
    createFacadeSet(303, 'artDeco', maxAniso),
    createFacadeSet(404, 'brick', maxAniso),
    createFacadeSet(505, 'modernDark', maxAniso),
    createFacadeSet(606, 'concrete', maxAniso),
  ];
  const roadPair = createRoadTextures(maxAniso);
  const junctionPair = createRoadJunctionTextures(maxAniso);
  const roadNormal = createRoadNormalTexture(maxAniso);
  const sidewalk = createSidewalkTexture(maxAniso);
  const sidewalkBump = createSidewalkBumpTexture(maxAniso);
  const rooftop = createRooftopTexture(maxAniso);
  const parkGrass = createParkGrassTexture(maxAniso);
  const foliage = createFoliageTexture(maxAniso);
  const waterNormal = createWaterNormalTexture(maxAniso);
  const contactShadow = createContactShadowTexture();
  const steamPuff = createSteamPuffTexture();
  const lightPool = createLightPoolTexture();
  const headlightCone = createHeadlightConeTexture();
  const suitRed = createSuitTexture('#9c121d', 'rgba(8,8,14,0.68)', null, maxAniso);
  const suitBlue = createSuitTexture('#0c224a', 'rgba(4,9,22,0.36)', null, maxAniso);
  const suitSymbiote = createSuitTexture('#090910', 'rgba(54,38,80,0.32)', '#c084fc', maxAniso);
  const suitMilesBlack = createSuitTexture('#0e1016', 'rgba(200,28,28,0.42)', '#ef4444', maxAniso);
  const suitMilesRed = createSuitTexture('#9e101a', 'rgba(8,8,14,0.68)', null, maxAniso);
  const suitNormal = createSuitNormalTexture(maxAniso);
  const webWingAlpha = createWebWingTexture();
  const webSplat = createWebSplatTexture();

  const billboards = [
    createBillboardTexture('#11182c', '#2a1632', '#e11d48', 'ОСКОРП', 'ЭНЕРГИЯ БУДУЩЕГО', maxAniso),
    createBillboardTexture('#0f2a38', '#143c44', '#f59e0b', 'МЕТРОПОЛИС', 'ФОНД ЭМИЛИ-МЭЙ', maxAniso),
    createBillboardTexture('#3a1414', '#181822', '#ef4444', 'БЮГЛ', 'СРОЧНЫЕ НОВОСТИ', maxAniso),
    createBillboardTexture('#102038', '#1c3b64', '#38bdf8', 'НЬЮ-ЙОРК', 'ПАТРУЛЬ 24/7', maxAniso),
  ];

  const dispose = () => {
    facades.forEach((f) => {
      f.map.dispose();
      f.emissiveMap.dispose();
      f.bumpMap.dispose();
    });
    roadPair.map.dispose();
    roadPair.roughness.dispose();
    junctionPair.map.dispose();
    junctionPair.roughness.dispose();
    roadNormal.dispose();
    sidewalk.dispose();
    sidewalkBump.dispose();
    rooftop.dispose();
    parkGrass.dispose();
    foliage.dispose();
    waterNormal.dispose();
    contactShadow.dispose();
    steamPuff.dispose();
    lightPool.dispose();
    headlightCone.dispose();
    suitRed.dispose();
    suitBlue.dispose();
    suitSymbiote.dispose();
    suitMilesBlack.dispose();
    suitMilesRed.dispose();
    suitNormal.dispose();
    webWingAlpha.dispose();
    webSplat.dispose();
    billboards.forEach((b) => b.dispose());
  };

  return {
    facades,
    road: roadPair.map,
    roadRoughness: roadPair.roughness,
    roadJunction: junctionPair.map,
    roadJunctionRoughness: junctionPair.roughness,
    roadNormal,
    sidewalk,
    sidewalkBump,
    rooftop,
    parkGrass,
    foliage,
    waterNormal,
    contactShadow,
    steamPuff,
    lightPool,
    headlightCone,
    suitRed,
    suitBlue,
    suitSymbiote,
    suitMilesBlack,
    suitMilesRed,
    suitNormal,
    webWingAlpha,
    webSplat,
    billboards,
    dispose,
  };
}
