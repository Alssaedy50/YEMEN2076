import * as THREE from 'three';
import { buildTrafficVehicleParts } from './VehicleBuilder';

interface TrafficCar {
  mesh: THREE.Group;
  distanceMeters: number;
  laneOffset: number;
  speedMs: number;
  hitCooldown: number;
  nearMissCooldown: number;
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

const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Autonomous futuristic traffic AI running smoothly along the city spline.
 */
export class TrafficAI {
  public readonly group = new THREE.Group();
  private readonly cars: TrafficCar[] = [];
  private readonly builder = buildTrafficVehicleParts();
  private readonly totalMeters: number;
  private readonly curve: THREE.CatmullRomCurve3;
  private readonly curveLength: number;

  constructor(
    curve: THREE.CatmullRomCurve3,
    totalMeters: number,
    count: number,
    baseRoadWidth: number,
  ) {
    this.curve = curve;
    this.curveLength = curve.getLength();
    this.totalMeters = totalMeters;

    const lanes = [-baseRoadWidth * 0.32, -baseRoadWidth * 0.12, baseRoadWidth * 0.12, baseRoadWidth * 0.32];

    for (let i = 0; i < count; i++) {
      // Keep starting corridor near Hizyaz open for clean spawn sightline
      const dist = 115 + (i / Math.max(1, count)) * (totalMeters - 260);
      // Denser traffic in commercial hubs (Al-Misbahi ~1550m)
      const laneIdx = (i * 3 + (dist > 1350 && dist < 1750 ? 1 : 0)) % lanes.length;
      const variant = i % 3; // 0: sedan/taxi, 1: Dabab 2076 microbus, 2: solar cargo van
      const mesh = this.builder.createCar(TRAFFIC_COLORS[i % TRAFFIC_COLORS.length], variant);
      const speedMs = variant === 2 ? 14 + (i % 3) * 1.8 : 16 + (i % 5) * 2.8;

      this.cars.push({
        mesh,
        distanceMeters: dist,
        laneOffset: lanes[laneIdx],
        speedMs,
        hitCooldown: 0,
        nearMissCooldown: 0,
      });
      this.group.add(mesh);
    }

    this.syncTransforms();
  }

  public reset(): void {
    const count = this.cars.length;
    for (let i = 0; i < count; i++) {
      const car = this.cars[i];
      car.distanceMeters = 115 + (i / Math.max(1, count)) * (this.totalMeters - 260);
      car.hitCooldown = 0;
      car.nearMissCooldown = 0;
    }
    this.syncTransforms();
  }

  private syncTransforms(): void {
    for (const car of this.cars) {
      const t = Math.min(0.999, Math.max(0, car.distanceMeters / this.curveLength));
      this.curve.getPointAt(t, _pt);
      this.curve.getTangentAt(t, _tan);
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
  ): { collided: boolean; pushDir: number; nearMiss: boolean } {
    let collided = false;
    let pushDir = 0;
    let nearMiss = false;

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      // Prevent faster cars from passing straight through slower cars in the same lane
      let effectiveSpeed = car.speedMs;
      for (let j = 0; j < this.cars.length; j++) {
        if (i === j) continue;
        const other = this.cars[j];
        if (Math.abs(other.laneOffset - car.laneOffset) < 1.2) {
          const gap = other.distanceMeters - car.distanceMeters;
          if (gap > 0 && gap < 14 && other.speedMs < effectiveSpeed) {
            effectiveSpeed = Math.min(effectiveSpeed, other.speedMs * Math.max(0.4, (gap - 6) / 8));
          }
        }
      }

      car.distanceMeters += effectiveSpeed * dt;
      if (car.distanceMeters > this.totalMeters - 80) {
        // Choose a clear respawn offset well clear of player and other same-lane traffic
        let respawnDist = 90 + Math.random() * 70;
        for (let attempt = 0; attempt < 6; attempt++) {
          const nearPlayer = playerDist >= 0 && Math.abs(respawnDist - playerDist) < 40;
          const overlapsCar = this.cars.some(
            (other, oi) =>
              oi !== i &&
              Math.abs(other.laneOffset - car.laneOffset) < 1.5 &&
              Math.abs(other.distanceMeters - respawnDist) < 18,
          );
          if (!nearPlayer && !overlapsCar) break;
          respawnDist += 28;
        }
        car.distanceMeters = Math.min(this.totalMeters - 120, respawnDist);
      }
      if (car.hitCooldown > 0) car.hitCooldown -= dt;
      if (car.nearMissCooldown > 0) car.nearMissCooldown -= dt;

      // Bounding box collision & high-speed Near Miss detection
      if (playerY < 1.65) {
        const dz = Math.abs(car.distanceMeters - playerDist);
        const dx = Math.abs(car.laneOffset - playerLat);
        if (car.hitCooldown <= 0 && dz < 4.1 && dx < 1.95) {
          collided = true;
          car.hitCooldown = 0.75;
          car.nearMissCooldown = 2.0;
          pushDir = playerLat >= car.laneOffset ? 1 : -1;
        } else if (
          car.nearMissCooldown <= 0 &&
          car.hitCooldown <= 0 &&
          playerSpeedMs > 26 && // > ~94 km/h
          dz < 3.6 &&
          dx >= 1.95 &&
          dx < 3.45
        ) {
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
