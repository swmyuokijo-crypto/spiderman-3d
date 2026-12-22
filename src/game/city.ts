import * as THREE from 'three';
import type { CityTextures } from './textures';
import type { BuildingCollider, Vec3, WindTunnel } from './types';
import { BLOCK_SIZE, CELL_STRIDE, CITY_HALF_EXTENT, ROAD_WIDTH } from './types';

export interface TrafficCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  lanePos: number;
  pos: number;
  dir: 1 | -1;
  speed: number;
  limit: number;
  length: number;
  width: number;
  height: number;
  isPolice?: boolean;
}

export interface PoliceLightRig {
  red: THREE.MeshBasicMaterial;
  blue: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

export interface WindTunnelVisual {
  tunnel: WindTunnel;
  rings: THREE.Mesh[];
  beam: THREE.Mesh;
}

export interface PedestrianNpc {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  lanePos: number;
  pos: number;
  dir: 1 | -1;
  speed: number;
  limit: number;
  walkPhase: number;
}

export interface CollectibleToken {
  id: string;
  mesh: THREE.Group;
  pos: Vec3;
  collected: boolean;
}

export interface SteamPlume {
  sprites: THREE.Mesh[];
  origin: THREE.Vector3;
  phaseOffset: number;
}

export interface HelicopterRig {
  group: THREE.Group;
  mainRotor: THREE.Object3D;
  tailRotor: THREE.Object3D;
  strobeRed: THREE.MeshBasicMaterial;
  orbitRadius: number;
  orbitHeight: number;
  orbitSpeed: number;
  angle: number;
}

export interface CityBird {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  orbitCenter: THREE.Vector3;
  radius: number;
  speed: number;
  angle: number;
  height: number;
  flapPhase: number;
}

export interface CityBuildResult {
  group: THREE.Group;
  colliders: BuildingCollider[];
  facadeMaterials: THREE.MeshStandardMaterial[];
  roadMaterials: THREE.MeshStandardMaterial[];
  streetLampBulbs: THREE.MeshBasicMaterial;
  carHeadlights: THREE.MeshBasicMaterial;
  lampPoolMat: THREE.MeshBasicMaterial;
  headlightConeMat: THREE.MeshBasicMaterial;
  traffic: TrafficCar[];
  policeLights: PoliceLightRig[];
  pedestrians: PedestrianNpc[];
  collectibles: CollectibleToken[];
  windTunnels: WindTunnel[];
  windTunnelVisuals: WindTunnelVisual[];
  searchlights: THREE.Group[];
  steamPlumes: SteamPlume[];
  helicopter: HelicopterRig;
  birds: CityBird[];
  beaconMat: THREE.MeshBasicMaterial;
  waterMesh: THREE.Mesh;
  billboardMats: THREE.MeshStandardMaterial[];
  roadPositions: number[];
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createProfileBody(
  points: Array<[number, number]>,
  width: number,
  bevelSize: number,
  bevelThickness: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.2, width - bevelThickness * 2),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness,
  });
  // Center along Z then rotate -PI/2 around Y so profile +X maps to vehicle +Z forward!
  geo.translate(0, 0, -(width - bevelThickness * 2) / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createCarMesh(
  variant: 'taxi' | 'sedan' | 'suv' | 'van' | 'police',
  rand: () => number,
  headlightMat: THREE.MeshBasicMaterial,
  headlightConeMat: THREE.MeshBasicMaterial,
  shadowTex: THREE.CanvasTexture
): { mesh: THREE.Group; policeLight?: PoliceLightRig } {
  const g = new THREE.Group();

  const colors = {
    taxi: 0xf4b619,
    police: 0xf4f6f9,
    sedan: [0x172334, 0x7a1622, 0xdce3ec, 0x183f5c, 0x3b4858, 0x0e615c, 0x201d45, 0x5c2c16][Math.floor(rand() * 8)],
    suv: [0x151921, 0x2b3646, 0x452d1d, 0x163144, 0x4b5563][Math.floor(rand() * 5)],
    van: [0xdde2e8, 0x2c3645, 0x1e3a6e, 0x3f4752][Math.floor(rand() * 4)],
  };

  // Photoreal GTA 6 clearcoat automotive paint + deep obsidian glass + brushed alloy
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colors[variant],
    roughness: variant === 'police' ? 0.16 : variant === 'van' ? 0.28 : 0.18,
    metalness: variant === 'van' ? 0.42 : variant === 'taxi' ? 0.56 : 0.78,
    clearcoat: 1.0,
    clearcoatRoughness: variant === 'van' ? 0.14 : 0.06,
    envMapIntensity: 1.45,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x08111c,
    roughness: 0.04,
    metalness: 0.94,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.6,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5ebf2, roughness: 0.14, metalness: 0.96 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x11161f, roughness: 0.48, metalness: 0.35 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f1217, roughness: 0.92, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4dce6, roughness: 0.18, metalness: 0.94 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x4a5568, roughness: 0.35, metalness: 0.85 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: variant === 'sedan' ? 0xdc2626 : 0x334155, roughness: 0.4 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2424 });
  const drlMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });

  const length = variant === 'van' ? 5.2 : variant === 'suv' ? 4.78 : 4.62;
  const width = variant === 'van' ? 2.08 : variant === 'suv' ? 2.0 : 1.94;
  const hl = length / 2;

  // Ground contact shadow disc directly beneath vehicle so tires anchor solidly on asphalt
  const carShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.95, length + 0.95),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.68, depthWrite: false })
  );
  carShadow.rotation.x = -Math.PI / 2;
  carShadow.position.y = 0.025;
  g.add(carShadow);

  // Lower sculpted rocker panel skirt / underbody chassis
  const underbody = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.22, length - 0.18), darkTrimMat);
  underbody.position.y = 0.34;
  g.add(underbody);

  // Sculpted side-profile ExtrudeGeometry bodies with beveled fenders & sloped aerodynamic lines!
  let bodyGeo: THREE.ExtrudeGeometry;
  let hoodY = 0.96;
  let roofY = 1.48;
  let wheelRadius = 0.36;

  if (variant === 'van') {
    wheelRadius = 0.39;
    hoodY = 1.18;
    roofY = 2.26;
    bodyGeo = createProfileBody(
      [
        [-hl + 0.12, 0.38],
        [hl - 0.08, 0.38],
        [hl, 0.62],
        [hl - 0.06, 1.02],
        [hl - 0.72, 1.24],
        [hl - 1.38, 2.06],
        [hl - 1.62, roofY],
        [-hl + 0.22, roofY],
        [-hl + 0.06, 2.08],
        [-hl, 0.98],
      ],
      width,
      0.08,
      0.1
    );
  } else if (variant === 'suv') {
    wheelRadius = 0.4;
    hoodY = 1.14;
    roofY = 1.88;
    bodyGeo = createProfileBody(
      [
        [-hl + 0.12, 0.4],
        [hl - 0.08, 0.4],
        [hl, 0.68],
        [hl - 0.08, 1.12],
        [hl - 1.18, 1.22],
        [hl - 1.85, 1.84],
        [-hl + 0.42, roofY],
        [-hl + 0.14, 1.68],
        [-hl + 0.04, 1.06],
      ],
      width,
      0.08,
      0.1
    );
  } else {
    // Sleek sculpted sports sedan / Charger interceptor / Crown Vic taxi
    hoodY = 0.96;
    roofY = 1.48;
    bodyGeo = createProfileBody(
      [
        [-hl + 0.12, 0.34],
        [hl - 0.08, 0.34],
        [hl, 0.56],
        [hl - 0.1, 0.88],
        [hl - 1.15, 1.02],
        [hl - 1.82, 1.44],
        [-hl + 1.32, roofY],
        [-hl + 0.62, 1.04],
        [-hl + 0.08, 0.94],
        [-hl, 0.58],
      ],
      width,
      0.08,
      0.1
    );
  }

  const chassis = new THREE.Mesh(bodyGeo, bodyMat);
  g.add(chassis);

  // Dark recessed tinted greenhouse glass wrap + A/B/C pillars!
  if (variant === 'van') {
    // Sloped wrap-around van front windshield
    const ws = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.78, 0.08), glassMat);
    ws.position.set(0, 1.66, hl - 1.08);
    ws.rotation.x = -0.66;
    g.add(ws);

    // Driver / passenger front side windows
    const sideWinGeo = new THREE.BoxGeometry(0.06, 0.64, 0.98);
    for (const s of [-1, 1] as const) {
      const sw = new THREE.Mesh(sideWinGeo, glassMat);
      sw.position.set(s * (width * 0.505), 1.66, hl - 1.65);
      // Recessed cargo side panel seam crease
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 2.55), darkTrimMat);
      seam.position.set(s * (width * 0.502), 1.64, -0.78);
      g.add(sw, seam);
    }

    // Rear split-door dark glass panes & vertical center door seam
    const rearGlassGeo = new THREE.BoxGeometry(width * 0.34, 0.56, 0.06);
    for (const s of [-1, 1] as const) {
      const rg = new THREE.Mesh(rearGlassGeo, glassMat);
      rg.position.set(s * width * 0.21, 1.72, -hl + 0.06);
      g.add(rg);
    }
    const rearSeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.48, 0.06), darkTrimMat);
    rearSeam.position.set(0, 1.24, -hl + 0.05);
    g.add(rearSeam);

    // Metallic commercial roof ladder rack
    for (const rx of [-0.62, 0.62]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 3.0), chromeMat);
      rail.position.set(rx, roofY + 0.14, -0.55);
      g.add(rail);
    }
    for (let rz = -1.8; rz <= 0.6; rz += 0.8) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.06, 0.06), chromeMat);
      cross.position.set(0, roofY + 0.14, rz);
      g.add(cross);
    }
  } else {
    // Sleek sculpted glass cabin band overlapping beveled side shoulders cleanly
    const ghPts: Array<[number, number]> =
      variant === 'suv'
        ? [
            [-hl + 0.22, 1.18],
            [hl - 1.16, 1.18],
            [hl - 1.82, 1.78],
            [-hl + 0.44, 1.81],
          ]
        : [
            [-hl + 0.72, 1.0],
            [hl - 1.14, 1.0],
            [hl - 1.79, 1.41],
            [-hl + 1.32, 1.43],
          ];
    const glassGeo = createProfileBody(ghPts, width + 0.03, 0.02, 0.02);
    const glassWrap = new THREE.Mesh(glassGeo, glassMat);
    g.add(glassWrap);

    // Crisp B-pillar divider + shark-fin roof antenna
    const pillarH = variant === 'suv' ? 0.62 : 0.42;
    const pillarY = variant === 'suv' ? 1.5 : 1.22;
    for (const s of [-1, 1] as const) {
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, pillarH, 0.13), darkTrimMat);
      bPillar.position.set(s * (width * 0.5 + 0.015), pillarY, -0.15);
      g.add(bPillar);
    }
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), darkTrimMat);
    fin.scale.set(0.5, 1.0, 1.6);
    fin.position.set(0, roofY + 0.1, variant === 'suv' ? -hl + 1.15 : -hl + 1.68);
    g.add(fin);

    // SUV roof rails
    if (variant === 'suv') {
      for (const s of [-1, 1] as const) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 2.3), chromeMat);
        rail.position.set(s * 0.68, roofY + 0.12, -0.45);
        g.add(rail);
      }
    }
  }

  // Sculpted side wing mirrors (both sides)
  const mirrorY = variant === 'van' ? 1.42 : variant === 'suv' ? 1.24 : 1.02;
  const mirrorZ = variant === 'van' ? hl - 1.38 : variant === 'suv' ? hl - 1.45 : hl - 1.35;
  for (const s of [-1, 1] as const) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.14), bodyMat);
    mir.position.set(s * (width * 0.54), mirrorY, mirrorZ);
    g.add(mir);
    // Subtle door handle trim
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.18), chromeMat);
    handle.position.set(s * (width * 0.508), hoodY - 0.16, 0.05);
    g.add(handle);
  }

  // Front fascia: recessed dark grille + chrome accent slats + license plate
  const grilleY = variant === 'van' ? 0.78 : variant === 'suv' ? 0.78 : 0.64;
  const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(width * 0.58, variant === 'van' ? 0.34 : 0.24, 0.08), darkTrimMat);
  grilleFrame.position.set(0, grilleY, hl + 0.02);
  const grilleSlat = new THREE.Mesh(new THREE.BoxGeometry(width * 0.52, 0.04, 0.09), chromeMat);
  grilleSlat.position.set(0, grilleY + 0.04, hl + 0.03);
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.04), plateMat);
  frontPlate.position.set(0, 0.48, hl + 0.05);
  const rearPlate = frontPlate.clone();
  rearPlate.position.z = -hl - 0.04;
  g.add(grilleFrame, grilleSlat, frontPlate, rearPlate);

  // Twin chrome exhaust tips & rear bumper diffuser
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.16, 0.08), darkTrimMat);
  diffuser.position.set(0, 0.38, -hl - 0.02);
  g.add(diffuser);
  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const s of [-1, 1] as const) {
    const ex = new THREE.Mesh(exhaustGeo, chromeMat);
    ex.position.set(s * width * 0.3, 0.36, -hl - 0.06);
    g.add(ex);
  }

  // Variant-specific hero accessories (NYPD Interceptor push-bar/lightbar, Taxi medallion!)
  let policeLight: PoliceLightRig | undefined;
  if (variant === 'police') {
    const hoodCap = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.14, length * 0.26), darkTrimMat);
    hoodCap.position.set(0, 0.96, hl - 0.68);
    const doorBand = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, 0.28, length * 0.44), darkTrimMat);
    doorBand.position.set(0, 0.68, -0.05);
    // Heavy front steel interceptor push-bar (bull bar!)
    const pushBarL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.14), darkTrimMat);
    pushBarL.position.set(-0.38, 0.62, hl + 0.14);
    const pushBarR = pushBarL.clone();
    pushBarR.position.x = 0.38;
    const pushCross = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.1), darkTrimMat);
    pushCross.position.set(0, 0.78, hl + 0.16);
    g.add(hoodCap, doorBand, pushBarL, pushBarR, pushCross);

    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 0.3), darkTrimMat);
    barBase.position.set(0, roofY + 0.11, -0.08);
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
    const redLens = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.24), redMat);
    redLens.position.set(-0.34, roofY + 0.16, -0.08);
    const midLens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.24), headlightMat);
    midLens.position.set(0, roofY + 0.16, -0.08);
    const blueLens = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.24), blueMat);
    blueLens.position.set(0.34, roofY + 0.16, -0.08);
    g.add(barBase, redLens, midLens, blueLens);

    policeLight = { red: redMat, blue: blueMat, phaseOffset: rand() * Math.PI * 2 };
  }

  if (variant === 'taxi') {
    const signBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.32), darkTrimMat);
    signBase.position.set(0, roofY + 0.11, -0.1);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.26), new THREE.MeshBasicMaterial({ color: 0xfff5b8 }));
    sign.position.set(0, roofY + 0.22, -0.1);
    const checker = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.08, length * 0.64), darkTrimMat);
    checker.position.set(0, 0.72, -0.06);
    g.add(signBase, sign, checker);
  }

  // Deep recessed wheel arches + rubber tires + brake rotors/calipers + multi-spoke alloy rims!
  const archGeo = new THREE.CylinderGeometry(wheelRadius + 0.07, wheelRadius + 0.07, 0.36, 14, 1, false, 0, Math.PI);
  archGeo.rotateZ(Math.PI / 2);
  archGeo.rotateX(Math.PI / 2);
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.28, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const rotorGeo = new THREE.CylinderGeometry(wheelRadius * 0.56, wheelRadius * 0.56, 0.22, 12);
  rotorGeo.rotateZ(Math.PI / 2);
  const rimHubGeo = new THREE.CylinderGeometry(wheelRadius * 0.26, wheelRadius * 0.26, 0.31, 10);
  rimHubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.3, wheelRadius * 1.24, 0.055);
  const wheelZ = length * 0.31;
  const wheelX = width * 0.46;
  const wheelY = wheelRadius;
  [
    [-wheelX, wheelZ],
    [wheelX, wheelZ],
    [-wheelX, -wheelZ],
    [wheelX, -wheelZ],
  ].forEach(([wx, wz]) => {
    const arch = new THREE.Mesh(archGeo, tireMat);
    arch.position.set(wx * 0.94, wheelY + 0.02, wz);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(wx, wheelY, wz);
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.set(wx, wheelY, wz);
    const hub = new THREE.Mesh(rimHubGeo, rimMat);
    hub.position.set(wx, wheelY, wz);
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.1), caliperMat);
    cal.position.set(wx, wheelY + 0.04, wz + (wz > 0 ? -0.14 : 0.14));
    g.add(arch, tire, rotor, hub, cal);
    for (let sp = 0; sp < 3; sp++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(wx, wheelY, wz);
      spoke.rotation.x = (sp / 3) * Math.PI;
      g.add(spoke);
    }
  });

  // Recessed LED headlights (+Z) with amber DRL corner strips & sleek rear taillight blade (-Z)
  const hlY = variant === 'van' ? 0.88 : variant === 'suv' ? 0.86 : 0.72;
  const lightGeo = new THREE.BoxGeometry(0.42, 0.12, 0.08);
  const drlGeo = new THREE.BoxGeometry(0.12, 0.1, 0.09);
  for (const s of [-1, 1] as const) {
    const hlMesh = new THREE.Mesh(lightGeo, headlightMat);
    hlMesh.position.set(s * (width * 0.34), hlY, hl + 0.01);
    const drl = new THREE.Mesh(drlGeo, drlMat);
    drl.position.set(s * (width * 0.44), hlY, hl + 0.01);
    g.add(hlMesh, drl);
  }
  const tailY = variant === 'van' ? 0.96 : variant === 'suv' ? 0.96 : 0.8;
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.11, 0.08), tailMat);
  tailBar.position.set(0, tailY, -hl - 0.02);
  g.add(tailBar);

  // Soft headlight ground projection cone streaming ahead of car onto asphalt
  const coneMesh = new THREE.Mesh(new THREE.PlaneGeometry(width * 2.2, 9.6), headlightConeMat);
  coneMesh.rotation.x = -Math.PI / 2;
  coneMesh.position.set(0, 0.055, hl + 4.5);
  g.add(coneMesh);

  return { mesh: g, policeLight };
}

