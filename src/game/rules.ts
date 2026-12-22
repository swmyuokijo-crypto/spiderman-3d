import type { BuildingCollider, EnemyType, SuitId, Vec3, WebAnchorCandidate, WindTunnel } from './types';

export interface PlayerPhysicsInput {
  pos: Vec3;
  vel: Vec3;
  radius: number;
  height: number;
}

export interface CollisionResult {
  pos: Vec3;
  vel: Vec3;
  grounded: boolean;
  wallNormal: Vec3 | null;
  ceilingNormal: Vec3 | null;
  hitBuildingId: string | null;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function vecLength(v: Vec3): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function vecNormalize(v: Vec3): Vec3 {
  const len = vecLength(v);
  if (len < 1e-6) return { x: 0, y: 0, z: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function resolveWorldCollisions(
  player: PlayerPhysicsInput,
  buildings: BuildingCollider[],
  cityBoundary: number
): CollisionResult {
  let x = player.pos.x;
  let y = player.pos.y;
  let z = player.pos.z;
  let vx = player.vel.x;
  let vy = player.vel.y;
  let vz = player.vel.z;
  let grounded = false;
  let wallNormal: Vec3 | null = null;
  let ceilingNormal: Vec3 | null = null;
  let hitBuildingId: string | null = null;
  const r = player.radius;
  const h = player.height;

  const maxCoord = cityBoundary - r;
  if (x > maxCoord) {
    x = maxCoord;
    if (vx > 0) vx = 0;
  } else if (x < -maxCoord) {
    x = -maxCoord;
    if (vx < 0) vx = 0;
  }
  if (z > maxCoord) {
    z = maxCoord;
    if (vz > 0) vz = 0;
  } else if (z < -maxCoord) {
    z = -maxCoord;
    if (vz < 0) vz = 0;
  }

  if (y <= 0) {
    y = 0;
    if (vy < 0) vy = 0;
    grounded = true;
  }

  const wallDetectPad = 0.55;
  let bestWallDist = Infinity;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];

    if (
      x + r + wallDetectPad < b.minX ||
      x - r - wallDetectPad > b.maxX ||
      z + r + wallDetectPad < b.minZ ||
      z - r - wallDetectPad > b.maxZ ||
      y > b.maxY + 0.5 ||
      y + h < b.minY - 0.5
    ) {
      continue;
    }

    if (b.minY > 0.5 && x + r * 0.7 > b.minX && x - r * 0.7 < b.maxX && z + r * 0.7 > b.minZ && z - r * 0.7 < b.maxZ) {
      if (y + h >= b.minY - 0.45 && y < b.minY && vy >= -1) {
        ceilingNormal = { x: 0, y: -1, z: 0 };
        if (y + h > b.minY) {
          y = b.minY - h;
          if (vy > 0) vy = 0;
        }
        hitBuildingId = b.id;
        continue;
      }
    }

    const overlapX = x + r > b.minX && x - r < b.maxX;
    const overlapZ = z + r > b.minZ && z - r < b.maxZ;
    const overlapY = y + h > b.minY && y < b.maxY;

    if (overlapX && overlapZ && overlapY) {
      const penLeft = x + r - b.minX;
      const penRight = b.maxX - (x - r);
      const penFront = z + r - b.minZ;
      const penBack = b.maxZ - (z - r);
      const penTop = b.maxY - y;
      const penBottom = y + h - b.minY;

      const minPen = Math.min(penLeft, penRight, penFront, penBack, penTop, b.minY > 0.5 ? penBottom : Infinity);

      if (minPen === penTop && vy <= 2.5) {
        y = b.maxY;
        if (vy < 0) vy = 0;
        grounded = true;
      } else if (minPen === penBottom && b.minY > 0.5) {
        y = b.minY - h;
        if (vy > 0) vy = 0;
        ceilingNormal = { x: 0, y: -1, z: 0 };
      } else if (minPen === penLeft) {
        x = b.minX - r;
        if (vx > 0) vx = 0;
        wallNormal = { x: -1, y: 0, z: 0 };
        bestWallDist = 0;
        hitBuildingId = b.id;
      } else if (minPen === penRight) {
        x = b.maxX + r;
        if (vx < 0) vx = 0;
        wallNormal = { x: 1, y: 0, z: 0 };
        bestWallDist = 0;
        hitBuildingId = b.id;
      } else if (minPen === penFront) {
        z = b.minZ - r;
        if (vz > 0) vz = 0;
        wallNormal = { x: 0, y: 0, z: -1 };
        bestWallDist = 0;
        hitBuildingId = b.id;
      } else {
        z = b.maxZ + r;
        if (vz < 0) vz = 0;
        wallNormal = { x: 0, y: 0, z: 1 };
        bestWallDist = 0;
        hitBuildingId = b.id;
      }
    } else if (bestWallDist > 0 && overlapY) {
      if (overlapZ) {
        const dLeft = Math.abs(x + r - b.minX);
        const dRight = Math.abs(b.maxX - (x - r));
        if (dLeft < wallDetectPad && dLeft < bestWallDist && x < b.minX) {
          bestWallDist = dLeft;
          wallNormal = { x: -1, y: 0, z: 0 };
          hitBuildingId = b.id;
        } else if (dRight < wallDetectPad && dRight < bestWallDist && x > b.maxX) {
          bestWallDist = dRight;
          wallNormal = { x: 1, y: 0, z: 0 };
          hitBuildingId = b.id;
        }
      }
      if (overlapX) {
        const dFront = Math.abs(z + r - b.minZ);
        const dBack = Math.abs(b.maxZ - (z - r));
        if (dFront < wallDetectPad && dFront < bestWallDist && z < b.minZ) {
          bestWallDist = dFront;
          wallNormal = { x: 0, y: 0, z: -1 };
          hitBuildingId = b.id;
        } else if (dBack < wallDetectPad && dBack < bestWallDist && z > b.maxZ) {
          bestWallDist = dBack;
          wallNormal = { x: 0, y: 0, z: 1 };
          hitBuildingId = b.id;
        }
      }
    }
  }

  return {
    pos: { x, y, z },
    vel: { x: vx, y: vy, z: vz },
    grounded,
    wallNormal,
    ceilingNormal,
    hitBuildingId,
  };
}

export interface VehicleColliderBox {
  x: number;
  z: number;
  axis: 'x' | 'z';
  length: number;
  width: number;
  height: number;
  vx: number;
  vz: number;
}

export interface VehicleCollisionResult {
  pos: Vec3;
  vel: Vec3;
  grounded: boolean;
  onVehicle: boolean;
  carryVel: Vec3;
  hitSide: boolean;
}

/**
 * Resolves solid collisions between the player and moving/parked traffic vehicles.
 * Supports standing & riding on top of moving car roofs and smooth side push-off without ghosting.
 */
export function resolveVehicleCollisions(
  player: PlayerPhysicsInput,
  vehicles: VehicleColliderBox[]
): VehicleCollisionResult {
  let x = player.pos.x;
  let y = player.pos.y;
  let z = player.pos.z;
  let vx = player.vel.x;
  let vy = player.vel.y;
  let vz = player.vel.z;
  let grounded = false;
  let onVehicle = false;
  let carryVx = 0;
  let carryVz = 0;
  let hitSide = false;
  const r = player.radius;
  const h = player.height;

  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const halfX = v.axis === 'x' ? v.length * 0.5 : v.width * 0.5;
    const halfZ = v.axis === 'z' ? v.length * 0.5 : v.width * 0.5;
    const minX = v.x - halfX;
    const maxX = v.x + halfX;
    const minZ = v.z - halfZ;
    const maxZ = v.z + halfZ;
    const roofY = v.height;

    if (x + r <= minX || x - r >= maxX || z + r <= minZ || z - r >= maxZ) continue;
    if (y >= roofY + 0.16 || y + h <= 0.05) continue;

    // Land/ride solidly on top of car roof
    if (y >= roofY - 0.55 && vy <= 4.5) {
      y = roofY;
      if (vy < 0) vy = 0;
      grounded = true;
      onVehicle = true;
      carryVx = v.vx;
      carryVz = v.vz;
      continue;
    }

    // Side/front/rear push-out so Spider-Man never ghosts through cars!
    const penL = x + r - minX;
    const penR = maxX - (x - r);
    const penF = z + r - minZ;
    const penB = maxZ - (z - r);
    const minPen = Math.min(penL, penR, penF, penB);
    hitSide = true;

    if (minPen === penL) {
      x = minX - r;
      if (vx > v.vx) vx = v.vx - 2.2;
    } else if (minPen === penR) {
      x = maxX + r;
      if (vx < v.vx) vx = v.vx + 2.2;
    } else if (minPen === penF) {
      z = minZ - r;
      if (vz > v.vz) vz = v.vz - 2.2;
    } else {
      z = maxZ + r;
      if (vz < v.vz) vz = v.vz + 2.2;
    }
  }

