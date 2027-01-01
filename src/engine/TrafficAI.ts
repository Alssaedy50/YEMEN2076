import * as THREE from 'three';
import { buildTrafficVehicleParts } from './VehicleBuilder';

export interface TrafficBranchInput {
  curve: THREE.CatmullRomCurve3;
  roadWidth: number;
}

interface TrafficCar {
  mesh: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  curveLength: number;
  maxDist: number;
  lanes: number[];
  distanceMeters: number;
  laneOffset: number;
  targetLaneOffset: number;
  laneChangeCooldown: number;
  speedMs: number;
  hitCooldown: number;
  nearMissCooldown: number;
  isMainRoad: boolean;
  isRival: boolean;
  initialDist: number;
}

const TRAFFIC_COLORS = [
  '#f1f5f9', // White taxi / sedan
  '#0284c7', // Electric blue
  '#d97706', // Yemeni amber
  '#0f766e', // Jade green
  '#dc2626', // Crimson
  '#64748b', // Slate metallic
  '#eab308', // Classic taxi gold
];

const RIVAL_COLORS = ['#ef4444', '#06b6d4', '#f59e0b', '#e2e8f0'];

const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Autonomous futuristic traffic AI + competitive Grand Prix rival racers
 * running across both the main Sanaa corridor and Hadda West Boulevard,
 * with smooth autonomous lane changes and live race position tracking.
 */
export class TrafficAI {
  public readonly group = new THREE.Group();
  private readonly cars: TrafficCar[] = [];
  private readonly builder = buildTrafficVehicleParts();
  private readonly totalMeters: number;
  private readonly curve: THREE.CatmullRomCurve3;
  private readonly curveLength: number;
  private readonly rivalCount = 4;

  constructor(
    curve: THREE.CatmullRomCurve3,
    totalMeters: number,
    count: number,
    baseRoadWidth: number,
    branches: TrafficBranchInput[] = [],
  ) {
    this.curve = curve;
    this.curveLength = curve.getLength();
    this.totalMeters = totalMeters;

    const mainLanes = [
      -baseRoadWidth * 0.32,
      -baseRoadWidth * 0.12,
      baseRoadWidth * 0.12,
      baseRoadWidth * 0.32,
    ];

    // 1. Competitive Grand Prix Rival Racers staged ahead on the starting grid
    const rivalStarts = [28, 52, 82, 118];
    for (let r = 0; r < this.rivalCount; r++) {
      const lane = mainLanes[(r + 1) % mainLanes.length];
      const mesh = this.builder.createCar(RIVAL_COLORS[r % RIVAL_COLORS.length], 0);
      mesh.scale.set(1.06, 0.92, 1.08);
      const speedMs = 31 + r * 2.6; // ~112–140 km/h competitive pace
      const dist = rivalStarts[r];

      this.cars.push({
        mesh,
        curve: this.curve,
        curveLength: this.curveLength,
        maxDist: this.totalMeters - 25,
        lanes: mainLanes,
        distanceMeters: dist,
        laneOffset: lane,
        targetLaneOffset: lane,
        laneChangeCooldown: 1.5 + r * 0.6,
        speedMs,
        hitCooldown: 0,
        nearMissCooldown: 0,
        isMainRoad: true,
        isRival: true,
        initialDist: dist,
      });
      this.group.add(mesh);
    }

    // 2. Main Sanaa highway autonomous civilian fleet
    for (let i = 0; i < count; i++) {
      const dist = 165 + (i / Math.max(1, count)) * (totalMeters - 310);
      const laneIdx = (i * 3 + (dist > 1350 && dist < 1750 ? 1 : 0)) % mainLanes.length;
      const variant = i % 3; // 0: sedan/taxi, 1: Dabab 2076 microbus, 2: solar cargo van
      const mesh = this.builder.createCar(TRAFFIC_COLORS[i % TRAFFIC_COLORS.length], variant);
      const speedMs = variant === 2 ? 14 + (i % 3) * 1.8 : 16 + (i % 5) * 2.6;

      this.cars.push({
        mesh,
        curve: this.curve,
        curveLength: this.curveLength,
        maxDist: this.totalMeters - 80,
        lanes: mainLanes,
        distanceMeters: dist,
        laneOffset: mainLanes[laneIdx],
        targetLaneOffset: mainLanes[laneIdx],
        laneChangeCooldown: 2 + (i % 4),
        speedMs,
        hitCooldown: 0,
        nearMissCooldown: 0,
        isMainRoad: true,
        isRival: false,
        initialDist: dist,
      });
      this.group.add(mesh);
    }

    // 3. Autonomous traffic on Hadda West Boulevard & geographic branches
    for (const br of branches) {
      const bLen = br.curve.getLength();
      const bLanes = [-br.roadWidth * 0.25, br.roadWidth * 0.25];
      const bCount = 5;
      for (let k = 0; k < bCount; k++) {
        const dist = 45 + (k / bCount) * Math.max(120, bLen - 90);
        const lane = bLanes[k % bLanes.length];
        const mesh = this.builder.createCar(TRAFFIC_COLORS[(k + 2) % TRAFFIC_COLORS.length], k % 2);
        this.cars.push({
          mesh,
          curve: br.curve,
          curveLength: bLen,
          maxDist: Math.max(80, bLen - 35),
          lanes: bLanes,
          distanceMeters: dist,
          laneOffset: lane,
          targetLaneOffset: lane,
          laneChangeCooldown: 3 + k,
          speedMs: 15 + (k % 3) * 2.4,
          hitCooldown: 0,
          nearMissCooldown: 0,
          isMainRoad: false,
          isRival: false,
          initialDist: dist,
        });
        this.group.add(mesh);
      }
    }

    this.syncTransforms();
  }

