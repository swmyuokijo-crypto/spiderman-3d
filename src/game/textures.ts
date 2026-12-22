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
  sidewalk: THREE.CanvasTexture;
  rooftop: THREE.CanvasTexture;
  parkGrass: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  suitRed: THREE.CanvasTexture;
  suitBlue: THREE.CanvasTexture;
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
  const w = 256;
  const h = 512;
  const [albedoC, aCtx] = makeCanvas(w, h);
  const [emissiveC, eCtx] = makeCanvas(w, h);
  const [bumpC, bCtx] = makeCanvas(w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  let cols = 8;
  let rows = 16;
  let roughness = 0.35;
  let metalness = 0.6;
  let frameColor = '#2a3342';
  let baseColor = '#1c2a3a';

  if (style === 'glassBlue') {
    baseColor = '#263a52';
    frameColor = '#172230';
    roughness = 0.18;
    metalness = 0.78;
    cols = 8;
    rows = 18;
  } else if (style === 'glassTeal') {
    baseColor = '#223e46';
    frameColor = '#16282e';
    roughness = 0.2;
    metalness = 0.74;
    cols = 6;
    rows = 16;
  } else if (style === 'artDeco') {
    baseColor = '#9b8d7a';
    frameColor = '#7d705e';
    roughness = 0.72;
    metalness = 0.12;
    cols = 6;
    rows = 14;
  } else if (style === 'brick') {
    baseColor = '#7c4637';
    frameColor = '#5d3226';
    roughness = 0.85;
    metalness = 0.05;
    cols = 6;
    rows = 12;
  } else if (style === 'modernDark') {
    baseColor = '#232730';
    frameColor = '#14171d';
    roughness = 0.28;
    metalness = 0.62;
    cols = 8;
    rows = 20;
  } else {
    baseColor = '#6f747a';
    frameColor = '#52565c';
    roughness = 0.78;
    metalness = 0.08;
    cols = 5;
    rows = 14;
  }

  aCtx.fillStyle = frameColor;
  aCtx.fillRect(0, 0, w, h);

  // Subtle horizontal stone/concrete bands or brick texture
  for (let y = 0; y < h; y += 6) {
    const shade = (rand() - 0.5) * 16;
    aCtx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 255})` : `rgba(0,0,0,${-shade / 255})`;
    aCtx.fillRect(0, y, w, 3);
  }

  if (style === 'brick') {
    aCtx.strokeStyle = 'rgba(30,15,10,0.22)';
    aCtx.lineWidth = 1;
    for (let y = 0; y < h; y += 8) {
      aCtx.beginPath();
      aCtx.moveTo(0, y);
      aCtx.lineTo(w, y);
      aCtx.stroke();
    }
  }

  const cellW = w / cols;
  const cellH = h / rows;
  const padX = style.startsWith('glass') ? 3 : 6;
  const padY = style.startsWith('glass') ? 4 : 7;

  // Vertical mullions for Art Deco
  if (style === 'artDeco') {
    for (let c = 0; c <= cols; c++) {
      aCtx.fillStyle = '#b4a58f';
      aCtx.fillRect(c * cellW - 2, 0, 4, h);
      bCtx.fillStyle = '#c8c8c8';
      bCtx.fillRect(c * cellW - 2, 0, 4, h);
    }
  }

  for (let r = 0; r < rows; r++) {
    const floorLitBias = rand() < 0.22 ? 0.65 : 0.28;
    // Slight spandrel line
    aCtx.fillStyle = baseColor;
    aCtx.fillRect(0, r * cellH, w, Math.max(2, padY - 1));

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + padX;
      const wy = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;

      // Sky reflection gradient on window glass
      const grad = aCtx.createLinearGradient(wx, wy, wx, wy + wh);
      if (style.startsWith('glass') || style === 'modernDark') {
        const tint = rand() * 0.18;
        grad.addColorStop(0, `rgba(${105 + tint * 100}, ${145 + tint * 80}, ${190 + tint * 50}, 0.92)`);
        grad.addColorStop(0.55, `rgba(${34 + tint * 40}, ${52 + tint * 40}, ${78 + tint * 40}, 0.96)`);
        grad.addColorStop(1, `rgba(18, 26, 38, 0.98)`);
      } else {
        grad.addColorStop(0, '#3a4c60');
        grad.addColorStop(1, '#18212b');
      }
      aCtx.fillStyle = grad;
      aCtx.fillRect(wx, wy, ww, wh);

      // Recessed window bump
      bCtx.fillStyle = '#383838';
      bCtx.fillRect(wx, wy, ww, wh);

      // Window sill highlight
      aCtx.fillStyle = 'rgba(255,255,255,0.12)';
      aCtx.fillRect(wx, wy + wh - 1, ww, 2);

      // Lit warm/cool interior windows for night emissive map
      if (rand() < floorLitBias) {
        const warm = rand() < 0.72;
        const lum = 0.55 + rand() * 0.45;
        const er = warm ? Math.round(255 * lum) : Math.round(165 * lum);
        const eg = warm ? Math.round(215 * lum) : Math.round(210 * lum);
        const eb = warm ? Math.round(135 * lum) : Math.round(255 * lum);
        eCtx.fillStyle = `rgb(${er},${eg},${eb})`;
        eCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);

        // Blind / interior furniture shadow silhouette
        if (rand() < 0.4) {
          eCtx.fillStyle = 'rgba(0,0,0,0.45)';
          eCtx.fillRect(wx + 1, wy + wh * (0.45 + rand() * 0.25), ww - 2, wh * 0.4);
        }
      }
    }
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), maxAniso, true, 1, 1),
    emissiveMap: configureTexture(new THREE.CanvasTexture(emissiveC), maxAniso, true, 1, 1),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpC), maxAniso, false, 1, 1),
    roughness,
    metalness,
  };
}

function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(404);
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 256, 256);

  // Asphalt micro-grain
  for (let i = 0; i < 4200; i++) {
    const v = 28 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  // Subtle tire wear lanes
  ctx.fillStyle = 'rgba(12,14,18,0.22)';
  ctx.fillRect(46, 0, 32, 256);
  ctx.fillRect(178, 0, 32, 256);

  // Double yellow center line
  ctx.fillStyle = '#d8a62a';
  ctx.fillRect(123, 0, 3, 256);
  ctx.fillRect(130, 0, 3, 256);

  // Dashed lane lines
  ctx.fillStyle = '#d2d7de';
  for (let y = 0; y < 256; y += 64) {
    ctx.fillRect(62, y + 8, 3, 30);
    ctx.fillRect(191, y + 8, 3, 30);
  }

  // Crosswalk hints on edge
  ctx.fillStyle = 'rgba(225,230,238,0.72)';
  for (let x = 16; x < 240; x += 24) {
    ctx.fillRect(x, 4, 12, 16);
  }

  return configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 1, 1);
}

function createSidewalkTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(505);
  ctx.fillStyle = '#8b8e92';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2000; i++) {
    const v = 120 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v},${v - 2},0.35)`;
    ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }

  ctx.strokeStyle = 'rgba(55,58,64,0.55)';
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
  ctx.fillStyle = '#535860';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    const v = 64 + Math.floor(rand() * 44);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  ctx.strokeStyle = 'rgba(30,34,40,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 248);
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 2, 2);
}

function createParkGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = seededRandom(707);
  ctx.fillStyle = '#3d6b35';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const g = 88 + Math.floor(rand() * 52);
    const r = 46 + Math.floor(rand() * 26);
    const b = 36 + Math.floor(rand() * 20);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 4, 4);
}

function createSuitTexture(baseHex: string, webColor: string, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle athletic micro-hex fabric weave
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      ctx.strokeRect(x, y, 16, 16);
    }
  }

  // Crisp black web pattern overlay
  ctx.strokeStyle = webColor;
  ctx.lineWidth = 2.2;
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 8, 128, x, 256);
    ctx.stroke();
  }

  return configureTexture(new THREE.CanvasTexture(c), maxAniso, true, 2, 2);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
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
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, false, 10, 10);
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

  // Graphic geometric motif
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(440, 128, 95, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText(headline, 28, 120);
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.font = '600 24px sans-serif';
  ctx.fillText(sub, 30, 168);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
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
  const road = createRoadTexture(maxAniso);
  const sidewalk = createSidewalkTexture(maxAniso);
  const rooftop = createRooftopTexture(maxAniso);
  const parkGrass = createParkGrassTexture(maxAniso);
  const waterNormal = createWaterNormalTexture(maxAniso);
  const contactShadow = createContactShadowTexture();
  const suitRed = createSuitTexture('#c81e24', 'rgba(12,12,16,0.78)', maxAniso);
  const suitBlue = createSuitTexture('#15356e', 'rgba(8,14,32,0.45)', maxAniso);
  const billboards = [
    createBillboardTexture('#131b30', '#2a1632', '#e11d48', 'МЕТРОПОЛИС', 'ТЕХНОЛОГИИ БУДУЩЕГО', maxAniso),
    createBillboardTexture('#0f2a38', '#143c44', '#f59e0b', 'ОСКОРП', 'ЧИСТАЯ ЭНЕРГИЯ 2027', maxAniso),
    createBillboardTexture('#3a1414', '#181822', '#ef4444', 'БЮГЛ', 'ГЛАВНЫЕ НОВОСТИ ГОРОДА', maxAniso),
    createBillboardTexture('#1b2434', '#263a5c', '#38bdf8', 'НЬЮ-ЙОРК', 'ОТКРЫТАЯ АРЕНА · 24/7', maxAniso),
  ];

  const dispose = () => {
    facades.forEach((f) => {
      f.map.dispose();
      f.emissiveMap.dispose();
      f.bumpMap.dispose();
    });
    road.dispose();
    sidewalk.dispose();
    rooftop.dispose();
    parkGrass.dispose();
    waterNormal.dispose();
    contactShadow.dispose();
    suitRed.dispose();
    suitBlue.dispose();
    billboards.forEach((b) => b.dispose());
  };

  return {
    facades,
    road,
    sidewalk,
    rooftop,
    parkGrass,
    waterNormal,
    contactShadow,
    suitRed,
    suitBlue,
    billboards,
    dispose,
  };
}
