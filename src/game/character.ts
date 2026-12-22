import * as THREE from 'three';
import type { CityTextures } from './textures';
import type { EnemyType, SuitId } from './types';

export interface SpiderManRig {
  root: THREE.Group;
  body: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  rightHandAnchor: THREE.Object3D;
  leftHandAnchor: THREE.Object3D;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  spiderSenseGroup: THREE.Group;
  primaryMat: THREE.MeshPhysicalMaterial;
  secondaryMat: THREE.MeshPhysicalMaterial;
  emblemMat: THREE.MeshPhysicalMaterial;
  eyeFrameMat: THREE.MeshStandardMaterial;
  eyeLensMat: THREE.MeshPhysicalMaterial;
  wingMat: THREE.MeshBasicMaterial;
  shadow: THREE.Mesh;
  materials: THREE.Material[];
}

export interface CharacterAnimState {
  time: number;
  speed: number;
  grounded: boolean;
  isSwinging: boolean;
  isGliding: boolean;
  isWallRunning: boolean;
  isCeilingHanging: boolean;
  isSprinting: boolean;
  spiderSenseActive: boolean;
  attackTimer: number;
  attackCombo: 1 | 2 | 3 | 4;
  dodgeTimer: number;
  hurtTimer: number;
  swingPhase: number;
  handSide: 1 | -1;
  squashY: number;
  bankAngle?: number;
}

function makeLatheLimb(radii: Array<[number, number]>, segs = 16): THREE.LatheGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(Math.max(0.004, r), y));
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  return geo;
}

function createMaskHeadGeometry(): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(0.145, 24, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Taper chin & jawline cleanly toward -Z front face
    const lower = y < 0 ? Math.min(1, -y / 0.145) : 0;
    const widthScale = 0.88 - lower * 0.24;
    const jawPull = lower * (z < 0 ? 0.022 : -0.018);
    // Subtle athletic brow/crown elongation
    const upperBack = y > 0.02 && z > 0 ? (y / 0.145) * 0.018 : 0;
    x *= widthScale;
    y *= 1.12;
    z = z * 0.99 - jawPull + upperBack;
    if (z < -0.09 && y < -0.06) y -= 0.015 * lower;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSpiderEmblem(mat: THREE.MeshStandardMaterial, zSign: 1 | -1, scale: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 0.355, zSign * 0.148);

  // Sleek sculpted diamond-teardrop spider thorax & abdomen
  const thorax = new THREE.Mesh(makeLatheLimb([[0.005, -0.04], [0.026, -0.02], [0.032, 0.0], [0.024, 0.022], [0.005, 0.038]], 10), mat);
  thorax.scale.set(0.95 * scale, 1.0 * scale, 0.34 * scale);
  thorax.position.y = 0.02 * scale;
  const abdomen = new THREE.Mesh(makeLatheLimb([[0.005, -0.06], [0.034, -0.028], [0.042, 0.008], [0.028, 0.036], [0.005, 0.046]], 10), mat);
  abdomen.scale.set(0.88 * scale, 1.0 * scale, 0.34 * scale);
  abdomen.position.y = -0.035 * scale;
  g.add(thorax, abdomen);

  // Curved TubeGeometry legs hugging the curved chest/back armor contour!
  const curveBack = (z: number) => zSign * (-z * 0.18);
  const legDefs: Array<Array<[number, number, number]>> = [
    // Upper forward sweeping legs
    [[0.022, 0.025, 0], [0.065, 0.065, -0.012], [0.088, 0.125, -0.038], [0.072, 0.165, -0.056]],
    // Upper mid sweeping legs
    [[0.028, 0.01, 0], [0.088, 0.042, -0.018], [0.132, 0.082, -0.048], [0.155, 0.118, -0.072]],
    // Lower mid sweeping legs
    [[0.028, -0.015, 0], [0.095, -0.032, -0.016], [0.138, -0.088, -0.044], [0.125, -0.142, -0.062]],
    // Lower long abdomen-framing legs
    [[0.022, -0.035, 0], [0.068, -0.078, -0.012], [0.082, -0.148, -0.032], [0.056, -0.195, -0.042]],
  ];

  legDefs.forEach((pts) => {
    for (const side of [-1, 1] as const) {
      const vecs = pts.map(([x, y, dz]) => new THREE.Vector3(side * x * scale, y * scale, (dz + curveBack(Math.abs(x))) * scale));
      const curve = new THREE.CatmullRomCurve3(vecs);
      const legGeo = new THREE.TubeGeometry(curve, 12, 0.0085 * scale, 6, false);
      const leg = new THREE.Mesh(legGeo, mat);
      g.add(leg);
    }
  });

  return g;
}