  public reset(): void {
    for (const car of this.cars) {
      car.distanceMeters = car.initialDist;
      car.laneOffset = car.targetLaneOffset;
      car.hitCooldown = 0;
      car.nearMissCooldown = 0;
    }
    this.syncTransforms();
  }

  public getRacePosition(playerDist: number): { pos: number; total: number } {
    let ahead = 0;
    for (const car of this.cars) {
      if (car.isRival && car.distanceMeters > playerDist) {
        ahead++;
      }
    }
    return { pos: ahead + 1, total: this.rivalCount + 1 };
  }

  private syncTransforms(): void {
    for (const car of this.cars) {
      const t = Math.min(0.998, Math.max(0.001, car.distanceMeters / Math.max(1, car.curveLength)));
      car.curve.getPointAt(t, _pt);
      car.curve.getTangentAt(t, _tan);
      _right.crossVectors(_tan, _up).normalize();

      car.mesh.position.copy(_pt).addScaledVector(_right, car.laneOffset);
      car.mesh.lookAt(
        _pt.x + _right.x * car.laneOffset - _tan.x * 10,
        _pt.y,
        _pt.z + _right.z * car.laneOffset - _tan.z * 10,
      );
    }
  }

  public update(
    dt: number,
    playerDist: number,
    playerLat: number,
    playerY: number,
    playerSpeedMs = 0,
    playerWorldX?: number,
    playerWorldZ?: number,
  ): { collided: boolean; pushDir: number; nearMiss: boolean } {
    let collided = false;
    let pushDir = 0;
    let nearMiss = false;

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      if (car.laneChangeCooldown > 0) car.laneChangeCooldown -= dt;

      let effectiveSpeed = car.speedMs;
      let blockedAhead = false;
      for (let j = 0; j < this.cars.length; j++) {
        if (i === j) continue;
        const other = this.cars[j];
        if (other.curve !== car.curve) continue;
        if (Math.abs(other.laneOffset - car.laneOffset) < 1.6) {
          const gap = other.distanceMeters - car.distanceMeters;
          if (gap > 0 && gap < 18 && other.speedMs < effectiveSpeed) {
            blockedAhead = true;
            effectiveSpeed = Math.min(effectiveSpeed, other.speedMs * Math.max(0.45, (gap - 6) / 12));
          }
        }
      }

      // Autonomous smooth lane change when catching a slower car
      if (blockedAhead && car.laneChangeCooldown <= 0 && car.lanes.length > 1) {
        const altLane = car.lanes.find(
          (l) =>
            Math.abs(l - car.laneOffset) > 1.5 &&
            !this.cars.some(
              (o, oi) =>
                oi !== i &&
                o.curve === car.curve &&
                Math.abs(o.laneOffset - l) < 1.6 &&
                Math.abs(o.distanceMeters - car.distanceMeters) < 16,
            ),
        );
        if (altLane !== undefined) {
          car.targetLaneOffset = altLane;
          car.laneChangeCooldown = 3.2;
        }
      }

      car.laneOffset += (car.targetLaneOffset - car.laneOffset) * Math.min(1, dt * 3.8);
      car.distanceMeters += effectiveSpeed * dt;

      if (car.distanceMeters > car.maxDist) {
        if (car.isRival) {
          car.distanceMeters = car.maxDist;
        } else {
          let respawnDist = car.isMainRoad ? 95 + Math.random() * 70 : 25 + Math.random() * 40;
          for (let attempt = 0; attempt < 5; attempt++) {
            const nearPlayer = car.isMainRoad && playerDist >= 0 && Math.abs(respawnDist - playerDist) < 42;
            const overlapsCar = this.cars.some(
              (other, oi) =>
                oi !== i &&
                other.curve === car.curve &&
                Math.abs(other.laneOffset - car.laneOffset) < 1.5 &&
                Math.abs(other.distanceMeters - respawnDist) < 18,
            );
            if (!nearPlayer && !overlapsCar) break;
            respawnDist += 26;
          }
          car.distanceMeters = Math.min(car.maxDist - 20, respawnDist);
        }
      }

      if (car.hitCooldown > 0) car.hitCooldown -= dt;
      if (car.nearMissCooldown > 0) car.nearMissCooldown -= dt;

      // Bounding box collision & Near Miss (main road spline OR 3D world distance on branches)
      if (playerY < 1.65) {
        let hitNow = false;
        let nearNow = false;
        let dir = 1;

        if (car.isMainRoad && playerDist >= 0) {
          const dz = Math.abs(car.distanceMeters - playerDist);
          const dx = Math.abs(car.laneOffset - playerLat);
          if (dz < 4.1 && dx < 1.95) {
            hitNow = true;
            dir = playerLat >= car.laneOffset ? 1 : -1;
          } else if (playerSpeedMs > 26 && dz < 3.6 && dx >= 1.95 && dx < 3.45) {
            nearNow = true;
          }
        } else if (!car.isMainRoad && playerWorldX !== undefined && playerWorldZ !== undefined) {
          const distSq =
            (car.mesh.position.x - playerWorldX) ** 2 + (car.mesh.position.z - playerWorldZ) ** 2;
          if (distSq < 9.5) {
            hitNow = true;
            dir = playerWorldX >= car.mesh.position.x ? 1 : -1;
          } else if (playerSpeedMs > 24 && distSq < 22) {
            nearNow = true;
          }
        }

        if (hitNow && car.hitCooldown <= 0) {
          collided = true;
          car.hitCooldown = 0.75;
          car.nearMissCooldown = 2.0;
          pushDir = dir;
        } else if (nearNow && car.nearMissCooldown <= 0 && car.hitCooldown <= 0) {
          nearMiss = true;
          car.nearMissCooldown = 2.5;
        }
      }
    }

    this.syncTransforms();
    return { collided, pushDir, nearMiss };
  }

  public dispose(): void {
    this.builder.dispose();
  }
}
