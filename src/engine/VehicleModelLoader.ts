import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VehicleSpec } from '../types/game';

/**
 * Offline-safe GLB/glTF vehicle model loader.
 *
 * When a real sculpted Blender `.glb` model is placed at `spec.modelUrl`
 * (e.g. `public/models/shibam-gt.glb`) with optional named nodes:
 *   - `Wheel_FL`, `Wheel_FR`, `Wheel_RL`, `Wheel_RR`
 *   - `BrakeLights` / `Headlights`
 * this helper checks availability quietly without throwing network noise when absent,
 * applies clearcoat automotive PBR tuning, scales the mesh to match gameplay bounds,
 * and swaps cleanly into the active vehicle container.
 */
export interface LoadedGlbVehicle {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  brakeLightMats: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

const loader = new GLTFLoader();

export async function tryLoadVehicleGlb(spec: VehicleSpec): Promise<LoadedGlbVehicle | null> {
  if (!spec.hasExternalModel || !spec.modelUrl || typeof fetch === 'undefined') return null;

  try {
    // Fast HEAD probe so missing optional .glb assets don't trigger glTF parse errors
    const probe = await fetch(spec.modelUrl, { method: 'HEAD' });
    if (!probe.ok) return null;
    const ct = probe.headers.get('content-type') ?? '';
    if (ct.includes('text/html')) return null; // SPA fallback guard
  } catch {
    return null;
  }

  return new Promise((resolve) => {
    loader.load(
      spec.modelUrl!,
      (gltf) => {
        const root = gltf.scene;
        const wheels: THREE.Object3D[] = [];
        const frontWheelPivots: THREE.Object3D[] = [];
        const brakeLightMats: THREE.MeshStandardMaterial[] = [];
        const geos: THREE.BufferGeometry[] = [];
        const mats: THREE.Material[] = [];

        // Normalize bounding box so any GLB fits the ~4.7m highway footprint flush at y = 0
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const longest = Math.max(size.x, size.z, 0.01);
        const targetLength = spec.bodyStyle === 'coupe' ? 4.65 : 4.8;
        const scale = targetLength / longest;
        root.scale.setScalar(scale);

        box.setFromObject(root);
        const center = new THREE.Vector3();
        box.getCenter(center);
        root.position.set(-center.x, -box.min.y, -center.z);

        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.geometry) geos.push(obj.geometry);
            const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of matList) {
              if (!mat) continue;
              mats.push(mat);
              if (mat instanceof THREE.MeshStandardMaterial) {
                const name = (obj.name + ' ' + mat.name).toLowerCase();
                if (name.includes('brake') || name.includes('tail')) {
                  mat.emissive.set('#ef4444');
                  mat.emissiveIntensity = 0.85;
                  brakeLightMats.push(mat);
                } else if (name.includes('paint') || name.includes('body')) {
                  mat.envMapIntensity = 1.45;
                }
              }
            }
          }
          const lower = obj.name.toLowerCase();
          if (lower.includes('wheel_fl') || lower.includes('wheel_fr')) {
            frontWheelPivots.push(obj);
            wheels.push(obj);
          } else if (lower.includes('wheel_rl') || lower.includes('wheel_rr')) {
            wheels.push(obj);
          }
        });

        const wrapper = new THREE.Group();
        wrapper.add(root);
        resolve({
          root: wrapper,
          wheels,
          frontWheelPivots,
          brakeLightMats,
          dispose: () => {
            geos.forEach((g) => g.dispose());
            mats.forEach((m) => m.dispose());
          },
        });
      },
      undefined,
      () => resolve(null),
    );
  });
}