function createPedestrianMesh(rand: () => number, shadowTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const coatColors = [0x2a3d52, 0x7c2d2d, 0x2f5240, 0xb57c2e, 0x4b3b5a, 0x1f242c, 0xc8c3b9, 0x2e4d6b, 0x5c3d2e];
  const pantColors = [0x1c222d, 0x2e3440, 0x3b352f, 0x1a2838];
  const hairColors = [0x1a1512, 0x3d281a, 0x5c4228, 0x121216, 0x8f7c68];
  const skinColors = [0xdfba9c, 0xc69674, 0x8e5f44, 0x5c3b28];

  const coatMat = new THREE.MeshStandardMaterial({ color: coatColors[Math.floor(rand() * coatColors.length)], roughness: 0.84 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantColors[Math.floor(rand() * pantColors.length)], roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColors[Math.floor(rand() * skinColors.length)], roughness: 0.68 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColors[Math.floor(rand() * hairColors.length)], roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.72 });

  const pedShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.42, depthWrite: false })
  );
  pedShadow.rotation.x = -Math.PI / 2;
  pedShadow.position.y = 0.02;
  g.add(pedShadow);

  const heightScale = 0.92 + rand() * 0.16;
  const body = new THREE.Group();
  body.scale.setScalar(heightScale);
  g.add(body);

  // Tapered left/right legs with sneakers
  const legGeo = new THREE.CapsuleGeometry(0.068, 0.62, 5, 8);
  const shoeGeo = new THREE.BoxGeometry(0.11, 0.07, 0.21);
  for (const s of [-1, 1] as const) {
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.set(s * 0.095, 0.44, 0);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(s * 0.095, 0.045, 0.035);
    body.add(leg, shoe);
  }

  // Sculpted jacket/coat torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.36, 6, 10), coatMat);
  torso.scale.set(1.12, 1.0, 0.72);
  torso.position.y = 1.08;
  body.add(torso);

  // Natural arms with sleeves + hands
  const armGeo = new THREE.CapsuleGeometry(0.048, 0.44, 4, 8);
  const handGeo = new THREE.SphereGeometry(0.042, 6, 6);
  for (const s of [-1, 1] as const) {
    const arm = new THREE.Mesh(armGeo, coatMat);
    arm.position.set(s * 0.225, 1.04, 0);
    arm.rotation.z = s * 0.08;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(s * 0.24, 0.76, 0);
    body.add(arm, hand);
  }

  // Neck, head & hair / cap variety
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.1, 8), skinMat);
  neck.position.y = 1.42;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 1.56;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.132, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
  hair.position.set(0, 1.585, -0.01);
  body.add(neck, head, hair);

  // Occasional NYC backpack or shoulder tote bag
  if (rand() > 0.55) {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.32, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.78 })
    );
    bag.position.set(0, 1.12, -0.17);
    body.add(bag);
  }

  return g;
}

