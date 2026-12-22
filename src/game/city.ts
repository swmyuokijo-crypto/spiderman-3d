import * as THREE from 'three';
import type { CityTextures } from './textures';
import type { BuildingCollider, Vec3 } from './types';
import { BLOCK_SIZE, CELL_STRIDE, CITY_HALF_EXTENT, ROAD_WIDTH } from './types';

export interface TrafficCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  lanePos: number; // Fixed coordinate on perpendicular axis
  pos: number; // Moving coordinate
  dir: 1 | -1;
  speed: number;
  limit: number;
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

export interface CityBuildResult {
  group: THREE.Group;
  colliders: BuildingCollider[];
  facadeMaterials: THREE.MeshStandardMaterial[];
  streetLampBulbs: THREE.MeshBasicMaterial;
  carHeadlights: THREE.MeshBasicMaterial;
  traffic: TrafficCar[];
  pedestrians: PedestrianNpc[];
  collectibles: CollectibleToken[];
  waterMesh: THREE.Mesh;
  billboardMats: THREE.MeshStandardMaterial[];
  roadPositions: number[]; // Centers of every avenue/street for minimap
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

function createCarMesh(variant: 'taxi' | 'sedan' | 'suv' | 'van', rand: () => number, headlightMat: THREE.MeshBasicMaterial): THREE.Group {
  const g = new THREE.Group();

  const colors = {
    taxi: 0xf5b81d,
    sedan: [0x263240, 0x7b1d26, 0xd4d8de, 0x2a4d69, 0x4b5563][Math.floor(rand() * 5)],
    suv: [0x1c2026, 0x374151, 0x4f3a2f, 0x203546][Math.floor(rand() * 4)],
    van: [0xe5e7eb, 0x334155, 0x1d4ed8][Math.floor(rand() * 3)],
  };

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colors[variant],
    roughness: 0.28,
    metalness: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x162230,
    roughness: 0.12,
    metalness: 0.82,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.85 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const length = variant === 'van' ? 5.1 : variant === 'suv' ? 4.6 : 4.3;
  const width = variant === 'van' ? 2.1 : 1.9;
  const bodyH = variant === 'van' ? 1.55 : variant === 'suv' ? 1.05 : 0.78;
  const cabinH = variant === 'van' ? 0.55 : variant === 'suv' ? 0.72 : 0.62;
  const cabinLen = variant === 'van' ? 3.8 : variant === 'suv' ? 2.9 : 2.2;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, bodyH, length), bodyMat);
  chassis.position.y = 0.35 + bodyH / 2;
  chassis.castShadow = false;
  g.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, cabinH, cabinLen), variant === 'van' ? bodyMat : glassMat);
  cabin.position.set(0, 0.35 + bodyH + cabinH / 2 - 0.04, variant === 'van' ? -0.35 : -0.15);
  g.add(cabin);

  if (variant === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: 0xfff5b8 }));
    sign.position.set(0, 0.35 + bodyH + cabinH + 0.05, -0.1);
    g.add(sign);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelZ = length * 0.31;
  const wheelX = width * 0.5;
  [
    [-wheelX, wheelZ],
    [wheelX, wheelZ],
    [-wheelX, -wheelZ],
    [wheelX, -wheelZ],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.36, wz);
    g.add(w);
  });

  // Headlights (+Z front) & Taillights (-Z rear)
  const lightGeo = new THREE.BoxGeometry(0.42, 0.16, 0.08);
  const hlL = new THREE.Mesh(lightGeo, headlightMat);
  hlL.position.set(-width * 0.3, 0.72, length * 0.5 + 0.01);
  const hlR = new THREE.Mesh(lightGeo, headlightMat);
  hlR.position.set(width * 0.3, 0.72, length * 0.5 + 0.01);
  const tlL = new THREE.Mesh(lightGeo, tailMat);
  tlL.position.set(-width * 0.3, 0.72, -length * 0.5 - 0.01);
  const tlR = new THREE.Mesh(lightGeo, tailMat);
  tlR.position.set(width * 0.3, 0.72, -length * 0.5 - 0.01);
  g.add(hlL, hlR, tlL, tlR);

  return g;
}

function createPedestrianMesh(rand: () => number): THREE.Group {
  const g = new THREE.Group();
  const coatColors = [0x3b4d63, 0x8b3a3a, 0x3b634b, 0xc28f3d, 0x5c4768, 0x2f343c, 0xd4d0c8];
  const coatMat = new THREE.MeshStandardMaterial({
    color: coatColors[Math.floor(rand() * coatColors.length)],
    roughness: 0.85,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: rand() > 0.45 ? 0xd9b092 : 0x8d5e43, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.62, 0.22), coatMat);
  body.position.y = 1.1;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.76, 0.18), pantsMat);
  legs.position.y = 0.4;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), skinMat);
  head.position.y = 1.56;
  g.add(legs, body, head);
  return g;
}