export function createSpiderManRig(textures: CityTextures): SpiderManRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.suitRed,
    normalMap: textures.suitNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.36,
    metalness: 0.14,
    sheen: 0.65,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0xffb4b4),
    clearcoat: 0.08,
    clearcoatRoughness: 0.25,
  });
  const secondaryMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.suitBlue,
    normalMap: textures.suitNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.46,
    metalness: 0.12,
    sheen: 0.75,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0x93c5fd),
    clearcoat: 0.06,
    clearcoatRoughness: 0.28,
  });
  // Raised crisp sculpted Advanced Suit 2.0 emblem!
  const emblemMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    emissive: 0xdbeafe,
    emissiveIntensity: 0.2,
    roughness: 0.22,
    metalness: 0.38,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
  });
  const eyeFrameMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f17,
    roughness: 0.3,
    metalness: 0.45,
  });
  const eyeLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0xe2eefc,
    emissiveIntensity: 0.48,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ef,
    roughness: 0.18,
    metalness: 0.94,
  });
  const wingMat = new THREE.MeshBasicMaterial({
    map: textures.webWingAlpha,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Hips / sculpted athletic pelvis (pivot at 0.96m)
  const hips = new THREE.Group();
  hips.position.y = 0.96;
  body.add(hips);

  const pelvisGeo = makeLatheLimb(
    [
      [0.09, -0.11],
      [0.148, -0.06],
      [0.172, 0.01],
      [0.162, 0.07],
      [0.146, 0.11],
    ],
    18
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, secondaryMat);
  pelvisMesh.scale.set(1.06, 1.0, 0.74);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  // Sculpted chevron utility belt band
  const beltMesh = new THREE.Mesh(
    makeLatheLimb([[0.165, -0.028], [0.172, 0.0], [0.162, 0.032]], 18),
    primaryMat
  );
  beltMesh.scale.set(1.07, 1.0, 0.75);
  beltMesh.position.y = 0.078;
  hips.add(beltMesh);

  // Sculpted athletic V-taper torso (smooth musculature from waist to pecs & lats)
  const torso = new THREE.Group();
  torso.position.y = 0.09;
  hips.add(torso);

  const absGeo = makeLatheLimb(
    [
      [0.142, 0.0],
      [0.15, 0.09],
      [0.168, 0.19],
      [0.184, 0.25],
    ],
    18
  );
  const absMesh = new THREE.Mesh(absGeo, secondaryMat);
  absMesh.scale.set(1.06, 1.0, 0.74);
  absMesh.castShadow = true;
  torso.add(absMesh);

  // Broad contoured athletic chest & ribcage
  const chestGeo = makeLatheLimb(
    [
      [0.162, 0.2],
      [0.192, 0.28],
      [0.228, 0.39],
      [0.232, 0.46],
      [0.195, 0.515],
      [0.125, 0.545],
      [0.082, 0.565],
    ],
    22
  );
  const chestCore = new THREE.Mesh(chestGeo, primaryMat);
  chestCore.scale.set(1.08, 1.0, 0.7);
  chestCore.castShadow = true;
  torso.add(chestCore);

  // Sculpted pectoral volume accents + upper back lats
  const pecGeo = new THREE.SphereGeometry(0.115, 14, 12);
  pecGeo.scale(1.12, 0.74, 0.58);
  const pecL = new THREE.Mesh(pecGeo, primaryMat);
  pecL.position.set(-0.092, 0.395, -0.105);
  const pecR = pecL.clone();
  pecR.position.x = 0.092;
  torso.add(pecL, pecR);

  // Sculpted oblique rib panel overlays
  const flankGeo = makeLatheLimb([[0.036, -0.12], [0.056, 0.0], [0.068, 0.13]], 12);
  const flankL = new THREE.Mesh(flankGeo, secondaryMat);
  flankL.scale.set(0.85, 1.0, 1.9);
  flankL.position.set(-0.155, 0.28, 0.0);
  flankL.rotation.z = -0.16;
  const flankR = flankL.clone();
  flankR.position.x = 0.155;
  flankR.rotation.z = 0.16;
  torso.add(flankL, flankR);

  // Athletic trapezius slope blending shoulders into neck
  const trapGeo = makeLatheLimb([[0.175, 0.0], [0.145, 0.045], [0.085, 0.085]], 16);
  const trap = new THREE.Mesh(trapGeo, primaryMat);
  trap.scale.set(1.22, 1.0, 0.72);
  trap.position.y = 0.48;
  torso.add(trap);

  // Curved TubeGeometry Spider-Man 2 Emblems (bold large back spider + sleek front chest)
  const backEmblem = buildSpiderEmblem(emblemMat, 1, 1.38);
  const frontEmblem = buildSpiderEmblem(emblemMat, -1, 1.04);
  torso.add(backEmblem, frontEmblem);

  // Head & sculpted ergonomic mask
  const head = new THREE.Group();
  head.position.y = 0.545;
  torso.add(head);

  const neck = new THREE.Mesh(
    makeLatheLimb([[0.095, -0.02], [0.086, 0.045], [0.078, 0.1]], 14),
    primaryMat
  );
  neck.scale.set(1.02, 1.0, 0.96);
  head.add(neck);

  const cranium = new THREE.Mesh(createMaskHeadGeometry(), primaryMat);
  cranium.position.y = 0.17;
  cranium.castShadow = true;
  head.add(cranium);

  // Expressive angled curved Spider-Man 2 lenses (facing -Z forward)
  const makeEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.052, 0.178, -0.118);
    eyeGroup.rotation.y = side * 0.36;
    eyeGroup.rotation.z = side * 0.28;
    const frame = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), eyeFrameMat);
    frame.scale.set(1.22, 0.7, 0.3);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), eyeLensMat);
    lens.scale.set(1.16, 0.6, 0.32);
    lens.position.z = -0.008;
    eyeGroup.add(frame, lens);
    return eyeGroup;
  };
  head.add(makeEye(-1), makeEye(1));

  // Spider-Sense comic lightning arcs around the head (toggled on enemy telegraph!)
  const spiderSenseGroup = new THREE.Group();
  spiderSenseGroup.position.y = 0.33;
  spiderSenseGroup.visible = false;
  const senseMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide });
  const senseRingMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.42 + (i / 5) * Math.PI * 0.84;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.15, 4), i % 2 === 0 ? senseMat : senseRingMat);
    spike.position.set(Math.sin(a) * 0.24, Math.cos(a) * 0.18, 0);
    spike.rotation.z = -a;
    spiderSenseGroup.add(spike);
  }
  head.add(spiderSenseGroup);

  // Sculpted arms helper (rounded deltoids, muscular biceps, tapered forearms, contoured gloved hands)
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    // Tucked naturally inside chest/trapezius slope so no toy ball-joint gap appears
    arm.position.set(side * 0.215, 0.452, 0);

    // Sculpted deltoid cap blended smoothly into upper torso
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.086, 16, 12), primaryMat);
    shoulder.scale.set(1.06, 0.96, 0.92);
    shoulder.position.set(-side * 0.005, -0.012, 0);
    shoulder.castShadow = true;
    arm.add(shoulder);

    // Athletic bicep/tricep profile
    const upperGeo = makeLatheLimb(
      [
        [0.052, -0.295],
        [0.058, -0.22],
        [0.073, -0.14],
        [0.076, -0.06],
        [0.068, 0.0],
      ],
      16
    );
    const upper = new THREE.Mesh(upperGeo, secondaryMat);
    upper.scale.set(0.96, 1.0, 1.04);
    upper.castShadow = true;
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.y = -0.295;
    arm.add(forearm);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), primaryMat);
    forearm.add(elbow);

    // Sculpted tapered forearm with brachioradialis fullness
    const lowerGeo = makeLatheLimb(
      [
        [0.036, -0.245],
        [0.044, -0.16],
        [0.061, -0.065],
        [0.053, 0.0],
      ],
      16
    );
    const lower = new THREE.Mesh(lowerGeo, primaryMat);
    lower.scale.set(0.98, 1.0, 1.05);
    lower.castShadow = true;
    forearm.add(lower);

    // Detailed dual-part metallic web-shooter cuff + nozzle
    const cuffRing = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, 0.038, 14), silverMat);
    cuffRing.position.y = -0.22;
    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.052, 0.024), eyeFrameMat);
    nozzle.position.set(0, -0.23, -0.038);
    forearm.add(cuffRing, nozzle);

    // Contoured athletic gloved hand (palm + thumb + curled fingers)
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), primaryMat);
    palm.scale.set(0.82, 1.15, 0.56);
    palm.position.set(0, -0.285, 0);
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, 0.034), primaryMat);
    fingers.position.set(0, -0.32, -0.014);
    fingers.rotation.x = 0.25;
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.026, 4, 6), primaryMat);
    thumb.position.set(-side * 0.028, -0.282, -0.022);
    thumb.rotation.z = side * 0.45;
    forearm.add(palm, fingers, thumb);

    const anchor = new THREE.Object3D();
    anchor.position.set(0, -0.32, -0.01);
    forearm.add(anchor);

    return { arm, forearm, anchor };
  };

  const la = makeArm(-1);
  const ra = makeArm(1);
  torso.add(la.arm, ra.arm);

  // Articulated 3D Web Wings fanning cleanly between arms and ribs when gliding!
  const wingGeo = new THREE.PlaneGeometry(0.72, 0.64);
  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.position.set(-0.46, 0.24, 0.04);
  leftWing.rotation.set(0, 0, Math.PI * 0.5);
  leftWing.scale.set(0.05, 0.05, 0.05);
  leftWing.visible = false;

  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.position.set(0.46, 0.24, 0.04);
  rightWing.rotation.set(0, Math.PI, Math.PI * 0.5);
  rightWing.scale.set(0.05, 0.05, 0.05);
  rightWing.visible = false;
  torso.add(leftWing, rightWing);

  // Sculpted muscular legs helper
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.112, -0.045, 0);

    // Muscular quad & hamstring profile
    const thighGeo = makeLatheLimb(
      [
        [0.062, -0.435],
        [0.072, -0.33],
        [0.094, -0.19],
        [0.1, -0.07],
        [0.088, 0.02],
      ],
      16
    );
    const thigh = new THREE.Mesh(thighGeo, secondaryMat);
    thigh.scale.set(0.95, 1.0, 1.06);
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.435;
    leg.add(shin);

    // Rounded patella knee joint
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 10), secondaryMat);
    knee.scale.set(0.96, 1.05, 1.0);
    shin.add(knee);

    // Defined gastrocnemius calf tapering smoothly to athletic ankle
    const calfGeo = makeLatheLimb(
      [
        [0.042, -0.415],
        [0.048, -0.31],
        [0.074, -0.175],
        [0.072, -0.07],
        [0.058, 0.0],
      ],
      16
    );
    const calf = new THREE.Mesh(calfGeo, primaryMat);
    calf.scale.set(0.94, 1.0, 1.06);
    calf.position.z = 0.008;
    calf.castShadow = true;
    shin.add(calf);

    // Sculpted subtle upper boot collar blending smoothly into calf (no clunky black hose band!)
    const bootCollar = new THREE.Mesh(
      makeLatheLimb([[0.068, -0.02], [0.072, 0.028]], 16),
      primaryMat
    );
    bootCollar.scale.set(0.95, 1.0, 1.07);
    bootCollar.position.set(0, -0.055, 0.006);
    shin.add(bootCollar);

    // Sculpted athletic sneaker-boot (rounded heel, arch, forefoot & dark sole!)
    const heel = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), primaryMat);
    heel.scale.set(0.95, 0.85, 1.25);
    heel.position.set(0, -0.425, 0.01);
    const forefoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.11, 6, 10), primaryMat);
    forefoot.rotation.x = Math.PI / 2;
    forefoot.scale.set(1.06, 1.0, 0.68);
    forefoot.position.set(0, -0.442, -0.092);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.024, 0.245), eyeFrameMat);
    sole.position.set(0, -0.468, -0.052);
    heel.castShadow = true;
    forefoot.castShadow = true;
    shin.add(heel, forefoot, sole);

    return { leg, shin };
  };

  const ll = makeLeg(-1);
  const rl = makeLeg(1);
  hips.add(ll.leg, rl.leg);

  // Ground contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  return {
    root,
    body,
    hips,
    torso,
    head,
    leftArm: la.arm,
    leftForearm: la.forearm,
    rightArm: ra.arm,
    rightForearm: ra.forearm,
    leftLeg: ll.leg,
    leftShin: ll.shin,
    rightLeg: rl.leg,
    rightShin: rl.shin,
    rightHandAnchor: ra.anchor,
    leftHandAnchor: la.anchor,
    leftWing,
    rightWing,
    spiderSenseGroup,
    primaryMat,
    secondaryMat,
    emblemMat,
    eyeFrameMat,
    eyeLensMat,
    wingMat,
    shadow,
    materials: [primaryMat, secondaryMat, emblemMat, eyeFrameMat, eyeLensMat, silverMat, wingMat, shadowMat],
  };
}

