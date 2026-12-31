import * as THREE from 'three';
import { buildTrafficVehicleParts } from './VehicleBuilder';

interface TrafficCar {
  mesh: THREE.Group;
  distanceMeters: number;
  laneOffset: number;
  speedMs: number;
  hitCooldown: number;
}

const TRAFFIC_COLORS = [
  '#e2e8f0',
  '#0284c7',
  '#d97706',
  '#0f766e',
  '#dc2626',
  '#64748b',
  '#a16207',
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
      const isPod = i % 3 === 0;
      const mesh = this.builder.createCar(TRAFFIC_COLORS[i % TRAFFIC_COLORS.length], isPod);
      const speedMs = 15 + (i % 5) * 2.8;

      this.cars.push({
        mesh,
        distanceMeters: dist,
        laneOffset: lanes[laneIdx],
        speedMs,
        hitCooldown: 0,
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
  ): { collided: boolean; pushDir: number } {
    let collided = false;
    let pushDir = 0;

    for (const car of this.cars) {
      car.distanceMeters += car.speedMs * dt;
      if (car.distanceMeters > this.totalMeters - 80) {
        car.distanceMeters = 90 + Math.random() * 60;
      }
      if (car.hitCooldown > 0) car.hitCooldown -= dt;

      // Bounding box collision check against player (skip if player is jumping high over car!)
      if (car.hitCooldown <= 0 && playerY < 1.65) {
        const dz = Math.abs(car.distanceMeters - playerDist);
        const dx = Math.abs(car.laneOffset - playerLat);
        if (dz < 4.1 && dx < 1.95) {
          collided = true;
          car.hitCooldown = 0.75;
          pushDir = playerLat >= car.laneOffset ? 1 : -1;
        }
      }
    }

    this.syncTransforms();
    return { collided, pushDir };
  }

  public dispose(): void {
    this.builder.dispose();
  }
}