function createCollectibleMesh(): THREE.Group {
  const g = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.1,
    roughness: 0.2,
    metalness: 0.6,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.2,
    roughness: 0.15,
    metalness: 0.5,
  });

  const outer = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 10, 22), ringMat);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), coreMat);
  g.add(outer, core);
  return g;
}

export function buildCity(textures: CityTextures, collectedIds: string[]): CityBuildResult {
  const group = new THREE.Group();
  const rand = seededRand(20261222);
  const colliders: BuildingCollider[] = [];
  const collectibles: CollectibleToken[] = [];
  const traffic: TrafficCar[] = [];
  const pedestrians: PedestrianNpc[] = [];
  const roadPositions: number[] = [];

  // Shared materials
  const facadeMaterials = textures.facades.map(
    (f) =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: f.map,
        emissive: 0xffe4b5,
        emissiveMap: f.emissiveMap,
        emissiveIntensity: 0.42,
        bumpMap: f.bumpMap,
        bumpScale: 0.22,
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

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2d333d, roughness: 0.55, metalness: 0.35 });
  const spireMat = new THREE.MeshStandardMaterial({ color: 0xc2cbd6, roughness: 0.22, metalness: 0.86 });
  const streetLampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.42, metalness: 0.72 });
  const streetLampBulbs = new THREE.MeshBasicMaterial({ color: 0xffe8b0 });
  const carHeadlights = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const billboardMats = textures.billboards.map(
    (t) =>
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: t,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.55,
        roughness: 0.35,
      })
  );

  // Vast Hudson/East River surrounding water plane
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x14334d,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.16,
    metalness: 0.72,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -2.8;
  group.add(waterMesh);

  // Island asphalt deck
  const islandSize = CITY_HALF_EXTENT * 2 + 24;
  const deckGeo = new THREE.BoxGeometry(islandSize, 2.8, islandSize);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x282c34,
    roughness: 0.9,
    metalness: 0.05,
  });
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.y = -1.4;
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Concrete seawall rim
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x6c727a, roughness: 0.85 });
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

  // Manhattan Grid: 8 x 8 blocks centered around origin (road runs cleanly along X=0 and Z=0!)
  const gridHalf = 3; // blocks at indices -4..3? Better: -3.5..3.5 so X=0 & Z=0 are grand central avenues!
  const blockCenters: number[] = [];
  for (let i = -3; i <= 4; i++) {
    blockCenters.push((i - 0.5) * CELL_STRIDE); // -189, -135, -81, -27, +27, +81, +135, +189
  }
  for (let i = -4; i <= 4; i++) {
    roadPositions.push(i * CELL_STRIDE); // -216, -162, -108, -54, 0, +54, +108, +162, +216
  }

  // Painted road strips along both axes (offset y >= 0.02 above deck to avoid Z-fighting)
  const roadLen = islandSize - 6;
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.road,
    roughness: 0.84,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const nsRoadTex = textures.road.clone();
  nsRoadTex.needsUpdate = true;
  nsRoadTex.repeat.set(1, 20);
  const nsRoadMat = roadMat.clone();
  nsRoadMat.map = nsRoadTex;

  const ewRoadTex = textures.road.clone();
  ewRoadTex.needsUpdate = true;
  ewRoadTex.repeat.set(1, 20);
  ewRoadTex.rotation = Math.PI / 2;
  ewRoadTex.center.set(0.5, 0.5);
  const ewRoadMat = roadMat.clone();
  ewRoadMat.map = ewRoadTex;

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

  // Shared sidewalk & park materials
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.sidewalk,
    roughness: 0.86,
  });
  const parkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.parkGrass,
    roughness: 0.94,
  });

  // Reusable rooftop props
  const acUnitGeo = new THREE.BoxGeometry(3.2, 1.8, 2.6);
  const waterTankGeo = new THREE.CylinderGeometry(1.9, 1.9, 3.8, 12);
  const waterTankConeGeo = new THREE.ConeGeometry(2.1, 1.6, 12);
  const treeTrunkGeo = new THREE.CylinderGeometry(0.32, 0.44, 3.2, 7);
  const treeCrownGeo = new THREE.DodecahedronGeometry(2.6, 1);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c432c, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7a38, roughness: 0.82 });

  const lampPositions: Vec3[] = [];
  let buildingIdx = 0;

  const addBuilding = (cx: number, cz: number, w: number, d: number, h: number, styleIdx: number, isHero = false) => {
    const id = `bld_${buildingIdx++}`;
    const mat = facadeMaterials[styleIdx % facadeMaterials.length].clone();
    // Adjust texture repeat proportionally to building size so windows look crisp & realistic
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

    // Parapet cornice trim
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 1.1, d + 0.7), trimMat);
    cornice.position.y = h + 0.2;
    bGroup.add(cornice);

    // Art Deco setback crown & spire for tall skyscrapers and hero landmark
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

        const spireH = isHero ? 38 : 18 + rand() * 14;
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.15, spireH, 10), spireMat);
        spire.position.y = h + tier1H + tier2H + spireH / 2;
        bGroup.add(spire);

        // Red aviation beacon at tip
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
        beacon.position.y = h + tier1H + tier2H + spireH;
        bGroup.add(beacon);
      }
    } else {
      // Rooftop water tower or AC mechanical units for NYC realism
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

    // Glowing billboards on downtown/midtown corners
    if (!isHero && h > 28 && Math.abs(cx) < 120 && Math.abs(cz) < 120 && rand() > 0.62) {
      const bMat = billboardMats[Math.floor(rand() * billboardMats.length)];
      const bb = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 7.2, 0.5), bMat);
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

      // Sidewalk slab on every block
      const sw = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE, 0.22, BLOCK_SIZE), sidewalkMat);
      sw.position.set(bx, 0.11, bz);
      sw.receiveShadow = true;
      group.add(sw);

      // Add corner streetlamps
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

        // Plaza stone paths crossing the park
        const pathMat = new THREE.MeshStandardMaterial({ color: 0xa49e93, roughness: 0.9 });
        const pathNS = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.31, BLOCK_SIZE - 2), pathMat);
        pathNS.position.set(bx, 0.155, bz);
        const pathEW = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_SIZE - 2, 0.31, 4.2), pathMat);
        pathEW.position.set(bx, 0.155, bz);
        group.add(pathNS, pathEW);

        // Multi-tiered plaza stone fountain centerpiece with bright aqua water
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.9, 20), rimMat);
        basin.position.set(bx, 0.58, bz);
        const fountainWaterMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0c4a6e,
          emissiveIntensity: 0.35,
          roughness: 0.12,
          metalness: 0.45,
        });
        const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(4.9, 20), fountainWaterMat);
        waterDisc.rotation.x = -Math.PI / 2;
        waterDisc.position.set(bx, 1.04, bz);
        const spoutBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.1, 2.2, 12), rimMat);
        spoutBase.position.set(bx, 1.6, bz);
        const spoutTop = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 0.7, 0.5, 14), rimMat);
        spoutTop.position.set(bx, 2.6, bz);
        group.add(basin, waterDisc, spoutBase, spoutTop);

        // Composite layered Central Park trees (3 foliage clusters per tree for organic silhouette)
        const leafMatLight = new THREE.MeshStandardMaterial({ color: 0x4f9442, roughness: 0.84 });
        const leafMatDark = new THREE.MeshStandardMaterial({ color: 0x2f612a, roughness: 0.88 });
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
          trunk.position.y = 1.6;
          const mainCrown = new THREE.Mesh(treeCrownGeo, ti % 2 === 0 ? leafMat : leafMatDark);
          mainCrown.scale.set(1.05, 0.88, 1.05);
          mainCrown.position.y = 4.3;
          const sideCrownA = new THREE.Mesh(treeCrownGeo, leafMatLight);
          sideCrownA.scale.set(0.68, 0.62, 0.68);
          sideCrownA.position.set(1.3, 3.9, 0.8);
          const sideCrownB = new THREE.Mesh(treeCrownGeo, leafMatDark);
          sideCrownB.scale.set(0.64, 0.58, 0.64);
          sideCrownB.position.set(-1.2, 4.1, -0.9);
          tGroup.add(trunk, mainCrown, sideCrownA, sideCrownB);
          group.add(tGroup);
        });
        continue;
      }

      // Hero iconic Midtown Spire landmark visible right from spawn looking down -Z avenue!
      if (bx === 27 && bz === -81) {
        addBuilding(bx, bz, 30, 30, 128, 2, true);
        continue;
      }

      // Split blocks into 1 tall skyscraper or 2 mid-rise buildings for rich urban skyline density
      const distFromCenter = Math.hypot(bx, bz);
      const isDowntown = distFromCenter < 120;
      const singleTower = rand() > 0.48;

      if (singleTower) {
        const w = 24 + rand() * 8;
        const d = 24 + rand() * 8;
        const h = isDowntown ? 54 + rand() * 58 : 30 + rand() * 44;
        const styleIdx = Math.floor(rand() * facadeMaterials.length);
        addBuilding(bx, bz, w, d, h, styleIdx);
      } else {
        const splitX = rand() > 0.5;
        for (let k = -1; k <= 1; k += 2) {
          const w = splitX ? 14 + rand() * 2.5 : 26 + rand() * 4;
          const d = splitX ? 26 + rand() * 4 : 14 + rand() * 2.5;
          const ox = splitX ? k * 9.5 : 0;
          const oz = splitX ? 0 : k * 9.5;
          const h = isDowntown ? 36 + rand() * 44 : 20 + rand() * 34;
          const styleIdx = Math.floor(rand() * facadeMaterials.length);
          addBuilding(bx + ox, bz + oz, w, d, h, styleIdx);
        }
      }
    }
  }

  // Add 3 architecturally anchored skybridges spanning full block-to-block width so ends never float!
  const skybridgeCoords: Array<{ x: number; z: number; y: number; axis: 'x' | 'z' }> = [
    { x: 0, z: 27, y: 18, axis: 'x' },
    { x: 0, z: -81, y: 24, axis: 'x' },
    { x: 27, z: 0, y: 16, axis: 'z' },
  ];
  skybridgeCoords.forEach((sb, i) => {
    const span = CELL_STRIDE - 12; // 42m span reaches deep inside both adjacent buildings
    const w = sb.axis === 'x' ? span : 6.4;
    const d = sb.axis === 'z' ? span : 6.4;
    const h = 4.2;
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(sb.x, sb.y + h / 2, sb.z);

    const glassCore = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.6, d - 0.3), facadeMaterials[0]);
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d + 0.4), trimMat);
    roofCap.position.y = h / 2 - 0.2;
    const floorCap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d + 0.4), trimMat);
    floorCap.position.y = -h / 2 + 0.2;
    bridgeGroup.add(glassCore, roofCap, floorCap);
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

  // Instanced streetlamps across the entire city (fast single draw call per part!)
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

  // Distant skyline silhouette ring across the river for natural horizon framing (never an empty box!)
  const distantMat = new THREE.MeshStandardMaterial({ color: 0x3a4659, roughness: 0.7, metalness: 0.25 });
  const distantGeo = new THREE.BoxGeometry(1, 1, 1);
  const distantCount = 48;
  const distantInst = new THREE.InstancedMesh(distantGeo, distantMat, distantCount);
  for (let i = 0; i < distantCount; i++) {
    const angle = (i / distantCount) * Math.PI * 2;
    const radius = 380 + rand() * 140;
    const w = 22 + rand() * 34;
    const h = 45 + rand() * 110;
    const d = 22 + rand() * 30;
    dummy.position.set(Math.cos(angle) * radius, h / 2 - 4, Math.sin(angle) * radius);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    distantInst.setMatrixAt(i, dummy.matrix);
  }
  distantInst.computeBoundingSphere();
  group.add(distantInst);

  // Spawn living traffic vehicles along avenues and cross streets
  const variants: Array<'taxi' | 'sedan' | 'suv' | 'van'> = ['taxi', 'sedan', 'taxi', 'suv', 'van', 'sedan'];
  const activeRoads = [-162, -108, -54, 0, 54, 108, 162];
  for (let i = 0; i < 34; i++) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
    const roadCenter = activeRoads[Math.floor(rand() * activeRoads.length)];
    const dir: 1 | -1 = rand() > 0.5 ? 1 : -1;
    const laneOffset = dir * 3.8;
    const lanePos = roadCenter + laneOffset;
    const limit = CITY_HALF_EXTENT - 8;
    const pos = (rand() * 2 - 1) * limit;
    const variant = variants[Math.floor(rand() * variants.length)];
    const mesh = createCarMesh(variant, rand, carHeadlights);

    if (axis === 'z') {
      mesh.position.set(lanePos, 0.04, pos);
      mesh.rotation.y = dir === 1 ? 0 : Math.PI;
    } else {
      mesh.position.set(pos, 0.04, lanePos);
      mesh.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    }
    group.add(mesh);
    traffic.push({
      mesh,
      axis,
      lanePos,
      pos,
      dir,
      speed: 11 + rand() * 8,
      limit,
    });
  }

  // Spawn pedestrians strolling along sidewalks
  for (let i = 0; i < 36; i++) {
    const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
    const roadCenter = [-108, -54, 0, 54, 108][Math.floor(rand() * 5)];
    const side: 1 | -1 = rand() > 0.5 ? 1 : -1;
    const lanePos = roadCenter + side * (ROAD_WIDTH / 2 + 1.8);
    const dir: 1 | -1 = rand() > 0.5 ? 1 : -1;
    const limit = 180;
    const pos = (rand() * 2 - 1) * limit;
    const mesh = createPedestrianMesh(rand);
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
    streetLampBulbs,
    carHeadlights,
    traffic,
    pedestrians,
    collectibles,
    waterMesh,
    billboardMats,
    roadPositions,
    dispose,
  };
}
