import * as THREE from 'three';
import { VehicleSpec } from '../types/game';

export interface BuiltPlayerVehicle {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  brakeLightMat: THREE.MeshStandardMaterial;
  bodyMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  nitroFlames: THREE.Mesh[];
  headlightCones: THREE.Mesh[];
  headlightConeMat: THREE.MeshBasicMaterial;
  tireTrails: THREE.Mesh[];
  tireTrailMat: THREE.MeshBasicMaterial;
  exhaustLeft: THREE.Object3D;
  exhaustRight: THREE.Object3D;
  headlightGlowMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Builds a composite 12+ part futuristic 4x4 Electric/Hybrid Desert Cruiser SUV
 * inspired by modern Gulf/Yemen expedition cruisers in 2076.
 * Bottom-center pivot flush with y = 0 + soft radial contact shadow disc.
 */
export function buildPlayerSUV(
  spec: VehicleSpec,
  contactShadowTex: THREE.CanvasTexture,
): BuiltPlayerVehicle {
  const disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } = {
    geometries: [],
    materials: [],
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.materials.push(m);
    return m;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Luxury MeshPhysicalMaterial PBR finish: metallic clearcoat paint + reflective tinted glass
  const bodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: spec.bodyColor,
      metalness: 0.56,
      roughness: 0.22,
      clearcoat: 0.92,
      clearcoatRoughness: 0.14,
      reflectivity: 0.95,
      envMapIntensity: 1.35,
    }),
  );
  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.trimColor,
      metalness: 0.4,
      roughness: 0.65,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      metalness: 0.92,
      roughness: 0.18,
      envMapIntensity: 1.4,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0e2238',
      metalness: 0.85,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 1.0,
      envMapIntensity: 1.5,
    }),
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#17191d',
      metalness: 0.05,
      roughness: 0.88,
    }),
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4af37',
      metalness: 0.92,
      roughness: 0.2,
    }),
  );
  const headlightGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff8db',
      emissive: '#ffd573',
      emissiveIntensity: 2.2,
      roughness: 0.15,
    }),
  );
  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#ef4444',
      emissiveIntensity: 1.0,
      roughness: 0.2,
    }),
  );
  const cyanAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#06b6d4',
      emissive: '#06b6d4',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // Soft radial contact shadow beneath SUV (slightly above ground)
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(3.5, 6.2));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);

  // 1. Lower armored skid chassis
  const chassisGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.42, 4.75));
  const chassis = new THREE.Mesh(chassisGeo, darkTrimMat);
  chassis.position.set(0, 0.62, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // 2. Sculpted main upper body (extruded side profile with bevels)
  const lowerBodyGeo = trackGeo(new THREE.BoxGeometry(2.22, 0.72, 4.55));
  const lowerBody = new THREE.Mesh(lowerBodyGeo, bodyMat);
  lowerBody.position.set(0, 1.08, -0.02);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  bodyGroup.add(lowerBody);

  // 3. Sculpted hood bulge
  const hoodGeo = trackGeo(new THREE.BoxGeometry(1.88, 0.16, 1.48));
  const hood = new THREE.Mesh(hoodGeo, bodyMat);
  hood.position.set(0, 1.46, -1.36);
  hood.rotation.x = 0.08;
  bodyGroup.add(hood);

  // 4. Panoramic greenhouse cabin
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.05, 0);
  cabinShape.lineTo(1.78, 0);
  cabinShape.lineTo(1.58, 0.68);
  cabinShape.lineTo(-0.56, 0.72);
  cabinShape.closePath();

  const cabinGeo = trackGeo(
    new THREE.ExtrudeGeometry(cabinShape, {
      depth: 1.88,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    }),
  );
  cabinGeo.center();
  // Rotate so cabin faces -Z (front)
  cabinGeo.rotateY(-Math.PI / 2);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 1.76, 0.34);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // 5. Roof armor cap + solar charging strip
  const roofGeo = trackGeo(new THREE.BoxGeometry(1.76, 0.12, 2.24));
  const roof = new THREE.Mesh(roofGeo, bodyMat);
  roof.position.set(0, 2.16, 0.42);
  bodyGroup.add(roof);

  const solarPanelGeo = trackGeo(new THREE.BoxGeometry(1.36, 0.04, 1.86));
  const solarPanel = new THREE.Mesh(solarPanelGeo, cyanAccentMat);
  solarPanel.position.set(0, 2.23, 0.46);
  bodyGroup.add(solarPanel);

  // 6. Roof expedition lightbar
  const lightBarGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.09, 0.14));
  const lightBar = new THREE.Mesh(lightBarGeo, headlightGlowMat);
  lightBar.position.set(0, 2.24, -0.58);
  bodyGroup.add(lightBar);

  // 7. Side gold shoulder trims & fender flares
  const trimGeo = trackGeo(new THREE.BoxGeometry(2.3, 0.07, 4.12));
  const trim = new THREE.Mesh(trimGeo, accentMat);
  trim.position.set(0, 0.96, 0);
  bodyGroup.add(trim);

  const fenderGeo = trackGeo(new THREE.BoxGeometry(2.42, 0.28, 1.05));
  const frontFender = new THREE.Mesh(fenderGeo, darkTrimMat);
  frontFender.position.set(0, 0.78, -1.48);
  bodyGroup.add(frontFender);

  const rearFender = new THREE.Mesh(fenderGeo, darkTrimMat);
  rearFender.position.set(0, 0.78, 1.44);
  bodyGroup.add(rearFender);

  // 8. Front & rear bumpers
  const bumperGeo = trackGeo(new THREE.BoxGeometry(2.34, 0.3, 0.26));
  const frontBumper = new THREE.Mesh(bumperGeo, darkTrimMat);
  frontBumper.position.set(0, 0.64, -2.42);
  bodyGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(bumperGeo, darkTrimMat);
  rearBumper.position.set(0, 0.64, 2.38);
  bodyGroup.add(rearBumper);

  // 9. Rear spare hybrid energy pod / wheel cover
  const spareGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 20));
  spareGeo.rotateX(Math.PI / 2);
  const spare = new THREE.Mesh(spareGeo, darkTrimMat);
  spare.position.set(0, 1.24, 2.38);
  bodyGroup.add(spare);

  const spareRingGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.035, 8, 24));
  const spareRing = new THREE.Mesh(spareRingGeo, cyanAccentMat);
  spareRing.position.set(0, 1.24, 2.52);
  bodyGroup.add(spareRing);

  // 10. Full-width futuristic headlights & brake light bar
  const headStripGeo = trackGeo(new THREE.BoxGeometry(1.94, 0.14, 0.08));
  const headStrip = new THREE.Mesh(headStripGeo, headlightGlowMat);
  headStrip.position.set(0, 1.15, -2.31);
  bodyGroup.add(headStrip);

  // Volumetric LED headlight cones projecting smoothly ahead onto asphalt (zero shadow cost)
  const headlightConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffe8a8',
      transparent: true,
      opacity: 0.032,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  const coneGeo = trackGeo(new THREE.ConeGeometry(1.75, 11.5, 14, 1, true));
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, -5.75);
  const headlightCones: THREE.Mesh[] = [];
  [-0.78, 0.78].forEach((hx) => {
    const cone = new THREE.Mesh(coneGeo, headlightConeMat);
    cone.position.set(hx, 0.68, -2.35);
    cone.rotation.x = 0.06;
    bodyGroup.add(cone);
    headlightCones.push(cone);
  });

  const brakeStripGeo = trackGeo(new THREE.BoxGeometry(2.06, 0.16, 0.08));
  const brakeStrip = new THREE.Mesh(brakeStripGeo, brakeLightMat);
  brakeStrip.position.set(0, 1.26, 2.28);
  bodyGroup.add(brakeStrip);

  // Lower brake corner lights
  const cornerBrakeGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.11, 0.09));
  const bl = new THREE.Mesh(cornerBrakeGeo, brakeLightMat);
  bl.position.set(-0.84, 0.85, 2.29);
  bodyGroup.add(bl);
  const br = new THREE.Mesh(cornerBrakeGeo, brakeLightMat);
  br.position.set(0.84, 0.85, 2.29);
  bodyGroup.add(br);

  // 11. Dual Nitro Thruster Nozzles & dynamic flame cones
  const nozzleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.28, 12));
  nozzleGeo.rotateX(Math.PI / 2);
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.18, 1.85, 10));
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.92);

  const exhaustLeft = new THREE.Object3D();
  exhaustLeft.position.set(-0.62, 0.62, 2.48);
  bodyGroup.add(exhaustLeft);
  const exhaustRight = new THREE.Object3D();
  exhaustRight.position.set(0.62, 0.62, 2.48);
  bodyGroup.add(exhaustRight);

  const nitroFlames: THREE.Mesh[] = [];
  [-0.62, 0.62].forEach((ex) => {
    const noz = new THREE.Mesh(nozzleGeo, accentMat);
    noz.position.set(ex, 0.62, 2.42);
    bodyGroup.add(noz);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, 0.62, 2.52);
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  });

  // 12. Four composite multi-part wheels (tire + alloy rim + hub cap)
  const tireGeo = trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.34, 20));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.36, 10));
  rimGeo.rotateZ(Math.PI / 2);

  const wheelPositions: Array<{ x: number; z: number; front: boolean }> = [
    { x: -1.14, z: -1.48, front: true },
    { x: 1.14, z: -1.48, front: true },
    { x: -1.14, z: 1.44, front: false },
    { x: 1.14, z: 1.44, front: false },
  ];

  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];

  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, 0.49, wp.z);
    root.add(pivot);
    if (wp.front) frontWheelPivots.push(pivot);

    const wheelSpin = new THREE.Group();
    pivot.add(wheelSpin);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wheelSpin.add(tire);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheelSpin.add(rim);

    wheels.push(wheelSpin);
  }

  // 13. Subtle glowing rear tire speed-trail ribbons (fade in at high speed & Nitro)
  const tireTrailMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const trailGeo = trackGeo(new THREE.PlaneGeometry(0.28, 5.4));
  trailGeo.rotateX(-Math.PI / 2);
  trailGeo.translate(0, 0, 2.7);
  const tireTrails: THREE.Mesh[] = [];
  [-1.14, 1.14].forEach((tx) => {
    const tr = new THREE.Mesh(trailGeo, tireTrailMat);
    tr.position.set(tx, 0.055, 1.6);
    tr.visible = false;
    root.add(tr);
    tireTrails.push(tr);
  });

  return {
    root,
    bodyGroup,
    wheels,
    frontWheelPivots,
    brakeLightMat,
    bodyMat,
    glassMat,
    nitroFlames,
    headlightCones,
    headlightConeMat,
    tireTrails,
    tireTrailMat,
    exhaustLeft,
    exhaustRight,
    headlightGlowMat,
    dispose: () => {
      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
    },
  };
}

