import * as THREE from 'three';
import { JumpRampSpec, LocalizedText, RoadSurfaceType, VehicleSpec } from '../types/game';
import { clamp, clampNitro, damp, InputState, StepResult } from './gameRules';

export interface JunctionDisc {
  x: number;
  y: number;
  z: number;
  radius: number;
}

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
  insideUnion: boolean;
}

export interface RoadNetworkIndex {
  segments: RoadSegmentSample[];
  mainLength: number;
  junctions: JunctionDisc[];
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
  /** World-space 2D velocity vector (m/s) enabling true lateral slip & inertia drifting */
  velX: number;
  velZ: number;
  /** Signed forward speed along chassis heading (m/s) */
  speed: number;
  /** Lateral tire velocity along chassis right axis (m/s) */
  lateralSpeed: number;
  /** Tire slip angle between heading and velocity vector (radians) */
  slipAngle: number;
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
  isHandbraking: boolean;
}

const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();

/**
 * Resolve realistic Sanaa 2076 district/street name along the GPS-projected Taiz Street spine.
 */
function getMainSpineStreetName(meter: number): LocalizedText {
  if (meter < 200) {
    return { ar: 'شارع تعز الجنوبي · خط حزيز', en: 'South Taiz St · Hizyaz' };
  }
  if (meter < 520) {
    return { ar: 'جولة دار سلم · مفرق السبعين وتعز', en: 'Dar Salm · Taiz & Al-Sabeen Split' };
  }
  if (meter < 1580) {
    return { ar: 'شارع تعز الأوسط · الشميلة وسقطرى', en: 'Central Taiz St · Al-Shamayla' };
  }
  if (meter < 2260) {
    return { ar: 'شارع تعز · جولة خولان والصافية', en: 'North Taiz St · Khawlan & Al-Safiyah' };
  }
  return { ar: 'ساحة باب اليمن · صنعاء القديمة', en: 'Bab Al-Yemen · Old Sanaa' };
}

function getBranchStreetName(roadId: string, normT: number, fallback: LocalizedText): LocalizedText {
  if (roadId === 'sabeen-misbahi-zubairi') {
    if (normT < 0.22) {
      return { ar: 'شارع الخمسين · التفرع الغربي', en: 'Al-Khamseen West Link' };
    }
    if (normT < 0.36) {
      return { ar: 'حي الأصبحي · السبعين الجنوبي', en: 'Al-Asbahi · South Al-Sabeen' };
    }
    if (normT < 0.57) {
      return { ar: 'ميدان السبعين · جامع الصالح', en: 'Al-Sabeen · Al-Saleh Mosque' };
    }
    if (normT < 0.72) {
      return { ar: 'جولة المصباحي · تقاطع حدة', en: 'Al-Misbahi Roundabout' };
    }
    if (normT < 0.85) {
      return { ar: 'جولة الرويشان · تقاطع الزبيري', en: 'Al-Ruwaishan Roundabout' };
    }
    return { ar: 'شارع الزبيري شرقاً ← باب اليمن', en: 'Al-Zubairi St East → Bab Al-Yemen' };
  }
  if (roadId === 'hadda-west-2076') {
    if (normT < 0.3) return { ar: 'مفرق دار الرئاسة · حدة الجنوبي', en: 'Presidential Plaza · South Hadda' };
    return { ar: 'شارع وجولة حدة 2076', en: 'Hadda Boulevard 2076' };
  }
  return fallback;
}

/**
 * Build a fast spatial segment + junction plaza index covering Main Spine + Branches.
 */
export function buildRoadNetworkIndex(
  mainCurve: THREE.CatmullRomCurve3,
  roadWidthAt: (meter: number) => number,
  branches: BranchCurveInput[],
  junctions: JunctionDisc[] = [],
): RoadNetworkIndex {
  const segments: RoadSegmentSample[] = [];
  const mainLength = mainCurve.getLength();
  const mainSteps = 280;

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
    const brSteps = 120;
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

  return { segments, mainLength, junctions };
}