export function applySuit(rig: SpiderManRig, suit: SuitId, textures: CityTextures): void {
  if (suit === 'advanced') {
    rig.primaryMat.map = textures.suitRed;
    rig.primaryMat.roughness = 0.36;
    rig.primaryMat.metalness = 0.14;
    rig.primaryMat.sheen = 0.65;
    rig.primaryMat.sheenColor.setHex(0xffb4b4);
    rig.primaryMat.clearcoat = 0.08;
    rig.secondaryMat.map = textures.suitBlue;
    rig.secondaryMat.roughness = 0.46;
    rig.secondaryMat.metalness = 0.12;
    rig.secondaryMat.sheen = 0.75;
    rig.secondaryMat.sheenColor.setHex(0x93c5fd);
    rig.secondaryMat.clearcoat = 0.06;
    rig.emblemMat.color.setHex(0xf8fafc);
    rig.emblemMat.emissive.setHex(0xdbeafe);
    rig.emblemMat.emissiveIntensity = 0.2;
    rig.eyeFrameMat.color.setHex(0x0b0f17);
    rig.eyeLensMat.color.setHex(0xffffff);
    rig.eyeLensMat.emissive.setHex(0xe2eefc);
    rig.wingMat.color.setHex(0xe0f2fe);
  } else if (suit === 'symbiote') {
    // Sleek glossy liquid-alien black armor with fierce white emblem & violet iridescent sheen
    rig.primaryMat.map = textures.suitSymbiote;
    rig.primaryMat.roughness = 0.12;
    rig.primaryMat.metalness = 0.62;
    rig.primaryMat.sheen = 0.55;
    rig.primaryMat.sheenColor.setHex(0xd8b4fe);
    rig.primaryMat.clearcoat = 0.95;
    rig.secondaryMat.map = textures.suitSymbiote;
    rig.secondaryMat.roughness = 0.1;
    rig.secondaryMat.metalness = 0.68;
    rig.secondaryMat.sheen = 0.55;
    rig.secondaryMat.sheenColor.setHex(0xc084fc);
    rig.secondaryMat.clearcoat = 1.0;
    rig.emblemMat.color.setHex(0xffffff);
    rig.emblemMat.emissive.setHex(0xc084fc);
    rig.emblemMat.emissiveIntensity = 0.42;
    rig.eyeFrameMat.color.setHex(0x120e1c);
    rig.eyeLensMat.color.setHex(0xfaf5ff);
    rig.eyeLensMat.emissive.setHex(0xd8b4fe);
    rig.wingMat.color.setHex(0xa855f7);
  } else {
    // Miles Morales carbon-black & crimson bio-electric suit
    rig.primaryMat.map = textures.suitMilesRed;
    rig.primaryMat.roughness = 0.38;
    rig.primaryMat.metalness = 0.18;
    rig.primaryMat.sheen = 0.62;
    rig.primaryMat.sheenColor.setHex(0xfca5a5);
    rig.primaryMat.clearcoat = 0.14;
    rig.secondaryMat.map = textures.suitMilesBlack;
    rig.secondaryMat.roughness = 0.42;
    rig.secondaryMat.metalness = 0.28;
    rig.secondaryMat.sheen = 0.6;
    rig.secondaryMat.sheenColor.setHex(0x7dd3fc);
    rig.secondaryMat.clearcoat = 0.12;
    rig.emblemMat.color.setHex(0xef4444);
    rig.emblemMat.emissive.setHex(0xdc2626);
    rig.emblemMat.emissiveIntensity = 0.62;
    rig.eyeFrameMat.color.setHex(0xdc2626);
    rig.eyeLensMat.color.setHex(0xf8fafc);
    rig.eyeLensMat.emissive.setHex(0x38bdf8);
    rig.wingMat.color.setHex(0x38bdf8);
  }
  rig.primaryMat.needsUpdate = true;
  rig.secondaryMat.needsUpdate = true;
}

