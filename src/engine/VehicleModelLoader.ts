import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VehicleSpec } from '../types/game';

/**
 * 100% Offline-Safe Sculpted GLB/glTF Vehicle Model Loader (with local WASM Draco decoder).
 * Loads photorealistic high-polygon automotive 3D models from public/models/,
 * applies metallic clearcoat PBR paint matching the selected VehicleSpec,
 * maps dynamic brake lights & glowing 2076 cyber headlights, and binds all 4 wheels.
 */
export interface LoadedGlbVehicle {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  brakeLightMats: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');
dracoLoader.setDecoderConfig({ type: 'wasm' });

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

export async function tryLoadVehicleGlb(spec: VehicleSpec): Promise<LoadedGlbVehicle | null> {
  if (!spec.hasExternalModel || !spec.modelUrl || typeof fetch === 'undefined') return null;

  try {
    const probe = await fetch(spec.modelUrl, { method: 'HEAD' });
    if (!probe.ok) return null;
    const ct = probe.headers.get('content-type') ?? '';
    if (ct.includes('text/html')) return null;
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

        // Normalize bounding box so the sculpted car fits the ~4.7m highway footprint flush at y = 0
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const longest = Math.max(size.x, size.z, 0.01);
        const targetLength = spec.bodyStyle === 'coupe' ? 4.75 : spec.bodyStyle === 'hyper_suv' ? 4.85 : 4.9;
        const scale = targetLength / longest;
        const heightStretch = spec.bodyStyle === 'suv' ? 1.14 : spec.bodyStyle === 'hyper_suv' ? 1.08 : 1.0;
        root.scale.set(scale, scale * heightStretch, scale);

        box.setFromObject(root);
        const center = new THREE.Vector3();
        box.getCenter(center);
        root.position.set(-center.x, -box.min.y + 0.02, -center.z);

        // Shared custom automotive clearcoat PBR materials tuned per VehicleSpec
        const bodyPaintMat = new THREE.MeshPhysicalMaterial({
          color: spec.bodyColor,
          metalness: 0.72,
          roughness: 0.18,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          reflectivity: 1.0,
          envMapIntensity: 1.55,
        });
        const glassPbrMat = new THREE.MeshPhysicalMaterial({
          color: '#0c1b2e',
          metalness: 0.22,
          roughness: 0.08,
          clearcoat: 0.95,
          clearcoatRoughness: 0.06,
          transparent: true,
          opacity: 0.68,
          envMapIntensity: 1.0,
        });
        const accentTrimMat = new THREE.MeshStandardMaterial({
          color: spec.accentColor,
          metalness: 0.8,
          roughness: 0.26,
          envMapIntensity: 0.9,
        });
        const brakeGlowMat = new THREE.MeshStandardMaterial({
          color: '#991b1b',
          emissive: '#ef4444',
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.25,
        });
        const headGlowMat = new THREE.MeshStandardMaterial({
          color: '#f0f9ff',
          emissive: '#bae6fd',
          emissiveIntensity: 1.15,
          roughness: 0.16,
        });
        mats.push(bodyPaintMat, glassPbrMat, accentTrimMat, brakeGlowMat, headGlowMat);
        brakeLightMats.push(brakeGlowMat);

        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.geometry) geos.push(obj.geometry);
            const origMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
            const matName = (origMat?.name ?? '').toLowerCase();
            const objName = obj.name.toLowerCase();

            if (matName.includes('body_color') || objName === 'body') {
              obj.material = bodyPaintMat;
            } else if (matName.includes('glass_gray') || objName === 'glass') {
              obj.material = glassPbrMat;
            } else if (matName.includes('taillight') || objName.includes('lights_red')) {
              obj.material = brakeGlowMat;
            } else if (
              matName.includes('projector') ||
              matName.includes('turn_signal') ||
              objName === 'leds' ||
              objName === 'lights'
            ) {
              obj.material = headGlowMat;
            } else if (matName.includes('ferrari_yellow') || objName.includes('yellow_trim')) {
              obj.material = accentTrimMat;
            } else if (origMat) {
              mats.push(origMat);
              if (origMat instanceof THREE.MeshStandardMaterial) {
                origMat.envMapIntensity = 1.35;
              }
            }
          }

          const lower = obj.name.toLowerCase();
          if (lower === 'wheel_fl' || lower === 'wheel_fr') {
            frontWheelPivots.push(obj);
            wheels.push(obj);
          } else if (lower === 'wheel_rl' || lower === 'wheel_rr') {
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