  return {
    pos: { x, y, z },
    vel: { x: vx, y: vy, z: vz },
    grounded,
    onVehicle,
    carryVel: { x: carryVx, y: 0, z: carryVz },
    hitSide,
  };
}

/**
 * Computes realistic dynamic 3D braided silk web points with initial whip-snap wave
 * and gravity catenary sag that pulls taut under tension.
 */
export function computeWebCurveOffset(u: number, dist: number, elapsedSinceShoot: number, tautFactor: number): { sagY: number; whipSide: number; whipUp: number } {
  const env = Math.sin(Math.PI * clamp(u, 0, 1));
  const slack = clamp(1 - tautFactor, 0, 1);
  // Subtle natural catenary gravity droop when newly shot or slack
  const sagY = -env * (0.4 + slack * Math.min(4.2, dist * 0.085));
  // Rapid whip-wave traveling from wrist toward skyscraper facade in first 0.28s
  const waveDecay = Math.exp(-Math.max(0, elapsedSinceShoot) * 10.5);
  const phase = elapsedSinceShoot * 32 - u * 13;
  const whipSide = Math.sin(phase) * env * waveDecay * Math.min(1.6, dist * 0.045);
  const whipUp = Math.cos(phase * 0.85) * env * waveDecay * Math.min(0.9, dist * 0.025);
  return { sagY, whipSide, whipUp };
}

