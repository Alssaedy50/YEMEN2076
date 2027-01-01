import * as THREE from 'three';
import { VehicleSpec } from '../types/game';
import { LIGHTING_CONFIG } from './lightingConfig';

export interface BuiltPlayerVehicle {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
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
      metalness: 0.46,
      roughness: 0.28,
      clearcoat: 0.85,
      clearcoatRoughness: 0.18,
      reflectivity: 0.88,
      envMapIntensity: LIGHTING_CONFIG.vehicle.bodyEnvMapIntensity.high,
    }),
  );
  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.trimColor,
      metalness: 0.35,
      roughness: 0.72,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      metalness: 0.82,
      roughness: 0.24,
      envMapIntensity: 0.9,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0d1f33',
      metalness: 0.78,
      roughness: 0.1,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      reflectivity: 0.92,
      envMapIntensity: LIGHTING_CONFIG.vehicle.glassEnvMapIntensity.high,
    }),
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#14161a',
      metalness: 0.04,
      roughness: 0.92,
    }),
  );
  const headlightGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff4cf',
      emissive: '#f5be5b',
      emissiveIntensity: LIGHTING_CONFIG.vehicle.headlightEmissive,
      roughness: 0.2,
    }),
  );
  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: LIGHTING_CONFIG.vehicle.brakeIdleColor,
      emissive: '#dc2626',
      emissiveIntensity: LIGHTING_CONFIG.vehicle.brakeIdleEmissive,
      roughness: 0.25,
    }),
  );
  const cyanAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#06b6d4',
      emissive: '#06b6d4',
      emissiveIntensity: LIGHTING_CONFIG.vehicle.cyanAccentEmissive,
      roughness: 0.25,
    }),
  );
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // Soft radial contact shadow beneath vehicle (grounded flush just above y=0.02 road)
  const shadowGeo = trackGeo(
    new THREE.PlaneGeometry(LIGHTING_CONFIG.vehicle.shadowWidth, LIGHTING_CONFIG.vehicle.shadowLength),
  );
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: LIGHTING_CONFIG.vehicle.shadowOpacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -2,
    }),
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = LIGHTING_CONFIG.vehicle.shadowGroundY;
  shadowMesh.renderOrder = 1;
  root.add(shadowMesh);

  // 1. Lower armored skid chassis + rear aerodynamic diffuser
  const isCoupe = spec.bodyStyle === 'coupe';
  const isHyper = spec.bodyStyle === 'hyper_suv';
  const bodyHeight = isCoupe ? 0.56 : isHyper ? 0.66 : 0.72;
  const chassisY = isCoupe ? 0.44 : 0.62;
  const lowerBodyY = isCoupe ? 0.78 : isHyper ? 1.0 : 1.08;

  const chassisGeo = trackGeo(new THREE.BoxGeometry(isCoupe ? 2.18 : 2.15, isCoupe ? 0.28 : 0.42, 4.78));
  const chassis = new THREE.Mesh(chassisGeo, darkTrimMat);
  chassis.position.set(0, chassisY, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Rear diffuser fins
  const finGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.22, 0.34));
  for (const fx of [-0.66, -0.22, 0.22, 0.66]) {
    const fin = new THREE.Mesh(finGeo, darkTrimMat);
    fin.position.set(fx, chassisY - 0.04, 2.34);
    bodyGroup.add(fin);
  }

  // 2. Sculpted main upper body
  const lowerBodyGeo = trackGeo(new THREE.BoxGeometry(isCoupe ? 2.26 : 2.22, bodyHeight, isCoupe ? 4.65 : 4.55));
  const lowerBody = new THREE.Mesh(lowerBodyGeo, bodyMat);
  lowerBody.position.set(0, lowerBodyY, -0.02);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  bodyGroup.add(lowerBody);

  // 3. Sculpted hood bulge & front aero splitter
  const hoodGeo = trackGeo(new THREE.BoxGeometry(isCoupe ? 1.94 : 1.88, isCoupe ? 0.14 : 0.16, isCoupe ? 1.72 : 1.48));
  const hood = new THREE.Mesh(hoodGeo, bodyMat);
  hood.position.set(0, lowerBodyY + bodyHeight * 0.5 + 0.02, isCoupe ? -1.32 : -1.36);
  hood.rotation.x = isCoupe ? 0.11 : 0.08;
  bodyGroup.add(hood);

  const splitterGeo = trackGeo(new THREE.BoxGeometry(isCoupe ? 2.32 : 2.26, 0.08, 0.42));
  const splitter = new THREE.Mesh(splitterGeo, accentMat);
  splitter.position.set(0, chassisY - 0.12, -2.36);
  bodyGroup.add(splitter);

  // 2076 Futuristic Front Cyber-DRL Lightbar + Side-Skirt Energy Blades + Hood Aero Vents
  const frontDrlGeo = trackGeo(new THREE.BoxGeometry(isCoupe ? 2.08 : 2.04, 0.065, 0.08));
  const frontDrl = new THREE.Mesh(frontDrlGeo, cyanAccentMat);
  frontDrl.position.set(0, lowerBodyY + 0.14, -2.34);
  bodyGroup.add(frontDrl);

  const skirtBladeGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.06, 2.75));
  for (const sx of [-1.14, 1.14]) {
    const blade = new THREE.Mesh(skirtBladeGeo, cyanAccentMat);
    blade.position.set(sx, chassisY - 0.06, 0.0);
    bodyGroup.add(blade);
  }

  const hoodVentGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.04, 0.65));
  for (const vx of [-0.48, 0.48]) {
    const vent = new THREE.Mesh(hoodVentGeo, darkTrimMat);
    vent.position.set(vx, lowerBodyY + bodyHeight * 0.5 + 0.09, -1.25);
    vent.rotation.x = isCoupe ? 0.11 : 0.08;
    bodyGroup.add(vent);
  }

  // Subtle holographic interior dashboard glow (visible from Hood/First-Person camera)
  const holoDashGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.08, 0.16));
  const holoDash = new THREE.Mesh(holoDashGeo, cyanAccentMat);
  holoDash.position.set(0, lowerBodyY + bodyHeight * 0.52, -0.45);
  bodyGroup.add(holoDash);

  // 4. Panoramic greenhouse cabin (tailored roofline per body style)
  const cabinShape = new THREE.Shape();
  if (isCoupe) {
    cabinShape.moveTo(-1.05, 0);
    cabinShape.lineTo(1.85, 0);
    cabinShape.lineTo(1.18, 0.54);
    cabinShape.lineTo(-0.36, 0.56);
  } else if (isHyper) {
    cabinShape.moveTo(-1.05, 0);
    cabinShape.lineTo(1.82, 0);
    cabinShape.lineTo(1.36, 0.62);
    cabinShape.lineTo(-0.56, 0.64);
  } else {
    cabinShape.moveTo(-1.05, 0);
    cabinShape.lineTo(1.78, 0);
    cabinShape.lineTo(1.58, 0.68);
    cabinShape.lineTo(-0.56, 0.72);
  }
  cabinShape.closePath();

  const cabinGeo = trackGeo(
    new THREE.ExtrudeGeometry(cabinShape, {
      depth: isCoupe ? 1.82 : 1.88,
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
  cabin.position.set(0, isCoupe ? 1.34 : isHyper ? 1.62 : 1.76, isCoupe ? 0.38 : 0.34);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Sleek side mirrors
  const mirrorGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.1, 0.2));
  for (const mx of [-1.18, 1.18]) {
    const mirror = new THREE.Mesh(mirrorGeo, bodyMat);
    mirror.position.set(mx, lowerBodyY + bodyHeight * 0.54, -0.58);
    bodyGroup.add(mirror);
  }

  // 5. Roof armor cap + solar charging strip (or carbon fastback spoiler on GT/Hyper)
  const roofY = isCoupe ? 1.66 : isHyper ? 1.98 : 2.16;
  const roofGeo = trackGeo(new THREE.BoxGeometry(isCoupe ? 1.64 : 1.76, 0.1, isCoupe ? 1.85 : 2.24));
  const roof = new THREE.Mesh(roofGeo, bodyMat);
  roof.position.set(0, roofY, isCoupe ? 0.52 : 0.42);
  bodyGroup.add(roof);

  const solarPanelGeo = trackGeo(new THREE.BoxGeometry(1.26, 0.04, isCoupe ? 1.4 : 1.86));
  const solarPanel = new THREE.Mesh(solarPanelGeo, cyanAccentMat);
  solarPanel.position.set(0, roofY + 0.06, isCoupe ? 0.54 : 0.46);
  bodyGroup.add(solarPanel);

  // 6. Roof expedition lightbar OR aerodynamic GT rear wing
  if (isCoupe || isHyper) {
    const wingGeo = trackGeo(new THREE.BoxGeometry(2.12, 0.08, 0.38));
    const wing = new THREE.Mesh(wingGeo, isCoupe ? accentMat : darkTrimMat);
    wing.position.set(0, lowerBodyY + bodyHeight * 0.68 + (isCoupe ? 0.32 : 0.42), 2.18);
    wing.rotation.x = 0.08;
    bodyGroup.add(wing);

    const strutGeo = trackGeo(new THREE.BoxGeometry(0.1, isCoupe ? 0.34 : 0.44, 0.24));
    for (const sx of [-0.68, 0.68]) {
      const strut = new THREE.Mesh(strutGeo, darkTrimMat);
      strut.position.set(sx, lowerBodyY + bodyHeight * 0.5 + 0.16, 2.12);
      bodyGroup.add(strut);
    }
  } else {
    const lightBarGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.09, 0.14));
    const lightBar = new THREE.Mesh(lightBarGeo, headlightGlowMat);
    lightBar.position.set(0, roofY + 0.08, -0.58);
    bodyGroup.add(lightBar);
  }

  // 7. Side gold shoulder trims & fender flares
  const trimGeo = trackGeo(new THREE.BoxGeometry(isCoupe ? 2.34 : 2.3, 0.07, 4.18));
  const trim = new THREE.Mesh(trimGeo, accentMat);
  trim.position.set(0, lowerBodyY - 0.12, 0);
  bodyGroup.add(trim);

  const fenderGeo = trackGeo(new THREE.BoxGeometry(isCoupe ? 2.44 : 2.42, isCoupe ? 0.22 : 0.28, 1.05));
  const frontFender = new THREE.Mesh(fenderGeo, darkTrimMat);
  frontFender.position.set(0, chassisY + 0.16, -1.48);
  bodyGroup.add(frontFender);

  const rearFender = new THREE.Mesh(fenderGeo, darkTrimMat);
  rearFender.position.set(0, chassisY + 0.16, 1.44);
  bodyGroup.add(rearFender);

  // 8. Front & rear bumpers
  const bumperGeo = trackGeo(new THREE.BoxGeometry(isCoupe ? 2.36 : 2.34, isCoupe ? 0.24 : 0.3, 0.26));
  const frontBumper = new THREE.Mesh(bumperGeo, darkTrimMat);
  frontBumper.position.set(0, chassisY + 0.02, -2.42);
  bodyGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(bumperGeo, darkTrimMat);
  rearBumper.position.set(0, chassisY + 0.02, 2.38);
  bodyGroup.add(rearBumper);

  // 9. Rear spare hybrid energy pod (on SUV only — keeps GT Coupe & Hyper-SUV sleek)
  if (!isCoupe && !isHyper) {
    const spareGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 20));
    spareGeo.rotateX(Math.PI / 2);
    const spare = new THREE.Mesh(spareGeo, darkTrimMat);
    spare.position.set(0, 1.24, 2.38);
    bodyGroup.add(spare);

    const spareRingGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.035, 8, 24));
    const spareRing = new THREE.Mesh(spareRingGeo, cyanAccentMat);
    spareRing.position.set(0, 1.24, 2.52);
    bodyGroup.add(spareRing);
  } else {
    // Sleek glowing cyan rear emblem bar on GT / Hyper-SUV
    const badgeGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.07, 0.08));
    const badge = new THREE.Mesh(badgeGeo, cyanAccentMat);
    badge.position.set(0, lowerBodyY + 0.06, 2.32);
    bodyGroup.add(badge);
  }

  // 10. Full-width futuristic headlights & brake light bar
  const headStripGeo = trackGeo(new THREE.BoxGeometry(1.98, 0.12, 0.08));
  const headStrip = new THREE.Mesh(headStripGeo, headlightGlowMat);
  headStrip.position.set(0, lowerBodyY + 0.08, -2.33);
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

  const brakeStripGeo = trackGeo(new THREE.BoxGeometry(2.12, 0.14, 0.09));
  const brakeStrip = new THREE.Mesh(brakeStripGeo, brakeLightMat);
  brakeStrip.position.set(0, lowerBodyY + (isCoupe ? 0.14 : 0.18), 2.3);
  bodyGroup.add(brakeStrip);

  // Lower brake corner lights
  const cornerBrakeGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.1, 0.1));
  const bl = new THREE.Mesh(cornerBrakeGeo, brakeLightMat);
  bl.position.set(-0.84, lowerBodyY - 0.18, 2.31);
  bodyGroup.add(bl);
  const br = new THREE.Mesh(cornerBrakeGeo, brakeLightMat);
  br.position.set(0.84, lowerBodyY - 0.18, 2.31);
  bodyGroup.add(br);

  // 11. Dual Nitro Thruster Nozzles & dynamic flame cones
  const nozzleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.28, 12));
  nozzleGeo.rotateX(Math.PI / 2);
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.18, 1.85, 10));
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.92);

  const exhaustY = isCoupe ? 0.44 : 0.62;
  const exhaustLeft = new THREE.Object3D();
  exhaustLeft.position.set(-0.62, exhaustY, 2.48);
  bodyGroup.add(exhaustLeft);
  const exhaustRight = new THREE.Object3D();
  exhaustRight.position.set(0.62, exhaustY, 2.48);
  bodyGroup.add(exhaustRight);

  const nitroFlames: THREE.Mesh[] = [];
  [-0.62, 0.62].forEach((ex) => {
    const noz = new THREE.Mesh(nozzleGeo, accentMat);
    noz.position.set(ex, exhaustY, 2.42);
    bodyGroup.add(noz);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, exhaustY, 2.52);
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  });

  // 12. Four composite multi-part wheels (tire + alloy rim + colored brake caliper!)
  const wheelRadius = isCoupe ? 0.44 : 0.49;
  const tireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.34, 20));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius * 0.64, wheelRadius * 0.64, 0.36, 12));
  rimGeo.rotateZ(Math.PI / 2);
  const rimMatCustom = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.rimColor,
      metalness: 0.92,
      roughness: 0.2,
      envMapIntensity: 1.4,
    }),
  );
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.22, 0.16));
  const caliperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.caliperColor,
      emissive: spec.caliperColor,
      emissiveIntensity: 0.4,
      metalness: 0.65,
      roughness: 0.25,
    }),
  );

  // Remove unused rimMat reference (custom rims are generated per vehicle spec below)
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
    pivot.position.set(wp.x, wheelRadius, wp.z);
    root.add(pivot);
    if (wp.front) frontWheelPivots.push(pivot);

    const cal = new THREE.Mesh(caliperGeo, caliperMat);
    cal.position.set(wp.x > 0 ? 0.12 : -0.12, 0.08, -0.14);
    pivot.add(cal);

    const wheelSpin = new THREE.Group();
    pivot.add(wheelSpin);

    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    wheelSpin.add(tire);

    const rim = new THREE.Mesh(rimGeo, rimMatCustom);
    wheelSpin.add(rim);

    wheels.push(wheelSpin);
  }

  // 13. Subtle glowing rear tire speed-trail ribbons (fade in at high speed, drifting & Nitro)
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
  const trailGeo = trackGeo(new THREE.PlaneGeometry(0.32, 6.2));
  trailGeo.rotateX(-Math.PI / 2);
  trailGeo.translate(0, 0, 3.1);
  const tireTrails: THREE.Mesh[] = [];
  [-1.14, 1.14].forEach((tx) => {
    const tr = new THREE.Mesh(trailGeo, tireTrailMat);
    tr.position.set(tx, 0.06, 1.6);
    tr.visible = false;
    root.add(tr);
    tireTrails.push(tr);
  });

  return {
    root,
    bodyGroup,
    shadowMesh,
    shadowMat,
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
 * Shared builder for diverse Yemeni-2076 autonomous traffic vehicles:
 * 0 = Sleek futuristic sedan / taxi (gold stripe)
 * 1 = Modernized electric microbus ("دباب 2076" transit shuttle)
 * 2 = Solar cargo van / utility pickup
 */
export function buildTrafficVehicleParts(): {
  createCar: (colorHex: string, variant?: number | boolean) => THREE.Group;
  dispose: () => void;
} {
  const hullGeo = new THREE.BoxGeometry(1.94, 0.56, 4.15);
  const cabinGeo = new THREE.BoxGeometry(1.64, 0.46, 2.3);
  const dababBodyGeo = new THREE.BoxGeometry(1.92, 1.48, 3.85);
  const dababBandGeo = new THREE.BoxGeometry(1.96, 0.46, 3.4);
  const vanCargoGeo = new THREE.BoxGeometry(2.04, 1.38, 2.8);
  const lightGeo = new THREE.BoxGeometry(1.68, 0.11, 0.08);
  const stripeGeo = new THREE.BoxGeometry(1.98, 0.12, 4.05);
  const solarTopGeo = new THREE.BoxGeometry(1.72, 0.06, 2.3);
  const mirrorGeo = new THREE.BoxGeometry(0.22, 0.08, 0.14);
  const wheelGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.25, 14);
  const lidarGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.11, 8);
  const trafficHubGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.04, 8);
  trafficHubGeo.rotateZ(Math.PI / 2);
  wheelGeo.rotateZ(Math.PI / 2);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#0c1c30',
    metalness: 0.85,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 1.8,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    emissive: '#bae6fd',
    emissiveIntensity: 1.6,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#181a1f',
    roughness: 0.88,
  });
  const goldStripeMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#d97706',
    emissiveIntensity: 0.35,
    metalness: 0.6,
    roughness: 0.3,
  });
  const cyanStripeMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#06b6d4',
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const createdMats: THREE.Material[] = [
    glassMat,
    tailMat,
    headMat,
    tireMat,
    goldStripeMat,
    cyanStripeMat,
  ];

  const createCar = (colorHex: string, variant: number | boolean = 0): THREE.Group => {
    const kind = typeof variant === 'boolean' ? (variant ? 1 : 0) : variant % 3;
    const group = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      metalness: 0.52,
      roughness: 0.24,
      clearcoat: 0.72,
    });
    createdMats.push(paint);

    if (kind === 1) {
      // Iconic modernized Yemeni electric microbus (دباب 2076)
      const body = new THREE.Mesh(dababBodyGeo, paint);
      body.position.y = 1.1;
      body.castShadow = true;
      group.add(body);

      const glassBand = new THREE.Mesh(dababBandGeo, glassMat);
      glassBand.position.set(0, 1.38, -0.05);
      group.add(glassBand);

      const transitStrip = new THREE.Mesh(stripeGeo, cyanStripeMat);
      transitStrip.scale.set(0.99, 0.8, 0.95);
      transitStrip.position.y = 0.82;
      group.add(transitStrip);

      const head = new THREE.Mesh(lightGeo, headMat);
      head.position.set(0, 0.68, -1.94);
      group.add(head);

      const tail = new THREE.Mesh(lightGeo, tailMat);
      tail.position.set(0, 0.76, 1.94);
      group.add(tail);
    } else if (kind === 2) {
      // Solar cargo van / utility pickup
      const base = new THREE.Mesh(hullGeo, paint);
      base.position.y = 0.58;
      base.castShadow = true;
      group.add(base);

      const cargo = new THREE.Mesh(vanCargoGeo, paint);
      cargo.position.set(0, 1.24, 0.55);
      cargo.castShadow = true;
      group.add(cargo);

      const cab = new THREE.Mesh(cabinGeo, glassMat);
      cab.position.set(0, 1.08, -0.82);
      cab.scale.set(1.02, 1.1, 0.65);
      group.add(cab);

      const solarTop = new THREE.Mesh(solarTopGeo, cyanStripeMat);
      solarTop.position.set(0, 1.95, 0.55);
      group.add(solarTop);

      const head = new THREE.Mesh(lightGeo, headMat);
      head.position.set(0, 0.64, -2.1);
      group.add(head);

      const tail = new THREE.Mesh(lightGeo, tailMat);
      tail.position.set(0, 0.78, 2.1);
      group.add(tail);
    } else {
      // Sleek futuristic sedan / Yemeni taxi
      const hull = new THREE.Mesh(hullGeo, paint);
      hull.position.y = 0.56;
      hull.castShadow = true;
      group.add(hull);

      const cab = new THREE.Mesh(cabinGeo, glassMat);
      cab.position.set(0, 0.99, 0.16);
      group.add(cab);

      const stripe = new THREE.Mesh(stripeGeo, goldStripeMat);
      stripe.position.y = 0.58;
      group.add(stripe);

      const mL = new THREE.Mesh(mirrorGeo, paint);
      mL.position.set(-1.04, 0.88, -0.62);
      const mR = new THREE.Mesh(mirrorGeo, paint);
      mR.position.set(1.04, 0.88, -0.62);
      group.add(mL, mR);

      const head = new THREE.Mesh(lightGeo, headMat);
      head.position.set(0, 0.62, -2.09);
      group.add(head);

      const tail = new THREE.Mesh(lightGeo, tailMat);
      tail.position.set(0, 0.66, 2.09);
      group.add(tail);
    }

    // 2076 Autonomous Roof LiDAR Sensor Pod + Glowing Aero Wheel Hubs
    const lidarBase = new THREE.Mesh(lidarGeo, cyanStripeMat);
    lidarBase.position.set(0, kind === 1 ? 1.88 : kind === 2 ? 2.02 : 1.38, kind === 2 ? -0.7 : 0.05);
    group.add(lidarBase);

    const wCoords = [
      [-0.95, -1.2],
      [0.95, -1.2],
      [-0.95, 1.2],
      [0.95, 1.2],
    ];
    for (const [wx, wz] of wCoords) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.37, wz);
      group.add(w);

      const hub = new THREE.Mesh(trafficHubGeo, kind === 1 ? cyanStripeMat : goldStripeMat);
      hub.position.set(wx + (wx < 0 ? -0.14 : 0.14), 0.37, wz);
      group.add(hub);
    }
    return group;
  };

  return {
    createCar,
    dispose: () => {
      hullGeo.dispose();
      cabinGeo.dispose();
      dababBodyGeo.dispose();
      dababBandGeo.dispose();
      vanCargoGeo.dispose();
      lightGeo.dispose();
      stripeGeo.dispose();
      solarTopGeo.dispose();
      mirrorGeo.dispose();
      wheelGeo.dispose();
      lidarGeo.dispose();
      trafficHubGeo.dispose();
      createdMats.forEach((m) => m.dispose());
    },
  };
}
