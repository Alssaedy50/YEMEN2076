import * as THREE from 'three';

interface ParticleItem {
  active: boolean;
  life: number;
  maxLife: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  scale: number;
  color: THREE.Color;
}

const _dummy = new THREE.Object3D();

/**
 * Zero-GC InstancedMesh Particle Object Pool for Nitro exhaust bursts,
 * orb pickup sparks, and guardrail bounce dust.
 */
export class ParticlePool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly items: ParticleItem[] = [];
  private readonly capacity: number;
  private cursor = 0;

  constructor(capacity = 96) {
    this.capacity = capacity;
    const geo = new THREE.OctahedronGeometry(0.28, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < capacity; i++) {
      this.items.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        position: new THREE.Vector3(0, -100, 0),
        velocity: new THREE.Vector3(),
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, this.items[i].color);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public spawn(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    colorHex: number,
    scale = 1,
    maxLife = 0.45,
  ): void {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.capacity;

    p.active = true;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.position.copy(origin);
    p.velocity.copy(velocity);
    p.scale = scale;
    p.color.setHex(colorHex);
    this.mesh.setColorAt(
      (this.cursor - 1 + this.capacity) % this.capacity,
      p.color,
    );
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.capacity; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.position.addScaledVector(p.velocity, dt);
      p.velocity.multiplyScalar(0.95);
      const ratio = p.life / p.maxLife;
      _dummy.position.copy(p.position);
      _dummy.rotation.set(ratio * 4, ratio * 3, 0);
      _dummy.scale.setScalar(Math.max(0.001, p.scale * ratio));
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyChanged) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