/**
 * Project a 3D world position (x, z) onto the union of roads & circular junction plazas.
 * Returns insideUnion=true whenever inside ANY road corridor OR ANY roundabout apron,
 * eliminating invisible snagging at multi-road intersections like Dar Salm & Al-Ruwaishan!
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
  let insideAnySegment = false;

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
    const safeHalf = Math.max(3.2, s.halfWidth - 1.55);
    if (d <= safeHalf) {
      insideAnySegment = true;
    }
    const overflow = Math.max(0, d - safeHalf);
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

  // Check circular roundabout & junction plaza aprons (smooth free-drive across split/rejoin mouths)
  let insideJunction = false;
  for (let j = 0; j < net.junctions.length; j++) {
    const jz = net.junctions[j];
    const dj = Math.hypot(x - jz.x, z - jz.z);
    if (dj <= Math.max(6, jz.radius - 1.4)) {
      insideJunction = true;
      break;
    }
  }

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
  out.insideUnion = insideAnySegment || insideJunction;
  return out;
}

export function createInitialFreeDriveState(
  startX = 0,
  startY = 0,
  startZ = 0,
  heading = 0,
): FreeDriveState {
  return {
    worldX: startX,
    worldY: startY,
    worldZ: startZ,
    heading,
    velX: 0,
    velZ: 0,
    speed: 0,
    lateralSpeed: 0,
    slipAngle: 0,
    angularVelocity: 0,
    distanceMeters: 0,
    lateralOffset: 0,
    currentRoadId: 'main',
    currentRoadName: { ar: 'شارع تعز الجنوبي · خط حزيز', en: 'South Taiz St · Hizyaz' },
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
    isHandbraking: false,
  };
}

const _proj: RoadProjection = {
  roadId: 'main',
  roadName: { ar: 'شارع تعز الجنوبي · خط حزيز', en: 'South Taiz St · Hizyaz' },
  distanceMeters: 0,
  lateralOffset: 0,
  roadHalfWidth: 11,
  groundY: 0,
  tx: 0,
  tz: -1,
  closestX: 0,
  closestZ: 0,
  distFromCenter: 0,
  insideUnion: true,
};

/**
 * 360-degree Sim-Cade 2D Velocity-Vector + Tire Slip-Angle Physics Stepper:
 * - True world-space momentum (velX, velZ) decomposed into forward & lateral tire axes
 * - Pacejka-inspired lateral friction with dry/wet/stone/shoulder grip coefficients
 * - Handbrake / Drift button breaks rear grip smoothly with counter-steer stability assist
 * - Seamless union containment across multi-corridor intersections & roundabout aprons
 */
