import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFocusHeal,
  applyPendulumSwingStep,
  applyWebWingsGlideStep,
  calculateComboDamage,
  computeFallDamage,
  computeRoadSurfaceParams,
  computeWebCurveOffset,
  computeWebReleaseBoost,
  findActiveWindTunnel,
  findBestWebAnchor,
  formatTimeClock,
  getColorGradeLabel,
  getDistrictName,
  getEnemyMaxHp,
  getScoreWithCombo,
  getSpecialAbilityStats,
  resolveVehicleCollisions,
  resolveWorldCollisions,
} from './rules';
import type { BuildingCollider, WindTunnel } from './types';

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

const sampleTunnel: WindTunnel = {
  id: 'wt1',
  start: { x: 0, y: 36, z: 0 },
  end: { x: 0, y: 36, z: -120 },
  dir: { x: 0, y: 0, z: -1 },
  length: 120,
  radius: 10,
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
});

test('resolveWorldCollisions supports rooftop landing and skybridge ceiling hang', () => {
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

test('findBestWebAnchor chooses tall facade ahead of player', () => {
  const anchor = findBestWebAnchor({ x: 0, y: 10, z: 0 }, { x: 1, y: 0, z: 0 }, [sampleBuilding], 80);
  assert.ok(anchor);
  assert.equal(anchor?.buildingId, 'b1');
  assert.equal(anchor?.normal.x, -1);
});

test('applyPendulumSwingStep constrains rope length and preserves momentum', () => {
  const step = applyPendulumSwingStep(
    { x: 0, y: 20, z: -5 },
    { x: 0, y: -4, z: 24 },
    { x: 0, y: 45, z: 0 },
    25,
    24,
    { x: 0, y: 0, z: 1 },
    0.05,
    true
  );
  const dist = Math.hypot(step.pos.x, step.pos.y - 45, step.pos.z);
  assert.ok(dist <= step.ropeLength + 1e-3);
  assert.ok(step.vel.z > 18);
});

test('applyWebWingsGlideStep maintains gentle descent and high horizontal glide speed', () => {
  const v = applyWebWingsGlideStep({ x: 0, y: -20, z: -20 }, { x: 0, y: 0, z: -1 }, 0, 0, true, 0.25);
  assert.ok(v.z < -30);
  assert.ok(v.y > -12);
});

test('findActiveWindTunnel detects player inside tunnel corridor', () => {
  assert.ok(findActiveWindTunnel({ x: 3, y: 38, z: -40 }, [sampleTunnel]));
  assert.equal(findActiveWindTunnel({ x: 35, y: 38, z: -40 }, [sampleTunnel]), null);
});

test('applyFocusHeal heals player when focus sufficient and refuses when full/empty', () => {
  const res = applyFocusHeal(50, 100, 60);
  assert.equal(res.healed, true);
  assert.equal(res.hp, 95);
  assert.equal(res.focus, 20);

  assert.equal(applyFocusHeal(100, 100, 60).healed, false);
  assert.equal(applyFocusHeal(50, 100, 10).healed, false);
});

test('suit abilities, 4-hit combo damage, enemy hp, and helpers', () => {
  assert.ok(getSpecialAbilityStats('symbiote').damage > getSpecialAbilityStats('advanced').damage);
  assert.ok(getSpecialAbilityStats('miles').damage > getSpecialAbilityStats('advanced').damage);
  assert.ok(calculateComboDamage(4, 10) > calculateComboDamage(1, 0));
  assert.ok(getEnemyMaxHp('heavy') > getEnemyMaxHp('bruiser'));
  assert.equal(computeFallDamage(45), 0);
  assert.ok(getScoreWithCombo(100, 9) > 100);
  assert.ok(computeWebReleaseBoost({ x: 0, y: 0, z: 26 }, true).y >= 17);
  assert.equal(getDistrictName(0, 0), 'Центральная площадь');
  assert.equal(formatTimeClock(18.5), '18:30');
});

test('color grade labels and wet road calibration respond to weather', () => {
  assert.equal(getColorGradeLabel('cinema'), 'Кино');
  assert.equal(getColorGradeLabel('neon'), 'Неон');
  assert.equal(getColorGradeLabel('natural'), 'Натур.');

  const dry = computeRoadSurfaceParams('clear');
  const rain = computeRoadSurfaceParams('rain');
  const storm = computeRoadSurfaceParams('storm');
  assert.ok(rain.roughness < dry.roughness);
  assert.ok(storm.roughness <= rain.roughness);
  assert.ok(storm.wetness > rain.wetness && rain.wetness > dry.wetness);
});

test('resolveVehicleCollisions pushes player out of car sides and allows riding roofs', () => {
  const car = { x: 0, z: 0, axis: 'z' as const, length: 4.6, width: 2.0, height: 1.5, vx: 0, vz: -12 };

  // Side hit pushes out cleanly (no ghosting!)
  const sideHit = resolveVehicleCollisions(
    { pos: { x: 1.1, y: 0.2, z: 0 }, vel: { x: -4, y: 0, z: 0 }, radius: 0.58, height: 1.85 },
    [car]
  );
  assert.equal(sideHit.hitSide, true);
  assert.ok(sideHit.pos.x >= 1.57);

  // Landing on roof grounds player and carries vehicle velocity
  const roofHit = resolveVehicleCollisions(
    { pos: { x: 0, y: 1.35, z: 0 }, vel: { x: 0, y: -3, z: 0 }, radius: 0.58, height: 1.85 },
    [car]
  );
  assert.equal(roofHit.onVehicle, true);
  assert.equal(roofHit.grounded, true);
  assert.equal(roofHit.pos.y, 1.5);
  assert.equal(roofHit.carryVel.z, -12);

  // Outside box returns no hit
  const miss = resolveVehicleCollisions(
    { pos: { x: 8, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, radius: 0.58, height: 1.85 },
    [car]
  );
  assert.equal(miss.hitSide, false);
  assert.equal(miss.onVehicle, false);
});

test('computeWebCurveOffset pins endpoints, decays whip wave, and sags when slack', () => {
  const p0 = computeWebCurveOffset(0, 30, 0.05, 0.5);
  const p1 = computeWebCurveOffset(1, 30, 0.05, 0.5);
  assert.ok(Math.abs(p0.sagY) < 1e-6 && Math.abs(p0.whipSide) < 1e-6);
  assert.ok(Math.abs(p1.sagY) < 1e-6 && Math.abs(p1.whipSide) < 1e-6);

  const slackMid = computeWebCurveOffset(0.5, 36, 0.4, 0.1);
  const tautMid = computeWebCurveOffset(0.5, 36, 0.4, 1.0);
  assert.ok(slackMid.sagY < tautMid.sagY);

  const earlyWhip = Math.abs(computeWebCurveOffset(0.35, 36, 0.03, 0.8).whipSide);
  const lateWhip = Math.abs(computeWebCurveOffset(0.35, 36, 0.8, 0.8).whipSide);
  assert.ok(earlyWhip > lateWhip);
});


