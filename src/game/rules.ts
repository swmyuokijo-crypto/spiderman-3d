import type { BuildingCollider, EnemyType, Vec3, WebAnchorCandidate } from './types';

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

/**
 * Resolves Spider-Man sphere/cylinder collisions against building AABBs and the ground.
 * Also reports adjacent wall normal (for wall running) and underside/ceiling normal.
 */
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

  // Keep player within the playable island / river seawall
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

  // Ground plane
  if (y <= 0) {
    y = 0;
    if (vy < 0) vy = 0;
    grounded = true;
  }

  // Check building AABBs
  const wallDetectPad = 0.55;
  let bestWallDist = Infinity;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];

    // Quick broad-phase rejection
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

    // Check underside ceiling attachment for bridge/overhang colliders (minY > 0.5)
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
      // Soft proximity detection so wall running engages cleanly when close to a facade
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

/**
 * Selects the best web-swing anchor point on a nearby building facade ahead of the player.
 */
export function findBestWebAnchor(
  playerPos: Vec3,
  forwardDir: Vec3,
  buildings: BuildingCollider[],
  maxRange = 88,
  minHeightOffset = 8
): WebAnchorCandidate | null {
  const fwd = vecNormalize(forwardDir);
  let best: WebAnchorCandidate | null = null;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (b.height < 14) continue;

    // Closest point on the building's XZ footprint to the player
    const cx = clamp(playerPos.x, b.minX, b.maxX);
    const cz = clamp(playerPos.z, b.minZ, b.maxZ);

    // Choose a high anchor height suitable for pendulum swing
    const idealY = clamp(playerPos.y + 20, Math.max(b.minY + 14, minHeightOffset + 12), b.maxY - 2.5);
    if (idealY <= playerPos.y + 2.5 && b.maxY <= playerPos.y + 4) continue;

    const anchorPoint: Vec3 = { x: cx, y: idealY, z: cz };
    const toAnchor = vecSub(anchorPoint, playerPos);
    const dist = vecLength(toAnchor);

    if (dist < 7 || dist > maxRange) continue;

    const dir = { x: toAnchor.x / dist, y: toAnchor.y / dist, z: toAnchor.z / dist };
    // Prefer anchors in front of the camera/movement direction and comfortably elevated
    const alignment = vecDot({ x: dir.x, y: 0, z: dir.z }, { x: fwd.x, y: 0, z: fwd.z });
    if (alignment < -0.15) continue;

    const heightGain = anchorPoint.y - playerPos.y;
    const idealDistFactor = 1 - Math.abs(dist - 36) / maxRange;
    const score = alignment * 3.0 + idealDistFactor * 1.8 + clamp(heightGain / 35, 0, 1.4);

    if (!best || score > best.score) {
      // Determine facade normal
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

/**
 * Applies realistic pendulum constraint forces when Spider-Man is swinging on a web line.
 */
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

  // Player pump thrust while swinging
  const pumpForce = boost ? 28 : 18;
  vx += forwardInput.x * pumpForce * dt;
  vz += forwardInput.z * pumpForce * dt;

  // Gentle reel-in near the bottom of the arc to prevent ground scraping
  let targetRope = ropeLength;
  if (pos.y < 6.5 && targetRope > 14) {
    targetRope = Math.max(12, targetRope - 18 * dt);
  }

  // Predict next position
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

    // Snap radially onto taut web sphere
    px = anchor.x + nx * targetRope;
    py = anchor.y + ny * targetRope;
    pz = anchor.z + nz * targetRope;

    // Remove outward radial velocity (preserve tangential swing momentum!)
    const radialSpeed = vx * nx + vy * ny + vz * nz;
    if (radialSpeed > 0) {
      vx -= radialSpeed * nx;
      vy -= radialSpeed * ny;
      vz -= radialSpeed * nz;
    }

    // Subtle swing conservation boost so swinging feels thrilling and effortless
    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
    const minSwingSpeed = boost ? 32 : 20;
    const maxSwingSpeed = boost ? 58 : 44;
    if (speed < minSwingSpeed && speed > 0.5) {
      const add = (minSwingSpeed - speed) * 1.8 * dt;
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

  // Subtle air drag
  const drag = Math.exp(-0.14 * dt);
  vx *= drag;
  vz *= drag;

  return {
    pos: { x: px, y: Math.max(0.5, py), z: pz },
    vel: { x: vx, y: vy, z: vz },
    ropeLength: targetRope,
  };
}

/**
 * Computes launch velocity when releasing a web swing so players arc gracefully through the skyline.
 */
export function computeWebReleaseBoost(vel: Vec3, isJumpRelease: boolean): Vec3 {
  const horizSpeed = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
  const upBoost = isJumpRelease ? 17.5 : clamp(horizSpeed * 0.28 + 4.5, 5, 13.5);
  const forwardMult = isJumpRelease ? 1.18 : 1.08;
  return {
    x: vel.x * forwardMult,
    y: Math.max(vel.y + upBoost * 0.65, upBoost),
    z: vel.z * forwardMult,
  };
}

/**
 * Calculates melee hit damage & combo multiplier for Spider-Man's 3-hit combo chain.
 */
export function calculateComboDamage(comboStep: 1 | 2 | 3, currentCombo: number, isAirStrike = false): number {
  const base = comboStep === 3 ? 34 : comboStep === 2 ? 22 : 16;
  const airBonus = isAirStrike ? 12 : 0;
  const comboMult = 1 + Math.min(currentCombo, 20) * 0.04;
  return Math.round((base + airBonus) * comboMult);
}

export function getEnemyMaxHp(type: EnemyType): number {
  switch (type) {
    case 'heavy':
      return 120;
    case 'shooter':
      return 55;
    case 'bruiser':
    default:
      return 70;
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
  // Spider-Man absorbs huge falls effortlessly — only extreme terminal slams deal minor scratch damage
  if (impactSpeed < 56) return 0;
  return Math.round(clamp((impactSpeed - 56) * 0.35, 0, 14));
}

export function formatTimeClock(normalizedHour: number): string {
  const h24 = ((normalizedHour % 24) + 24) % 24;
  const hh = Math.floor(h24);
  const mm = Math.floor((h24 - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