function createCollectibleMesh(): THREE.Group {
  const g = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.65,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.3,
    roughness: 0.15,
    metalness: 0.55,
  });

  const outer = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.14, 10, 22), ringMat);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), coreMat);
  g.add(outer, core);
  return g;
}

function createHelipadMesh(radius: number): THREE.Group {
  const g = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.85, metalness: 0.1 });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.22, 24), padMat);
  pad.position.y = 0.11;
  g.add(pad);

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.85, radius - 0.32, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.24;
  g.add(ring);

  // Bold yellow 'H'
  const barL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, radius * 0.9), ringMat);
  barL.position.set(-radius * 0.28, 0.24, 0);
  const barR = barL.clone();
  barR.position.set(radius * 0.28, 0.24, 0);
  const barM = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.58, 0.08, 0.65), ringMat);
  barM.position.set(0, 0.24, 0);
  g.add(barL, barR, barM);

  // Corner green perimeter beacons
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), beaconMat);
    b.position.set(Math.cos(a) * (radius + 0.25), 0.3, Math.sin(a) * (radius + 0.25));
    g.add(b);
  }
  return g;
}

export function buildCity(textures: CityTextures, collectedIds: string[]): CityBuildResult {
  const group = new THREE.Group();
  const rand = seededRand(20261222);
  const colliders: BuildingCollider[] = [];
  const collectibles: CollectibleToken[] = [];
  const traffic: TrafficCar[] = [];
  const policeLights: PoliceLightRig[] = [];
  const pedestrians: PedestrianNpc[] = [];
  const roadPositions: number[] = [];
  const searchlights: THREE.Group[] = [];

  // Shared materials
  const facadeMaterials = textures.facades.map(
    (f) =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: f.map,
        emissive: 0xffe4b5,
        emissiveMap: f.emissiveMap,
        emissiveIntensity: 0.45,
        bumpMap: f.bumpMap,
        bumpScale: 0.24,
        roughness: f.roughness,
        metalness: f.metalness,
      })
  );

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.rooftop,
    roughness: 0.88,
    metalness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 0.48, metalness: 0.42 });
  const spireMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.88 });
  const streetLampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.38, metalness: 0.78 });
  const streetLampBulbs = new THREE.MeshBasicMaterial({ color: 0xffe8b0 });
  const carHeadlights = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const headlightConeMat = new THREE.MeshBasicMaterial({
    map: textures.headlightCone,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  const billboardMats = textures.billboards.map(
    (t) =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: t,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.72,
        roughness: 0.25,
      })
  );

  // Vast Hudson/East River surrounding water plane
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x112d47,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.14,
    metalness: 0.78,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -2.8;
  group.add(waterMesh);

  // Island asphalt deck
  const islandSize = CITY_HALF_EXTENT * 2 + 24;
  const deckGeo = new THREE.BoxGeometry(islandSize, 2.8, islandSize);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    roughness: 0.88,
    metalness: 0.08,
  });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.y = -1.4;
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Concrete seawall rim
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x676d75, roughness: 0.82 });
  const rimThickness = 3.2;
  const rimH = 3.4;
  const halfIsland = islandSize / 2;
  [
    { x: 0, z: -halfIsland, w: islandSize + 4, d: rimThickness },
    { x: 0, z: halfIsland, w: islandSize + 4, d: rimThickness },
    { x: -halfIsland, z: 0, w: rimThickness, d: islandSize },
    { x: halfIsland, z: 0, w: rimThickness, d: islandSize },
  ].forEach((r) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(r.w, rimH, r.d), rimMat);
    wall.position.set(r.x, -1.1, r.z);
    group.add(wall);
  });

  // Manhattan Grid: 8 x 8 blocks centered around origin (X=0 & Z=0 are grand central avenues!)
  const blockCenters: number[] = [];
  for (let i = -3; i <= 4; i++) {
    blockCenters.push((i - 0.5) * CELL_STRIDE); // -189, -135, -81, -27, +27, +81, +135, +189
  }
  for (let i = -4; i <= 4; i++) {
    roadPositions.push(i * CELL_STRIDE); // -216, -162, -108, -54, 0, +54, +108, +162, +216
  }

  // Painted road strips with PBR puddle roughnessMap for wet-street rain/storm reflections!
  const roadLen = islandSize - 6;
  const nsRoadTex = textures.road.clone();
  nsRoadTex.needsUpdate = true;
  nsRoadTex.repeat.set(1, 20);
  const nsRoughTex = textures.roadRoughness.clone();
  nsRoughTex.needsUpdate = true;
  nsRoughTex.repeat.set(1, 20);

  const nsNormalTex = textures.roadNormal.clone();
  nsNormalTex.needsUpdate = true;
  nsNormalTex.repeat.set(1, 20);

  const nsRoadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: nsRoadTex,
    roughnessMap: nsRoughTex,
    normalMap: nsNormalTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.84,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const ewRoadTex = textures.road.clone();
  ewRoadTex.needsUpdate = true;
  ewRoadTex.repeat.set(1, 20);
  ewRoadTex.rotation = Math.PI / 2;
  ewRoadTex.center.set(0.5, 0.5);
  const ewRoughTex = textures.roadRoughness.clone();
  ewRoughTex.needsUpdate = true;
  ewRoughTex.repeat.set(1, 20);
  ewRoughTex.rotation = Math.PI / 2;
  ewRoughTex.center.set(0.5, 0.5);
  const ewNormalTex = textures.roadNormal.clone();
  ewNormalTex.needsUpdate = true;
  ewNormalTex.repeat.set(1, 20);
  ewNormalTex.rotation = Math.PI / 2;
  ewNormalTex.center.set(0.5, 0.5);

  const ewRoadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ewRoadTex,
    roughnessMap: ewRoughTex,
    normalMap: ewNormalTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.84,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const roadMaterials = [nsRoadMat, ewRoadMat];

  roadPositions.forEach((rp) => {
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen), nsRoadMat);
    ns.rotation.x = -Math.PI / 2;
    ns.position.set(rp, 0.025, 0);
    ns.receiveShadow = true;
    group.add(ns);

    const ew = new THREE.Mesh(new THREE.PlaneGeometry(roadLen, ROAD_WIDTH), ewRoadMat);
    ew.rotation.x = -Math.PI / 2;
    ew.position.set(0, 0.032, rp);
    ew.receiveShadow = true;
    group.add(ew);
  });

  // Seamless aggregate asphalt intersection squares matching road color, normalMap & puddle roughness!
  const junctionMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roadJunction,
    roughnessMap: textures.roadJunctionRoughness,
    normalMap: textures.roadNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.84,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  roadMaterials.push(junctionMat);
  const junctionGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH);
  const jLineMat = new THREE.MeshBasicMaterial({ color: 0xdbe2ea, side: THREE.DoubleSide });
  roadPositions.forEach((rx) => {
    roadPositions.forEach((rz) => {
      const sq = new THREE.Mesh(junctionGeo, junctionMat);
      sq.rotation.x = -Math.PI / 2;
      sq.position.set(rx, 0.038, rz);
      sq.receiveShadow = true;
      group.add(sq);

      // Subtle stop bars on all 4 sides
      if (Math.abs(rx) <= 108 && Math.abs(rz) <= 108) {
        for (const s of [-1, 1]) {
          const barX = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH * 0.78, 0.35), jLineMat);
          barX.rotation.x = -Math.PI / 2;
          barX.position.set(rx, 0.044, rz + s * (ROAD_WIDTH * 0.5 - 0.5));
          const barZ = new THREE.Mesh(new THREE.PlaneGeometry(0.35, ROAD_WIDTH * 0.78), jLineMat);
          barZ.rotation.x = -Math.PI / 2;
          barZ.position.set(rx + s * (ROAD_WIDTH * 0.5 - 0.5), 0.044, rz);
          group.add(barX, barZ);
        }
      }
    });
  });

  // Shared sidewalk & park materials with crisp concrete bump micro-relief
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.sidewalk,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.08,
    roughness: 0.82,
  });
  const parkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.parkGrass,
    roughness: 0.94,
  });

  // Neon awning accent colors for realistic NYC street-level storefronts
  const awningPalette = [0xb91c1c, 0x1d4ed8, 0x047857, 0xb45309, 0x6d28d9];
  const awningMats = awningPalette.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, emissive: c, emissiveIntensity: 0.22 })
  );

  // Reusable rooftop & organic tree assets
  const acUnitGeo = new THREE.BoxGeometry(3.2, 1.8, 2.6);
  const waterTankGeo = new THREE.CylinderGeometry(1.9, 1.9, 3.8, 12);
  const waterTankConeGeo = new THREE.ConeGeometry(2.1, 1.6, 12);
  const treeTrunkGeo = new THREE.CylinderGeometry(0.24, 0.46, 3.4, 9);
  const branchGeo = new THREE.CylinderGeometry(0.1, 0.2, 2.3, 7);
  // Organic irregular displaced icosahedron for clustered leaf canopies (no smooth plastic spheres!)
  const treeCrownGeo = new THREE.IcosahedronGeometry(1.85, 1);
  const tcPos = treeCrownGeo.attributes.position;
  for (let i = 0; i < tcPos.count; i++) {
    const vx = tcPos.getX(i);
    const vy = tcPos.getY(i);
    const vz = tcPos.getZ(i);
    const n = 0.84 + 0.28 * Math.abs(Math.sin(vx * 3.1 + vy * 2.4 + vz * 2.9));
    tcPos.setXYZ(i, vx * n, vy * (n * 0.82), vz * n);
  }
  treeCrownGeo.computeVertexNormals();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4c3726, roughness: 0.94, metalness: 0.0 });

  const lampPositions: Vec3[] = [];
  let buildingIdx = 0;

  const addBuilding = (cx: number, cz: number, w: number, d: number, h: number, styleIdx: number, isHero = false) => {
    const id = `bld_${buildingIdx++}`;
    const mat = facadeMaterials[styleIdx % facadeMaterials.length].clone();
    const repX = Math.max(1, Math.round(w / 14));
    const repY = Math.max(1, Math.round(h / 24));
    if (mat.map) {
      mat.map = mat.map.clone();
      mat.map.repeat.set(repX, repY);
      mat.map.needsUpdate = true;
    }
    if (mat.emissiveMap) {
      mat.emissiveMap = mat.emissiveMap.clone();
      mat.emissiveMap.repeat.set(repX, repY);
      mat.emissiveMap.needsUpdate = true;
    }
    if (mat.bumpMap) {
      mat.bumpMap = mat.bumpMap.clone();
      mat.bumpMap.repeat.set(repX, repY);
      mat.bumpMap.needsUpdate = true;
    }

    const bGroup = new THREE.Group();
    bGroup.position.set(cx, 0, cz);

    // Primary tower shaft
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mat, mat, roofMat, roofMat, mat, mat]);
    shaft.position.y = h / 2;
    shaft.castShadow = h < 120;
    shaft.receiveShadow = true;
    bGroup.add(shaft);

    // Ground-level storefront podium cornice & neon awning on central avenues
    if (!isHero && Math.abs(cx) < 150 && Math.abs(cz) < 150) {
      const podiumTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.7, d + 0.55), trimMat);
      podiumTrim.position.y = 4.5;
      bGroup.add(podiumTrim);

      if (rand() > 0.45) {
        const awMat = awningMats[Math.floor(rand() * awningMats.length)];
        const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.54, 0.35, 1.4), awMat);
        awning.position.set(0, 3.6, d / 2 + 0.65);
        awning.rotation.x = 0.25;
        bGroup.add(awning);
      }
    }

    // Parapet cornice trim
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 1.1, d + 0.7), trimMat);
    cornice.position.y = h + 0.2;
    bGroup.add(cornice);

    // Art Deco setback crown, spire & searchlight beams for hero landmark & tall towers
    if (isHero || h > 68) {
      const tier1H = isHero ? 26 : 12 + rand() * 14;
      const tier1W = w * 0.68;
      const tier1D = d * 0.68;
      const tier1 = new THREE.Mesh(new THREE.BoxGeometry(tier1W, tier1H, tier1D), [mat, mat, roofMat, roofMat, mat, mat]);
      tier1.position.y = h + tier1H / 2;
      bGroup.add(tier1);

      colliders.push({
        id: `${id}_t1`,
        minX: cx - tier1W / 2,
        maxX: cx + tier1W / 2,
        minY: h,
        maxY: h + tier1H,
        minZ: cz - tier1D / 2,
        maxZ: cz + tier1D / 2,
        centerX: cx,
        centerZ: cz,
        width: tier1W,
        depth: tier1D,
        height: tier1H,
      });

      if (isHero || rand() > 0.35) {
        const tier2H = isHero ? 22 : 10;
        const tier2W = tier1W * 0.56;
        const tier2D = tier1D * 0.56;
        const tier2 = new THREE.Mesh(new THREE.BoxGeometry(tier2W, tier2H, tier2D), spireMat);
        tier2.position.y = h + tier1H + tier2H / 2;
        bGroup.add(tier2);

        const spireH = isHero ? 42 : 18 + rand() * 14;
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.15, spireH, 10), spireMat);
        spire.position.y = h + tier1H + tier2H + spireH / 2;
        bGroup.add(spire);

        // Glowing red aviation beacon at tip (shared animated material)
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), beaconMat);
        beacon.position.y = h + tier1H + tier2H + spireH;
        bGroup.add(beacon);

        // Add sweeping night sky searchlight cone on hero spire & select megatowers
        if (isHero || (searchlights.length < 4 && Math.abs(cx) < 100 && Math.abs(cz) < 120)) {
          const slPivot = new THREE.Group();
          slPivot.position.y = h + tier1H + tier2H * 0.9;
          const beamMat = new THREE.MeshBasicMaterial({
            color: isHero ? 0xbae6fd : 0xfef3c7,
            transparent: true,
            opacity: 0.08,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const coneGeo = new THREE.ConeGeometry(9.5, 95, 14, 1, true);
          coneGeo.translate(0, 47.5, 0);
          const cone = new THREE.Mesh(coneGeo, beamMat);
          cone.rotation.z = 0.28;
          slPivot.add(cone);
          bGroup.add(slPivot);
          searchlights.push(slPivot);
        }
      }
    } else {
      // Rooftop helipad on select medium-large flat roofs
      if (w >= 23 && d >= 23 && h >= 32 && h <= 66 && rand() > 0.72) {
        const heli = createHelipadMesh(Math.min(w, d) * 0.34);
        heli.position.set(0, h + 0.2, 0);
        bGroup.add(heli);
      } else {
        if (styleIdx === 3 && rand() > 0.3) {
          const wt = new THREE.Group();
          wt.position.set((rand() - 0.5) * (w * 0.4), h + 1.8, (rand() - 0.5) * (d * 0.4));
          const tank = new THREE.Mesh(waterTankGeo, trunkMat);
          tank.position.y = 1.9;
          const cone = new THREE.Mesh(waterTankConeGeo, trimMat);
          cone.position.y = 4.6;
          wt.add(tank, cone);
          bGroup.add(wt);
        }
        const ac = new THREE.Mesh(acUnitGeo, trimMat);
        ac.position.set((rand() - 0.5) * (w * 0.45), h + 0.9, (rand() - 0.5) * (d * 0.45));
        bGroup.add(ac);
      }
    }

    // Glowing Times Square style billboards on midtown corners
    if (!isHero && h > 28 && Math.abs(cx) < 120 && Math.abs(cz) < 120 && rand() > 0.56) {
      const bMat = billboardMats[Math.floor(rand() * billboardMats.length)];
      const bb = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 7.6, 0.5), bMat);
      bb.position.set(0, 14 + rand() * 14, d / 2 + 0.28);
      bGroup.add(bb);
    }

    group.add(bGroup);

    colliders.push({
      id,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: 0,
      maxY: h,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      centerX: cx,
      centerZ: cz,
      width: w,
      depth: d,
      height: h,
    });

    // Place collectible spider-tokens on select rooftops
    if (collectibles.length < 18 && (isHero || rand() > 0.68)) {
      const tokenId = `tok_${collectibles.length + 1}`;
      const tokenY = isHero ? h + 28 : h + 2.4;
      const mesh = createCollectibleMesh();
      mesh.position.set(cx, tokenY, cz);
      const already = collectedIds.includes(tokenId);
      mesh.visible = !already;
      group.add(mesh);
      collectibles.push({
        id: tokenId,
        mesh,
        pos: { x: cx, y: tokenY, z: cz },
        collected: already,
      });
    }
  };

  // Populate blocks
  for (let gx = 0; gx < blockCenters.length; gx++) {
    for (let gz = 0; gz < blockCenters.length; gz++) {
      const bx = blockCenters[gx];
      const bz = blockCenters[gz];

      const sw = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE, 0.22, BLOCK_SIZE), sidewalkMat);
      sw.position.set(bx, 0.11, bz);
      sw.receiveShadow = true;
      group.add(sw);

      // Corner streetlamps
      const lo = BLOCK_SIZE / 2 - 1.2;
      lampPositions.push(
        { x: bx - lo, y: 0.22, z: bz - lo },
        { x: bx + lo, y: 0.22, z: bz + lo }
      );

      // Central Park Plaza block (near spawn!)
      if (bx === -27 && bz === -27) {
        const lawn = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE - 4, 0.28, BLOCK_SIZE - 4), parkMat);
        lawn.position.set(bx, 0.14, bz);
        lawn.receiveShadow = true;
        group.add(lawn);

        const pathMat = new THREE.MeshStandardMaterial({ color: 0xa49e93, roughness: 0.9 });
        const pathNS = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.31, BLOCK_SIZE - 2), pathMat);
        pathNS.position.set(bx, 0.155, bz);
        const pathEW = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE - 2, 0.31, 4.2), pathMat);
        pathEW.position.set(bx, 0.155, bz);
        group.add(pathNS, pathEW);

        // Multi-tiered plaza stone fountain centerpiece
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.9, 20), rimMat);
        basin.position.set(bx, 0.58, bz);
        const fountainWaterMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0c4a6e,
          emissiveIntensity: 0.4,
          roughness: 0.1,
          metalness: 0.5,
        });
        const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(4.9, 20), fountainWaterMat);
        waterDisc.rotation.x = -Math.PI / 2;
        waterDisc.position.set(bx, 1.04, bz);
        const spoutBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.1, 2.2, 12), rimMat);
        spoutBase.position.set(bx, 1.6, bz);
        const spoutTop = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 0.7, 0.5, 14), rimMat);
        spoutTop.position.set(bx, 2.6, bz);
        group.add(basin, waterDisc, spoutBase, spoutTop);

        // Solid static collider for plaza stone fountain basin
        colliders.push({
          id: 'park_fountain',
          minX: bx - 5.8,
          maxX: bx + 5.8,
          minY: 0,
          maxY: 1.12,
          minZ: bz - 5.8,
          maxZ: bz + 5.8,
          centerX: bx,
          centerZ: bz,
          width: 11.6,
          depth: 11.6,
          height: 1.12,
        });

        // Realistic organic urban trees with forked limbs & textured multi-cluster canopies
        const leafMatLight = new THREE.MeshStandardMaterial({ color: 0x567f41, map: textures.foliage, roughness: 0.94, metalness: 0.0 });
        const leafMatDark = new THREE.MeshStandardMaterial({ color: 0x32522d, map: textures.foliage, roughness: 0.96, metalness: 0.0 });
        const leafMatAutumn = new THREE.MeshStandardMaterial({ color: 0x9c6533, map: textures.foliage, roughness: 0.94, metalness: 0.0 });
        [
          [-12, -12],
          [12, -12],
          [-12, 12],
          [12, 12],
          [-12, -3.5],
          [12, 3.5],
          [-4, -12],
          [4, 12],
        ].forEach(([ox, oz], ti) => {
          const tGroup = new THREE.Group();
          tGroup.position.set(bx + ox, 0.28, bz + oz);
          const trunk = new THREE.Mesh(treeTrunkGeo, trunkMat);
          trunk.position.y = 1.65;
          trunk.rotation.z = (ti % 2 === 0 ? 1 : -1) * 0.04;
          tGroup.add(trunk);

          // 3 forked structural branches supporting irregular leaf clusters
          const mainMat = ti === 2 ? leafMatAutumn : ti % 2 === 0 ? leafMatLight : leafMatDark;
          for (let b = 0; b < 3; b++) {
            const ba = (b / 3) * Math.PI * 2 + ti * 0.8;
            const br = new THREE.Mesh(branchGeo, trunkMat);
            br.position.set(Math.cos(ba) * 0.58, 3.35, Math.sin(ba) * 0.58);
            br.rotation.z = -Math.cos(ba) * 0.52;
            br.rotation.x = Math.sin(ba) * 0.52;
            tGroup.add(br);

            const cl = new THREE.Mesh(treeCrownGeo, b === 1 ? leafMatDark : mainMat);
            cl.scale.set(0.76 + (ti % 2) * 0.14, 0.62 + (b % 2) * 0.12, 0.78);
            cl.position.set(Math.cos(ba) * 1.15, 4.3 + (b % 2) * 0.45, Math.sin(ba) * 1.15);
            cl.rotation.y = ba;
            tGroup.add(cl);
          }

          const topCrown = new THREE.Mesh(treeCrownGeo, mainMat);
          topCrown.scale.set(0.86, 0.68, 0.82);
          topCrown.position.set(0, 5.25 + (ti % 2) * 0.3, 0);
          tGroup.add(topCrown);
          group.add(tGroup);

          // Solid collider for tree trunk so hero doesn't ghost through wood
          colliders.push({
            id: `park_tree_${ti}`,
            minX: bx + ox - 0.48,
            maxX: bx + ox + 0.48,
            minY: 0,
            maxY: 3.6,
            minZ: bz + oz - 0.48,
            maxZ: bz + oz + 0.48,
            centerX: bx + ox,
            centerZ: bz + oz,
            width: 0.96,
            depth: 0.96,
            height: 3.6,
          });
        });
        continue;
      }

      // Hero iconic Midtown Spire landmark visible right from spawn looking down -Z avenue!
      if (bx === 27 && bz === -81) {
        addBuilding(bx, bz, 30, 30, 128, 2, true);
        continue;
      }

      const distFromCenter = Math.hypot(bx, bz);
      const isDowntown = distFromCenter < 120;
      const isSkybridgeAnchor =
        (bx === -27 && bz === 27) ||
        (bx === 27 && bz === 27) ||
        (bx === -27 && bz === -81) ||
        (bx === 27 && bz === -27);
      const singleTower = isSkybridgeAnchor || rand() > 0.46;

      if (singleTower) {
        const w = isSkybridgeAnchor ? 30 : 24 + rand() * 8;
        const d = isSkybridgeAnchor ? 30 : 24 + rand() * 8;
        const h = isSkybridgeAnchor ? 64 + rand() * 24 : isDowntown ? 56 + rand() * 60 : 30 + rand() * 44;
        const styleIdx = Math.floor(rand() * facadeMaterials.length);
        addBuilding(bx, bz, w, d, h, styleIdx);
      } else {
        const splitX = rand() > 0.5;
        for (let k = -1; k <= 1; k += 2) {
          const w = splitX ? 14 + rand() * 2.5 : 26 + rand() * 4;
          const d = splitX ? 26 + rand() * 4 : 14 + rand() * 2.5;
          const ox = splitX ? k * 9.5 : 0;
          const oz = splitX ? 0 : k * 9.5;
          const h = isDowntown ? 38 + rand() * 46 : 20 + rand() * 34;
          const styleIdx = Math.floor(rand() * facadeMaterials.length);
          addBuilding(bx + ox, bz + oz, w, d, h, styleIdx);
        }
      }
    }
  }

  // 3 architecturally anchored skybridges spanning full block-to-block width
  const skybridgeCoords: Array<{ x: number; z: number; y: number; axis: 'x' | 'z' }> = [
    { x: 0, z: 27, y: 18, axis: 'x' },
    { x: 0, z: -81, y: 24, axis: 'x' },
    { x: 27, z: 0, y: 16, axis: 'z' },
  ];
  skybridgeCoords.forEach((sb, i) => {
    // Full span embedding both ends solidly inside flanking skyscrapers (zero floating gap!)
    const span = CELL_STRIDE + 4;
    const w = sb.axis === 'x' ? span : 6.4;
    const d = sb.axis === 'z' ? span : 6.4;
    const h = 4.4;
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(sb.x, sb.y + h / 2, sb.z);

    const glassCore = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.6, d - 0.3), facadeMaterials[0]);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d + 0.55), trimMat);
    roofCap.position.y = h / 2 - 0.2;
    const floorCap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.65, d + 0.55), trimMat);
    floorCap.position.y = -h / 2 + 0.22;
    // Sleek architectural warm LED underside accent strips & steel ribs
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const ledStripF = new THREE.Mesh(new THREE.BoxGeometry(sb.axis === 'x' ? w - 4 : 0.14, 0.1, sb.axis === 'x' ? 0.14 : d - 4), ledMat);
    ledStripF.position.set(0, -h / 2 - 0.08, sb.axis === 'x' ? d / 2 - 0.35 : 0);
    const ledStripB = ledStripF.clone();
    ledStripB.position.z = sb.axis === 'x' ? -d / 2 + 0.35 : 0;
    bridgeGroup.add(glassCore, roofCap, floorCap, ledStripF, ledStripB);
    for (let r = -2; r <= 2; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(sb.axis === 'x' ? 0.42 : w + 0.6, h + 0.1, sb.axis === 'z' ? 0.42 : d + 0.6), trimMat);
      if (sb.axis === 'x') rib.position.x = r * 7.2;
      else rib.position.z = r * 7.2;
      bridgeGroup.add(rib);
    }
    // Solid architectural support piers flanking both ends so skybridges NEVER look floating!
    for (const s of [-1, 1] as const) {
      const pierH = sb.y + h + 1.2;
      const pierW = sb.axis === 'x' ? 4.4 : 7.6;
      const pierD = sb.axis === 'z' ? 4.4 : 7.6;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(pierW, pierH, pierD), trimMat);
      if (sb.axis === 'x') {
        pier.position.set(s * (span * 0.5 - 3.6), -h * 0.5 - sb.y * 0.5 + h * 0.5, 0);
      } else {
        pier.position.set(0, -h * 0.5 - sb.y * 0.5 + h * 0.5, s * (span * 0.5 - 3.6));
      }
      bridgeGroup.add(pier);

      // Matching steel collar abutment gripping bridge deck tightly
      const collar = new THREE.Mesh(
        new THREE.BoxGeometry(sb.axis === 'x' ? 5.2 : 8.2, h + 1.2, sb.axis === 'z' ? 5.2 : 8.2),
        trimMat
      );
      if (sb.axis === 'x') collar.position.set(s * (span * 0.5 - 4.0), 0, 0);
      else collar.position.set(0, 0, s * (span * 0.5 - 4.0));
      bridgeGroup.add(collar);
    }

    group.add(bridgeGroup);

    colliders.push({
      id: `skybridge_${i}`,
      minX: sb.x - w / 2,
      maxX: sb.x + w / 2,
      minY: sb.y,
      maxY: sb.y + h,
      minZ: sb.z - d / 2,
      maxZ: sb.z + d / 2,
      centerX: sb.x,
      centerZ: sb.z,
      width: w,
      depth: d,
      height: h,
      hasOverhang: true,
      overhangY: sb.y,
    });
  });

  // Spider-Man 2 Elevated Wind Tunnels spanning Manhattan avenues for Web Wings super-boost!
  const windTunnelDefs: Array<{ id: string; start: Vec3; end: Vec3; radius: number }> = [
    { id: 'wt_central_n', start: { x: 0, y: 38, z: 145 }, end: { x: 0, y: 38, z: -155 }, radius: 11.5 },
    { id: 'wt_east_s', start: { x: 54, y: 42, z: -150 }, end: { x: 54, y: 42, z: 150 }, radius: 11.5 },
    { id: 'wt_west_s', start: { x: -54, y: 36, z: -140 }, end: { x: -54, y: 36, z: 140 }, radius: 11.5 },
    { id: 'wt_cross_e', start: { x: -145, y: 40, z: -54 }, end: { x: 145, y: 40, z: -54 }, radius: 11.5 },
  ];
  const windTunnels: WindTunnel[] = [];
  const windTunnelVisuals: WindTunnelVisual[] = [];

  windTunnelDefs.forEach((def) => {
    const dx = def.end.x - def.start.x;
    const dy = def.end.y - def.start.y;
    const dz = def.end.z - def.start.z;
    const length = Math.hypot(dx, dy, dz);
    const dir = { x: dx / length, y: dy / length, z: dz / length };
    const tunnel: WindTunnel = { id: def.id, start: def.start, end: def.end, dir, length, radius: def.radius };
    windTunnels.push(tunnel);

    // Subtle translucent wind-stream tube guide
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.CylinderGeometry(def.radius * 0.42, def.radius * 0.42, length, 10, 1, true);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    const midX = (def.start.x + def.end.x) / 2;
    const midY = (def.start.y + def.end.y) / 2;
    const midZ = (def.start.z + def.end.z) / 2;
    beam.position.set(midX, midY, midZ);
    const dirVec = new THREE.Vector3(dir.x, dir.y, dir.z);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec);
    group.add(beam);

    // Subtle sleek animated floating rings pulsing along the Wind Tunnel corridor
    const rings: THREE.Mesh[] = [];
    const ringCount = 9;
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.19,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringGeo = new THREE.TorusGeometry(def.radius * 0.54, 0.16, 6, 20);
    for (let i = 0; i < ringCount; i++) {
      const rMesh = new THREE.Mesh(ringGeo, ringMat);
      rMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dirVec);
      rMesh.userData.phase = i / ringCount;
      group.add(rMesh);
      rings.push(rMesh);
    }

    windTunnelVisuals.push({ tunnel, rings, beam });
  });

  // Street traffic lights offset neatly from corner streetlamps (double-sided glowing lenses)
  const trafficLightCoords = [
    [0, 0],
    [0, -54],
    [54, 0],
    [-54, 0],
  ];
  trafficLightCoords.forEach(([ix, iz]) => {
    const corner = ROAD_WIDTH / 2 + 0.9;
    const tl = new THREE.Group();
    tl.position.set(ix + corner, 0.22, iz + corner + 4.4);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 5.8, 8), streetLampPoleMat);
    pole.position.y = 2.9;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.14), streetLampPoleMat);
    arm.position.set(-1.9, 5.5, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.38, 0.46), streetLampPoleMat);
    box.position.set(-2.9, 5.05, 0);
    const gMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const yMat = new THREE.MeshBasicMaterial({ color: 0x3f3210 });
    const rMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (const zDir of [-1, 1]) {
      const gLight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), gMat);
      gLight.position.set(-2.9, 4.62, zDir * 0.24);
      const yLight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), yMat);
      yLight.position.set(-2.9, 5.05, zDir * 0.24);
      const rLight = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), rMat);
      rLight.position.set(-2.9, 5.48, zDir * 0.24);
      tl.add(gLight, yLight, rLight);
    }
    tl.add(pole, arm, box);
    group.add(tl);
  });

  // Instanced streetlamps across the entire city
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6);
  const armGeo = new THREE.BoxGeometry(1.4, 0.14, 0.14);
  const bulbGeo = new THREE.SphereGeometry(0.24, 6, 6);
  const poleInst = new THREE.InstancedMesh(poleGeo, streetLampPoleMat, lampPositions.length);
  const armInst = new THREE.InstancedMesh(armGeo, streetLampPoleMat, lampPositions.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, streetLampBulbs, lampPositions.length);
  const dummy = new THREE.Object3D();
  lampPositions.forEach((lp, i) => {
    dummy.position.set(lp.x, lp.y + 3.1, lp.z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lp.x + 0.55, lp.y + 6.1, lp.z);
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lp.x + 1.15, lp.y + 5.95, lp.z);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.computeBoundingSphere();
  armInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  group.add(poleInst, armInst, bulbInst);

  // Warm glowing ground light-pools beneath central avenue streetlamps
  const poolGeo = new THREE.PlaneGeometry(11.5, 11.5);
  poolGeo.rotateX(-Math.PI / 2);
  lampPositions.forEach((lp) => {
    if (Math.abs(lp.x) < 120 && Math.abs(lp.z) < 120) {
      const pool = new THREE.Mesh(poolGeo, lampPoolMat);
      pool.position.set(lp.x + 1.15, 0.075, lp.z);
      group.add(pool);
    }
  });

  // Dense NYC street furniture (fire hydrants, benches, bollards, glowing newsstand kiosks)
  const hydrantMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.35 });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.86 });
  const kioskGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xfde68a,
    emissiveIntensity: 0.28,
    roughness: 0.2,
    metalness: 0.6,
  });
  const hydrantGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.78, 8);
  const hydrantCoords: Vec3[] = [];
  const bollardCoords: Vec3[] = [];
  blockCenters.forEach((bx) => {
    blockCenters.forEach((bz) => {
      if (Math.abs(bx) > 140 || Math.abs(bz) > 140) return;
      const off = BLOCK_SIZE / 2 - 1.1;
      hydrantCoords.push({ x: bx - off, y: 0.61, z: bz + off });
      bollardCoords.push({ x: bx - off + 2.2, y: 0.56, z: bz - off });
      bollardCoords.push({ x: bx + off - 2.2, y: 0.56, z: bz + off });

      // Central avenue sidewalk bench & glowing bus-stop/newsstand shelter
      if (Math.abs(bx) <= 81 && Math.abs(bz) <= 81 && !(bx === -27 && bz === -27)) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.46, 0.68), benchWoodMat);
        bench.position.set(bx, 0.45, bz + BLOCK_SIZE / 2 - 1.2);
        group.add(bench);

        if ((bx + bz) % 2 === 0) {
          const kiosk = new THREE.Group();
          kiosk.position.set(bx + BLOCK_SIZE / 2 - 1.4, 0.22, bz);
          const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 3.6), streetLampPoleMat);
          frame.position.y = 1.25;
          const panel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 2.8), kioskGlassMat);
          panel.position.set(0.72, 1.32, 0);
          kiosk.add(frame, panel);
          group.add(kiosk);
        }
      }
    });
  });

  const hydrantInst = new THREE.InstancedMesh(hydrantGeo, hydrantMat, Math.max(1, hydrantCoords.length));
  hydrantCoords.forEach((hc, i) => {
    dummy.position.set(hc.x, hc.y, hc.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    hydrantInst.setMatrixAt(i, dummy.matrix);
  });
  hydrantInst.computeBoundingSphere();
  group.add(hydrantInst);

  const bollardGeo = new THREE.CylinderGeometry(0.1, 0.12, 0.72, 8);
  const bollardInst = new THREE.InstancedMesh(bollardGeo, spireMat, Math.max(1, bollardCoords.length));
  bollardCoords.forEach((bc, i) => {
    dummy.position.set(bc.x, bc.y, bc.z);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
  });
  bollardInst.computeBoundingSphere();
  group.add(bollardInst);

  // Iconic Manhattan subway steam grates with rising animated translucent steam plumes!
  const steamPlumes: SteamPlume[] = [];
  const steamOrigins: Vec3[] = [
    { x: 4.5, y: 0.2, z: 6 },
    { x: -5.2, y: 0.2, z: -18 },
    { x: 5.0, y: 0.2, z: -50 },
    { x: -54 + 4.5, y: 0.2, z: -4 },
    { x: 54 - 4.5, y: 0.2, z: -26 },
  ];
  const grateMat = new THREE.MeshStandardMaterial({ color: 0x333942, roughness: 0.55, metalness: 0.7 });
  const steamGeo = new THREE.PlaneGeometry(3.2, 3.2);
  steamOrigins.forEach((so, idx) => {
    const grate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.5), grateMat);
    grate.position.set(so.x, 0.06, so.z);
    group.add(grate);

    const sprites: THREE.Mesh[] = [];
    for (let s = 0; s < 5; s++) {
      const sMat = new THREE.MeshBasicMaterial({
        map: textures.steamPuff,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const puff = new THREE.Mesh(steamGeo, sMat);
      puff.position.set(so.x, so.y + s * 1.1, so.z);
      group.add(puff);
      sprites.push(puff);
    }
    steamPlumes.push({ sprites, origin: new THREE.Vector3(so.x, so.y, so.z), phaseOffset: idx * 0.37 });
  });

  // Distant skyline silhouette ring across the river for natural horizon framing
  const distantMat = new THREE.MeshStandardMaterial({ color: 0x2c3648, roughness: 0.65, metalness: 0.35 });
  const distantGeo = new THREE.BoxGeometry(1, 1, 1);
  const distantCount = 60;
  const distantInst = new THREE.InstancedMesh(distantGeo, distantMat, distantCount);
  for (let i = 0; i < distantCount; i++) {
    const angle = (i / distantCount) * Math.PI * 2;
    const radius = 375 + rand() * 155;
    const w = 22 + rand() * 34;
    const h = 48 + rand() * 135;
    const d = 22 + rand() * 30;
    dummy.position.set(Math.cos(angle) * radius, h / 2 - 4, Math.sin(angle) * radius);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    distantInst.setMatrixAt(i, dummy.matrix);
  }
  distantInst.computeBoundingSphere();
  group.add(distantInst);

  // Flying NYPD Patrol Helicopter circling high over Midtown with spinning rotors & sweeping searchlight!
  const heliGroup = new THREE.Group();
  // Sculpted NYPD Patrol Helicopter fuselage (teardrop cabin + curved glass cockpit + stabilizer fin + skids!)
  const heliBodyMat = new THREE.MeshPhysicalMaterial({ color: 0x162238, roughness: 0.2, metalness: 0.72, clearcoat: 0.92 });
  const heliGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x0b1524, roughness: 0.05, metalness: 0.94, clearcoat: 1.0 });
  const fuselageGeo = createProfileBody(
    [
      [-2.4, -0.5],
      [1.8, -0.78],
      [3.1, -0.22],
      [2.5, 0.52],
      [1.0, 0.96],
      [-1.8, 0.88],
      [-2.7, 0.25],
    ],
    2.1,
    0.16,
    0.22
  );
  const fuselage = new THREE.Mesh(fuselageGeo, heliBodyMat);
  const cockpitGlass = new THREE.Mesh(new THREE.SphereGeometry(1.06, 14, 12), heliGlassMat);
  cockpitGlass.scale.set(0.92, 0.68, 1.32);
  cockpitGlass.position.set(0, 0.08, 1.78);
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 5.4, 10), heliBodyMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.24, -4.6);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 1.15), heliBodyMat);
  tailFin.position.set(0, 0.68, -6.95);
  tailFin.rotation.x = 0.26;
  const skidMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.78 });
  const skidL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.8, 8), skidMat);
  skidL.rotation.x = Math.PI / 2;
  skidL.position.set(-1.12, -1.2, 0.2);
  const skidR = skidL.clone();
  skidR.position.x = 1.12;
  heliGroup.add(cockpitGlass, tailFin);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.25, 0.2);
  const bladeMat = new THREE.MeshBasicMaterial({ color: 0x0b0f17 });
  const bladeA = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, 0.34), bladeMat);
  const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 10.5), bladeMat);
  mainRotor.add(bladeA, bladeB);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.45, 0.45, -7.0);
  const tbA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.0, 0.18), bladeMat);
  const tbB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 2.0), bladeMat);
  tailRotor.add(tbA, tbB);

  const heliStrobeRed = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const heliBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), heliStrobeRed);
  heliBeacon.position.set(0, 0.9, -7.0);

  const heliBeamMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const heliConeGeo = new THREE.ConeGeometry(8.5, 58, 14, 1, true);
  heliConeGeo.translate(0, -29, 0);
  const heliCone = new THREE.Mesh(heliConeGeo, heliBeamMat);
  heliCone.position.set(0, -0.7, 2.4);
  heliCone.rotation.x = 0.26;

  heliGroup.add(fuselage, tailBoom, skidL, skidR, mainRotor, tailRotor, heliBeacon, heliCone);
  group.add(heliGroup);
  const helicopter: HelicopterRig = {
    group: heliGroup,
    mainRotor,
    tailRotor,
    strobeRed: heliStrobeRed,
    orbitRadius: 92,
    orbitHeight: 82,
    orbitSpeed: 0.19,
    angle: 0.9,
  };

  // Flocks of soaring city birds circling high between skyscrapers
  const birds: CityBird[] = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, side: THREE.DoubleSide });
  const birdWingGeo = new THREE.PlaneGeometry(0.68, 0.28);
  for (let i = 0; i < 16; i++) {
    const bg = new THREE.Group();
    const lw = new THREE.Mesh(birdWingGeo, birdMat);
    lw.position.set(-0.34, 0, 0);
    lw.rotation.x = -Math.PI / 2;
    const rw = new THREE.Mesh(birdWingGeo, birdMat);
    rw.position.set(0.34, 0, 0);
    rw.rotation.x = -Math.PI / 2;
    bg.add(lw, rw);
    group.add(bg);
    birds.push({
      group: bg,
      leftWing: lw,
      rightWing: rw,
      orbitCenter: new THREE.Vector3(i < 8 ? 0 : 27, 0, i < 8 ? -36 : -78),
      radius: 24 + (i % 8) * 3.8,
      speed: 0.38 + (i % 5) * 0.06,
      angle: (i / 16) * Math.PI * 2,
      height: 46 + (i % 4) * 9,
      flapPhase: i * 1.1,
    });
  }

  // Spawn living traffic vehicles including clearcoat sedans, yellow cabs, SUVs & flashing NYPD Cruisers!
  const carDims = {
    van: { length: 5.2, width: 2.08, height: 2.26 },
    suv: { length: 4.78, width: 2.0, height: 1.88 },
    sedan: { length: 4.62, width: 1.94, height: 1.48 },
    taxi: { length: 4.62, width: 1.94, height: 1.48 },
    police: { length: 4.62, width: 1.94, height: 1.48 },
  };
  const variants: Array<'taxi' | 'sedan' | 'suv' | 'van' | 'police'> = ['taxi', 'sedan', 'police', 'taxi', 'suv', 'van', 'sedan', 'police'];
  const activeRoads = [-162, -108, -54, 0, 54, 108, 162];

  // Showcase 3 sculpted hero vehicles cleanly visible on cross-avenue & main boulevard from frame 1 (keeping center clear for hero!)
  const heroCars: Array<{ axis: 'x' | 'z'; lanePos: number; pos: number; dir: 1 | -1; variant: 'police' | 'taxi' | 'sedan'; speed: number }> = [
    { axis: 'x', lanePos: 3.8, pos: -14, dir: 1, variant: 'police', speed: 12.5 },
    { axis: 'x', lanePos: -3.8, pos: 14, dir: -1, variant: 'sedan', speed: 13.5 },
    { axis: 'z', lanePos: 3.8, pos: -22, dir: -1, variant: 'taxi', speed: 12.0 },
  ];
  heroCars.forEach((hc) => {
    const builtCar = createCarMesh(hc.variant, rand, carHeadlights, headlightConeMat, textures.contactShadow);
    const mesh = builtCar.mesh;
    if (builtCar.policeLight) policeLights.push(builtCar.policeLight);
    if (hc.axis === 'z') {
      mesh.position.set(hc.lanePos, 0.04, hc.pos);
      mesh.rotation.y = hc.dir === 1 ? 0 : Math.PI;
    } else {
      mesh.position.set(hc.pos, 0.04, hc.lanePos);
      mesh.rotation.y = hc.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    }
    group.add(mesh);
    const dims = carDims[hc.variant];
    traffic.push({
      mesh,
      axis: hc.axis,
      lanePos: hc.lanePos,
      pos: hc.pos,
      dir: hc.dir,
      speed: hc.speed,
      limit: CITY_HALF_EXTENT - 8,
      length: dims.length,
      width: dims.width,
      height: dims.height,
      isPolice: hc.variant === 'police',
    });
  });

  for (let i = 0; i < 39; i++) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
    const roadCenter = activeRoads[Math.floor(rand() * activeRoads.length)];
    const dir: 1 | -1 = rand() > 0.5 ? 1 : -1;
    const laneOffset = dir * 3.8;
    const lanePos = roadCenter + laneOffset;
    const limit = CITY_HALF_EXTENT - 8;
    let pos = (rand() * 2 - 1) * limit;
    // Keep hero spawn spot & immediate cross-lane clear
    if (roadCenter === 0 && pos > -30 && pos < 30) {
      pos = pos < 0 ? -38 - rand() * 24 : 38 + rand() * 24;
    }
    const variant = i < 4 ? 'police' : variants[Math.floor(rand() * variants.length)];
    const builtCar = createCarMesh(variant, rand, carHeadlights, headlightConeMat, textures.contactShadow);
    const mesh = builtCar.mesh;
    if (builtCar.policeLight) policeLights.push(builtCar.policeLight);

    if (axis === 'z') {
      mesh.position.set(lanePos, 0.04, pos);
      mesh.rotation.y = dir === 1 ? 0 : Math.PI;
    } else {
      mesh.position.set(pos, 0.04, lanePos);
      mesh.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    }
    group.add(mesh);
    const dims = carDims[variant];
    traffic.push({
      mesh,
      axis,
      lanePos,
      pos,
      dir,
      speed: variant === 'police' ? 16 + rand() * 7 : 11 + rand() * 8,
      limit,
      length: dims.length,
      width: dims.width,
      height: dims.height,
      isPolice: variant === 'police',
    });
  }

  // Spawn articulated pedestrians strolling along sidewalks
  for (let i = 0; i < 40; i++) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
    const roadCenter = [-108, -54, 0, 54, 108][Math.floor(rand() * 5)];
    const side: 1 | -1 = rand() > 0.5 ? 1 : -1;
    const lanePos = roadCenter + side * (ROAD_WIDTH / 2 + 1.8);
    const dir: 1 | -1 = rand() > 0.5 ? 1 : -1;
    const limit = 180;
    const pos = (rand() * 2 - 1) * limit;
    const mesh = createPedestrianMesh(rand, textures.contactShadow);
    if (axis === 'z') {
      mesh.position.set(lanePos, 0.22, pos);
      mesh.rotation.y = dir === 1 ? 0 : Math.PI;
    } else {
      mesh.position.set(pos, 0.22, lanePos);
      mesh.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    }
    group.add(mesh);
    pedestrians.push({
      mesh,
      axis,
      lanePos,
      pos,
      dir,
      speed: 1.8 + rand() * 1.1,
      limit,
      walkPhase: rand() * Math.PI * 2,
    });
  }

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  };

  return {
    group,
    colliders,
    facadeMaterials,
    roadMaterials,
    streetLampBulbs,
    carHeadlights,
    lampPoolMat,
    headlightConeMat,
    traffic,
    policeLights,
    pedestrians,
    collectibles,
    windTunnels,
    windTunnelVisuals,
    searchlights,
    steamPlumes,
    helicopter,
    birds,
    beaconMat,
    waterMesh,
    billboardMats,
    roadPositions,
    dispose,
  };
}