export function findBestWebAnchor(
  playerPos: Vec3,
  forwardDir: Vec3,
  buildings: BuildingCollider[],
  maxRange = 92,
  minHeightOffset = 8
): WebAnchorCandidate | null {
  const fwd = vecNormalize(forwardDir);
  let best: WebAnchorCandidate | null = null;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.height < 14) continue;

    const cx = clamp(playerPos.x, b.minX, b.maxX);
    const cz = clamp(playerPos.z, b.minZ, b.maxZ);

    const idealY = clamp(playerPos.y + 22, Math.max(b.minY + 14, minHeightOffset + 12), b.maxY - 2.5);
    if (idealY <= playerPos.y + 2.5 && b.maxY <= playerPos.y + 4) continue;

    const anchorPoint: Vec3 = { x: cx, y: idealY, z: cz };
    const toAnchor = vecSub(anchorPoint, playerPos);
    const dist = vecLength(toAnchor);

    if (dist < 7 || dist > maxRange) continue;

    const dir = { x: toAnchor.x / dist, y: toAnchor.y / dist, z: toAnchor.z / dist };
    const alignment = vecDot({ x: dir.x, y: 0, z: dir.z }, { x: fwd.x, y: 0, z: fwd.z });
    if (alignment < -0.15) continue;

    const heightGain = anchorPoint.y - playerPos.y;
    const idealDistFactor = 1 - Math.abs(dist - 36) / maxRange;
    const score = alignment * 3.0 + idealDistFactor * 1.8 + clamp(heightGain / 35, 0, 1.4);

    if (!best || score > best.score) {
      let nx = 0;
      let nz = 0;
      if (Math.abs(cx - b.minX) < 0.05) nx = -1;
      else if (Math.abs(cx - b.maxX) < 0.05) nx = 1;
      else if (Math.abs(cz - b.minZ) < 0.05) nz = -1;
      else nz = 1;

      best = {
        point: anchorPoint,
        distance: dist,
        score,
        buildingId: b.id,
        normal: { x: nx, y: 0, z: nz },
      };
    }
  }

  return best;
}

