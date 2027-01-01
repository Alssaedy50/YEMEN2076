import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VehicleCustomization, VehicleSpec } from '../types/game';

/**
 * 100% Offline-Safe Sculpted GLB/glTF Vehicle Model Loader (with local WASM Draco decoder).
 * Supports 3 distinct vehicle GLB models (Al-Sanaani E-4X4, Shibam GT-2076, Socotra EV-X),
 * metallic clearcoat PBR paint, dynamic brake lights, 4-wheel binding, and live Garage customization
 * (exterior paint, underglow neon strip, and rim finish).
 */
export interface LoadedGlbVehicle {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  brakeLightMats: THREE.MeshStandardMaterial[];
  applyCustomization: (custom: VehicleCustomization) => void;
  dispose: () => void;
}

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');
dracoLoader.setDecoderConfig({ type: 'wasm' });

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

export async function tryLoadVehicleGlb(
  spec: VehicleSpec,
  customization?: VehicleCustomization,
): Promise<LoadedGlbVehicle | null> {
  if (!spec.hasExternalModel || !spec.modelUrl) return null;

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

        // Uniform scale preserves perfectly circular spinning wheels (no vertical oval distortion)
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const longest = Math.max(size.x, size.z, 0.01);
        const targetLength = spec.bodyStyle === 'coupe' ? 4.75 : spec.bodyStyle === 'hyper_suv' ? 4.85 : 4.95;
        const scale = targetLength / longest;
        root.scale.set(scale, scale, scale);

        box.setFromObject(root);
        const center = new THREE.Vector3();
        box.getCenter(center);
        const clearanceLift = spec.bodyStyle === 'suv' ? 0.06 : spec.bodyStyle === 'hyper_suv' ? 0.04 : 0.02;
        root.position.set(-center.x, -box.min.y + clearanceLift, -center.z);

        // Shared custom automotive clearcoat PBR materials tuned per VehicleSpec + Garage customization
        const initialPaint = customization?.paintColor ?? spec.bodyColor;
        const initialRim = customization?.rimColor ?? '#e2e8f0';

        const bodyPaintMat = new THREE.MeshPhysicalMaterial({
          color: initialPaint,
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
        const rimMetalMat = new THREE.MeshStandardMaterial({
          color: initialRim,
          metalness: 0.88,
          roughness: 0.2,
          envMapIntensity: 1.25,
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
        mats.push(bodyPaintMat, glassPbrMat, accentTrimMat, rimMetalMat, brakeGlowMat, headGlowMat);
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
            } else if (
              matName.includes('rim_metal') ||
              matName.includes('rim') ||
              matName.includes('alloy')
            ) {
              obj.material = rimMetalMat;
            } else if (
              matName.includes('ferrari_yellow') ||
              matName.includes('accent_trim') ||
              objName.includes('yellow_trim')
            ) {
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

        // Soft radial-gradient 2076 Underglow Neon Halo (diffused glow, zero hard box edges)
        const underglowColor = customization?.underglowColor ?? '#06b6d4';
        let glowTex: THREE.CanvasTexture | null = null;
        if (typeof document !== 'undefined') {
          const gc = document.createElement('canvas');
          gc.width = 128;
          gc.height = 256;
          const gctx = gc.getContext('2d');
          if (gctx) {
            const grad = gctx.createRadialGradient(64, 128, 12, 64, 128, 64);
            grad.addColorStop(0, 'rgba(255,255,255,0.85)');
            grad.addColorStop(0.45, 'rgba(255,255,255,0.35)');
            grad.addColorStop(1, 'rgba(255,255,255,0)');
            gctx.fillStyle = grad;
            gctx.fillRect(0, 0, 128, 256);
            glowTex = new THREE.CanvasTexture(gc);
          }
        }
        const underglowMat = new THREE.MeshBasicMaterial({
          color: underglowColor === 'none' ? '#06b6d4' : underglowColor,
          map: glowTex ?? undefined,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        });
        mats.push(underglowMat);

        const underglowGeo = new THREE.PlaneGeometry(3.0, 5.4);
        underglowGeo.rotateX(-Math.PI * 0.5);
        geos.push(underglowGeo);
        const underglowMesh = new THREE.Mesh(underglowGeo, underglowMat);
        underglowMesh.position.set(0, 0.055, 0);
        underglowMesh.visible = underglowColor !== 'none';

        const wrapper = new THREE.Group();
        wrapper.add(root);
        wrapper.add(underglowMesh);

        const applyCustomization = (custom: VehicleCustomization) => {
          bodyPaintMat.color.set(custom.paintColor ?? spec.bodyColor);
          rimMetalMat.color.set(custom.rimColor || '#e2e8f0');
          const showNeon = Boolean(custom.underglowColor && custom.underglowColor !== 'none');
          underglowMesh.visible = showNeon;
          if (showNeon) {
            underglowMat.color.set(custom.underglowColor);
          }
        };

        resolve({
          root: wrapper,
          wheels,
          frontWheelPivots,
          brakeLightMats,
          applyCustomization,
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
