import * as THREE from 'three';
import { JumpRampSpec, LocalizedText, RoadSurfaceType, VehicleSpec } from '../types/game';
import { clamp, clampNitro, damp, InputState, StepResult } from './gameRules';

export interface RoadSegmentSample {
  roadId: string;
  roadName: LocalizedText;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  lenSq: number;
  segLen: number;
  tx: number;
  tz: number;
  halfWidth: number;
  meterStart: number;
  meterEnd: number;
}

export interface RoadProjection {
  roadId: string;
  roadName: LocalizedText;
  distanceMeters: number;
  lateralOffset: number;
  roadHalfWidth: number;
  groundY: number;
  tx: number;
  tz: number;
  closestX: number;
  closestZ: number;
  distFromCenter: number;
}

export interface RoadNetworkIndex {
  segments: RoadSegmentSample[];
  mainLength: number;
}

export interface BranchCurveInput {
  id: string;
  name: LocalizedText;
  curve: THREE.CatmullRomCurve3;
  roadWidth: number;
}

export interface FreeDriveState {
  worldX: number;
  worldY: number;
  worldZ: number;
  /** World yaw in radians: 0 faces North (-Z), +PI/2 faces West (-X), -PI/2 faces East (+X) */
  heading: number;
  speed: number; // signed m/s: positive forward, negative reverse
  angularVelocity: number;
  distanceMeters: number;
  lateralOffset: number;
  currentRoadId: string;
  currentRoadName: LocalizedText;
  verticalOffset: number;
  verticalVelocity: number;
  nitro: number;
  nitroActive: boolean;
  steeringAngle: number;
  pitchAngle: number;
  rollAngle: number;
  pitchVel: number;
  rollVel: number;
  bounceOffset: number;
  bounceVel: number;
  isAirborne: boolean;
  cooldownBump: number;
  gear: number;
  rpmRatio: number;
  shiftTimer: number;
  weightTransfer: number;
  driftAngle: number;
  driftIntensity: number;
  surfaceType: RoadSurfaceType;
  isReversing: boolean;
}

const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();

/**
 * Resolve realistic Sanaa 2076 district/street name along the main North-South spine.
 */
function getMainSpineStreetName(meter: number): LocalizedText {
  if (meter < 320) {
    return { ar: 'شارع تعز الجنوبي · خط حزيز', en: 'South Taiz St · Hizyaz' };
  }
  if (meter < 720) {
    return { ar: 'جولة دار سلم · مفرق السبعين وتعز', en: 'Dar Salm · Taiz & Al-Sabeen Split' };
  }
  if (meter < 1360) {
    return { ar: 'شارع تعز الأوسط · جولة الشميلة', en: 'Central Taiz St · Al-Shamayla' };
  }
  if (meter < 1920) {
    return { ar: 'شارع تعز · جولة خولان والصافية', en: 'North Taiz St · Khawlan & Al-Safiyah' };
  }
  return { ar: 'ساحة باب اليمن · صنعاء القديمة', en: 'Bab Al-Yemen · Old Sanaa' };
}

function getBranchStreetName(roadId: string, normT: number, fallback: LocalizedText): LocalizedText {
  if (roadId === 'sabeen-misbahi-zubairi') {
    if (normT < 0.22) {
      return { ar: 'شارع الخمسين · التفرع الغربي', en: 'Al-Khamseen West Link' };
    }
    if (normT < 0.48) {
      return { ar: 'ميدان السبعين · جامع الصالح', en: 'Al-Sabeen · Al-Saleh Mosque' };
    }
    if (normT < 0.68) {
      return { ar: 'جولة المصباحي · تقاطع حدة', en: 'Al-Misbahi Roundabout' };
    }
    if (normT < 0.83) {
      return { ar: 'جولة الرويشان · تقاطع الزبيري', en: 'Al-Ruwaishan Roundabout' };
    }
    return { ar: 'شارع الزبيري شرقاً ← باب اليمن', en: 'Al-Zubairi St East → Bab Al-Yemen' };
  }
  if (roadId === 'hadda-west-2076') {
    return { ar: 'شارع وجولة حدة 2076', en: 'Hadda Boulevard 2076' };
  }
  return fallback;
}

/**
 * Build a fast spatial segment index covering the Main Sanaa Spine + all Geographic Branches.
 */