export function stepFreeDrivePhysics(
  state: FreeDriveState,
  input: InputState,
  spec: VehicleSpec,
  net: RoadNetworkIndex,
  jumpRamps: JumpRampSpec[],
  dtRaw: number,
  heritageStartMeter = 2320,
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

  // Project onto road network for surface & height
  projectToRoadNetwork(net, state.worldX, state.worldZ, _proj);
  const surfaceType: RoadSurfaceType =
    !_proj.insideUnion || Math.abs(_proj.lateralOffset) > Math.max(2.6, _proj.roadHalfWidth - 2.9)
      ? 'shoulder'
      : _proj.roadId === 'main' && _proj.distanceMeters >= heritageStartMeter
        ? 'heritage_stone'
        : 'asphalt';
  state.surfaceType = surfaceType;

  const baseGrip = surfaceType === 'shoulder' ? 0.74 : surfaceType === 'heritage_stone' ? 0.92 : 1.0;
  const surfaceGrip = isWetRoad ? baseGrip * 0.78 : baseGrip;
  const surfaceDragBonus = surfaceType === 'shoulder' ? 2.4 : 0;
  const handbrake = Boolean(input.handbrake) && !state.isAirborne;
  state.isHandbraking = handbrake;

  // Current heading basis (heading = 0 -> North (-Z): fwd = (-sin(h), -cos(h)), right = (cos(h), -sin(h)))
  let fwdX = -Math.sin(state.heading);
  let fwdZ = -Math.cos(state.heading);
  let rightX = Math.cos(state.heading);
  let rightZ = -Math.sin(state.heading);

  // Sync velocity vector if caller mutated state.speed directly (e.g. collision damping or tests)
  let vFwd = state.velX * fwdX + state.velZ * fwdZ;
  let vLat = state.velX * rightX + state.velZ * rightZ;
  if (Math.abs(state.speed - vFwd) > 0.35 && state.velX === 0 && state.velZ === 0) {
    vFwd = state.speed;
  } else if (Math.abs(state.speed - vFwd) > 1.2) {
    // Preserve lateral velocity while honoring external longitudinal speed adjustment
    vFwd = state.speed;
  }

  // Nitro logic (forward only, cancelled while braking or handbraking)
  const wantsNitro = input.nitro && state.nitro > 1 && !input.brake && !handbrake && vFwd >= -0.5;
  state.nitroActive = wantsNitro && (input.throttle || vFwd > 5);
  if (state.nitroActive) {
    state.nitro = clampNitro(state.nitro - spec.nitroDrainPerSec * dt, spec.maxNitro);
  } else {
    state.nitro = clampNitro(state.nitro + spec.nitroPassiveRegenPerSec * dt, spec.maxNitro);
  }

  // Transmission & RPM
  const maxForwardSpeed = state.nitroActive ? spec.nitroMaxSpeedMs : spec.maxSpeedMs;
  const maxReverseSpeed = 15.0; // ~54 km/h reverse
  const prevSpeed = vFwd;
  const absSpeed = Math.abs(vFwd);
  const speedRatio = clamp(absSpeed / Math.max(1, spec.maxSpeedMs), 0, 1.35);

  if (vFwd < -0.35) {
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
      if (targetGear > state.gear && vFwd > 6) {
        state.gear = targetGear;
        state.shiftTimer = 0.095;
        upshifted = true;
      } else if (targetGear < state.gear) {
        state.gear = targetGear;
      }
      const gearMin = ((state.gear - 1) / spec.gearCount) * spec.maxSpeedMs;
      const gearMax = (state.gear / spec.gearCount) * spec.maxSpeedMs;
      const inGearRatio = clamp((vFwd - gearMin) / Math.max(1, gearMax - gearMin), 0, 1);
      const baseRpm = 0.24 + inGearRatio * 0.72 + (state.nitroActive ? 0.06 : 0);
      state.rpmRatio = damp(state.rpmRatio, state.shiftTimer > 0 ? baseRpm * 0.78 : clamp(baseRpm, 0.14, 1), 12, dt);
    }
  }

  // Longitudinal engine thrust, braking, handbrake drag & aero resistance
  const torqueBand =
    spec.gearCount <= 1
      ? 1.0 - 0.18 * clamp(speedRatio, 0, 1)
      : 0.78 + 0.34 * Math.sin(clamp(state.rpmRatio, 0.1, 1) * Math.PI * 0.88);
  const shiftCut = state.shiftTimer > 0 ? 0.58 : 1.0;

  if (state.nitroActive) {
    vFwd += spec.nitroAccelerationMs2 * shiftCut * dt;
  } else if (input.throttle && !handbrake) {
    if (vFwd < 0) {
      vFwd += spec.brakingMs2 * dt;
    } else {
      const accelRatio = 1 - Math.pow(clamp(vFwd / maxForwardSpeed, 0, 1), 1.65);
      vFwd += spec.accelerationMs2 * torqueBand * shiftCut * (0.38 + 0.62 * accelRatio) * dt;
      vFwd -= surfaceDragBonus * dt;
    }
  } else if (input.brake) {
    if (vFwd > 0.65) {
      vFwd -= spec.brakingMs2 * (0.82 + 0.18 * surfaceGrip) * dt;
      if (vFwd < 0) vFwd = 0;
    } else {
      vFwd -= 17.0 * dt;
    }
  } else {
    if (Math.abs(vFwd) < 0.22) {
      vFwd = 0;
    } else {
      const sign = Math.sign(vFwd);
      const decel = (Math.abs(vFwd) * spec.dragCoeff + 3.0 + surfaceDragBonus) * dt;
      vFwd = sign * Math.max(0, Math.abs(vFwd) - decel);
    }
  }

  if (handbrake && vFwd > 0.5) {
    // Handbrake gently scrubs forward speed while keeping enough momentum to hold long drifts
    vFwd = Math.max(0, vFwd - (10.5 + 0.22 * vFwd) * dt);
  }
  vFwd = clamp(vFwd, -maxReverseSpeed, maxForwardSpeed);

  const longAccel = (vFwd - prevSpeed) / dt;
  state.weightTransfer = damp(state.weightTransfer, clamp(longAccel / 22, -1, 1), 8.5, dt);

  // Steering input (-1 left, +1 right)
  let steerInput = 0;
  if (typeof input.analogSteer === 'number' && Math.abs(input.analogSteer) > 0.03) {
    steerInput = clamp(input.analogSteer, -1, 1);
  } else {
    if (input.left) steerInput -= 1;
    if (input.right) steerInput += 1;
  }

  // Speed-sensitive Ackermann yaw authority + handbrake drift oversteer
  const effectiveAbsSpeed = Math.abs(vFwd);
  const lowSpeedCurve = clamp(effectiveAbsSpeed / 2.6, 0, 1);
  const highSpeedStability = 1.0 / (1.0 + effectiveAbsSpeed * 0.011);
  const reverseSign = vFwd < -0.1 ? -1 : 1;
  const frontLoadBoost = 1 + clamp(-state.weightTransfer, 0, 1) * 0.14;
  const hbYawBoost = handbrake && Math.abs(steerInput) > 0.1 ? 1.38 + spec.driftFactor * 0.25 : 1.0;
  const maxYawRate =
    (2.55 + (spec.steerRate - 6.8) * 0.15) *
    Math.min(1.08, surfaceGrip * frontLoadBoost) *
    hbYawBoost *
    (state.isAirborne ? 0.32 : 1.0);

  const targetYawRate = -steerInput * reverseSign * maxYawRate * lowSpeedCurve * highSpeedStability;
  const yawResponse = handbrake ? 15.5 : 18.0;
  state.angularVelocity = damp(state.angularVelocity, targetYawRate, yawResponse, dt);
  state.heading += state.angularVelocity * dt;
  if (state.heading > Math.PI) state.heading -= Math.PI * 2;
  if (state.heading < -Math.PI) state.heading += Math.PI * 2;

  // Update chassis basis vectors after yaw step
  fwdX = -Math.sin(state.heading);
  fwdZ = -Math.cos(state.heading);
  rightX = Math.cos(state.heading);
  rightZ = -Math.sin(state.heading);

  // Decompose previous world velocity onto NEW heading so turning generates real lateral slip!
  const prevWorldVx = vFwd * Math.sin(-state.heading + state.angularVelocity * dt) + vLat * Math.cos(state.heading - state.angularVelocity * dt);
  const prevWorldVz = -vFwd * Math.cos(-state.heading + state.angularVelocity * dt) - vLat * Math.sin(state.heading - state.angularVelocity * dt);
  // Compute clean rotated components using angle delta directly (exact 2D rotation)
  const cosD = Math.cos(state.angularVelocity * dt);
  const sinD = Math.sin(state.angularVelocity * dt);
  void prevWorldVx;
  void prevWorldVz;
  // As chassis rotates CCW by +dYaw, velocity vector rotates CW in local frame:
  // vFwd' = vFwd*cos - vLat*sin, vLat' = vFwd*sin + vLat*cos
  const rotatedFwd = vFwd * cosD - vLat * sinD;
  const rotatedLat = vFwd * sinD + vLat * cosD;
  vFwd = rotatedFwd;
  vLat = rotatedLat;

  // Pacejka-inspired lateral tire friction (strong normal grip; loose controllable slide on handbrake/wet/coupe)
  const gripBase = spec.gripCoeff * surfaceGrip * frontLoadBoost;
  const lateralDecay = handbrake
    ? 2.1 + gripBase * 0.9 // rear breaks loose smoothly into dramatic drift
    : state.isAirborne
      ? 0.6
      : (7.8 - spec.driftFactor * 2.1) * gripBase;
  vLat = damp(vLat, 0, Math.max(1.4, lateralDecay), dt);

  // Counter-steer stability assist so mobile players hold hero drifts without spinning out
  const maxSlipSpeed = Math.max(3.5, effectiveAbsSpeed * (handbrake ? 0.62 : 0.42));
  vLat = clamp(vLat, -maxSlipSpeed, maxSlipSpeed);

  // Convert local (vFwd, vLat) back into world velocity
  state.velX = fwdX * vFwd + rightX * vLat;
  state.velZ = fwdZ * vFwd + rightZ * vLat;
  state.speed = vFwd;
  state.lateralSpeed = vLat;
  state.slipAngle = effectiveAbsSpeed > 2 ? Math.atan2(vLat, Math.max(2, Math.abs(vFwd))) : 0;

  // Compute physical drift intensity from real slip angle + handbrake/brake kick
  const realSlipFactor = clamp(Math.abs(state.slipAngle) / 0.48, 0, 1);
  const speedForDrift = clamp((effectiveAbsSpeed - 12) / 22, 0, 1);
  const brakeSlideBonus = (handbrake || (input.brake && Math.abs(steerInput) > 0.25)) && effectiveAbsSpeed > 10 ? 0.35 : 0;
  const targetDrift = state.isAirborne
    ? 0
    : clamp(realSlipFactor * speedForDrift * (1.1 + brakeSlideBonus + (isWetRoad ? 0.22 : 0)), 0, 1);
  state.driftIntensity = damp(state.driftIntensity, targetDrift, 8.5, dt);
  state.driftAngle = damp(state.driftAngle, clamp(-state.slipAngle * 0.42, -0.26, 0.26), 9.0, dt);

  if (state.driftIntensity > 0.38 && !state.isAirborne && vFwd > 8 && !handbrake) {
    state.velX *= 1 - state.driftIntensity * 0.045 * dt;
    state.velZ *= 1 - state.driftIntensity * 0.045 * dt;
  }

  // Integrate world position
  state.worldX += state.velX * dt;
  state.worldZ += state.velZ * dt;

  // Intersection-aware union containment: ONLY clamp if outside ALL road segments AND ALL roundabout plazas!
  projectToRoadNetwork(net, state.worldX, state.worldZ, _proj);
  const safeEdge = Math.max(3.2, _proj.roadHalfWidth - 1.55);

  if (!_proj.insideUnion && _proj.distFromCenter > safeEdge) {
    const outX = state.worldX - _proj.closestX;
    const outZ = state.worldZ - _proj.closestZ;
    const invD = 1 / Math.max(0.001, _proj.distFromCenter);
    const nx = outX * invD;
    const nz = outZ * invD;

    state.worldX = _proj.closestX + nx * safeEdge;
    state.worldZ = _proj.closestZ + nz * safeEdge;

    // Reflect outward velocity component cleanly along guardrail
    const vOut = state.velX * nx + state.velZ * nz;
    if (vOut > 0) {
      state.velX -= nx * vOut * 1.32;
      state.velZ -= nz * vOut * 1.32;
      if (vOut > 4.2) {
        bouncedGuardrail = true;
        state.velX *= 0.88;
        state.velZ *= 0.88;
      }
      state.speed = state.velX * fwdX + state.velZ * fwdZ;
      state.lateralSpeed = state.velX * rightX + state.velZ * rightZ;
    }
    projectToRoadNetwork(net, state.worldX, state.worldZ, _proj);
  }

  // Prevent driving behind Meter 0 start gate apron (along road's start segment)
  if (_proj.roadId === 'main' && _proj.distanceMeters < 1.2) {
    const backDot = (state.worldX - _proj.closestX) * _proj.tx + (state.worldZ - _proj.closestZ) * _proj.tz;
    if (backDot < -6) {
      state.worldX += _proj.tx * (-6 - backDot);
      state.worldZ += _proj.tz * (-6 - backDot);
      if (state.speed < 0) {
        state.speed = 0;
        state.velX = 0;
        state.velZ = 0;
      }
    }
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
  state.steeringAngle = damp(state.steeringAngle, -steerInput * 0.46, 13, dt);

  const latLoad = clamp(state.lateralSpeed / Math.max(1, spec.lateralMaxSpeed), -1.2, 1.2);
  const targetRoll = -(0.52 * steerInput * clamp(effectiveAbsSpeed / 24, 0, 1) + 0.48 * latLoad) * 0.12 * (1 + state.driftIntensity * 0.22);
  const rollSpring = (targetRoll - state.rollAngle) * 58 - state.rollVel * 9.5;
  state.rollVel += rollSpring * dt;
  state.rollAngle = clamp(state.rollAngle + state.rollVel * dt, -0.18, 0.18);

  const targetPitch = state.isAirborne
    ? clamp(state.verticalVelocity * 0.025, -0.22, 0.28)
    : state.nitroActive
      ? 0.072
      : (input.brake || handbrake) && state.speed > 2
        ? -0.078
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
