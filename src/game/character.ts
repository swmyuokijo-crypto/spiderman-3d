import * as THREE from 'three';
import type { CityTextures } from './textures';
import type { EnemyType } from './types';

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
  shadow: THREE.Mesh;
  materials: THREE.Material[];
}

export interface CharacterAnimState {
  time: number;
  speed: number;
  grounded: boolean;
  isSwinging: boolean;
  isWallRunning: boolean;
  isCeilingHanging: boolean;
  isSprinting: boolean;
  attackTimer: number;
  attackCombo: 1 | 2 | 3;
  dodgeTimer: number;
  hurtTimer: number;
  swingPhase: number;
  handSide: 1 | -1;
  squashY: number;
}

export function createSpiderManRig(textures: CityTextures): SpiderManRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.suitRed,
    roughness: 0.42,
    metalness: 0.14,
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.suitBlue,
    roughness: 0.56,
    metalness: 0.08,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x101319,
    roughness: 0.65,
    metalness: 0.25,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xdce8f8,
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.05,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2d0,
    roughness: 0.28,
    metalness: 0.82,
  });

  // Hips / pelvis (pivot at 0.94m)
  const hips = new THREE.Group();
  hips.position.y = 0.94;
  body.add(hips);

  const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.22), blueMat);
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.24), redMat);
  beltMesh.position.y = 0.07;
  hips.add(beltMesh);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.09;
  hips.add(torso);

  const absMesh = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.24, 0.21), blueMat);
  absMesh.position.y = 0.13;
  absMesh.castShadow = true;
  torso.add(absMesh);

  // Red front & back chest plates
  const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.24), redMat);
  chestCore.position.y = 0.36;
  chestCore.castShadow = true;
  torso.add(chestCore);

  // Blue flank panels on chest for classic Spider-Man silhouette
  const flankGeo = new THREE.BoxGeometry(0.08, 0.22, 0.245);
  const flankL = new THREE.Mesh(flankGeo, blueMat);
  flankL.position.set(-0.165, 0.3, 0);
  const flankR = new THREE.Mesh(flankGeo, blueMat);
  flankR.position.set(0.165, 0.3, 0);
  torso.add(flankL, flankR);

  // Classic Spider emblem on back & chest
  const backEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), blackMat);
  backEmblem.scale.set(1.0, 1.35, 0.28);
  backEmblem.position.set(0, 0.37, 0.125);
  torso.add(backEmblem);

  const frontEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), blackMat);
  frontEmblem.scale.set(0.9, 1.3, 0.28);
  frontEmblem.position.set(0, 0.37, -0.125);
  torso.add(frontEmblem);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.56;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.11, 10), redMat);
  neck.position.y = 0.01;
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), redMat);
  cranium.scale.set(0.92, 1.08, 1.0);
  cranium.position.y = 0.16;
  cranium.castShadow = true;
  head.add(cranium);

  // Expressive angled Spider-Man lenses (facing -Z forward)
  const makeEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.056, 0.175, -0.122);
    eyeGroup.rotation.y = side * 0.32;
    eyeGroup.rotation.z = side * 0.24;
    const frame = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), blackMat);
    frame.scale.set(1.15, 0.72, 0.34);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), eyeWhiteMat);
    lens.scale.set(1.08, 0.62, 0.35);
    lens.position.z = -0.008;
    eyeGroup.add(frame, lens);
    return eyeGroup;
  };
  head.add(makeEye(-1), makeEye(1));

  // Arms helper
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.25, 0.45, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), redMat);
    shoulder.castShadow = true;
    arm.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.28, 10), blueMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.y = -0.29;
    arm.add(forearm);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), redMat);
    forearm.add(elbow);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.25, 10), redMat);
    lower.position.y = -0.13;
    lower.castShadow = true;
    forearm.add(lower);

    // Metallic web-shooter cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.045, 10), silverMat);
    cuff.position.y = -0.23;
    forearm.add(cuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.055), redMat);
    hand.position.y = -0.29;
    forearm.add(hand);

    const anchor = new THREE.Object3D();
    anchor.position.set(0, -0.32, 0);
    forearm.add(anchor);

    return { arm, forearm, anchor };
  };

  const la = makeArm(-1);
  const ra = makeArm(1);
  torso.add(la.arm, ra.arm);

  // Legs helper
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.11, -0.05, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.062, 0.42, 10), blueMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.43;
    leg.add(shin);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), blueMat);
    shin.add(knee);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.41, 10), redMat);
    calf.position.y = -0.21;
    calf.castShadow = true;
    shin.add(calf);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.22), redMat);
    boot.position.set(0, -0.42, -0.055);
    boot.castShadow = true;
    shin.add(boot);

    return { leg, shin };
  };

  const ll = makeLeg(-1);
  const rl = makeLeg(1);
  hips.add(ll.leg, rl.leg);

  // Ground contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), shadowMat);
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
    shadow,
    materials: [redMat, blueMat, blackMat, eyeWhiteMat, silverMat, shadowMat],
  };
}