export function buildRoadNetworkIndex(
  mainCurve: THREE.CatmullRomCurve3,
  roadWidthAt: (meter: number) => number,
  branches: BranchCurveInput[],
): RoadNetworkIndex {
  const segments: RoadSegmentSample[] = [];
  const mainLength = mainCurve.getLength();
  const mainSteps = 220;

  for (let i = 0; i < mainSteps; i++) {
    const t0 = i / mainSteps;
    const t1 = (i + 1) / mainSteps;
    mainCurve.getPointAt(t0, _pA);
    mainCurve.getPointAt(t1, _pB);
    const dx = _pB.x - _pA.x;
    const dz = _pB.z - _pA.z;
    const lenSq = dx * dx + dz * dz;
    const segLen = Math.sqrt(lenSq) || 0.001;
    const m0 = t0 * mainLength;
    const m1 = t1 * mainLength;
    const midMeter = (m0 + m1) * 0.5;
    segments.push({
      roadId: 'main',
      roadName: getMainSpineStreetName(midMeter),
      ax: _pA.x,
      ay: _pA.y,
      az: _pA.z,
      bx: _pB.x,
      by: _pB.y,
      bz: _pB.z,
      lenSq: Math.max(0.0001, lenSq),
      segLen,
      tx: dx / segLen,
      tz: dz / segLen,
      halfWidth: roadWidthAt(midMeter) * 0.5,
      meterStart: m0,
      meterEnd: m1,
    });
  }

  for (const br of branches) {
    const brLen = br.curve.getLength();
    const brSteps = 90;
    for (let i = 0; i < brSteps; i++) {
      const t0 = i / brSteps;
      const t1 = (i + 1) / brSteps;
      br.curve.getPointAt(t0, _pA);
      br.curve.getPointAt(t1, _pB);
      const dx = _pB.x - _pA.x;
      const dz = _pB.z - _pA.z;
      const lenSq = dx * dx + dz * dz;
      const segLen = Math.sqrt(lenSq) || 0.001;
      segments.push({
        roadId: br.id,
        roadName: getBranchStreetName(br.id, (t0 + t1) * 0.5, br.name),
        ax: _pA.x,
        ay: _pA.y,
        az: _pA.z,
        bx: _pB.x,
        by: _pB.y,
        bz: _pB.z,
        lenSq: Math.max(0.0001, lenSq),
        segLen,
        tx: dx / segLen,
        tz: dz / segLen,
        halfWidth: br.roadWidth * 0.5,
        meterStart: t0 * brLen,
        meterEnd: t1 * brLen,
      });
    }
  }

  return { segments, mainLength };
}

/**
 * Project a 3D world position (x, z) onto the nearest road segment in the branching Sanaa network.
 * Evaluates normalized margin so intersections prefer whichever road actively contains the car.
 */
export function projectToRoadNetwork(
  net: RoadNetworkIndex,
  x: number,
  z: number,
  out: RoadProjection,
): RoadProjection {
  let bestScore = Infinity;
  let bestSeg = net.segments[0];
  let bestU = 0;
  let bestCx = 0;
  let bestCz = 0;
  let bestDist = Infinity;

  const segs = net.segments;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const px = x - s.ax;
    const pz = z - s.az;
    const u = clamp((px * (s.bx - s.ax) + pz * (s.bz - s.az)) / s.lenSq, 0, 1);
    const cx = s.ax + (s.bx - s.ax) * u;
    const cz = s.az + (s.bz - s.az) * u;
    const dx = x - cx;
    const dz = z - cz;
    const d = Math.hypot(dx, dz);
    // Prefer segments where car is strictly inside road width; break ties by smallest clearance margin
    const overflow = Math.max(0, d - (s.halfWidth - 1.4));
    const score = overflow > 0 ? 1000 + overflow : d / s.halfWidth;
    if (score < bestScore) {
      bestScore = score;
      bestSeg = s;
      bestU = u;
      bestCx = cx;
      bestCz = cz;
      bestDist = d;
    }
  }

  // Right vector in XZ for tangent (tx, tz) with up = (0,1,0): right = cross(tan, up) = (-tz, tx)
  const rx = -bestSeg.tz;
  const rz = bestSeg.tx;
  const lateralOffset = (x - bestCx) * rx + (z - bestCz) * rz;

  out.roadId = bestSeg.roadId;
  out.roadName = bestSeg.roadName;
  out.distanceMeters = bestSeg.meterStart + (bestSeg.meterEnd - bestSeg.meterStart) * bestU;
  out.lateralOffset = lateralOffset;
  out.roadHalfWidth = bestSeg.halfWidth;
  out.groundY = bestSeg.ay + (bestSeg.by - bestSeg.ay) * bestU;
  out.tx = bestSeg.tx;
  out.tz = bestSeg.tz;
  out.closestX = bestCx;
  out.closestZ = bestCz;
  out.distFromCenter = bestDist;
  return out;
}

