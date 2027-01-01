import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRunSummary,
  calculateRunRank,
  clampNitro,
  createInitialVehicleState,
  detectLandmarks,
  formatRaceTime,
  getLightingProgress,
  resolveRoadSurface,
  speedMsToKmh,
  stepVehiclePhysics,
} from './gameRules';
import { DEFAULT_VEHICLE, SANAA_2076, VEHICLES } from '../data/cities/sanaa2076';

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

test('all 6 Sanaa 2076 landmarks are detected in sequence', () => {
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
    'al-shamayla',
    'al-sabeen',
    'hadda-boulevard',
    'al-misbahi',
    'al-safiyah',
    'al-ruwaishan',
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
    vehicleId: DEFAULT_VEHICLE.id,
    completionTimeSeconds: 58.4,
    previousBestTime: 64.2,
    targetTimeSeconds: 65,
    topSpeedKmh: 215,
    orbsCollected: 14,
    nearMissCount: 3,
    collisions: 1,
    discoveredLandmarks: SANAA_2076.landmarks.map((l) => l.id),
    totalLandmarks: 5,
  });
  assert.equal(summary.isNewRecord, true);
  assert.equal(summary.bestTimeSeconds, 58.4);
  assert.equal(summary.nearMissCount, 3);
  assert.equal(summary.vehicleId, DEFAULT_VEHICLE.id);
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

test('Sim-Cade transmission upshifts gears while EV stays in single speed', () => {
  const coupe = VEHICLES.find((v) => v.id === 'shibam-gt')!;
  const ev = VEHICLES.find((v) => v.id === 'socotra-ev')!;

  const cState = createInitialVehicleState();
  let upshifted = false;
  for (let i = 0; i < 160; i++) {
    const res = stepVehiclePhysics(
      cState,
      { throttle: true, brake: false, left: false, right: false, nitro: false },
      coupe,
      12,
      [],
      0.02,
    );
    if (res.upshifted) upshifted = true;
  }
  assert.equal(upshifted, true, 'expected GT coupe to upshift during acceleration');
  assert.ok(cState.gear >= 3, `expected gear >= 3, got ${cState.gear}`);

  const eState = createInitialVehicleState();
  for (let i = 0; i < 80; i++) {
    stepVehiclePhysics(
      eState,
      { throttle: true, brake: false, left: false, right: false, nitro: false },
      ev,
      12,
      [],
      0.02,
    );
  }
  assert.equal(eState.gear, 1, 'expected EV to stay in single-speed drive');
  assert.ok(eState.rpmRatio > 0.5, 'expected EV RPM ratio to climb with speed');
});

test('road surface detection and drift slip respond to lane edge and Old Sanaa stone', () => {
  assert.equal(resolveRoadSurface(300, 0, 11), 'asphalt');
  assert.equal(resolveRoadSurface(300, 9.2, 11), 'shoulder');
  assert.equal(resolveRoadSurface(2050, 0, 11), 'heritage_stone');

  const coupe = VEHICLES.find((v) => v.id === 'shibam-gt')!;
  const state = createInitialVehicleState();
  state.forwardSpeed = 48;
  for (let i = 0; i < 20; i++) {
    stepVehiclePhysics(
      state,
      { throttle: true, brake: false, left: false, right: true, nitro: false },
      coupe,
      15,
      [],
      0.02,
    );
  }
  assert.ok(state.driftIntensity > 0.25, 'expected lateral slip / drift intensity during fast turn');
  assert.ok(Math.abs(state.driftAngle) > 0.03, 'expected visible yaw slip angle during drift');
});

test('nitro never exceeds 100% for any vehicle including EV passive regen', () => {
  assert.equal(clampNitro(110), 100);
  assert.equal(clampNitro(-5), 0);
  for (const v of VEHICLES) {
    assert.ok(v.maxNitro <= 100, `expected ${v.id} maxNitro <= 100, got ${v.maxNitro}`);
    const state = createInitialVehicleState();
    state.nitro = 99;
    for (let i = 0; i < 60; i++) {
      stepVehiclePhysics(
        state,
        { throttle: true, brake: false, left: false, right: false, nitro: false },
        v,
        12,
        [],
        0.05,
      );
    }
    assert.ok(state.nitro <= 100, `expected ${v.id} nitro <= 100 after regen, got ${state.nitro}`);
  }
});