export function animateSpiderMan(rig: SpiderManRig, s: CharacterAnimState): void {
  const { time, speed, grounded, isSwinging, isWallRunning, isCeilingHanging, isSprinting, attackTimer, attackCombo, dodgeTimer, hurtTimer, squashY } = s;

  // Squash & stretch bounce recovery
  const sxz = 1 / Math.sqrt(Math.max(0.55, squashY));
  rig.body.scale.set(sxz, squashY, sxz);

  // Default reset
  rig.body.rotation.set(0, 0, 0);
  rig.body.position.set(0, 0, 0);
  rig.hips.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.hips.position.y = 0.94;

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
    rig.torso.rotation.y = attackCombo === 2 ? -0.8 * t : 0.75 * t;
    rig.torso.rotation.x = 0.25 * t;
    if (attackCombo === 1) {
      rig.rightArm.rotation.set(1.5 * t, 0, 0.15);
      rig.rightForearm.rotation.x = 0.2;
      rig.leftArm.rotation.set(-0.4, 0, -0.35);
      rig.leftLeg.rotation.x = 0.35;
      rig.rightLeg.rotation.x = -0.35;
    } else if (attackCombo === 2) {
      rig.leftArm.rotation.set(1.65 * t, 0, -0.15);
      rig.leftForearm.rotation.x = 0.25;
      rig.rightArm.rotation.set(-0.5, 0, 0.3);
      rig.leftLeg.rotation.x = -0.4;
      rig.rightLeg.rotation.x = 0.4;
    } else {
      // Dynamic spinning roundhouse kick!
      rig.torso.rotation.x = -0.3 * t;
      rig.rightLeg.rotation.set(1.6 * t, 0, 0.35 * t);
      rig.rightShin.rotation.x = -0.15;
      rig.leftLeg.rotation.x = -0.25;
      rig.leftArm.rotation.set(-0.7, 0, -0.9);
      rig.rightArm.rotation.set(-0.5, 0, 0.8);
    }
    return;
  }

  if (isCeilingHanging) {
    // Upside-down Spider-Man perched on skybridge/overhang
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

  if (isSwinging) {
    // Iconic heroic web-swing pose: one arm raised grabbing the web line, body leaned into arc!
    const swing = s.swingPhase;
    rig.body.rotation.x = 0.38 + Math.sin(swing) * 0.14;
    rig.torso.rotation.y = s.handSide * 0.25;
    rig.head.rotation.x = -0.32;

    if (s.handSide === 1) {
      rig.rightArm.rotation.set(2.55, 0, 0.22);
      rig.rightForearm.rotation.x = 0.12;
      rig.leftArm.rotation.set(-0.6, 0, -0.65);
      rig.leftForearm.rotation.x = 0.55;
      rig.leftLeg.rotation.x = 0.95;
      rig.leftShin.rotation.x = -1.15;
      rig.rightLeg.rotation.x = -0.25;
      rig.rightShin.rotation.x = -0.5;
    } else {
      rig.leftArm.rotation.set(2.55, 0, -0.22);
      rig.leftForearm.rotation.x = 0.12;
      rig.rightArm.rotation.set(-0.6, 0, 0.65);
      rig.rightForearm.rotation.x = 0.55;
      rig.rightLeg.rotation.x = 0.95;
      rig.rightShin.rotation.x = -1.15;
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
    // Dynamic airborne acrobatic pose
    rig.torso.rotation.x = 0.46;
    rig.head.rotation.x = -0.28;
    rig.leftLeg.rotation.x = 0.72;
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
    // Distance/speed-synced running or sprinting stride
    const freq = isSprinting ? 14 : 9.5;
    const cycle = time * freq;
    const amp = Math.min(1.05, 0.45 + speed * 0.032);
    rig.hips.position.y = 0.92 + Math.abs(Math.sin(cycle)) * (isSprinting ? 0.11 : 0.06);
    rig.torso.rotation.x = isSprinting ? 0.36 : 0.18;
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

  // Heroic Spider-Man crouched idle breathing
  const breathe = Math.sin(time * 2.4);
  rig.hips.position.y = 0.9 + breathe * 0.015;
  rig.torso.rotation.x = 0.08 + breathe * 0.02;
  rig.head.rotation.x = -0.05;
  rig.leftArm.rotation.set(0.1, 0, -0.22 - breathe * 0.03);
  rig.leftForearm.rotation.x = 0.38;
  rig.rightArm.rotation.set(0.1, 0, 0.22 + breathe * 0.03);
  rig.rightForearm.rotation.x = 0.38;
  rig.leftLeg.rotation.x = 0.12;
  rig.leftShin.rotation.x = -0.18;
  rig.rightLeg.rotation.x = -0.08;
  rig.rightShin.rotation.x = -0.12;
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
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });

  const hips = new THREE.Group();
  hips.position.y = 0.9;
  body.add(hips);

  const chestW = type === 'heavy' ? 0.56 : 0.38;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(chestW, 0.52, 0.28), torsoMat);
  chest.position.y = 0.28;
  chest.castShadow = true;
  hips.add(chest);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(chestW + 0.02, 0.1, 0.29), accentMat);
  stripe.position.y = 0.42;
  hips.add(stripe);

  // Heavy shoulder armor pads
  if (type === 'heavy') {
    const padGeo = new THREE.BoxGeometry(0.22, 0.18, 0.32);
    const padL = new THREE.Mesh(padGeo, accentMat);
    padL.position.set(-0.34, 0.48, 0);
    const padR = new THREE.Mesh(padGeo, accentMat);
    padR.position.set(0.34, 0.48, 0);
    hips.add(padL, padR);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), type === 'shooter' ? torsoMat : skinMat);
  head.position.y = 0.69;
  head.castShadow = true;
  hips.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.12), accentMat);
  visor.position.set(0, 0.71, -0.1);
  hips.add(visor);

  const leftArm = new THREE.Group();
  leftArm.position.set(-(chestW / 2 + 0.08), 0.48, 0);
  const laMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), torsoMat);
  laMesh.position.y = -0.22;
  leftArm.add(laMesh);
  hips.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(chestW / 2 + 0.08, 0.48, 0);
  const raMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), torsoMat);
  raMesh.position.y = -0.22;
  rightArm.add(raMesh);
  hips.add(rightArm);

  let laserLine: THREE.Mesh | null = null;
  if (type === 'shooter') {
    const rifle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.48), pantsMat);
    rifle.position.set(0, -0.22, -0.26);
    rightArm.add(rifle);

    const laserMat = new THREE.MeshBasicMaterial({
      color: 0xff3030,
      transparent: true,
      opacity: 0.75,
    });
    laserLine = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 22, 6), laserMat);
    laserLine.rotation.x = Math.PI / 2;
    laserLine.position.set(0, -0.2, -11.4);
    laserLine.visible = false;
    rightArm.add(laserLine);
  }

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.12, -0.04, 0);
  const llMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.16), pantsMat);
  llMesh.position.y = -0.4;
  leftLeg.add(llMesh);
  hips.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.12, -0.04, 0);
  const rlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.16), pantsMat);
  rlMesh.position.y = -0.4;
  rightLeg.add(rlMesh);
  hips.add(rightLeg);

  // Overhead miniature HP bar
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