export function createInitialFreeDriveState(startX = 0, startY = 0, startZ = 0, heading = 0): FreeDriveState {
  return {
    worldX: startX,
    worldY: startY,
    worldZ: startZ,
    heading,
    speed: 0,
    angularVelocity: 0,
    distanceMeters: 0,
    lateralOffset: 0,
    currentRoadId: 'main',
    currentRoadName: { ar: 'طريق حزيز الذكي', en: 'Hizyaz Smart Highway' },
    verticalOffset: 0,
    verticalVelocity: 0,
    nitro: 60,
    nitroActive: false,
    steeringAngle: 0,
    pitchAngle: 0,
    rollAngle: 0,
    pitchVel: 0,
    rollVel: 0,
    bounceOffset: 0,
    bounceVel: 0,
    isAirborne: false,
    cooldownBump: 0,
    gear: 1,
    rpmRatio: 0.14,
    shiftTimer: 0,
    weightTransfer: 0,
    driftAngle: 0,
    driftIntensity: 0,
    surfaceType: 'asphalt',
    isReversing: false,
  };
}

const _proj: RoadProjection = {
  roadId: 'main',
  roadName: { ar: 'طريق حزيز الذكي', en: 'Hizyaz Smart Highway' },
  distanceMeters: 0,
  lateralOffset: 0,
  roadHalfWidth: 11,
  groundY: 0,
  tx: 0,
  tz: -1,
  closestX: 0,
  closestZ: 0,
  distFromCenter: 0,
};

/**
 * True 360-degree Free-Driving 3D Physics Stepper over a branching Sanaa 2076 road network.
 * Supports free steering across intersections, reverse gear, controlled drifting, ramps, and elastic road walls.
 */
