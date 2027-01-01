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

test('WGS84 Sanaa GPS projection preserves real bearings and exact zero-gap branch seams', async () => {
  const {
    buildProjectedSanaaNetwork,
    headingRadToCompass,
    projectLatLonToMeters,
    SANAA_GPS_ANCHORS,
  } = await import('../data/cities/sanaaGeoProjection');
  const net = buildProjectedSanaaNetwork();

  // Al-Saleh Mosque is south of Bab Al-Yemen and west of Taiz St
  const mosque = projectLatLonToMeters(
    SANAA_GPS_ANCHORS.alSalehMosque.lat,
    SANAA_GPS_ANCHORS.alSalehMosque.lon,
    SANAA_GPS_ANCHORS.alSalehMosque.elevationM,
  );
  const bab = projectLatLonToMeters(
    SANAA_GPS_ANCHORS.babAlYemen.lat,
    SANAA_GPS_ANCHORS.babAlYemen.lon,
    SANAA_GPS_ANCHORS.babAlYemen.elevationM,
  );
  assert.ok(mosque.z > bab.z, 'Al-Saleh Mosque must lie south (+Z) of Bab Al-Yemen');
  assert.ok(mosque.x < bab.x, 'Al-Saleh Mosque must lie west (-X) of Bab Al-Yemen');

  // Verify exact shared coordinates at every branch intersection seam
  const main = SANAA_2076.controlPoints;
  const br1 = SANAA_2076.branches![0].controlPoints;
  const br2 = SANAA_2076.branches![1].controlPoints;
  const findNearestDist = (pts: typeof main, target: typeof main[0]) =>
    Math.min(...pts.map((p) => Math.hypot(p.x - target.x, p.z - target.z)));

  assert.equal(findNearestDist(main, br1[0]), 0, 'Al-Sabeen branch start must touch Dar Salm on main spine');
  assert.equal(findNearestDist(main, br1[br1.length - 1]), 0, 'Al-Zubairi end must rejoin main spine');
  assert.equal(findNearestDist(br1, br2[0]), 0, 'Hadda start must touch Presidential Palace on Al-Sabeen branch');
  assert.equal(findNearestDist(br1, br2[br2.length - 1]), 0, 'Hadda end must rejoin Al-Ruwaishan on Al-Sabeen branch');

  // Compass bearing conversion
  assert.equal(headingRadToCompass(0), 'N');
  assert.equal(headingRadToCompass(Math.PI / 2), 'W');
  assert.equal(headingRadToCompass(-Math.PI / 2), 'E');
  assert.ok(net.mainLengthApprox > 2000, 'Projected Taiz St corridor should span >2km at 1:4 scale');
});

test('freeDrivePhysics produces stronger real slip angle under handbrake and wet asphalt', async () => {
  const THREE = await import('three');
  const {
    buildRoadNetworkIndex,
    createInitialFreeDriveState,
    projectToRoadNetwork,
    stepFreeDrivePhysics,
  } = await import('./freeDrivePhysics');

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -200),
    new THREE.Vector3(0, 0, -400),
  ]);
  const net = buildRoadNetworkIndex(curve, () => 26, [], [{ x: 0, y: 0, z: -200, radius: 28 }]);
  const coupe = VEHICLES.find((v) => v.id === 'shibam-gt')!;

  const dryNormal = createInitialFreeDriveState(0, 0, -40, 0);
  dryNormal.speed = 38;
  dryNormal.velZ = -38;
  const hbDrift = createInitialFreeDriveState(0, 0, -40, 0);
  hbDrift.speed = 38;
  hbDrift.velZ = -38;
  const wetDrift = createInitialFreeDriveState(0, 0, -40, 0);
  wetDrift.speed = 38;
  wetDrift.velZ = -38;

  for (let i = 0; i < 18; i++) {
    stepFreeDrivePhysics(dryNormal, { throttle: true, brake: false, left: false, right: true, nitro: false }, coupe, net, [], 0.02, 350, false);
    stepFreeDrivePhysics(hbDrift, { throttle: true, brake: false, left: false, right: true, nitro: false, handbrake: true }, coupe, net, [], 0.02, 350, false);
    stepFreeDrivePhysics(wetDrift, { throttle: true, brake: false, left: false, right: true, nitro: false, handbrake: true }, coupe, net, [], 0.02, 350, true);
  }

  assert.ok(Math.abs(hbDrift.slipAngle) > Math.abs(dryNormal.slipAngle), 'handbrake must increase real lateral slip angle');
  assert.ok(hbDrift.driftIntensity > dryNormal.driftIntensity, 'handbrake must boost drift intensity');
  assert.ok(wetDrift.driftIntensity >= hbDrift.driftIntensity * 0.9, 'wet road should sustain drift slip');

  // Verify roundabout apron union containment allows crossing wide junction plaza smoothly
  const out = {
    roadId: '',
    roadName: { ar: '', en: '' },
    distanceMeters: 0,
    lateralOffset: 0,
    roadHalfWidth: 0,
    groundY: 0,
    tx: 0,
    tz: -1,
    closestX: 0,
    closestZ: 0,
    distFromCenter: 0,
    insideUnion: false,
  };
  projectToRoadNetwork(net, 20, -200, out);
  assert.equal(out.insideUnion, true, 'car inside circular roundabout apron must remain insideUnion');
});

