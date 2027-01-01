import { JumpRampSpec, LandmarkNode, RoadSurfaceType, RunSummary, VehicleSpec } from '../types/game';

export interface VehicleDynamicState {
  distanceMeters: number;
  lateralOffset: number;
  forwardSpeed: number;
  lateralSpeed: number;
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
  // Sim-Cade realism state
  gear: number;
  rpmRatio: number; // [0..1]
  shiftTimer: number;
  weightTransfer: number; // [-1 braking front-load .. +1 accel rear-load]
  driftAngle: number; // visual yaw slip angle (radians)
  driftIntensity: number; // [0..1] tire slip intensity
  surfaceType: RoadSurfaceType;
}

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  nitro: boolean;
  /** Handbrake / Drift initiation button (Shift/B or touch Drift pad) */
  handbrake?: boolean;
  /** Analog steering override from gyroscope or touch drag in [-1, 1] */
  analogSteer?: number;
}

export function createInitialVehicleState(): VehicleDynamicState {
  return {
    distanceMeters: 0,
    lateralOffset: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    verticalOffset: 0,
    verticalVelocity: 0,
    nitro: 60, // Give player a welcoming initial boost charge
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
  };
}

export interface StepResult {
  bouncedGuardrail: boolean;
  landed: boolean;
  launchedRamp: boolean;
  upshifted: boolean;
  surfaceType: RoadSurfaceType;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function clampNitro(value: number, maxNitro = 100): number {
  return clamp(value, 0, Math.min(100, maxNitro));
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Determine road surface beneath the tires (dusty shoulders, heritage stone in Old Sanaa, or solar asphalt).
 */
export function resolveRoadSurface(
  distanceMeters: number,
  lateralOffset: number,
  roadHalfWidth: number,
  heritageStartMeter = 1960,
): RoadSurfaceType {
  if (Math.abs(lateralOffset) > Math.max(2.5, roadHalfWidth - 3.0)) {
    return 'shoulder';
  }
  if (distanceMeters >= heritageStartMeter) {
    return 'heritage_stone';
  }
  return 'asphalt';
}

/**
 * Pure deterministic Sim-Cade vehicle physics update along spline-parameterized road distance:
 * - Multi-speed transmission (or single-speed EV) with torque curve & shift dip
 * - Longitudinal weight transfer under acceleration/braking
 * - Lateral tire slip / grip curve producing controlled drift angles & counter-steer stability
 * - Road surface friction (solar asphalt vs dusty shoulder vs Old Sanaa heritage stone)
 */
export function stepVehiclePhysics(
  state: VehicleDynamicState,
  input: InputState,
  spec: VehicleSpec,
  roadHalfWidth: number,
  jumpRamps: JumpRampSpec[],
  dtRaw: number,
  heritageStartMeter = 1960,
): StepResult {
  const dt = clamp(dtRaw, 0.001, 0.05);
  let bouncedGuardrail = false;
  let landed = false;
  let launchedRamp = false;
  let upshifted = false;

  if (state.cooldownBump > 0) {
    state.cooldownBump = Math.max(0, state.cooldownBump - dt);
  }
  if (state.shiftTimer > 0) {
    state.shiftTimer = Math.max(0, state.shiftTimer - dt);
  }

  // Detect surface under tires
  const surfaceType = resolveRoadSurface(
    state.distanceMeters,
    state.lateralOffset,
    roadHalfWidth,
    heritageStartMeter,
  );
  state.surfaceType = surfaceType;
  const surfaceGrip =
    surfaceType === 'shoulder' ? 0.72 : surfaceType === 'heritage_stone' ? 0.91 : 1.0;
  const surfaceDragBonus = surfaceType === 'shoulder' ? 2.6 : 0;

  // Nitro logic
  const wantsNitro = input.nitro && state.nitro > 1 && !input.brake;
  state.nitroActive = wantsNitro && (input.throttle || state.forwardSpeed > 6);
  if (state.nitroActive) {
    state.nitro = clampNitro(state.nitro - spec.nitroDrainPerSec * dt, spec.maxNitro);
  } else {
    state.nitro = clampNitro(state.nitro + spec.nitroPassiveRegenPerSec * dt, spec.maxNitro);
  }

  // Longitudinal acceleration with gear-band torque curve & brief shift cut
  const maxSpeed = state.nitroActive ? spec.nitroMaxSpeedMs : spec.maxSpeedMs;
  const prevSpeed = state.forwardSpeed;
  const speedRatio = clamp(state.forwardSpeed / Math.max(1, spec.maxSpeedMs), 0, 1.35);

  if (spec.gearCount <= 1) {
    // Direct single-speed EV drive
    state.gear = 1;
    state.rpmRatio = clamp(0.12 + speedRatio * 0.85, 0.12, 1.0);
  } else {
    const scaled = clamp(speedRatio, 0, 1) * spec.gearCount;
    const targetGear = clamp(Math.floor(scaled) + 1, 1, spec.gearCount);
    if (targetGear > state.gear && state.forwardSpeed > 6) {
      state.gear = targetGear;
      state.shiftTimer = 0.11; // crisp DCT upshift dip
      upshifted = true;
    } else if (targetGear < state.gear) {
      state.gear = targetGear;
    }
    const gearMin = ((state.gear - 1) / spec.gearCount) * spec.maxSpeedMs;
    const gearMax = (state.gear / spec.gearCount) * spec.maxSpeedMs;
    const inGearRatio = clamp((state.forwardSpeed - gearMin) / Math.max(1, gearMax - gearMin), 0, 1);
    const baseRpm = 0.24 + inGearRatio * 0.72 + (state.nitroActive ? 0.06 : 0);
    state.rpmRatio = damp(state.rpmRatio, state.shiftTimer > 0 ? baseRpm * 0.78 : clamp(baseRpm, 0.14, 1), 12, dt);
  }

  // Torque curve peaks in mid-high RPM band (or instant for EV)
  const torqueBand =
    spec.gearCount <= 1
      ? 1.0 - 0.18 * clamp(speedRatio, 0, 1)
      : 0.78 + 0.34 * Math.sin(clamp(state.rpmRatio, 0.1, 1) * Math.PI * 0.88);
  const shiftCut = state.shiftTimer > 0 ? 0.55 : 1.0;

  if (state.nitroActive) {
    state.forwardSpeed += spec.nitroAccelerationMs2 * shiftCut * dt;
  } else if (input.throttle) {
    const accelRatio = 1 - Math.pow(clamp(state.forwardSpeed / maxSpeed, 0, 1), 1.65);
    state.forwardSpeed += spec.accelerationMs2 * torqueBand * shiftCut * (0.34 + 0.66 * accelRatio) * dt;
    state.forwardSpeed -= surfaceDragBonus * dt;
  } else if (input.brake) {
    state.forwardSpeed -= spec.brakingMs2 * (0.85 + 0.15 * surfaceGrip) * dt;
  } else {
    // Natural rolling/aero drag
    state.forwardSpeed -= (state.forwardSpeed * spec.dragCoeff + 3.5 + surfaceDragBonus) * dt;
  }

  state.forwardSpeed = clamp(state.forwardSpeed, 0, maxSpeed);

  // Longitudinal weight transfer [-1 braking front-load .. +1 accel rear-load]
  const longAccel = (state.forwardSpeed - prevSpeed) / dt;
  const targetWeight = clamp(longAccel / 22, -1, 1);
  state.weightTransfer = damp(state.weightTransfer, targetWeight, 8.5, dt);

  // Advance distance along road
  const prevDist = state.distanceMeters;
  state.distanceMeters += state.forwardSpeed * dt;

  // Steering input (combine keyboard/touch digital + optional analog gyro)
  let steerInput = 0;
  if (typeof input.analogSteer === 'number' && Math.abs(input.analogSteer) > 0.04) {
    steerInput = clamp(input.analogSteer, -1, 1);
  } else {
    if (input.left) steerInput -= 1;
    if (input.right) steerInput += 1;
  }

  // Speed-sensitive steering response with weight-transfer turn-in bite & surface grip
  const speedFactor = clamp(state.forwardSpeed / 18, 0.25, 1.0);
  const frontGripBoost = 1 + clamp(-state.weightTransfer, 0, 1) * 0.14;
  const effectiveGrip = clamp(spec.gripCoeff * surfaceGrip * frontGripBoost, 0.55, 1.15);
  const targetLatSpeed = steerInput * spec.lateralMaxSpeed * speedFactor * effectiveGrip;
  const effectiveSteerRate = spec.steerRate * (state.isAirborne ? 0.35 : effectiveGrip);
  state.lateralSpeed = damp(state.lateralSpeed, targetLatSpeed, effectiveSteerRate, dt);
  state.lateralOffset += state.lateralSpeed * dt;

  // Subtle lateral drag on dusty shoulders / hard drifts
  const latSlipMag = Math.abs(state.lateralSpeed) / Math.max(1, spec.lateralMaxSpeed);
  const speedForDrift = clamp((state.forwardSpeed - 18) / 28, 0, 1);
  const brakeKick = input.brake && Math.abs(steerInput) > 0.25 ? 0.38 : 0;
  const shoulderKick = surfaceType === 'shoulder' ? 0.25 : 0;
  const targetDrift = state.isAirborne
    ? 0
    : clamp(
        latSlipMag * speedForDrift * (spec.driftFactor * 1.45 + brakeKick + shoulderKick) -
          (1 - effectiveGrip) * 0.12,
        0,
        1,
      );
  state.driftIntensity = damp(state.driftIntensity, targetDrift, 7.5, dt);
  const targetYaw = -steerInput * state.driftIntensity * 0.22;
  state.driftAngle = damp(state.driftAngle, targetYaw, 8.0, dt);

  if (state.driftIntensity > 0.35 && !state.isAirborne) {
    state.forwardSpeed = Math.max(0, state.forwardSpeed - state.driftIntensity * 2.2 * dt);
  }

  // Soft-bounce guardrails so the player never falls off the road
  const safeEdge = Math.max(3, roadHalfWidth - 1.65);
  if (state.lateralOffset < -safeEdge) {
    state.lateralOffset = -safeEdge;
    if (state.lateralSpeed < -3.5) {
      bouncedGuardrail = true;
      state.forwardSpeed *= 0.92;
    }
    state.lateralSpeed = Math.abs(state.lateralSpeed) * 0.45;
  } else if (state.lateralOffset > safeEdge) {
    state.lateralOffset = safeEdge;
    if (state.lateralSpeed > 3.5) {
      bouncedGuardrail = true;
      state.forwardSpeed *= 0.92;
    }
    state.lateralSpeed = -Math.abs(state.lateralSpeed) * 0.45;
  }

  // Jump ramp detection (e.g. Al-Misbahi optional Nitro Jump Ramp)
  for (const ramp of jumpRamps) {
    const start = ramp.meter;
    const end = ramp.meter + ramp.length;
    const inLatBand = Math.abs(state.lateralOffset - ramp.laneOffset) < ramp.width * 0.56;
    const onRampNow = inLatBand && state.distanceMeters >= start && state.distanceMeters <= end;
    const crossedLip = inLatBand && prevDist < end && state.distanceMeters >= end - 1.5;

    if (onRampNow && !crossedLip) {
      const t = (state.distanceMeters - start) / ramp.length;
      const rampY = t * ramp.height;
      if (state.verticalOffset < rampY) {
        state.verticalOffset = rampY;
        state.pitchAngle = damp(state.pitchAngle, 0.24, 10, dt);
      }
    } else if (crossedLip && !state.isAirborne) {
      if (state.verticalOffset < ramp.height * 0.8) {
        state.verticalOffset = ramp.height;
      }
      state.isAirborne = true;
      state.verticalVelocity = Math.max(8.5, state.forwardSpeed * 0.22);
      launchedRamp = true;
    }
  }

  // Gravity & landing
  if (state.isAirborne || state.verticalOffset > 0.01) {
    const onRamp = jumpRamps.some(
      (r) =>
        state.distanceMeters >= r.meter &&
        state.distanceMeters <= r.meter + r.length &&
        Math.abs(state.lateralOffset - r.laneOffset) < r.width * 0.56,
    );
    if (!onRamp) {
      state.isAirborne = true;
      state.verticalVelocity -= 24.5 * dt; // snappy arcade gravity
      state.verticalOffset += state.verticalVelocity * dt;
      if (state.verticalOffset <= 0) {
        state.verticalOffset = 0;
        if (state.verticalVelocity < -4) {
          landed = true;
          // Compress suspension smoothly on landing rebound
          state.bounceVel = clamp(state.verticalVelocity * 0.22, -2.4, -0.4);
          state.pitchVel -= 0.45;
        }
        state.verticalVelocity = 0;
        state.isAirborne = false;
      }
    }
  }

  // Responsive spring-damper visual suspension physics
  const targetSteerAngle = -steerInput * 0.42;
  state.steeringAngle = damp(state.steeringAngle, targetSteerAngle, 12, dt);

  // Body roll driven by turn-in steering load + actual lateral speed & drift intensity
  const latRatio = state.lateralSpeed / Math.max(1, spec.lateralMaxSpeed);
  const targetRoll = -(0.55 * latRatio + 0.45 * steerInput * speedFactor) * 0.108 * (1 + state.driftIntensity * 0.25);
  const rollSpring = (targetRoll - state.rollAngle) * 58 - state.rollVel * 9.5;
  state.rollVel += rollSpring * dt;
  state.rollAngle = clamp(state.rollAngle + state.rollVel * dt, -0.18, 0.18);

  // Rear squat/pitch-up under hard accel or Nitro, nose-dive under braking (driven by weightTransfer)
  const targetPitch = state.isAirborne
    ? clamp(state.verticalVelocity * 0.025, -0.22, 0.28)
    : state.nitroActive
      ? 0.072
      : input.brake && state.forwardSpeed > 2
        ? -0.082
        : state.weightTransfer * 0.048;
  const pitchSpring = (targetPitch - state.pitchAngle) * 52 - state.pitchVel * 9.0;
  state.pitchVel += pitchSpring * dt;
  state.pitchAngle = clamp(state.pitchAngle + state.pitchVel * dt, -0.24, 0.28);

  // Vertical spring-damper chassis bounce (subtle road surface ripple + landing compression)
  const surfaceRipple =
    !state.isAirborne && state.forwardSpeed > 6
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

/**
 * Returns newly triggered landmarks that the player has reached/passed.
 */
export function detectLandmarks(
  distanceMeters: number,
  landmarks: LandmarkNode[],
  alreadyTriggered: Set<string>,
): LandmarkNode[] {
  const triggered: LandmarkNode[] = [];
  for (const lm of landmarks) {
    if (alreadyTriggered.has(lm.id)) continue;
    // Trigger immediately for meter 0 once rolling, or when within range
    if (distanceMeters >= Math.max(0, lm.meter - 24)) {
      triggered.push(lm);
    }
  }
  return triggered;
}

/**
 * Compute smooth sunset -> neon twilight blend factor [0, 1] along corridor.
 */
export function getLightingProgress(distanceMeters: number, totalMeters: number): number {
  if (totalMeters <= 0) return 0;
  const raw = clamp(distanceMeters / totalMeters, 0, 1);
  // Smoothstep for natural atmospheric transition
  return raw * raw * (3 - 2 * raw);
}

/**
 * Convert speed in m/s to rounded integer KM/H.
 */
export function speedMsToKmh(speedMs: number): number {
  return Math.max(0, Math.round(speedMs * 3.6));
}

/**
 * Evaluate run medal rank based on completion time, par time, and bumps.
 */
export function calculateRunRank(
  completionTimeSeconds: number,
  targetTimeSeconds: number,
  collisions: number,
  discoveredCount: number,
  totalLandmarks: number,
): 'S' | 'A' | 'B' | 'C' {
  const allFound = discoveredCount >= totalLandmarks;
  if (completionTimeSeconds <= targetTimeSeconds * 0.92 && collisions <= 2 && allFound) {
    return 'S';
  }
  if (completionTimeSeconds <= targetTimeSeconds * 1.15 && collisions <= 5) {
    return 'A';
  }
  if (completionTimeSeconds <= targetTimeSeconds * 1.45) {
    return 'B';
  }
  return 'C';
}

export function buildRunSummary(params: {
  cityId: string;
  vehicleId: string;
  completionTimeSeconds: number;
  previousBestTime: number | null;
  targetTimeSeconds: number;
  topSpeedKmh: number;
  orbsCollected: number;
  nearMissCount?: number;
  collisions: number;
  discoveredLandmarks: string[];
  totalLandmarks: number;
}): RunSummary {
  const isNewRecord =
    params.previousBestTime === null || params.completionTimeSeconds < params.previousBestTime;
  const bestTimeSeconds = isNewRecord
    ? params.completionTimeSeconds
    : params.previousBestTime ?? params.completionTimeSeconds;

  const rank = calculateRunRank(
    params.completionTimeSeconds,
    params.targetTimeSeconds,
    params.collisions,
    params.discoveredLandmarks.length,
    params.totalLandmarks,
  );

  return {
    cityId: params.cityId,
    vehicleId: params.vehicleId,
    completionTimeSeconds: params.completionTimeSeconds,
    bestTimeSeconds,
    isNewRecord,
    topSpeedKmh: Math.round(params.topSpeedKmh),
    orbsCollected: params.orbsCollected,
    nearMissCount: params.nearMissCount ?? 0,
    collisions: params.collisions,
    discoveredLandmarks: [...params.discoveredLandmarks],
    totalLandmarks: params.totalLandmarks,
    rank,
  };
}

export function formatRaceTime(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