export function applyPendulumSwingStep(
  pos: Vec3,
  vel: Vec3,
  anchor: Vec3,
  ropeLength: number,
  gravity: number,
  forwardInput: Vec3,
  dt: number,
  boost: boolean
): { pos: Vec3; vel: Vec3; ropeLength: number } {
  let vx = vel.x;
  let vy = vel.y - gravity * dt;
  let vz = vel.z;

  const pumpForce = boost ? 32 : 20;
  vx += forwardInput.x * pumpForce * dt;
  vz += forwardInput.z * pumpForce * dt;

  let targetRope = ropeLength;
  if (pos.y < 6.5 && targetRope > 14) {
    targetRope = Math.max(12, targetRope - 18 * dt);
  }

  let px = pos.x + vx * dt;
  let py = pos.y + vy * dt;
  let pz = pos.z + vz * dt;

  const dx = px - anchor.x;
  const dy = py - anchor.y;
  const dz = pz - anchor.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (dist > targetRope && dist > 1e-4) {
    const nx = dx / dist;
    const ny = dy / dist;
    const nz = dz / dist;

    px = anchor.x + nx * targetRope;
    py = anchor.y + ny * targetRope;
    pz = anchor.z + nz * targetRope;

    const radialSpeed = vx * nx + vy * ny + vz * nz;
    if (radialSpeed > 0) {
      vx -= radialSpeed * nx;
      vy -= radialSpeed * ny;
      vz -= radialSpeed * nz;
    }

    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
    const minSwingSpeed = boost ? 35 : 22;
    const maxSwingSpeed = boost ? 64 : 48;
    if (speed < minSwingSpeed && speed > 0.5) {
      const add = (minSwingSpeed - speed) * 2.0 * dt;
      vx += (vx / speed) * add;
      vy += (vy / speed) * add;
      vz += (vz / speed) * add;
    } else if (speed > maxSwingSpeed) {
      const scale = maxSwingSpeed / speed;
      vx *= scale;
      vy *= scale;
      vz *= scale;
    }
  }

  const drag = Math.exp(-0.12 * dt);
  vx *= drag;
  vz *= drag;

  return {
    pos: { x: px, y: Math.max(0.5, py), z: pz },
    vel: { x: vx, y: vy, z: vz },
    ropeLength: targetRope,
  };
}

/**
 * Spider-Man 2 Web Wings aerodynamic glide physics.
 * Converts altitude gently into high-speed horizontal soaring through skyscrapers.
 */
export function applyWebWingsGlideStep(
  vel: Vec3,
  camForwardXZ: Vec3,
  turnInputX: number,
  pitchInputY: number,
  boost: boolean,
  dt: number
): Vec3 {
  const fwd = vecNormalize({ x: camForwardXZ.x, y: 0, z: camForwardXZ.z });
  const rightX = -fwd.z;
  const rightZ = fwd.x;

  const currentSpeed = Math.hypot(vel.x, vel.z);
  const targetSpeed = boost ? 54 : clamp(Math.max(currentSpeed, 30), 28, 46);
  const desiredVx = (fwd.x + rightX * turnInputX * 0.48) * targetSpeed;
  const desiredVz = (fwd.z + rightZ * turnInputX * 0.48) * targetSpeed;

  const vx = damp(vel.x, desiredVx, 4.2, dt);
  const vz = damp(vel.z, desiredVz, 4.2, dt);

  // Subtle dive if pushing down, crisp flat glide otherwise
  const targetVy = pitchInputY < -0.15 ? -14 : boost ? -1.4 : -2.6;
  const vy = damp(vel.y, targetVy, 5.5, dt);

  return { x: vx, y: vy, z: vz };
}

/**
 * Detects whether the player is flying inside an elevated Spider-Man 2 Wind Tunnel.
 */
export function findActiveWindTunnel(pos: Vec3, tunnels: WindTunnel[]): WindTunnel | null {
  for (let i = 0; i < tunnels.length; i++) {
    const t = tunnels[i];
    const relX = pos.x - t.start.x;
    const relY = pos.y - t.start.y;
    const relZ = pos.z - t.start.z;
    const proj = relX * t.dir.x + relY * t.dir.y + relZ * t.dir.z;
    if (proj < -4 || proj > t.length + 4) continue;
    const closestX = t.start.x + t.dir.x * proj;
    const closestY = t.start.y + t.dir.y * proj;
    const closestZ = t.start.z + t.dir.z * proj;
    const dist = Math.hypot(pos.x - closestX, pos.y - closestY, pos.z - closestZ);
    if (dist <= t.radius) return t;
  }
  return null;
}