test('Jabal Nuqum mountain circuit remains intact alongside Sanaa 2076', async () => {
  const { NUQUM_CIRCUIT_2076 } = await import('../data/cities/nuqum2076');
  assert.ok(NUQUM_CIRCUIT_2076.controlPoints.length >= 10);
  assert.equal(NUQUM_CIRCUIT_2076.landmarks.length, 4);
  assert.equal(NUQUM_CIRCUIT_2076.totalMeters, 1850);
});

test('appUpdater safely handles Capacitor 7 synchronous addListener and async Promise handles', async () => {
  const { subscribeUpdaterProgress, mapReleasePayload, isSafeHttpUrl, openExternalUrl } =
    await import('../utils/appUpdater');

  // 1. Synchronous handle (exact Capacitor 7 window.Capacitor.Plugins.AppUpdater behavior)
  let syncRemoved = false;
  const listeners: Array<(ev: { phase: 'downloading'; downloadedBytes: number; totalBytes: number; percent: number }) => void> = [];
  const syncPlugin = {
    addListener: (_name: 'updateProgress', cb: (ev: { phase: 'downloading'; downloadedBytes: number; totalBytes: number; percent: number }) => void) => {
      listeners.push(cb);
      return {
        remove: () => {
          syncRemoved = true;
        },
      };
    },
  };
  let seenPercent = -1;
  const unsubSync = subscribeUpdaterProgress(syncPlugin, (ev) => {
    seenPercent = ev.percent;
  });
  listeners[0]?.({ phase: 'downloading', downloadedBytes: 50, totalBytes: 100, percent: 50 });
  assert.equal(seenPercent, 50);
  unsubSync();
  assert.equal(syncRemoved, true, 'synchronous listener handle must be removed on cleanup');

  // 2. Async Promise handle (@capacitor/core registerPlugin proxy behavior)
  let asyncRemoved = false;
  const asyncPlugin = {
    addListener: () =>
      Promise.resolve({
        remove: async () => {
          asyncRemoved = true;
        },
      }),
  };
  const unsubAsync = subscribeUpdaterProgress(asyncPlugin, () => {});
  unsubAsync();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(asyncRemoved, true, 'async listener handle must still be removed if unmounted early');

  // 3. Throwing addListener must never crash React tree
  const throwingPlugin = {
    addListener: () => {
      throw new Error('bridge unavailable');
    },
  };
  assert.doesNotThrow(() => {
    const unsub = subscribeUpdaterProgress(throwingPlugin, () => {});
    unsub();
  });

  // 4. Release mapping & URL safety check
  assert.equal(isSafeHttpUrl('https://github.com/Alssaedy50/YEMEN2076/releases'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  const mapped = mapReleasePayload({
    tag_name: 'v9.9.9',
    html_url: 'https://github.com/Alssaedy50/YEMEN2076/releases/tag/v9.9.9',
    assets: [
      { name: 'Yemen2076.zip', size: 11200000, browser_download_url: 'https://github.com/x/Yemen2076.zip' },
      { name: 'Yemen2076.apk', size: 11500000, browser_download_url: 'https://github.com/x/Yemen2076.apk' },
    ],
  });
  assert.equal(mapped.version, '9.9.9');
  assert.equal(mapped.versionCode, 90909);
  assert.equal(mapped.isNewer, true);
  assert.equal(mapped.zipUrl, 'https://github.com/x/Yemen2076.zip');
  assert.equal(mapped.apkUrl, 'https://github.com/x/Yemen2076.apk');

  // 5. Native Android without openExternal must block blind window.open (prevents black WebView screen)
  const prevWindow = (globalThis as Record<string, unknown>).window;
  let windowOpenCalled = false;
  (globalThis as Record<string, unknown>).window = {
    open: () => {
      windowOpenCalled = true;
    },
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: {},
    },
  };
  try {
    const outcome = await openExternalUrl('https://github.com/Alssaedy50/YEMEN2076/releases/tag/v9.9.9');
    assert.equal(outcome, 'blocked');
    assert.equal(windowOpenCalled, false, 'must never call window.open on legacy Android WebView');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
});

