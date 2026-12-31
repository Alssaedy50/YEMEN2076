import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRunSummary,
  calculateRunRank,
  createInitialVehicleState,
  detectLandmarks,
  formatRaceTime,
  getLightingProgress,
  speedMsToKmh,
  stepVehiclePhysics,
} from './gameRules';
import { DEFAULT_VEHICLE, SANAA_2076 } from '../data/cities/sanaa2076';

test('vehicle accelerates forward and advances distance along Sanaa corridor', () => {
  const state = createInitialVehicleState();
  for (let i = 0; i < 60; i++) {
    stepVehiclePhysics(
      state,
      { throttle: true, brake: false, left: false, right: false, nitro: false },
      DEFAULT_VEHICLE,
      11,
      [],
      0.016,
    );
  }
  assert.ok(state.forwardSpeed > 12, 'expected meaningful acceleration after ~1s');
  assert.ok(state.distanceMeters > 5, 'expected vehicle to advance down road');
  assert.ok(speedMsToKmh(state.forwardSpeed) > 40);
});

test('soft guardrails keep vehicle safely inside road boundaries', () => {
  const state = createInitialVehicleState();
  state.forwardSpeed = 30;
  let bounced = false;
  for (let i = 0; i < 120; i++) {
    const res = stepVehiclePhysics(
      state,
      { throttle: true, brake: false, left: false, right: true, nitro: false },
      DEFAULT_VEHICLE,
      11,
      [],
      0.02,
    );
    if (res.bouncedGuardrail) bounced = true;
  }
  assert.ok(state.lateralOffset <= 11 - 1.65 + 0.01, 'vehicle must not leave road right edge');
  assert.equal(bounced, true, 'expected guardrail bounce event');
});

test('nitro consumes charge and boosts speed higher than normal cap', () => {
  const state = createInitialVehicleState();
  state.nitro = 100;
  state.forwardSpeed = DEFAULT_VEHICLE.maxSpeedMs;
  stepVehiclePhysics(
    state,
    { throttle: true, brake: false, left: false, right: false, nitro: true },
    DEFAULT_VEHICLE,
    11,
    [],
    0.05,
  );
  assert.equal(state.nitroActive, true);
  assert.ok(state.nitro < 100, 'nitro should drain while boosting');
  assert.ok(state.forwardSpeed > DEFAULT_VEHICLE.maxSpeedMs, 'nitro should surpass normal cap');
});

test('Al-Misbahi jump ramp launches vehicle airborne cleanly', () => {
  const state = createInitialVehicleState();
  const ramp = SANAA_2076.jumpRamps[0];
  state.distanceMeters = ramp.meter + ramp.length - 1.8;
  state.lateralOffset = ramp.laneOffset;
  state.forwardSpeed = 40;
  const res = stepVehiclePhysics(
    state,
    { throttle: true, brake: false, left: false, right: false, nitro: false },
    DEFAULT_VEHICLE,
    14,
    SANAA_2076.jumpRamps,
    0.05,
  );
  assert.equal(res.launchedRamp, true);
  assert.equal(state.isAirborne, true);
  assert.ok(state.verticalVelocity > 0);
});

test('all 5 Sanaa 2076 landmarks are detected in sequence', () => {
  const triggered = new Set<string>();
  const order: string[] = [];
  for (let m = 0; m <= SANAA_2076.totalMeters; m += 25) {
    const found = detectLandmarks(m, SANAA_2076.landmarks, triggered);
    for (const lm of found) {
      triggered.add(lm.id);
      order.push(lm.id);
    }
  }
  assert.deepEqual(order, [
    'hizyaz-gate',
    'dar-salm',
    'al-sabeen',
    'al-misbahi',
    'bab-al-yemen',
  ]);
});

test('lighting transition smoothly spans sunset (0) to twilight (1)', () => {
  assert.equal(getLightingProgress(0, 2200), 0);
  assert.equal(getLightingProgress(2200, 2200), 1);
  assert.equal(getLightingProgress(1100, 2200), 0.5);
});

test('rank calculation and run summary record handling work accurately', () => {
  assert.equal(calculateRunRank(55, 65, 1, 5, 5), 'S');
  assert.equal(calculateRunRank(72, 65, 3, 5, 5), 'A');
  assert.equal(calculateRunRank(88, 65, 6, 4, 5), 'B');
  assert.equal(calculateRunRank(110, 65, 8, 3, 5), 'C');

  const summary = buildRunSummary({
    cityId: SANAA_2076.id,
    completionTimeSeconds: 58.4,
    previousBestTime: 64.2,
    targetTimeSeconds: 65,
    topSpeedKmh: 215,
    orbsCollected: 14,
    collisions: 1,
    discoveredLandmarks: SANAA_2076.landmarks.map((l) => l.id),
    totalLandmarks: 5,
  });
  assert.equal(summary.isNewRecord, true);
  assert.equal(summary.bestTimeSeconds, 58.4);
  assert.equal(summary.rank, 'S');
  assert.equal(formatRaceTime(62.45), '01:02.4');
});

test('spring-damper suspension reacts to nitro squat, braking dive, and steering roll', () => {
  const state = createInitialVehicleState();
  state.nitro = 100;
  // Nitro boost triggers positive pitch (rear squat / nose up)
  for (let i = 0; i < 15; i++) {
    stepVehiclePhysics(
      state,
      { throttle: true, brake: false, left: false, right: true, nitro: true },
      DEFAULT_VEHICLE,
      12,
      [],
      0.02,
    );
  }
  assert.ok(state.pitchAngle > 0.02, 'expected rear squat under Nitro acceleration');
  assert.ok(state.rollAngle < -0.02, 'expected body roll into right turn');

  // Hard braking triggers negative pitch (nose-dive)
  for (let i = 0; i < 20; i++) {
    stepVehiclePhysics(
      state,
      { throttle: false, brake: true, left: false, right: false, nitro: false },
      DEFAULT_VEHICLE,
      12,
      [],
      0.02,
    );
  }
  assert.ok(state.pitchAngle < -0.02, 'expected nose-dive under hard braking');
});