export function animateSpiderMan(rig: SpiderManRig, s: CharacterAnimState): void {
  const {
    time,
    speed,
    grounded,
    isSwinging,
    isGliding,
    isWallRunning,
    isCeilingHanging,
    isSprinting,
    spiderSenseActive,
    attackTimer,
    attackCombo,
    dodgeTimer,
    hurtTimer,
    squashY,
    bankAngle = 0,
  } = s;

  // Toggle Spider-Sense lightning halo
  rig.spiderSenseGroup.visible = spiderSenseActive;
  if (spiderSenseActive) {
    const pulse = 1.0 + Math.sin(time * 28) * 0.22;
    rig.spiderSenseGroup.scale.setScalar(pulse);
    rig.spiderSenseGroup.rotation.z = Math.sin(time * 22) * 0.1;
  }

  // Smoothly flare or tuck 3D Web Wings
  const wingTarget = isGliding ? 1 : 0.01;
  const curW = rig.leftWing.scale.x;
  const nextW = curW + (wingTarget - curW) * 0.28;
  rig.leftWing.visible = nextW > 0.06;
  rig.rightWing.visible = nextW > 0.06;
  if (rig.leftWing.visible) {
    const flutter = isGliding ? 1 + Math.sin(time * 22) * 0.04 : 1;
    rig.leftWing.scale.set(nextW * 1.15, nextW * flutter, 1);
    rig.rightWing.scale.set(nextW * 1.15, nextW * flutter, 1);
  }

  // Squash & stretch bounce recovery
  const sxz = 1 / Math.sqrt(Math.max(0.55, squashY));
  rig.body.scale.set(sxz, squashY, sxz);

  // Default reset
  rig.body.rotation.set(0, 0, 0);
  rig.body.position.set(0, 0, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.hips.position.y = 0.96;

  if (hurtTimer > 0) {
    rig.torso.rotation.x = -0.35;
    rig.leftArm.rotation.set(-0.6, 0, -0.5);
    rig.rightArm.rotation.set(-0.6, 0, 0.5);
    rig.leftLeg.rotation.x = 0.25;
    rig.rightLeg.rotation.x = -0.15;
    return;
  }

  if (dodgeTimer > 0) {
    const p = 1 - dodgeTimer / 0.36;
    rig.body.rotation.x = -p * Math.PI * 2;
    rig.body.position.y = Math.sin(p * Math.PI) * 0.55;
    rig.leftLeg.rotation.x = 0.9;
    rig.leftShin.rotation.x = -1.2;
    rig.rightLeg.rotation.x = 0.9;
    rig.rightShin.rotation.x = -1.2;
    rig.leftArm.rotation.set(0.6, 0, -0.3);
    rig.rightArm.rotation.set(0.6, 0, 0.3);
    return;
  }

  if (attackTimer > 0) {
    const t = Math.sin((attackTimer / 0.28) * Math.PI);
    rig.torso.rotation.y = attackCombo === 2 ? -0.8 * t : attackCombo === 4 ? Math.PI * 2 * t * 0.5 : 0.75 * t;
    rig.torso.rotation.x = attackCombo === 4 ? 0.55 * t : 0.25 * t;
    if (attackCombo === 1) {
      rig.rightArm.rotation.set(1.55 * t, 0, 0.15);
      rig.rightForearm.rotation.x = 0.2;
      rig.leftArm.rotation.set(-0.4, 0, -0.35);
      rig.leftLeg.rotation.x = 0.35;
      rig.rightLeg.rotation.x = -0.35;
    } else if (attackCombo === 2) {
      rig.leftArm.rotation.set(1.7 * t, 0, -0.15);
      rig.leftForearm.rotation.x = 0.25;
      rig.rightArm.rotation.set(-0.5, 0, 0.3);
      rig.leftLeg.rotation.x = -0.4;
      rig.rightLeg.rotation.x = 0.4;
    } else if (attackCombo === 3) {
      // Dynamic spinning roundhouse kick
      rig.torso.rotation.x = -0.3 * t;
      rig.rightLeg.rotation.set(1.65 * t, 0, 0.35 * t);
      rig.rightShin.rotation.x = -0.15;
      rig.leftLeg.rotation.x = -0.25;
      rig.leftArm.rotation.set(-0.7, 0, -0.9);
      rig.rightArm.rotation.set(-0.5, 0, 0.8);
    } else {
      // 4th hit acrobatic double-palm / ground-slam finisher
      rig.body.position.y = Math.sin((attackTimer / 0.28) * Math.PI) * 0.45;
      rig.rightArm.rotation.set(2.1 * t, 0, 0.35);
      rig.leftArm.rotation.set(2.1 * t, 0, -0.35);
      rig.leftLeg.rotation.x = 0.65 * t;
      rig.rightLeg.rotation.x = 0.65 * t;
    }
    return;
  }

  if (isCeilingHanging) {
    rig.body.rotation.x = Math.PI;
    rig.body.position.y = 1.82;
    rig.hips.position.y = 0.76;
    const crawl = speed > 0.5 ? Math.sin(time * 9) * 0.45 : 0;
    rig.leftArm.rotation.set(0.9 + crawl, 0, -0.4);
    rig.leftForearm.rotation.x = 0.6;
    rig.rightArm.rotation.set(0.9 - crawl, 0, 0.4);
    rig.rightForearm.rotation.x = 0.6;
    rig.leftLeg.rotation.x = 0.85 - crawl;
    rig.leftShin.rotation.x = -1.1;
    rig.rightLeg.rotation.x = 0.85 + crawl;
    rig.rightShin.rotation.x = -1.1;
    return;
  }

  if (isGliding) {
    // Iconic horizontal Spider-Man 2 Web Wings soaring pose with dynamic banking roll!
    rig.body.rotation.x = -1.28;
    rig.body.rotation.z = bankAngle * 0.55;
    rig.body.position.y = 0.45;
    rig.head.rotation.x = 0.95;
    rig.leftArm.rotation.set(0.15, 0, -1.32);
    rig.leftForearm.rotation.x = 0.1;
    rig.rightArm.rotation.set(0.15, 0, 1.32);
    rig.rightForearm.rotation.x = 0.1;
    rig.leftLeg.rotation.x = -0.18 + Math.sin(time * 8) * 0.04;
    rig.leftShin.rotation.x = -0.18;
    rig.rightLeg.rotation.x = -0.18 - Math.sin(time * 8) * 0.04;
    rig.rightShin.rotation.x = -0.18;
    return;
  }

  if (isSwinging) {
    const swing = s.swingPhase;
    rig.body.rotation.x = 0.42 + Math.sin(swing) * 0.14;
    rig.body.rotation.z = bankAngle * 0.35;
    rig.torso.rotation.y = s.handSide * 0.25;
    rig.head.rotation.x = -0.32;

    if (s.handSide === 1) {
      rig.rightArm.rotation.set(2.58, 0, 0.22);
      rig.rightForearm.rotation.x = 0.12;
      rig.leftArm.rotation.set(-0.6, 0, -0.65);
      rig.leftForearm.rotation.x = 0.55;
      rig.leftLeg.rotation.x = 0.98;
      rig.leftShin.rotation.x = -1.18;
      rig.rightLeg.rotation.x = -0.25;
      rig.rightShin.rotation.x = -0.5;
    } else {
      rig.leftArm.rotation.set(2.58, 0, -0.22);
      rig.leftForearm.rotation.x = 0.12;
      rig.rightArm.rotation.set(-0.6, 0, 0.65);
      rig.rightForearm.rotation.x = 0.55;
      rig.rightLeg.rotation.x = 0.98;
      rig.rightShin.rotation.x = -1.18;
      rig.leftLeg.rotation.x = -0.25;
      rig.leftShin.rotation.x = -0.5;
    }
    return;
  }

  if (isWallRunning) {
    const cycle = time * (speed > 2 ? 12 : 4);
    rig.torso.rotation.x = 0.42;
    rig.head.rotation.x = -0.35;
    const amp = speed > 0.8 ? 0.85 : 0.15;
    rig.leftLeg.rotation.x = Math.sin(cycle) * amp + 0.3;
    rig.leftShin.rotation.x = -Math.max(0.25, -Math.cos(cycle) * amp + 0.45);
    rig.rightLeg.rotation.x = Math.sin(cycle + Math.PI) * amp + 0.3;
    rig.rightShin.rotation.x = -Math.max(0.25, -Math.cos(cycle + Math.PI) * amp + 0.45);
    rig.leftArm.rotation.set(1.1 + Math.sin(cycle + Math.PI) * amp * 0.7, 0, -0.35);
    rig.leftForearm.rotation.x = 0.6;
    rig.rightArm.rotation.set(1.1 + Math.sin(cycle) * amp * 0.7, 0, 0.35);
    rig.rightForearm.rotation.x = 0.6;
    return;
  }

  if (!grounded) {
    rig.torso.rotation.x = 0.48;
    rig.head.rotation.x = -0.3;
    rig.leftLeg.rotation.x = 0.74;
    rig.leftShin.rotation.x = -0.95;
    rig.rightLeg.rotation.x = -0.28;
    rig.rightShin.rotation.x = -0.65;
    rig.leftArm.rotation.set(-0.55, 0, -0.55);
    rig.leftForearm.rotation.x = 0.45;
    rig.rightArm.rotation.set(-0.55, 0, 0.55);
    rig.rightForearm.rotation.x = 0.45;
    return;
  }

  if (speed > 0.4) {
    const freq = isSprinting ? 14 : 9.5;
    const cycle = time * freq;
    const amp = Math.min(1.05, 0.45 + speed * 0.032);
    rig.hips.position.y = 0.94 + Math.abs(Math.sin(cycle)) * (isSprinting ? 0.11 : 0.06);
    rig.torso.rotation.x = isSprinting ? 0.38 : 0.18;
    rig.torso.rotation.y = Math.sin(cycle) * 0.12;
    rig.head.rotation.x = isSprinting ? -0.25 : -0.1;

    rig.leftLeg.rotation.x = Math.sin(cycle) * amp;
    rig.leftShin.rotation.x = -Math.max(0.08, Math.sin(cycle - 0.8) * amp * 0.85 + 0.25);
    rig.rightLeg.rotation.x = Math.sin(cycle + Math.PI) * amp;
    rig.rightShin.rotation.x = -Math.max(0.08, Math.sin(cycle + Math.PI - 0.8) * amp * 0.85 + 0.25);

    rig.leftArm.rotation.set(Math.sin(cycle + Math.PI) * amp * 0.9, 0, -0.12);
    rig.leftForearm.rotation.x = 0.65 + Math.max(0, Math.sin(cycle + Math.PI)) * 0.4;
    rig.rightArm.rotation.set(Math.sin(cycle) * amp * 0.9, 0, 0.12);
    rig.rightForearm.rotation.x = 0.65 + Math.max(0, Math.sin(cycle)) * 0.4;
    return;
  }

  // Dynamic heroic athletic Spider-Man 2 idle stance (confident combat readiness)
  const breathe = Math.sin(time * 2.2);
  rig.hips.position.y = 0.89 + breathe * 0.012;
  rig.hips.rotation.y = 0.16;
  rig.torso.rotation.x = 0.12 + breathe * 0.02;
  rig.torso.rotation.y = -0.14;
  rig.head.rotation.set(-0.08, 0.04, 0);
  rig.leftArm.rotation.set(0.22, 0, -0.18 - breathe * 0.02);
  rig.leftForearm.rotation.x = 0.56;
  rig.rightArm.rotation.set(0.08, 0, 0.2 + breathe * 0.02);
  rig.rightForearm.rotation.x = 0.46;
  rig.leftLeg.rotation.set(0.22, 0, -0.08);
  rig.leftShin.rotation.x = -0.34;
  rig.rightLeg.rotation.set(-0.14, 0, 0.08);
  rig.rightShin.rotation.x = -0.22;
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  torsoMat: THREE.MeshStandardMaterial;
  laserLine: THREE.Mesh | null;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hpBarFill: THREE.Mesh;
}

export function createEnemyRig(type: EnemyType, textures: CityTextures): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const scale = type === 'heavy' ? 1.28 : type === 'shooter' ? 0.96 : 1.02;
  body.scale.setScalar(scale);

  const colorHex = type === 'heavy' ? 0x2c2233 : type === 'shooter' ? 0x3b4d3e : 0x383a44;
  const accentHex = type === 'heavy' ? 0xea580c : type === 'shooter' ? 0xfacc15 : 0xef4444;

  const torsoMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.72,
    metalness: type === 'heavy' ? 0.48 : 0.15,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b092, roughness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.4,
    roughness: 0.32,
  });

  const hips = new THREE.Group();
  hips.position.y = 0.9;
  body.add(hips);

  const beltMat = new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.52, metalness: 0.35 });
  const skinMatAlt = new THREE.MeshStandardMaterial({ color: 0x8f6246, roughness: 0.72 });

  const chestW = type === 'heavy' ? 0.52 : 0.38;
  // Sculpted upper torso + tactical ballistic armor vest
  const torsoBase = new THREE.Mesh(
    makeLatheLimb([[0.15, 0.0], [0.175, 0.18], [0.205, 0.42], [0.16, 0.53]], 14),
    torsoMat
  );
  torsoBase.scale.set(type === 'heavy' ? 1.32 : 1.05, 1.0, 0.72);
  torsoBase.castShadow = true;
  hips.add(torsoBase);

  const vest = new THREE.Mesh(
    new THREE.BoxGeometry(chestW * 0.88, 0.36, 0.28),
    type === 'heavy' ? beltMat : torsoMat
  );
  vest.position.set(0, 0.31, 0);
  vest.castShadow = true;
  hips.add(vest);

  // Tactical mag pouches & utility belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.165, 0.075, 14), beltMat);
  belt.scale.set(type === 'heavy' ? 1.28 : 1.06, 1.0, 0.78);
  belt.position.y = 0.04;
  hips.add(belt);
  for (let p = -1; p <= 1; p++) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.05), beltMat);
    pouch.position.set(p * 0.095, 0.2, -0.155);
    hips.add(pouch);
  }

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(chestW * 0.84, 0.055, 0.295), accentMat);
  stripe.position.y = 0.41;
  hips.add(stripe);

  if (type === 'heavy') {
    const padGeo = new THREE.SphereGeometry(0.145, 12, 10);
    padGeo.scale(1.1, 0.85, 1.15);
    const padL = new THREE.Mesh(padGeo, accentMat);
    padL.position.set(-0.31, 0.45, 0);
    const padR = padL.clone();
    padR.position.x = 0.31;
    hips.add(padL, padR);
  }

  // Sculpted neck + head + tactical helmet/balaclava & goggles
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.1, 10), torsoMat);
  neck.position.y = 0.56;
  const headSkinMat = skinMat.clone();
  headSkinMat.color.lerp(skinMatAlt.color, 0.3);
  const head = new THREE.Mesh(createMaskHeadGeometry(), type === 'shooter' ? torsoMat : headSkinMat);
  head.position.y = 0.695;
  head.castShadow = true;
  hips.add(neck, head);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), beltMat);
  helmet.scale.set(0.92, 1.02, 1.04);
  helmet.position.y = 0.725;
  hips.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.055, 0.09), accentMat);
  visor.position.set(0, 0.71, -0.115);
  hips.add(visor);

  // Articulated sculpted arms with gloves
  const makeEnemyArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * (chestW * 0.5 + 0.065), 0.455, 0);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), torsoMat);
    const limb = new THREE.Mesh(makeLatheLimb([[0.044, -0.49], [0.058, -0.25], [0.072, -0.02]], 10), torsoMat);
    limb.castShadow = true;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), beltMat);
    glove.position.y = -0.52;
    arm.add(deltoid, limb, glove);
    return arm;
  };
  const leftArm = makeEnemyArm(-1);
  const rightArm = makeEnemyArm(1);
  hips.add(leftArm, rightArm);

  let laserLine: THREE.Mesh | null = null;
  if (type === 'shooter') {
    // Detailed tactical carbine (stock, receiver, barrel, optic sight & laser)
    const rifle = new THREE.Group();
    rifle.position.set(0, -0.34, -0.2);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.42), beltMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.34, 8), beltMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.018, -0.34);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.14), accentMat);
    optic.position.set(0, 0.068, -0.04);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.14, 0.068), beltMat);
    mag.position.set(0, -0.085, -0.1);
    mag.rotation.x = 0.16;
    rifle.add(receiver, barrel, optic, mag);
    rightArm.add(rifle);

    const laserMat = new THREE.MeshBasicMaterial({
      color: 0xff3030,
      transparent: true,
      opacity: 0.78,
    });
    laserLine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 22, 6), laserMat);
    laserLine.rotation.x = Math.PI / 2;
    laserLine.position.set(0, -0.32, -11.6);
    laserLine.visible = false;
    rightArm.add(laserLine);
  }

  // Sculpted armored legs with kneepads & heavy boots
  const makeEnemyLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.115, -0.04, 0);
    const mesh = new THREE.Mesh(makeLatheLimb([[0.052, -0.82], [0.068, -0.45], [0.092, -0.15], [0.088, 0.0]], 12), pantsMat);
    mesh.castShadow = true;
    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), beltMat);
    kneePad.scale.set(0.95, 1.0, 0.85);
    kneePad.position.set(0, -0.42, -0.045);
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.11, 5, 8), beltMat);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.84, -0.05);
    leg.add(mesh, kneePad, boot);
    return leg;
  };
  const leftLeg = makeEnemyLeg(-1);
  const rightLeg = makeEnemyLeg(1);
  hips.add(leftLeg, rightLeg);

  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
  );
  hpBg.position.y = scale * 1.98 + 0.25;
  root.add(hpBg);

  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.07),
    new THREE.MeshBasicMaterial({ color: accentHex, side: THREE.DoubleSide })
  );
  hpBarFill.position.set(0, 0, 0.01);
  hpBg.add(hpBarFill);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3 * scale, 1.3 * scale),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, opacity: 0.45, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  return {
    root,
    body,
    torsoMat,
    laserLine,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    hpBarFill,
  };
}
