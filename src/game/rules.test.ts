import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPendulumSwingStep,
  calculateComboDamage,
  computeFallDamage,
  computeWebReleaseBoost,
  findBestWebAnchor,
  formatTimeClock,
  getDistrictName,
  getEnemyMaxHp,
  getScoreWithCombo,
  resolveWorldCollisions,
} from './rules';
import type { BuildingCollider } from './types';

const sampleBuilding: BuildingCollider = {
  id: 'b1',
  minX: 10,
  maxX: 30,
  minY: 0,
  maxY: 70,
  minZ: -20,
  maxZ: 20,
  centerX: 20,
  centerZ: 0,
  width: 20,
  depth: 40,
  height: 70,
};

const sampleOverhang: BuildingCollider = {
  id: 'skybridge',
  minX: -10,
  maxX: 10,
  minY: 12,
  maxY: 16,
  minZ: -5,
  maxZ: 5,
  centerX: 0,
  centerZ: 0,
  width: 20,
  depth: 10,
  height: 4,
};

test('resolveWorldCollisions clamps player to ground and detects wall normal', () => {
  const groundRes = resolveWorldCollisions(
    { pos: { x: 0, y: -3, z: 0 }, vel: { x: 0, y: -10, z: 0 }, radius: 0.6, height: 1.8 },
    [sampleBuilding],
    200
  );
  assert.equal(groundRes.grounded, true);
  assert.equal(groundRes.pos.y, 0);
  assert.equal(groundRes.vel.y, 0);

  const wallRes = resolveWorldCollisions(
    { pos: { x: 9.7, y: 15, z: 0 }, vel: { x: 10, y: 0, z: 0 }, radius: 0.6, height: 1.8 },
    [sampleBuilding],
    200
  );
  assert.ok(wallRes.wallNormal);
  assert.equal(wallRes.wallNormal?.x, -1);
  assert.equal(wallRes.hitBuildingId, 'b1');
  assert.ok(wallRes.pos.x <= 10 - 0.6 + 1e-6);
});

test('resolveWorldCollisions supports standing on rooftop and hanging from skybridge ceiling', () => {
  const roofRes = resolveWorldCollisions(
    { pos: { x: 20, y: 69.8, z: 0 }, vel: { x: 0, y: -2, z: 0 }, radius: 0.6, height: 1.8 },
    [sampleBuilding],
    200
  );
  assert.equal(roofRes.grounded, true);
  assert.equal(roofRes.pos.y, 70);

  const ceilRes = resolveWorldCollisions(
    { pos: { x: 0, y: 10.3, z: 0 }, vel: { x: 0, y: 4, z: 0 }, radius: 0.6, height: 1.8 },
    [sampleOverhang],
    200
  );
  assert.ok(ceilRes.ceilingNormal);
  assert.equal(ceilRes.ceilingNormal?.y, -1);
});

test('findBestWebAnchor chooses tall facade ahead of player and ignores far buildings', () => {
  const anchor = findBestWebAnchor({ x: 0, y: 10, z: 0 }, { x: 1, y: 0, z: 0 }, [sampleBuilding], 80);
  assert.ok(anchor);
  assert.equal(anchor?.buildingId, 'b1');
  assert.equal(anchor?.normal.x, -1);
  assert.ok(anchor!.point.y > 20);

  const none = findBestWebAnchor({ x: -120, y: 5, z: 0 }, { x: -1, y: 0, z: 0 }, [sampleBuilding], 60);
  assert.equal(none, null);
});

test('applyPendulumSwingStep constrains rope length and preserves swing momentum', () => {
  const anchor = { x: 0, y: 45, z: 0 };
  const ropeLen = 25;
  const startPos = { x: 0, y: 20, z: -5 };
  const startVel = { x: 0, y: -4, z: 24 };

  const step = applyPendulumSwingStep(
    startPos,
    startVel,
    anchor,
    ropeLen,
    24,
    { x: 0, y: 0, z: 1 },
    0.05,
    true
  );

  const dx = step.pos.x - anchor.x;
  const dy = step.pos.y - anchor.y;
  const dz = step.pos.z - anchor.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  assert.ok(dist <= step.ropeLength + 1e-3);
  assert.ok(step.vel.z > 18);
});

test('computeWebReleaseBoost launches player upward and forward', () => {
  const boost = computeWebReleaseBoost({ x: 5, y: 2, z: 28 }, true);
  assert.ok(boost.z > 28);
  assert.ok(boost.y >= 15);
});

test('combat combo damage, enemy hp, fall tolerance, and score multiplier', () => {
  assert.ok(calculateComboDamage(3, 5) > calculateComboDamage(1, 0));
  assert.ok(calculateComboDamage(2, 2, true) > calculateComboDamage(2, 2, false));
  assert.ok(getEnemyMaxHp('heavy') > getEnemyMaxHp('bruiser'));
  assert.ok(getEnemyMaxHp('bruiser') > getEnemyMaxHp('shooter'));
  assert.equal(computeFallDamage(40), 0);
  assert.ok(computeFallDamage(75) > 0 && computeFallDamage(75) <= 14);
  assert.ok(getScoreWithCombo(100, 9) > 100);
  assert.equal(getDistrictName(0, 0), 'Центральная площадь');
  assert.equal(formatTimeClock(18.5), '18:30');
});