export function computeWebReleaseBoost(vel: Vec3, isJumpRelease: boolean): Vec3 {
  const horizSpeed = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
  const upBoost = isJumpRelease ? 19.5 : clamp(horizSpeed * 0.3 + 5.0, 5.5, 15);
  const forwardMult = isJumpRelease ? 1.22 : 1.1;
  return {
    x: vel.x * forwardMult,
    y: Math.max(vel.y + upBoost * 0.7, upBoost),
    z: vel.z * forwardMult,
  };
}

export function calculateComboDamage(comboStep: 1 | 2 | 3 | 4, currentCombo: number, isAirStrike = false): number {
  const base = comboStep === 4 ? 42 : comboStep === 3 ? 32 : comboStep === 2 ? 22 : 16;
  const airBonus = isAirStrike ? 14 : 0;
  const comboMult = 1 + Math.min(currentCombo, 25) * 0.04;
  return Math.round((base + airBonus) * comboMult);
}

export function getSpecialAbilityStats(suit: SuitId): { damage: number; radius: number; cooldown: number; colorHex: number } {
  switch (suit) {
    case 'symbiote':
      return { damage: 72, radius: 11.5, cooldown: 9.0, colorHex: 0xa855f7 };
    case 'miles':
      return { damage: 64, radius: 12.5, cooldown: 8.5, colorHex: 0x38bdf8 };
    case 'advanced':
    default:
      return { damage: 48, radius: 13.5, cooldown: 7.5, colorHex: 0xf8fafc };
  }
}

export function applyFocusHeal(hp: number, maxHp: number, focus: number, cost = 40, healAmount = 45): { hp: number; focus: number; healed: boolean } {
  if (focus < cost || hp >= maxHp) {
    return { hp, focus, healed: false };
  }
  return {
    hp: Math.min(maxHp, hp + healAmount),
    focus: Math.max(0, focus - cost),
    healed: true,
  };
}

export function getEnemyMaxHp(type: EnemyType): number {
  switch (type) {
    case 'heavy':
      return 135;
    case 'shooter':
      return 60;
    case 'bruiser':
    default:
      return 75;
  }
}

export function getDistrictName(x: number, z: number): string {
  if (Math.abs(x) < 48 && Math.abs(z) < 48) return 'Центральная площадь';
  if (z < -60 && x > 40) return 'Мидтаун Ист';
  if (z < -60 && x < -40) return 'Таймс-район';
  if (z > 60 && x < -40) return 'Финансовый квартал';
  if (z > 60 && x > 40) return 'Ист-Сайд';
  if (x > 95) return 'Пирсы Гудзона';
  if (x < -95) return 'Вест-Виллидж';
  return 'Нижний Манхэттен';
}

export function getScoreWithCombo(basePoints: number, combo: number): number {
  const mult = 1 + Math.floor(Math.max(0, combo) / 3) * 0.25;
  return Math.round(basePoints * mult);
}

export function computeFallDamage(impactSpeed: number): number {
  if (impactSpeed < 62) return 0;
  return Math.round(clamp((impactSpeed - 62) * 0.3, 0, 12));
}

export function formatTimeClock(normalizedHour: number): string {
  const h24 = ((normalizedHour % 24) + 24) % 24;
  const hh = Math.floor(h24);
  const mm = Math.floor((h24 - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function getColorGradeLabel(mode: 'cinema' | 'neon' | 'natural'): string {
  if (mode === 'cinema') return 'Кино';
  if (mode === 'neon') return 'Неон';
  return 'Натур.';
}

export function computeRoadSurfaceParams(weather: 'clear' | 'rain' | 'fog' | 'storm'): {
  roughness: number;
  metalness: number;
  wetness: number;
} {
  if (weather === 'storm') return { roughness: 0.16, metalness: 0.56, wetness: 1.0 };
  if (weather === 'rain') return { roughness: 0.22, metalness: 0.48, wetness: 0.85 };
  if (weather === 'fog') return { roughness: 0.54, metalness: 0.18, wetness: 0.28 };
  return { roughness: 0.84, metalness: 0.08, wetness: 0.0 };
}

