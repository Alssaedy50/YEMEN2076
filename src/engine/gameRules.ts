import { JumpRampSpec, LandmarkNode, RunSummary, VehicleSpec } from '../types/game';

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
}

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  nitro: boolean;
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
  };
}

export interface StepResult {
  bouncedGuardrail: boolean;
  landed: boolean;
  launchedRamp: boolean;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Pure deterministic vehicle physics update along spline-parameterized road distance.
 */
export function stepVehiclePhysics(
  state: VehicleDynamicState,
  input: InputState,
  spec: VehicleSpec,
  roadHalfWidth: number,
  jumpRamps: JumpRampSpec[],
  dtRaw: number,
): StepResult {
  const dt = clamp(dtRaw, 0.001, 0.05);
  let bouncedGuardrail = false;
  let landed = false;
  let launchedRamp = false;

  if (state.cooldownBump > 0) {
    state.cooldownBump = Math.max(0, state.cooldownBump - dt);
  }

  // Nitro logic
  const wantsNitro = input.nitro && state.nitro > 1 && !input.brake;
  state.nitroActive = wantsNitro && (input.throttle || state.forwardSpeed > 6);
  if (state.nitroActive) {
    state.nitro = Math.max(0, state.nitro - spec.nitroDrainPerSec * dt);
  } else {
    state.nitro = Math.min(spec.maxNitro, state.nitro + spec.nitroPassiveRegenPerSec * dt);
  }

  // Longitudinal acceleration
  const maxSpeed = state.nitroActive ? spec.nitroMaxSpeedMs : spec.maxSpeedMs;
  if (state.nitroActive) {
    state.forwardSpeed += spec.nitroAccelerationMs2 * dt;
  } else if (input.throttle) {
    const accelRatio = 1 - Math.pow(clamp(state.forwardSpeed / maxSpeed, 0, 1), 1.6);
    state.forwardSpeed += spec.accelerationMs2 * (0.35 + 0.65 * accelRatio) * dt;
  } else if (input.brake) {
    state.forwardSpeed -= spec.brakingMs2 * dt;
  } else {
    // Natural rolling/aero drag
    state.forwardSpeed -= (state.forwardSpeed * spec.dragCoeff + 3.5) * dt;
  }

  state.forwardSpeed = clamp(state.forwardSpeed, 0, maxSpeed);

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

  // Speed-sensitive steering response so low speed isn't twitchy and high speed stays nimble
  const speedFactor = clamp(state.forwardSpeed / 18, 0.25, 1.0);
  const targetLatSpeed = steerInput * spec.lateralMaxSpeed * speedFactor;
  state.lateralSpeed = damp(state.lateralSpeed, targetLatSpeed, spec.steerRate, dt);
  state.lateralOffset += state.lateralSpeed * dt;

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

  // Body roll into curves driven by lateral acceleration & steering input
  const targetRoll = -steerInput * 0.088 * speedFactor;
  const rollSpring = (targetRoll - state.rollAngle) * 58 - state.rollVel * 9.5;
  state.rollVel += rollSpring * dt;
  state.rollAngle = clamp(state.rollAngle + state.rollVel * dt, -0.16, 0.16);

  // Rear squat/pitch-up under hard accel or Nitro, nose-dive under braking
  const isHardAccel = input.throttle && state.forwardSpeed < maxSpeed * 0.92;
  const targetPitch = state.isAirborne
    ? clamp(state.verticalVelocity * 0.025, -0.22, 0.28)
    : state.nitroActive
      ? 0.068
      : input.brake && state.forwardSpeed > 2
        ? -0.072
        : isHardAccel
          ? 0.032
          : 0;
  const pitchSpring = (targetPitch - state.pitchAngle) * 52 - state.pitchVel * 9.0;
  state.pitchVel += pitchSpring * dt;
  state.pitchAngle = clamp(state.pitchAngle + state.pitchVel * dt, -0.24, 0.28);

  // Vertical spring-damper chassis bounce (subtle road ripple + landing compression)
  const targetBounce = bouncedGuardrail ? -0.06 : 0;
  const bounceSpring = (targetBounce - state.bounceOffset) * 84 - state.bounceVel * 11.0;
  state.bounceVel += bounceSpring * dt;
  state.bounceOffset = clamp(state.bounceOffset + state.bounceVel * dt, -0.22, 0.14);

  return { bouncedGuardrail, landed, launchedRamp };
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
  completionTimeSeconds: number;
  previousBestTime: number | null;
  targetTimeSeconds: number;
  topSpeedKmh: number;
  orbsCollected: number;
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
    completionTimeSeconds: params.completionTimeSeconds,
    bestTimeSeconds,
    isNewRecord,
    topSpeedKmh: Math.round(params.topSpeedKmh),
    orbsCollected: params.orbsCollected,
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