export function stepFreeDrivePhysics(
  state: FreeDriveState,
  input: InputState,
  spec: VehicleSpec,
  net: RoadNetworkIndex,
  jumpRamps: JumpRampSpec[],
  dtRaw: number,
  heritageStartMeter = 1960,
  isWetRoad = false,
): StepResult {
  const dt = clamp(dtRaw, 0.001, 0.05);
  let bouncedGuardrail = false;
  let landed = false;
  let launchedRamp = false;
  let upshifted = false;

  if (state.cooldownBump > 0) state.cooldownBump = Math.max(0, state.cooldownBump - dt);
  if (state.shiftTimer > 0) state.shiftTimer = Math.max(0, state.shiftTimer - dt);

  const prevMainDist = state.currentRoadId === 'main' ? state.distanceMeters : -1;

  // Project current position onto road network for surface & height
  projectToRoadNetwork(net, state.worldX, state.worldZ, _proj);
  const surfaceType: RoadSurfaceType =
    Math.abs(_proj.lateralOffset) > Math.max(2.5, _proj.roadHalfWidth - 2.8)
      ? 'shoulder'
      : _proj.roadId === 'main' && _proj.distanceMeters >= heritageStartMeter
        ? 'heritage_stone'
        : 'asphalt';
  state.surfaceType = surfaceType;

  const baseGrip = surfaceType === 'shoulder' ? 0.76 : surfaceType === 'heritage_stone' ? 0.92 : 1.0;
  const surfaceGrip = isWetRoad ? baseGrip * 0.78 : baseGrip;
  const surfaceDragBonus = surfaceType === 'shoulder' ? 2.2 : 0;

  // Nitro logic (forward only)
  const wantsNitro = input.nitro && state.nitro > 1 && !input.brake && state.speed >= -0.5;
  state.nitroActive = wantsNitro && (input.throttle || state.speed > 5);
  if (state.nitroActive) {
    state.nitro = clampNitro(state.nitro - spec.nitroDrainPerSec * dt, spec.maxNitro);
  } else {
    state.nitro = clampNitro(state.nitro + spec.nitroPassiveRegenPerSec * dt, spec.maxNitro);
  }

  // Transmission & RPM
  const maxForwardSpeed = state.nitroActive ? spec.nitroMaxSpeedMs : spec.maxSpeedMs;
  const maxReverseSpeed = 14.5; // ~52 km/h reverse
  const prevSpeed = state.speed;
  const absSpeed = Math.abs(state.speed);
  const speedRatio = clamp(absSpeed / Math.max(1, spec.maxSpeedMs), 0, 1.35);

  if (state.speed < -0.3) {
    state.isReversing = true;
    state.gear = 0;
    state.rpmRatio = clamp(0.18 + (absSpeed / maxReverseSpeed) * 0.72, 0.18, 0.92);
  } else {
    state.isReversing = false;
    if (spec.gearCount <= 1) {
      state.gear = 1;
      state.rpmRatio = clamp(0.12 + speedRatio * 0.85, 0.12, 1.0);
    } else {
      const scaled = clamp(speedRatio, 0, 1) * spec.gearCount;
      const targetGear = clamp(Math.floor(scaled) + 1, 1, spec.gearCount);
      if (targetGear > state.gear && state.speed > 6) {
        state.gear = targetGear;
        state.shiftTimer = 0.1;
        upshifted = true;
      } else if (targetGear < state.gear) {
        state.gear = targetGear;
      }
      const gearMin = ((state.gear - 1) / spec.gearCount) * spec.maxSpeedMs;
      const gearMax = (state.gear / spec.gearCount) * spec.maxSpeedMs;
      const inGearRatio = clamp((state.speed - gearMin) / Math.max(1, gearMax - gearMin), 0, 1);
      const baseRpm = 0.24 + inGearRatio * 0.72 + (state.nitroActive ? 0.06 : 0);
      state.rpmRatio = damp(state.rpmRatio, state.shiftTimer > 0 ? baseRpm * 0.78 : clamp(baseRpm, 0.14, 1), 12, dt);
    }
  }

  // Longitudinal acceleration, braking, and smooth Reverse engagement
  const torqueBand =
    spec.gearCount <= 1
      ? 1.0 - 0.18 * clamp(speedRatio, 0, 1)
      : 0.78 + 0.34 * Math.sin(clamp(state.rpmRatio, 0.1, 1) * Math.PI * 0.88);
  const shiftCut = state.shiftTimer > 0 ? 0.58 : 1.0;

  if (state.nitroActive) {
    state.speed += spec.nitroAccelerationMs2 * shiftCut * dt;
  } else if (input.throttle) {
    if (state.speed < 0) {
      // Braking out of reverse cleanly
      state.speed += spec.brakingMs2 * dt;
    } else {
      const accelRatio = 1 - Math.pow(clamp(state.speed / maxForwardSpeed, 0, 1), 1.65);
      state.speed += spec.accelerationMs2 * torqueBand * shiftCut * (0.36 + 0.64 * accelRatio) * dt;
      state.speed -= surfaceDragBonus * dt;
    }
  } else if (input.brake) {
    if (state.speed > 0.6) {
      state.speed -= spec.brakingMs2 * (0.85 + 0.15 * surfaceGrip) * dt;
      if (state.speed < 0) state.speed = 0;
    } else {
      // Engage smooth reverse gear
      state.speed -= 16.5 * dt;
    }
  } else {
    // Natural rolling/aero drag toward 0
    if (Math.abs(state.speed) < 0.25) {
      state.speed = 0;
    } else {
      const sign = Math.sign(state.speed);
      const decel = (Math.abs(state.speed) * spec.dragCoeff + 3.2 + surfaceDragBonus) * dt;
      state.speed = sign * Math.max(0, Math.abs(state.speed) - decel);
    }
  }
  state.speed = clamp(state.speed, -maxReverseSpeed, maxForwardSpeed);

  const longAccel = (state.speed - prevSpeed) / dt;
  state.weightTransfer = damp(state.weightTransfer, clamp(longAccel / 22, -1, 1), 8.5, dt);

  // Steering input (-1 left, +1 right)
  let steerInput = 0;
  if (typeof input.analogSteer === 'number' && Math.abs(input.analogSteer) > 0.04) {
    steerInput = clamp(input.analogSteer, -1, 1);
  } else {
    if (input.left) steerInput -= 1;
    if (input.right) steerInput += 1;
  }

  // Snappy 360-degree Ackermann Steering (instant turn-in bite + agile highway & roundabout handling)
  const effectiveAbsSpeed = Math.abs(state.speed);
  const lowSpeedCurve = clamp(effectiveAbsSpeed / 2.8, 0, 1);
  const highSpeedStability = 1.0 / (1.0 + effectiveAbsSpeed * 0.0085);
  const reverseSign = state.speed < -0.1 ? -1 : 1;
  const maxYawRate = (2.65 + (spec.steerRate - 6.8) * 0.14) * surfaceGrip * (state.isAirborne ? 0.35 : 1.0);
  // Left steer (-1) increases heading (+yaw CCW in Three.js Y-up), right steer (+1) decreases heading
  const targetYawRate = -steerInput * reverseSign * maxYawRate * lowSpeedCurve * highSpeedStability;
  state.angularVelocity = damp(state.angularVelocity, targetYawRate, 19.5, dt);
  state.heading += state.angularVelocity * dt;

  // Keep heading wrapped cleanly in [-PI, PI]
  if (state.heading > Math.PI) state.heading -= Math.PI * 2;
  if (state.heading < -Math.PI) state.heading += Math.PI * 2;

  // Drift intensity & visual slip angle
  const speedForDrift = clamp((effectiveAbsSpeed - 16) / 28, 0, 1);
  const brakeKick = input.brake && Math.abs(steerInput) > 0.25 && state.speed > 12 ? 0.42 : 0;
  const targetDrift = state.isAirborne
    ? 0
    : clamp(
        Math.abs(steerInput) * speedForDrift * (spec.driftFactor * 1.35 + brakeKick + (surfaceType === 'shoulder' ? 0.24 : 0)),
        0,
        1,
      );
  state.driftIntensity = damp(state.driftIntensity, targetDrift, 7.5, dt);
  state.driftAngle = damp(state.driftAngle, -steerInput * state.driftIntensity * 0.24, 8.0, dt);

  if (state.driftIntensity > 0.35 && !state.isAirborne && state.speed > 8) {
    state.speed = Math.max(0, state.speed - state.driftIntensity * 2.0 * dt);
  }

  // Advance world position along heading vector (heading = 0 -> forward is -Z: (-sin(h), -cos(h)))
  const fwdX = -Math.sin(state.heading);
  const fwdZ = -Math.cos(state.heading);
  state.worldX += fwdX * state.speed * dt;
  state.worldZ += fwdZ * state.speed * dt;

  // Re-project onto road network & enforce smooth elastic containment outside road edges
  projectToRoadNetwork(net, state.worldX, state.worldZ, _proj);
  const safeEdge = Math.max(3.2, _proj.roadHalfWidth - 1.55);

  if (_proj.distFromCenter > safeEdge) {
    const outX = state.worldX - _proj.closestX;
    const outZ = state.worldZ - _proj.closestZ;
    const invD = 1 / Math.max(0.001, _proj.distFromCenter);
    const nx = outX * invD;
    const nz = outZ * invD;

    // Push cleanly back inside road edge
    state.worldX = _proj.closestX + nx * safeEdge;
    state.worldZ = _proj.closestZ + nz * safeEdge;

    // Gently deflect heading along road tangent if hitting guardrail at speed
    const impactSpeed = (fwdX * nx + fwdZ * nz) * state.speed;
    if (impactSpeed > 4.5) {
      bouncedGuardrail = true;
      state.speed *= 0.88;
    }
    // Re-project after clamping
    projectToRoadNetwork(net, state.worldX, state.worldZ, _proj);
  }

  // Prevent driving behind Meter 0 start gate apron
  if (_proj.roadId === 'main' && _proj.distanceMeters < 1.5 && state.worldZ > 8) {
    state.worldZ = 8;
    if (state.speed < 0) state.speed = 0;
  }

  state.currentRoadId = _proj.roadId;
  state.currentRoadName = _proj.roadName;
  state.distanceMeters = _proj.distanceMeters;
  state.lateralOffset = _proj.lateralOffset;
  state.worldY = _proj.groundY;

  // Jump ramps (active on main road)
  if (_proj.roadId === 'main') {
    for (const ramp of jumpRamps) {
      const start = ramp.meter;
      const end = ramp.meter + ramp.length;
      const inLatBand = Math.abs(state.lateralOffset - ramp.laneOffset) < ramp.width * 0.58;
      const onRampNow = inLatBand && state.distanceMeters >= start && state.distanceMeters <= end;
      const crossedLip =
        inLatBand && prevMainDist >= 0 && prevMainDist < end && state.distanceMeters >= end - 1.5;

      if (onRampNow && !crossedLip) {
        const t = (state.distanceMeters - start) / ramp.length;
        const rampY = t * ramp.height;
        if (state.verticalOffset < rampY) {
          state.verticalOffset = rampY;
          state.pitchAngle = damp(state.pitchAngle, 0.24, 10, dt);
        }
      } else if (crossedLip && !state.isAirborne && state.speed > 8) {
        if (state.verticalOffset < ramp.height * 0.8) {
          state.verticalOffset = ramp.height;
        }
        state.isAirborne = true;
        state.verticalVelocity = Math.max(8.5, state.speed * 0.22);
        launchedRamp = true;
      }
    }
  }

  // Gravity & landing
  if (state.isAirborne || state.verticalOffset > 0.01) {
    const onRamp =
      _proj.roadId === 'main' &&
      jumpRamps.some(
        (r) =>
          state.distanceMeters >= r.meter &&
          state.distanceMeters <= r.meter + r.length &&
          Math.abs(state.lateralOffset - r.laneOffset) < r.width * 0.58,
      );
    if (!onRamp) {
      state.isAirborne = true;
      state.verticalVelocity -= 24.5 * dt;
      state.verticalOffset += state.verticalVelocity * dt;
      if (state.verticalOffset <= 0) {
        state.verticalOffset = 0;
        if (state.verticalVelocity < -4) {
          landed = true;
          state.bounceVel = clamp(state.verticalVelocity * 0.22, -2.4, -0.4);
          state.pitchVel -= 0.45;
        }
        state.verticalVelocity = 0;
        state.isAirborne = false;
      }
    }
  }

  // Responsive visual suspension (front wheel steer, body roll, pitch, chassis bounce)
  state.steeringAngle = damp(state.steeringAngle, -steerInput * 0.44, 12, dt);

  const targetRoll = -steerInput * clamp(effectiveAbsSpeed / 24, 0, 1) * 0.115 * (1 + state.driftIntensity * 0.25);
  const rollSpring = (targetRoll - state.rollAngle) * 58 - state.rollVel * 9.5;
  state.rollVel += rollSpring * dt;
  state.rollAngle = clamp(state.rollAngle + state.rollVel * dt, -0.18, 0.18);

  const targetPitch = state.isAirborne
    ? clamp(state.verticalVelocity * 0.025, -0.22, 0.28)
    : state.nitroActive
      ? 0.072
      : input.brake && state.speed > 2
        ? -0.082
        : state.weightTransfer * 0.048;
  const pitchSpring = (targetPitch - state.pitchAngle) * 52 - state.pitchVel * 9.0;
  state.pitchVel += pitchSpring * dt;
  state.pitchAngle = clamp(state.pitchAngle + state.pitchVel * dt, -0.24, 0.28);

  const surfaceRipple =
    !state.isAirborne && effectiveAbsSpeed > 6
      ? surfaceType === 'shoulder'
        ? Math.sin(state.distanceMeters * 2.1) * 0.032
        : surfaceType === 'heritage_stone'
          ? Math.sin(state.distanceMeters * 3.4) * 0.015
          : 0
      : 0;
  const targetBounce = (bouncedGuardrail ? -0.06 : 0) + surfaceRipple;
  const bounceSpring = (targetBounce - state.bounceOffset) * 84 - state.bounceVel * 11.0;
  state.bounceVel += bounceSpring * dt;
  state.bounceOffset = clamp(state.bounceOffset + state.bounceVel * dt, -0.22, 0.14);

  return { bouncedGuardrail, landed, launchedRamp, upshifted, surfaceType };
}