/**
 * Shared builder for sleek autonomous futuristic traffic sedans/pods (composite 5-part).
 */
export function buildTrafficVehicleParts(): {
  createCar: (colorHex: string, isPod?: boolean) => THREE.Group;
  dispose: () => void;
} {
  const hullGeo = new THREE.BoxGeometry(1.92, 0.58, 4.1);
  const cabinGeo = new THREE.BoxGeometry(1.62, 0.48, 2.25);
  const lightGeo = new THREE.BoxGeometry(1.68, 0.1, 0.08);
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12);
  wheelGeo.rotateZ(Math.PI / 2);

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#101c2d',
    metalness: 0.85,
    roughness: 0.12,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 1.8,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    emissive: '#bae6fd',
    emissiveIntensity: 1.5,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#181a1f',
    roughness: 0.88,
  });
  const createdMats: THREE.Material[] = [glassMat, tailMat, headMat, tireMat];

  const createCar = (colorHex: string, isPod = false): THREE.Group => {
    const group = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({
      color: colorHex,
      metalness: 0.6,
      roughness: 0.26,
    });
    createdMats.push(paint);

    const hull = new THREE.Mesh(hullGeo, paint);
    hull.position.y = 0.56;
    hull.scale.set(1, isPod ? 1.25 : 1, isPod ? 0.92 : 1);
    hull.castShadow = true;
    group.add(hull);

    const cab = new THREE.Mesh(cabinGeo, glassMat);
    cab.position.set(0, isPod ? 1.12 : 1.0, 0.18);
    cab.scale.set(isPod ? 1.06 : 1, isPod ? 1.1 : 1, isPod ? 1.2 : 1);
    group.add(cab);

    const head = new THREE.Mesh(lightGeo, headMat);
    head.position.set(0, 0.62, -2.06 * (isPod ? 0.92 : 1));
    group.add(head);

    const tail = new THREE.Mesh(lightGeo, tailMat);
    tail.position.set(0, 0.66, 2.06 * (isPod ? 0.92 : 1));
    group.add(tail);

    const wCoords = [
      [-0.95, -1.2],
      [0.95, -1.2],
      [-0.95, 1.2],
      [0.95, 1.2],
    ];
    for (const [wx, wz] of wCoords) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.36, wz);
      group.add(w);
    }
    return group;
  };

  return {
    createCar,
    dispose: () => {
      hullGeo.dispose();
      cabinGeo.dispose();
      lightGeo.dispose();
      wheelGeo.dispose();
      createdMats.forEach((m) => m.dispose());
    },
  };
}
