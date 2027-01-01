import * as THREE from 'three';
import { CityConfig, LandmarkNode, LocalizedText } from '../types/game';
import { CanvasSignGenerator } from './CanvasSignGenerator';
import { buildAlSalehMosque2076 } from './landmarks/AlSalehMosqueBuilder';
import { LIGHTING_CONFIG } from './lightingConfig';

export interface EnergyOrb {
  mesh: THREE.Group;
  distanceMeters: number;
  laneOffset: number;
  collected: boolean;
  baseY: number;
}

export interface SkyTaxi {
  mesh: THREE.Group;
  baseMeter: number;
  meterOffset: number;
  altitude: number;
  lateralSpan: number;
  phase: number;
  speed: number;
  direction: 1 | -1;
}

export interface SwayingFoliage {
  crown: THREE.Object3D;
  baseRotX: number;
  baseRotZ: number;
  phase: number;
  amplitude: number;
}

export interface PedestrianAgent {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  distanceMeters: number;
  side: 1 | -1;
  lateralOffset: number;
  speed: number;
  direction: 1 | -1;
  phase: number;
}

export interface BuiltBranchRoad {
  id: string;
  name: LocalizedText;
  curve: THREE.CatmullRomCurve3;
  roadWidth: number;
}

export interface BuiltCityWorld {
  root: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  curveLength: number;
  roadWidthAt: (meter: number) => number;
  branches: BuiltBranchRoad[];
  orbs: EnergyOrb[];
  monorailTrain: THREE.Group;
  monorailCurve: THREE.CatmullRomCurve3;
  windTurbineBlades: THREE.Object3D[];
  droneShowGroup: THREE.Group;
  roundaboutMonuments: THREE.Object3D[];
  skyTaxis: SkyTaxi[];
  swayingFoliage: SwayingFoliage[];
  pedestrians: PedestrianAgent[];
  dustPoints: THREE.Points;
  dustMaterial: THREE.PointsMaterial;
  emissiveMaterials: THREE.MeshStandardMaterial[];
  rampChevronTex: THREE.CanvasTexture;
  roadMat: THREE.MeshStandardMaterial;
  dryRoughTex: THREE.Texture;
  wetRoughTex: THREE.Texture;
  startLights: THREE.MeshStandardMaterial[];
  spotlightDrones: THREE.Object3D[];
  resetOrbs: () => void;
  dispose: () => void;
}

const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Deterministic PRNG so Sanaa looks identical and balanced on every run.
 */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildCityWorld(
  city: CityConfig,
  signGen: CanvasSignGenerator,
  maxAnisotropy = 8,
): BuiltCityWorld {
  const rand = mulberry32(207601);
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const texLoader = new THREE.TextureLoader();
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const loadPbrTex = (url: string, rx: number, ry: number, isColor: boolean): THREE.Texture => {
    const tex = texLoader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = aniso;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    textures.push(tex);
    return tex;
  };

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    if (m instanceof THREE.MeshStandardMaterial && m.emissiveIntensity > 0) {
      emissiveMaterials.push(m);
    }
    return m;
  };

  // Build main CatmullRomCurve3 spline
  const splinePts = city.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(splinePts, false, 'catmullrom', 0.35);
  const curveLength = curve.getLength();

  // Helper to interpolate width multiplier using cumulative path distance (better aligned with curveLength)
  const controlMeters: number[] = [0];
  for (let i = 1; i < city.controlPoints.length; i++) {
    const a = city.controlPoints[i - 1];
    const b = city.controlPoints[i];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    controlMeters.push(controlMeters[i - 1] + segLen);
  }
  const maxCtrlMeter = controlMeters[controlMeters.length - 1] || city.totalMeters;
  const roadWidthAt = (meter: number): number => {
    const clamped = Math.max(0, Math.min(maxCtrlMeter, meter));
    let mult = 1;
    for (let i = 0; i < controlMeters.length - 1; i++) {
      const m0 = controlMeters[i];
      const m1 = controlMeters[i + 1];
      if (clamped >= m0 && clamped <= m1) {
        const f = m1 > m0 ? (clamped - m0) / (m1 - m0) : 0;
        const w0 = city.controlPoints[i].widthMultiplier ?? 1;
        const w1 = city.controlPoints[i + 1].widthMultiplier ?? 1;
        mult = w0 + (w1 - w0) * f;
        break;
      }
    }
    return city.baseRoadWidth * mult;
  };

  // Shared 2076 Photorealistic PBR materials — obsidian smart-solar asphalt & illuminated basalt sidewalks
  const asphaltAlbedo = loadPbrTex('./textures/asphalt_2076.webp', 2, 130, true);
  const asphaltNormal = loadPbrTex('./textures/asphalt_2076_normal.webp', 2, 130, false);
  const roadRough = signGen.createRoadRoughnessTexture();
  const wetRoughTex = loadPbrTex('./textures/asphalt_wet_rough.webp', 2, 130, false);
  const nuqumRockAlbedo = loadPbrTex('./textures/nuqum_rock.webp', 3, 2, true);
  const nuqumRockNormal = loadPbrTex('./textures/nuqum_rock_normal.webp', 3, 2, false);
  const babWallAlbedo = loadPbrTex('./textures/bab_al_yemen_wall.webp', 2.4, 1.4, true);
  const babWallNormal = loadPbrTex('./textures/bab_al_yemen_wall_normal.webp', 2.4, 1.4, false);
  const facadeGlassAlbedo = loadPbrTex('./textures/facade_glass_yemen.webp', 1.4, 2.2, true);
  const facadeGlassNormal = loadPbrTex('./textures/facade_glass_yemen_normal.webp', 1.4, 2.2, false);
  const racingCurbRedTex = loadPbrTex('./textures/racing_curb_red.webp', 1, 95, true);
  const racingCurbBlueTex = loadPbrTex('./textures/racing_curb_blue.webp', 1, 45, true);

  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: LIGHTING_CONFIG.asphalt.color,
      map: asphaltAlbedo,
      normalMap: asphaltNormal,
      normalScale: new THREE.Vector2(
        LIGHTING_CONFIG.asphalt.normalScale,
        LIGHTING_CONFIG.asphalt.normalScale,
      ),
      roughnessMap: roadRough,
      roughness: LIGHTING_CONFIG.asphalt.roughness,
      metalness: LIGHTING_CONFIG.asphalt.metalness,
      envMapIntensity: LIGHTING_CONFIG.asphalt.envMapIntensity,
    }),
  );

  const sidewalkAlbedo = loadPbrTex('./textures/sidewalk_2076.webp', 1, 145, true);
  const sidewalkNormal = loadPbrTex('./textures/sidewalk_2076_normal.webp', 1, 145, false);
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ded7cb',
      map: sidewalkAlbedo,
      normalMap: sidewalkNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      emissive: '#38bdf8',
      emissiveMap: sidewalkAlbedo,
      emissiveIntensity: 0.08,
      roughness: 0.82,
      metalness: 0.08,
      envMapIntensity: 0.4,
    }),
  );
  const racingCurbRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: racingCurbRedTex,
      roughness: 0.62,
      metalness: 0.12,
      emissive: '#ef4444',
      emissiveMap: racingCurbRedTex,
      emissiveIntensity: 0.22,
    }),
  );
  const racingCurbBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: racingCurbBlueTex,
      roughness: 0.62,
      metalness: 0.12,
      emissive: '#38bdf8',
      emissiveMap: racingCurbBlueTex,
      emissiveIntensity: 0.22,
    }),
  );
  const railGlowGold = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f59e0b',
      emissiveIntensity: 0.88,
      roughness: 0.3,
      metalness: 0.55,
    }),
  );
  const railGlowCyan = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#06b6d4',
      emissive: '#06b6d4',
      emissiveIntensity: 0.92,
      roughness: 0.3,
      metalness: 0.55,
    }),
  );
  const glassGuardMatL = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      emissive: '#f59e0b',
      emissiveIntensity: 0.28,
      roughness: 0.12,
      metalness: 0.3,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const glassGuardMatR = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      emissive: '#06b6d4',
      emissiveIntensity: 0.34,
      roughness: 0.12,
      metalness: 0.3,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const stoneGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d9a441',
      metalness: 0.78,
      roughness: 0.26,
    }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1f2430',
      metalness: 0.65,
      roughness: 0.35,
    }),
  );
  const heritageBrickMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e6cfc0',
      map: babWallAlbedo,
      normalMap: babWallNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.84,
      metalness: 0.06,
      envMapIntensity: 0.38,
    }),
  );
  const gypsumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f0e7d8',
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  const startLights: THREE.MeshStandardMaterial[] = [];
  const spotlightDrones: THREE.Object3D[] = [];

  // 1. ROAD RIBBON + RAISED CURBS + GLOWING GUARDRAILS + CONTINUOUS TERRAIN
  const segments = 240;
  const roadPos: number[] = [];
  const roadUv: number[] = [];
  const roadIdx: number[] = [];

  const terrainPos: number[] = [];
  const terrainColor: number[] = [];
  const terrainIdx: number[] = [];

  const railLeftPos: number[] = [];
  const railRightPos: number[] = [];
  const railLeftIdx: number[] = [];
  const railRightIdx: number[] = [];
  const railTopLPos: number[] = [];
  const railTopRPos: number[] = [];

  const apexLeftPos: number[] = [];
  const apexRightPos: number[] = [];
  const apexUv: number[] = [];
  const apexLeftIdx: number[] = [];
  const apexRightIdx: number[] = [];

  const curbLeftPos: number[] = [];
  const curbRightPos: number[] = [];
  const curbUv: number[] = [];
  const curbIdx: number[] = [];

  const groundColNear = new THREE.Color('#6b4f3a');
  const groundColFar = new THREE.Color('#4a382c');
  const groundColPark = new THREE.Color('#2d5a3b');

  // Compact approach apron behind Meter 0 framed by the South Checkpoint Barrier at z = +26
  const prePts = [
    new THREE.Vector3(city.controlPoints[0].x, city.controlPoints[0].y, city.controlPoints[0].z + 48),
    new THREE.Vector3(city.controlPoints[0].x, city.controlPoints[0].y, city.controlPoints[0].z + 24),
  ];
  const fullPts = [...prePts, ...splinePts];
  const fullRoadCurve = new THREE.CatmullRomCurve3(fullPts, false, 'catmullrom', 0.35);
  const preOffset = 48;
  const fullLength = fullRoadCurve.getLength();

  for (let i = 0; i <= segments; i++) {
    const tFull = i / segments;
    const distFromStart = tFull * fullLength - preOffset;
    const meter = Math.max(0, Math.min(city.totalMeters, distFromStart));
    fullRoadCurve.getPointAt(tFull, _pt);
    fullRoadCurve.getTangentAt(tFull, _tan);
    _right.crossVectors(_tan, _up).normalize();

    const halfW = roadWidthAt(meter) * 0.5;
    const lx = _pt.x - _right.x * halfW;
    const ly = _pt.y + 0.02;
    const lz = _pt.z - _right.z * halfW;
    const rx = _pt.x + _right.x * halfW;
    const ry = _pt.y + 0.02;
    const rz = _pt.z + _right.z * halfW;

    roadPos.push(lx, ly, lz, rx, ry, rz);
    roadUv.push(0, tFull, 1, tFull);

    // Wide 4.2m raised 2076 basalt-sandstone pedestrian promenades on both sides
    const cW = 4.2;
    curbLeftPos.push(
      lx - _right.x * cW, ly + 0.32, lz - _right.z * cW,
      lx, ly + 0.32, lz,
    );
    curbRightPos.push(
      rx, ly + 0.32, rz,
      rx + _right.x * cW, ly + 0.32, rz + _right.z * cW,
    );
    curbUv.push(0, tFull, 1, tFull);

    // Serrated racing apex curbs lining asphalt edges (red/white high-contrast visual speed cues)
    const apexW = 0.85;
    apexLeftPos.push(
      lx - _right.x * apexW, ly + 0.08, lz - _right.z * apexW,
      lx + _right.x * 0.12, ly + 0.06, lz + _right.z * 0.12,
    );
    apexRightPos.push(
      rx - _right.x * 0.12, ly + 0.06, rz - _right.z * 0.12,
      rx + _right.x * apexW, ly + 0.08, rz + _right.z * apexW,
    );
    apexUv.push(0, tFull, 1, tFull);

    // Sleek tempered-glass safety barrier panels + top glowing LED handrail
    const gOff = halfW + 0.85;
    railLeftPos.push(
      _pt.x - _right.x * gOff, ly + 0.34, _pt.z - _right.z * gOff,
      _pt.x - _right.x * gOff, ly + 1.24, _pt.z - _right.z * gOff,
    );
    railRightPos.push(
      _pt.x + _right.x * gOff, ly + 0.34, _pt.z + _right.z * gOff,
      _pt.x + _right.x * gOff, ly + 1.24, _pt.z + _right.z * gOff,
    );
    railTopLPos.push(
      _pt.x - _right.x * gOff, ly + 1.22, _pt.z - _right.z * gOff,
      _pt.x - _right.x * gOff, ly + 1.36, _pt.z - _right.z * gOff,
    );
    railTopRPos.push(
      _pt.x + _right.x * gOff, ly + 1.22, _pt.z + _right.z * gOff,
      _pt.x + _right.x * gOff, ly + 1.36, _pt.z + _right.z * gOff,
    );

    // Continuous valley terrain spanning wide outside road (kept strictly below asphalt at shoulders!)
    const offsets = [-230, -96, -halfW - 0.8, halfW + 0.8, 96, 230];
    const heights = [42, 1.4, -0.42, -0.42, 1.4, 46];
    const inEcoPark = meter > 890 && meter < 1160;
    offsets.forEach((off, oi) => {
      const wave =
        oi === 2 || oi === 3
          ? 0
          : Math.sin(i * 0.25 + oi * 1.3) * (Math.abs(off) > 80 ? 8 : 0.35);
      terrainPos.push(
        _pt.x + _right.x * off,
        _pt.y + heights[oi] + wave,
        _pt.z + _right.z * off,
      );
      const col = oi >= 4 && inEcoPark ? groundColPark : oi === 0 || oi === 5 ? groundColFar : groundColNear;
      terrainColor.push(col.r, col.g, col.b);
    });

    if (i < segments) {
      const b = i * 2;
      roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      curbIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      const isLeftJunctionGap = (city.branches ?? []).some(
        (br) =>
          Math.abs(meter - br.exitJunctionMeter) < 38 ||
          Math.abs(meter - br.rejoinJunctionMeter) < 38,
      );
      if (!isLeftJunctionGap) {
        railLeftIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        apexLeftIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
      railRightIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      apexRightIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);

      const tb = i * 6;
      for (let j = 0; j < 5; j++) {
        terrainIdx.push(
          tb + j, tb + j + 1, tb + j + 6,
          tb + j + 1, tb + j + 7, tb + j + 6,
        );
      }
    }
  }

  const roadGeo = trackGeo(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // Illuminated 2076 Sidewalk Promenades with PBR UVs
  const cLeftGeo = trackGeo(new THREE.BufferGeometry());
  cLeftGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbLeftPos, 3));
  cLeftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUv, 2));
  cLeftGeo.setIndex(curbIdx);
  cLeftGeo.computeVertexNormals();
  const cLeftMesh = new THREE.Mesh(cLeftGeo, curbMat);
  cLeftMesh.receiveShadow = true;
  root.add(cLeftMesh);

  const cRightGeo = trackGeo(new THREE.BufferGeometry());
  cRightGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbRightPos, 3));
  cRightGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUv, 2));
  cRightGeo.setIndex(curbIdx);
  cRightGeo.computeVertexNormals();
  const cRightMesh = new THREE.Mesh(cRightGeo, curbMat);
  cRightMesh.receiveShadow = true;
  root.add(cRightMesh);

  // Serrated Racing Apex Curbs (red/white left + blue/white right echoing concept images)
  const apexLGeo = trackGeo(new THREE.BufferGeometry());
  apexLGeo.setAttribute('position', new THREE.Float32BufferAttribute(apexLeftPos, 3));
  apexLGeo.setAttribute('uv', new THREE.Float32BufferAttribute(apexUv, 2));
  apexLGeo.setIndex(apexLeftIdx);
  apexLGeo.computeVertexNormals();
  root.add(new THREE.Mesh(apexLGeo, racingCurbRedMat));

  const apexRGeo = trackGeo(new THREE.BufferGeometry());
  apexRGeo.setAttribute('position', new THREE.Float32BufferAttribute(apexRightPos, 3));
  apexRGeo.setAttribute('uv', new THREE.Float32BufferAttribute(apexUv, 2));
  apexRGeo.setIndex(apexRightIdx);
  apexRGeo.computeVertexNormals();
  root.add(new THREE.Mesh(apexRGeo, racingCurbBlueMat));

  // Futuristic 2076 Smart-Highway Glowing Solar Lane Dashes (center + outer lane guides)
  const dashGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.04, 4.4));
  const dashSpacing = 14;
  const dashCount = Math.floor(curveLength / dashSpacing);
  const centerDashIM = new THREE.InstancedMesh(dashGeo, railGlowCyan, dashCount);
  const laneGuideIM = new THREE.InstancedMesh(dashGeo, railGlowGold, dashCount * 2);
  let lgi = 0;
  for (let i = 0; i < dashCount; i++) {
    const meter = i * dashSpacing + 7;
    const t = Math.min(0.998, meter / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const yaw = Math.atan2(_tan.x, _tan.z);

    _dummy.position.set(_pt.x, _pt.y + 0.055, _pt.z);
    _dummy.rotation.set(0, yaw, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    centerDashIM.setMatrixAt(i, _dummy.matrix);

    const laneOff = roadWidthAt(meter) * 0.25;
    for (const s of [-1, 1]) {
      _dummy.position.set(_pt.x + _right.x * laneOff * s, _pt.y + 0.05, _pt.z + _right.z * laneOff * s);
      _dummy.scale.set(0.65, 1, 0.72);
      _dummy.updateMatrix();
      laneGuideIM.setMatrixAt(lgi++, _dummy.matrix);
    }
  }
  centerDashIM.computeBoundingSphere();
  laneGuideIM.computeBoundingSphere();
  root.add(centerDashIM, laneGuideIM);

  // Translucent glass-paneled safety guardrails + glowing top LED handrail strips
  const railMatL = trackMat(railGlowGold.clone());
  railMatL.side = THREE.DoubleSide;
  const railMatR = trackMat(railGlowCyan.clone());
  railMatR.side = THREE.DoubleSide;

  const rLeftGeo = trackGeo(new THREE.BufferGeometry());
  rLeftGeo.setAttribute('position', new THREE.Float32BufferAttribute(railLeftPos, 3));
  rLeftGeo.setIndex(railLeftIdx);
  rLeftGeo.computeVertexNormals();
  root.add(new THREE.Mesh(rLeftGeo, glassGuardMatL));

  const rRightGeo = trackGeo(new THREE.BufferGeometry());
  rRightGeo.setAttribute('position', new THREE.Float32BufferAttribute(railRightPos, 3));
  rRightGeo.setIndex(railRightIdx);
  rRightGeo.computeVertexNormals();
  root.add(new THREE.Mesh(rRightGeo, glassGuardMatR));

  const rTopLGeo = trackGeo(new THREE.BufferGeometry());
  rTopLGeo.setAttribute('position', new THREE.Float32BufferAttribute(railTopLPos, 3));
  rTopLGeo.setIndex(railLeftIdx);
  rTopLGeo.computeVertexNormals();
  root.add(new THREE.Mesh(rTopLGeo, railMatL));

  const rTopRGeo = trackGeo(new THREE.BufferGeometry());
  rTopRGeo.setAttribute('position', new THREE.Float32BufferAttribute(railTopRPos, 3));
  rTopRGeo.setIndex(railRightIdx);
  rTopRGeo.computeVertexNormals();
  root.add(new THREE.Mesh(rTopRGeo, railMatR));

  // Instanced vertical steel stanchion posts anchoring the glass guardrails every 10m
  const postSpacing = 10;
  const postMatrices: THREE.Matrix4[] = [];
  const curveChevMatrices: THREE.Matrix4[] = [];
  const prevTan = new THREE.Vector3();
  const curTan = new THREE.Vector3();
  for (let meter = 12; meter < city.totalMeters - 20; meter += postSpacing) {
    const t = Math.min(0.996, meter / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, curTan);
    _right.crossVectors(curTan, _up).normalize();
    const gOff = roadWidthAt(meter) * 0.5 + 0.85;
    const isLeftGap = (city.branches ?? []).some(
      (br) =>
        Math.abs(meter - br.exitJunctionMeter) < 38 ||
        Math.abs(meter - br.rejoinJunctionMeter) < 38,
    );
    const yaw = Math.atan2(curTan.x, curTan.z);
    for (const side of [-1, 1]) {
      if (side === -1 && isLeftGap) continue;
      _dummy.position.set(_pt.x + _right.x * gOff * side, _pt.y + 0.84, _pt.z + _right.z * gOff * side);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      postMatrices.push(_dummy.matrix.clone());
    }
    // Auto-place glowing amber curve warning chevron boards along outer edge of sharp bends
    if (meter > 120 && meter % 20 === 12) {
      const tPrev = Math.max(0.002, (meter - 45) / curveLength);
      curve.getTangentAt(tPrev, prevTan);
      const turn = prevTan.x * curTan.z - prevTan.z * curTan.x;
      if (Math.abs(turn) > 0.095) {
        const outerSide = turn > 0 ? 1 : -1;
        if (!(outerSide === -1 && isLeftGap)) {
          _dummy.position.set(
            _pt.x + _right.x * (gOff + 1.15) * outerSide,
            _pt.y + 1.75,
            _pt.z + _right.z * (gOff + 1.15) * outerSide,
          );
          _dummy.rotation.set(0, yaw + (outerSide > 0 ? -0.35 : 0.35), 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          curveChevMatrices.push(_dummy.matrix.clone());
        }
      }
    }
  }
  const railPostGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.08, 0.14));
  const railPostIM = new THREE.InstancedMesh(railPostGeo, darkMetalMat, postMatrices.length);
  postMatrices.forEach((m, i) => railPostIM.setMatrixAt(i, m));
  railPostIM.computeBoundingSphere();
  root.add(railPostIM);

  if (curveChevMatrices.length > 0) {
    const chevTex = signGen.createShopSign('◄◄◄', '>>>', '#fbbf24', '#14171f');
    const chevMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: chevTex,
        emissive: '#f59e0b',
        emissiveMap: chevTex,
        emissiveIntensity: 0.95,
        roughness: 0.3,
      }),
    );
    const chevGeo = trackGeo(new THREE.BoxGeometry(1.6, 0.9, 0.14));
    const chevIM = new THREE.InstancedMesh(chevGeo, chevMat, curveChevMatrices.length);
    curveChevMatrices.forEach((m, i) => chevIM.setMatrixAt(i, m));
    chevIM.computeBoundingSphere();
    root.add(chevIM);
  }

  // Valley terrain mesh
  const terrainGeo = trackGeo(new THREE.BufferGeometry());
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(terrainPos, 3));
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(terrainColor, 3));
  terrainGeo.setIndex(terrainIdx);
  terrainGeo.computeVertexNormals();
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // 2. JABAL NUQUM (EAST) & JABAL AYBAN (WEST) ROCK-TEXTURED TERRACED MESAS + SOLAR & WIND
  const windTurbineBlades: THREE.Object3D[] = [];
  // Flat-topped terraced mountain frustum (authentic Yemeni highland silhouette!)
  const mountainGeo = trackGeo(new THREE.CylinderGeometry(0.32, 1.0, 1, 9));
  const turbineMastGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.95, 34, 6));
  const turbineBaseGeo = trackGeo(new THREE.CylinderGeometry(2.6, 3.2, 4, 8));
  const turbineBladeGeo = trackGeo(new THREE.BoxGeometry(0.65, 13.5, 0.25));
  const solarPanelGeo = trackGeo(new THREE.BoxGeometry(12, 0.35, 6));
  const turbineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35, metalness: 0.4 }));
  const solarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0f2b48',
      emissive: '#0284c7',
      emissiveIntensity: 0.65,
      metalness: 0.85,
      roughness: 0.2,
    }),
  );

  for (const mtn of city.mountains) {
    const ridgeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: mtn.ridgeColor,
        map: nuqumRockAlbedo,
        normalMap: nuqumRockNormal,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughness: 0.92,
        metalness: 0.04,
      }),
    );
    const sideSign = mtn.side === 'east' ? 1 : -1;
    const peakCount = 26;
    for (let p = 0; p < peakCount; p++) {
      const t = p / (peakCount - 1);
      curve.getPointAt(t, _pt);
      const radius = 42 + rand() * 34;
      const height =
        mtn.peakHeightMin + rand() * (mtn.peakHeightMax - mtn.peakHeightMin) * 0.88;
      const peak = new THREE.Mesh(mountainGeo, ridgeMat);
      const px = _pt.x + sideSign * (Math.abs(mtn.baseOffsetX) + (rand() - 0.3) * 44);
      const pz = _pt.z + (rand() - 0.5) * 30;
      peak.position.set(px, _pt.y + height * 0.42 - 8, pz);
      peak.scale.set(radius, height, radius * (0.85 + rand() * 0.5));
      peak.rotation.y = rand() * Math.PI * 2;
      root.add(peak);

      // Firmly grounded wind turbines anchored on top of the jabal plateau
      if (mtn.windTurbines && p % 4 === 1) {
        const crestY = peak.position.y + height * 0.5 - 1.5;
        const base = new THREE.Mesh(turbineBaseGeo, darkMetalMat);
        base.position.set(px, crestY, pz);
        root.add(base);

        const mast = new THREE.Mesh(turbineMastGeo, turbineMat);
        mast.position.set(px, crestY + 16, pz);
        root.add(mast);

        const hub = new THREE.Group();
        hub.position.set(0, 17, 1.3);
        mast.add(hub);
        for (let b = 0; b < 3; b++) {
          const bladePivot = new THREE.Group();
          bladePivot.rotation.z = (b * Math.PI * 2) / 3;
          const blade = new THREE.Mesh(turbineBladeGeo, turbineMat);
          blade.position.y = 6.5;
          bladePivot.add(blade);
          hub.add(bladePivot);
        }
        const beacon = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.65, 8, 8)),
          railGlowGold,
        );
        hub.add(beacon);
        windTurbineBlades.push(hub);
      }

      // Add solar hillside arrays
      if (mtn.solarArrays && p % 3 === 0) {
        const array = new THREE.Mesh(solarPanelGeo, solarMat);
        array.position.set(
          _pt.x + sideSign * (Math.abs(mtn.baseOffsetX) * 0.68),
          _pt.y + 8 + rand() * 14,
          pz,
        );
        array.rotation.z = sideSign * -0.45;
        array.rotation.y = sideSign * 0.2;
        root.add(array);
      }
    }
  }

  // 3. INSTANCED SMART STREETLIGHTS ALONG BOTH SIDES (clear of start camera & Hizyaz Gate)
  const lightSpacing = 44;
  const firstLightMeter = 68;
  const lightPairs = Math.max(0, Math.floor((curveLength - firstLightMeter) / lightSpacing));
  const poleCount = lightPairs * 2;
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 8.6, 6));
  const armGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.16, 0.24));
  const lampHeadGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.18, 0.45));

  const polesIM = new THREE.InstancedMesh(poleGeo, darkMetalMat, poleCount);
  const armsIM = new THREE.InstancedMesh(armGeo, darkMetalMat, poleCount);
  const lampsIM = new THREE.InstancedMesh(
    lampHeadGeo,
    trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fff4d6',
        emissive: '#f59e0b',
        emissiveIntensity: 1.15,
      }),
    ),
    poleCount,
  );

  let pi = 0;
  for (let i = 0; i < lightPairs; i++) {
    const meter = i * lightSpacing + firstLightMeter;
    const t = Math.min(0.999, meter / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const halfW = roadWidthAt(meter) * 0.5 + 1.8;
    const yaw = Math.atan2(_tan.x, _tan.z);

    for (const side of [-1, 1]) {
      const px = _pt.x + _right.x * halfW * side;
      const pz = _pt.z + _right.z * halfW * side;

      _dummy.position.set(px, _pt.y + 4.3, pz);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      polesIM.setMatrixAt(pi, _dummy.matrix);

      _dummy.position.set(px - _right.x * side * 1.1, _pt.y + 8.5, pz - _right.z * side * 1.1);
      _dummy.updateMatrix();
      armsIM.setMatrixAt(pi, _dummy.matrix);

      _dummy.position.set(px - _right.x * side * 1.8, _pt.y + 8.38, pz - _right.z * side * 1.8);
      _dummy.updateMatrix();
      lampsIM.setMatrixAt(pi, _dummy.matrix);
      pi++;
    }
  }
  polesIM.computeBoundingSphere();
  armsIM.computeBoundingSphere();
  lampsIM.computeBoundingSphere();
  root.add(polesIM, armsIM, lampsIM);

  // 4. INSTANCED 2076 NEO-HERITAGE YEMENI SKYSCRAPERS (PHOTOREALISTIC PBR ALBEDO + NORMAL RELIEF)
  const facade2076Albedo = loadPbrTex('./textures/facade_2076.webp', 1.6, 2.6, true);
  const facade2076Normal = loadPbrTex('./textures/facade_2076_normal.webp', 1.6, 2.6, false);
  const facadeStone = signGen.createSanaaFacadeTexture('stone');
  const facadeTerra = signGen.createSanaaFacadeTexture('terracotta');

  const bldgMatStone = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f2e8da',
      map: facade2076Albedo,
      normalMap: facade2076Normal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.72,
      metalness: 0.14,
      envMapIntensity: 0.45,
      emissive: '#ffb84d',
      emissiveMap: facadeStone,
      emissiveIntensity: 0.24,
    }),
  );
  const bldgMatTerra = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e0b193',
      map: facade2076Albedo,
      normalMap: facade2076Normal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.74,
      metalness: 0.12,
      envMapIntensity: 0.42,
      emissive: '#ff944d',
      emissiveMap: facadeTerra,
      emissiveIntensity: 0.26,
    }),
  );
  const bldgMatNeo = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d8e8ff',
      map: facadeGlassAlbedo,
      normalMap: facadeGlassNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.28,
      metalness: 0.62,
      envMapIntensity: 0.85,
      emissive: '#fbbf24',
      emissiveMap: facadeGlassAlbedo,
      emissiveIntensity: 0.28,
    }),
  );
  const storefrontTex = signGen.createGroundStorefrontTexture();
  const basaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f5f0e8',
      map: storefrontTex,
      emissive: '#f59e0b',
      emissiveMap: storefrontTex,
      emissiveIntensity: 0.18,
      roughness: 0.84,
      metalness: 0.08,
    }),
  );
  const uplightGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffd27a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.88,
      roughness: 0.3,
    }),
  );

  const bldgGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const placements: Array<{ x: number; y: number; z: number; w: number; h: number; d: number; yaw: number; type: number; isHeritage: boolean; isHub: boolean }> = [];

  for (let meter = 65; meter < city.totalMeters - 60; meter += 26) {
    // Leave scenic open zones right inside Hospital/Eco-Park center
    const t = Math.min(0.999, meter / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const halfW = roadWidthAt(meter) * 0.5;
    const yaw = Math.atan2(_tan.x, _tan.z);

    for (const side of [-1, 1]) {
      // Skip right side at Al-Sabeen Eco-Park & left side at Hospital pad and West Hadda junctions
      if (meter > 920 && meter < 1130 && side === 1) continue;
      if (meter > 930 && meter < 1100 && side === -1) continue;
      if (meter > 1475 && meter < 1615 && side === -1) continue;
      // Extra heritage density near Bab Al-Yemen!
      const isHeritage = meter > 1920;
      const isHub = meter > 1350 && meter < 1720;

      const offsetDist = halfW + 14 + rand() * 20;
      const bx = _pt.x + _right.x * offsetDist * side;
      const bz = _pt.z + _right.z * offsetDist * side;
      const w = 9 + rand() * 9;
      const d = 10 + rand() * 9;
      const h = isHeritage ? 18 + rand() * 22 : isHub ? 24 + rand() * 34 : 14 + rand() * 22;
      const type = isHeritage
        ? rand() < 0.5 ? 0 : 1
        : isHub
          ? rand() < 0.65 ? 2 : 1
          : Math.floor(rand() * 3);

      placements.push({ x: bx, y: _pt.y, z: bz, w, h, d, yaw, type, isHeritage, isHub });
    }
  }

  const buckets: [typeof placements, typeof placements, typeof placements] = [[], [], []];
  placements.forEach((p) => buckets[p.type].push(p));
  const bldgMats = [bldgMatStone, bldgMatTerra, bldgMatNeo];

  // Main tower shafts (instanced per facade material)
  buckets.forEach((list, idx) => {
    if (list.length === 0) return;
    const im = new THREE.InstancedMesh(bldgGeo, bldgMats[idx], list.length);
    im.castShadow = false;
    im.receiveShadow = true;
    list.forEach((p, i) => {
      _dummy.position.set(p.x, p.y + p.h * 0.5 - 0.5, p.z);
      _dummy.rotation.set(0, p.yaw, 0);
      _dummy.scale.set(p.w, p.h, p.d);
      _dummy.updateMatrix();
      im.setMatrixAt(i, _dummy.matrix);
      const tint = 0.9 + rand() * 0.16;
      _color.setRGB(tint, tint * (0.96 + rand() * 0.06), tint);
      im.setColorAt(i, _color);
    });
    im.computeBoundingSphere();
    root.add(im);
  });

  // Sculptural Tier 1: Basalt stone podium bases (grounded Yemeni tower massing)
  const podiumIM = new THREE.InstancedMesh(bldgGeo, basaltMat, placements.length);
  // Sculptural Tier 2: Protruding white gypsum Al-Qadad (القَضاض) cornice crown bands
  const crownIM = new THREE.InstancedMesh(bldgGeo, gypsumMat, placements.length);
  // Sculptural Tier 3: Stepped rooftop heritage parapet/Mafraj pavilion
  const parapetIM = new THREE.InstancedMesh(bldgGeo, stoneGoldMat, placements.length);
  // Warm architectural uplight strips along tower bases
  const uplightIM = new THREE.InstancedMesh(bldgGeo, uplightGlowMat, placements.length);

  placements.forEach((p, i) => {
    const podH = Math.min(5.2, p.h * 0.24);
    _dummy.position.set(p.x, p.y + podH * 0.5 - 0.6, p.z);
    _dummy.rotation.set(0, p.yaw, 0);
    _dummy.scale.set(p.w * 1.12, podH, p.d * 1.1);
    _dummy.updateMatrix();
    podiumIM.setMatrixAt(i, _dummy.matrix);

    // Protruding white gypsum crown collar near roof
    _dummy.position.set(p.x, p.y + p.h - 0.95, p.z);
    _dummy.scale.set(p.w * 1.09, 1.1, p.d * 1.08);
    _dummy.updateMatrix();
    crownIM.setMatrixAt(i, _dummy.matrix);

    // Stepped upper rooftop crown / Mafraj turret
    const capScale = p.type === 2 ? 0.54 : 0.68;
    _dummy.position.set(p.x, p.y + p.h + 1.0, p.z);
    _dummy.scale.set(p.w * capScale, 2.6, p.d * capScale);
    _dummy.updateMatrix();
    parapetIM.setMatrixAt(i, _dummy.matrix);

    // Subtle warm uplight bar on base edge
    _dummy.position.set(p.x, p.y + podH - 0.45, p.z);
    _dummy.scale.set(p.w * 1.14, 0.24, p.d * 1.12);
    _dummy.updateMatrix();
    uplightIM.setMatrixAt(i, _dummy.matrix);
  });
  podiumIM.computeBoundingSphere();
  crownIM.computeBoundingSphere();
  parapetIM.computeBoundingSphere();
  uplightIM.computeBoundingSphere();
  root.add(podiumIM, crownIM, parapetIM, uplightIM);

  // Roadside glowing safety bollards & sidewalk curbing rhythm (instanced)
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 1.05, 6));
  const bollardTipGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 6));
  const bollardSpacing = 22;
  const bollardPairs = Math.floor((city.totalMeters - 60) / bollardSpacing);
  const bollardsIM = new THREE.InstancedMesh(bollardGeo, darkMetalMat, bollardPairs * 2);
  const bollardTipsIM = new THREE.InstancedMesh(bollardTipGeo, railGlowCyan, bollardPairs * 2);
  let bi = 0;
  for (let i = 0; i < bollardPairs; i++) {
    const meter = 30 + i * bollardSpacing;
    const t = Math.min(0.999, meter / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const off = roadWidthAt(meter) * 0.5 + 1.35;
    for (const side of [-1, 1]) {
      _dummy.position.set(_pt.x + _right.x * off * side, _pt.y + 0.55, _pt.z + _right.z * off * side);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      bollardsIM.setMatrixAt(bi, _dummy.matrix);

      _dummy.position.y += 0.54;
      _dummy.updateMatrix();
      bollardTipsIM.setMatrixAt(bi, _dummy.matrix);
      bi++;
    }
  }
  bollardsIM.computeBoundingSphere();
  bollardTipsIM.computeBoundingSphere();
  root.add(bollardsIM, bollardTipsIM);

  // Sleek futuristic glass-and-gold elevated skybridges anchored by structural support piers
  const skybridgeGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      emissive: '#0284c7',
      emissiveIntensity: 0.32,
      metalness: 0.25,
      roughness: 0.08,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1,
    }),
  );
  const bridgeMeters = [300, 740, 1280, 1650, 1890];
  bridgeMeters.forEach((bm) => {
    const t = Math.min(0.995, bm / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const roadHalf = roadWidthAt(bm) * 0.5;
    const span = roadHalf * 2 + 20;
    const bridgeHeight = 18.5 + (bm % 3) * 2.2;

    const bg = new THREE.Group();
    bg.position.set(_pt.x, _pt.y + bridgeHeight, _pt.z);
    bg.lookAt(_pt.x - _tan.x * 10, bg.position.y, _pt.z - _tan.z * 10);

    const tube = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span, 2.8, 3.6)), skybridgeGlassMat);
    const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span + 0.6, 0.45, 4.1)), stoneGoldMat);
    topRail.position.y = 1.55;
    const botRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span + 0.6, 0.45, 4.1)), stoneGoldMat);
    botRail.position.y = -1.55;
    const glowStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span, 0.22, 3.9)), railGlowCyan);
    glowStrip.position.y = -1.88;
    bg.add(tube, topRail, botRail, glowStrip);

    // Structural piers grounding both ends of the skybridge cleanly into the sidewalk
    const pierGeo = trackGeo(new THREE.BoxGeometry(2.1, bridgeHeight + 1.4, 3.8));
    const pierBandGeo = trackGeo(new THREE.BoxGeometry(2.35, 0.45, 4.05));
    for (const side of [-1, 1]) {
      const pierX = side * (span * 0.5 - 1.1);
      const pier = new THREE.Mesh(pierGeo, darkMetalMat);
      pier.position.set(pierX, -bridgeHeight * 0.5 - 0.7, 0);
      const band = new THREE.Mesh(pierBandGeo, stoneGoldMat);
      band.position.set(pierX, -bridgeHeight + 3.2, 0);
      bg.add(pier, band);
    }

    root.add(bg);
  });

  // 5. REALISTIC SWAYING 2076 YEMENI DATE PALMS & BIO-SOLAR CANOPY TREES
  const swayingFoliage: SwayingFoliage[] = [];
  const palmTrunkLowGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.36, 3.0, 7));
  const palmTrunkTopGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 3.2, 7));
  const palmFrondGeo = trackGeo(new THREE.ConeGeometry(0.46, 3.3, 4));
  palmFrondGeo.scale(1, 1, 0.22);
  palmFrondGeo.translate(0, 1.45, 0);

  const solarTreeTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.28, 4.6, 6));
  const solarCanopyGeo = trackGeo(new THREE.CylinderGeometry(2.4, 1.1, 0.55, 6));
  const solarRingGeo = trackGeo(new THREE.TorusGeometry(2.25, 0.07, 6, 6));

  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6b4d37', roughness: 0.9, metalness: 0.05 }));
  const palmFrondMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2e7d47',
      roughness: 0.65,
      metalness: 0.08,
      emissive: '#10b981',
      emissiveIntensity: 0.12,
      side: THREE.DoubleSide,
    }),
  );
  const solarCanopyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0e7490',
      emissive: '#06b6d4',
      emissiveIntensity: 0.52,
      roughness: 0.18,
      metalness: 0.65,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.88,
    }),
  );

  const treeCoords: Array<{ x: number; y: number; z: number; s: number; isSolar: boolean }> = [];
  for (let meter = 38; meter < city.totalMeters - 45; meter += 36) {
    const t = Math.min(0.999, meter / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const halfW = roadWidthAt(meter) * 0.5;
    for (const side of [-1, 1]) {
      if (rand() < 0.32 && !(meter > 900 && meter < 1160 && side === 1)) continue;
      const dist = halfW + 5.6 + rand() * 3.8;
      treeCoords.push({
        x: _pt.x + _right.x * dist * side,
        y: _pt.y,
        z: _pt.z + _right.z * dist * side,
        s: 0.88 + rand() * 0.36,
        isSolar: rand() < 0.32 && !(meter > 900 && meter < 1160),
      });
    }
  }
  // Lush date palm & bio-solar grove in Al-Sabeen Eco-Park (right side, 900m - 1140m)
  for (let g = 0; g < 26; g++) {
    const meter = 900 + rand() * 240;
    const t = Math.min(0.999, meter / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const dist = roadWidthAt(meter) * 0.5 + 8 + rand() * 32;
    treeCoords.push({
      x: _pt.x + _right.x * dist,
      y: _pt.y,
      z: _pt.z + _right.z * dist,
      s: 0.92 + rand() * 0.55,
      isSolar: g % 4 === 0,
    });
  }

  treeCoords.forEach((tc, idx) => {
    const tg = new THREE.Group();
    tg.position.set(tc.x, tc.y, tc.z);
    tg.scale.setScalar(tc.s);
    tg.rotation.y = rand() * Math.PI * 2;

    if (tc.isSolar) {
      const trunk = new THREE.Mesh(solarTreeTrunkGeo, darkMetalMat);
      trunk.position.y = 2.3;
      tg.add(trunk);

      const canopyPivot = new THREE.Group();
      canopyPivot.position.y = 4.75;
      const canopy = new THREE.Mesh(solarCanopyGeo, solarCanopyMat);
      const ring = new THREE.Mesh(solarRingGeo, railGlowGold);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = 0.22;
      canopyPivot.add(canopy, ring);
      tg.add(canopyPivot);

      swayingFoliage.push({
        crown: canopyPivot,
        baseRotX: 0,
        baseRotZ: 0,
        phase: idx * 0.73,
        amplitude: 0.035,
      });
    } else {
      const lean = 0.06 + rand() * 0.08;
      const lower = new THREE.Mesh(palmTrunkLowGeo, trunkMat);
      lower.position.y = 1.5;
      lower.rotation.z = lean;
      tg.add(lower);

      const upper = new THREE.Mesh(palmTrunkTopGeo, trunkMat);
      upper.position.set(-Math.sin(lean) * 2.9, 4.45, 0);
      upper.rotation.z = lean * 1.45;
      tg.add(upper);

      const crownPivot = new THREE.Group();
      crownPivot.position.set(-Math.sin(lean) * 5.2, 5.95, 0);

      // 7 arching 3D palm fronds radiating around the crown
      const frondCount = 7;
      for (let f = 0; f < frondCount; f++) {
        const angle = (f / frondCount) * Math.PI * 2 + rand() * 0.25;
        const frondPivot = new THREE.Group();
        frondPivot.rotation.y = angle;
        const frond = new THREE.Mesh(palmFrondGeo, palmFrondMat);
        frond.rotation.x = 0.92 + (f % 2) * 0.22;
        frondPivot.add(frond);
        crownPivot.add(frondPivot);
      }
      // Warm bio-luminescent date cluster core
      const core = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 6, 6)), railGlowGold);
      core.position.y = -0.15;
      crownPivot.add(core);
      tg.add(crownPivot);

      swayingFoliage.push({
        crown: crownPivot,
        baseRotX: 0,
        baseRotZ: lean * 0.5,
        phase: idx * 0.91,
        amplitude: 0.085,
      });
    }

    root.add(tg);
  });

  // 5B. ANIMATED 2076 FUTURISTIC PEDESTRIANS WALKING ON ILLUMINATED SIDEWALKS
  const pedestrians: PedestrianAgent[] = [];
  const pedHeadGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 8));
  const pedTorsoGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.28, 0.88, 7));
  const pedCollarGeo = trackGeo(new THREE.TorusGeometry(0.19, 0.03, 6, 10));
  const pedLimbGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.055, 0.72, 6));
  pedLimbGeo.translate(0, -0.34, 0);

  const pedSkinMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c68e66', roughness: 0.78 }));
  const pedAttireMats = [
    trackMat(new THREE.MeshStandardMaterial({ color: '#f3ede2', roughness: 0.65, metalness: 0.08 })),
    trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.52, metalness: 0.25 })),
    trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55, metalness: 0.22 })),
    trackMat(new THREE.MeshStandardMaterial({ color: '#d6c3a5', roughness: 0.68, metalness: 0.1 })),
  ];
  const pedAccentMats = [railGlowCyan, railGlowGold];

  const pedestrianCount = 28;
  for (let p = 0; p < pedestrianCount; p++) {
    const pg = new THREE.Group();
    const robeMat = pedAttireMats[p % pedAttireMats.length];
    const accentMat = pedAccentMats[p % pedAccentMats.length];

    const torso = new THREE.Mesh(pedTorsoGeo, robeMat);
    torso.position.y = 1.12;
    pg.add(torso);

    const collar = new THREE.Mesh(pedCollarGeo, accentMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = 1.54;
    pg.add(collar);

    const head = new THREE.Mesh(pedHeadGeo, pedSkinMat);
    head.position.y = 1.75;
    pg.add(head);

    // Subtle Yemeni 2076 futuristic headwear / shawl ring on half the pedestrians
    if (p % 2 === 0) {
      const turban = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.21, 0.14, 8)), robeMat);
      turban.position.y = 1.88;
      pg.add(turban);
    }

    const leftLeg = new THREE.Mesh(pedLimbGeo, darkMetalMat);
    leftLeg.position.set(-0.11, 0.72, 0);
    const rightLeg = new THREE.Mesh(pedLimbGeo, darkMetalMat);
    rightLeg.position.set(0.11, 0.72, 0);

    const leftArm = new THREE.Mesh(pedLimbGeo, robeMat);
    leftArm.position.set(-0.27, 1.48, 0);
    leftArm.scale.set(0.82, 0.84, 0.82);
    const rightArm = new THREE.Mesh(pedLimbGeo, robeMat);
    rightArm.position.set(0.27, 1.48, 0);
    rightArm.scale.set(0.82, 0.84, 0.82);

    pg.add(leftLeg, rightLeg, leftArm, rightArm);
    root.add(pg);

    const startMeter = 65 + (p / pedestrianCount) * (city.totalMeters - 150);
    pedestrians.push({
      group: pg,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      distanceMeters: startMeter,
      side: p % 2 === 0 ? 1 : -1,
      lateralOffset: 1.9 + (p % 3) * 0.68,
      speed: 1.35 + (p % 4) * 0.25,
      direction: p % 3 === 0 ? -1 : 1,
      phase: p * 1.37,
    });
  }

  // 6. BILINGUAL PROCEDURAL SHOP SIGNS ALONG THE CORRIDOR
  const signPostGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 6));
  const signBoardGeo = trackGeo(new THREE.BoxGeometry(6.8, 2.55, 0.25));
  const signTextures = city.shopSigns.map((s) =>
    signGen.createShopSign(s.textAr, s.textEn, s.accentColor, s.bgColor),
  );
  const signMats = signTextures.map((tex, idx) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: city.shopSigns[idx].accentColor,
        emissiveMap: tex,
        emissiveIntensity: 1.0,
        roughness: 0.35,
      }),
    ),
  );

  let sIdx = 0;
  for (let meter = 155; meter < city.totalMeters - 160; meter += 140) {
    const t = Math.min(0.999, meter / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const side = sIdx % 2 === 0 ? 1 : -1;
    const dist = roadWidthAt(meter) * 0.5 + 8.6;
    const g = new THREE.Group();
    g.position.copy(_pt).addScaledVector(_right, dist * side);
    g.lookAt(_pt.x + _right.x * dist * side - _tan.x * 10, _pt.y, _pt.z + _right.z * dist * side - _tan.z * 10);

    const post = new THREE.Mesh(signPostGeo, darkMetalMat);
    post.position.y = 3.1;
    g.add(post);

    const boardMat = signMats[sIdx % signMats.length];
    const board = new THREE.Mesh(signBoardGeo, [
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      boardMat,
      darkMetalMat,
    ]);
    board.position.y = 6.2;
    g.add(board);

    root.add(g);
    sIdx++;
  }

  // 7. THE 5 AUTHENTIC SANAA 2076 LANDMARKS
  const roundaboutMonuments: THREE.Object3D[] = [];
  const droneShowGroup = new THREE.Group();

  const buildArch = (
    meter: number,
    bannerAr: string,
    bannerEn: string,
    accentHex: string,
    heritageStyle = false,
  ) => {
    const t = Math.min(0.995, Math.max(0.002, meter / curveLength));
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const w = roadWidthAt(meter) + 5;

    const g = new THREE.Group();
    g.position.copy(_pt);
    // Face approaching player (toward +Z / -tangent)
    g.lookAt(_pt.x - _tan.x * 10, _pt.y, _pt.z - _tan.z * 10);

    const pillarGeo = trackGeo(new THREE.BoxGeometry(heritageStyle ? 4.4 : 2.6, heritageStyle ? 19 : 14.5, heritageStyle ? 4.4 : 2.8));
    const pillarMat = heritageStyle ? heritageBrickMat : stoneGoldMat;
    const beamGeo = trackGeo(new THREE.BoxGeometry(w + 3.2, heritageStyle ? 4.2 : 2.2, heritageStyle ? 4.2 : 2.4));

    const leftP = new THREE.Mesh(pillarGeo, pillarMat);
    leftP.position.set(-w * 0.5, heritageStyle ? 9.5 : 7.25, 0);
    leftP.castShadow = true;
    g.add(leftP);

    const rightP = new THREE.Mesh(pillarGeo, pillarMat);
    rightP.position.set(w * 0.5, heritageStyle ? 9.5 : 7.25, 0);
    rightP.castShadow = true;
    g.add(rightP);

    const beam = new THREE.Mesh(beamGeo, heritageStyle ? heritageBrickMat : darkMetalMat);
    beam.position.set(0, heritageStyle ? 16.5 : 13.5, 0);
    g.add(beam);

    if (heritageStyle) {
      // Twin Bab Al-Yemen white gypsum crenellated caps
      const capGeo = trackGeo(new THREE.BoxGeometry(4.9, 1.4, 4.9));
      const lCap = new THREE.Mesh(capGeo, gypsumMat);
      lCap.position.set(-w * 0.5, 19.6, 0);
      g.add(lCap);
      const rCap = new THREE.Mesh(capGeo, gypsumMat);
      rCap.position.set(w * 0.5, 19.6, 0);
      g.add(rCap);
      // Warm glowing Qamariyah arch trim
      const qamGeo = trackGeo(new THREE.TorusGeometry(w * 0.34, 0.45, 8, 28, Math.PI));
      const qam = new THREE.Mesh(qamGeo, railGlowGold);
      qam.position.set(0, 7.2, 1.9);
      g.add(qam);
      // Warm architectural uplighting along Bab Al-Yemen tower bases
      const upBarGeo = trackGeo(new THREE.BoxGeometry(5.1, 0.38, 5.1));
      const lUp = new THREE.Mesh(upBarGeo, uplightGlowMat);
      lUp.position.set(-w * 0.5, 0.6, 0);
      const rUp = new THREE.Mesh(upBarGeo, uplightGlowMat);
      rUp.position.set(w * 0.5, 0.6, 0);
      g.add(lUp, rUp);
      const heritageGlowLight = new THREE.PointLight('#ffb84d', 18, 42, 1.8);
      heritageGlowLight.position.set(0, 8, 6);
      g.add(heritageGlowLight);
    } else {
      // Golden glowing rim strip
      const stripGeo = trackGeo(new THREE.BoxGeometry(w + 2.8, 0.36, 2.7));
      const strip = new THREE.Mesh(stripGeo, railGlowGold);
      strip.position.set(0, 12.25, 0);
      g.add(strip);
    }

    // Crisp bilingual overhead banner (balanced emissive avoids washing out white Arabic text)
    const tex = signGen.createLandmarkBanner(bannerAr, bannerEn, accentHex);
    const bannerMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
      }),
    );
    const banner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 2.5, 4.1, 0.4)), [
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      bannerMat,
      darkMetalMat,
    ]);
    banner.position.set(0, heritageStyle ? 15.8 : 13.8, heritageStyle ? 2.25 : 1.35);
    g.add(banner);

    root.add(g);
    return g;
  };

  for (const lm of city.landmarks) {
    buildLandmark(lm);
  }

  function buildLandmark(lm: LandmarkNode) {
    const t = Math.min(0.995, Math.max(0.002, lm.meter / curveLength));
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const lmPt = _pt.clone();
    const lmRight = _right.clone();

    if (lm.type === 'gate') {
      // 1. Meter 0 — Sanaa Grand Prix 2076 Start Gantry, 5 Race Lights & Covered Stadium Grandstands
      buildArch(
        34,
        'جائزة صنعاء الكبرى 2076',
        'SANAA GRAND PRIX 2076',
        lm.accentColor,
        false,
      );

      // Sleek curved metallic truss arch + 5 glowing red F1 starting lights at z = -34
      const gantrySpan = roadWidthAt(0) + 7;
      const gpTrussGroup = new THREE.Group();
      gpTrussGroup.position.set(lmPt.x, lmPt.y, lmPt.z - 34);

      const archCurve = new THREE.TorusGeometry(gantrySpan * 0.5 + 0.5, 0.42, 8, 28, Math.PI);
      const archNeon = new THREE.Mesh(trackGeo(archCurve), railGlowCyan);
      archNeon.scale.set(1, 0.42, 1);
      archNeon.position.y = 10.6;
      gpTrussGroup.add(archNeon);

      const lightHousing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(11.6, 1.55, 1.15)),
        darkMetalMat,
      );
      lightHousing.position.set(0, 10.9, 1.1);
      gpTrussGroup.add(lightHousing);

      // Steel hanger brackets anchoring the 5-light housing solidly into the main gantry beam
      const hangerGeo = trackGeo(new THREE.BoxGeometry(0.32, 1.9, 0.32));
      for (const hx of [-4.2, 4.2]) {
        const hanger = new THREE.Mesh(hangerGeo, stoneGoldMat);
        hanger.position.set(hx, 12.1, 1.1);
        gpTrussGroup.add(hanger);
      }

      const redPodGeo = trackGeo(new THREE.SphereGeometry(0.42, 10, 10));
      for (let li = -2; li <= 2; li++) {
        const lMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#ef4444',
            emissive: '#ef4444',
            emissiveIntensity: 1.45,
            roughness: 0.25,
          }),
        );
        startLights.push(lMat);
        const pod = new THREE.Mesh(redPodGeo, lMat);
        pod.position.set(li * 2.15, 10.9, 1.65);
        gpTrussGroup.add(pod);
      }

      // Checkered racing start grid boxes painted flush on asphalt behind player (z = -6 to +10)
      const gridMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#e2e8f0',
          transparent: true,
          opacity: 0.65,
        }),
      );
      const gridBarGeo = trackGeo(new THREE.PlaneGeometry(3.2, 0.28));
      for (let row = 0; row < 2; row++) {
        for (const side of [-1, 1]) {
          const mark = new THREE.Mesh(gridBarGeo, gridMat);
          mark.rotation.x = -Math.PI / 2;
          mark.position.set(side * 4.4, 0.055, 30 + row * 7.5);
          gpTrussGroup.add(mark);
        }
      }
      root.add(gpTrussGroup);

      // Flanking covered stadium grandstands with sloped roofs & illuminated seating tier accents
      const standDeckMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#364152',
          roughness: 0.62,
          metalness: 0.32,
        }),
      );
      const standBaseGeo = trackGeo(new THREE.BoxGeometry(9.5, 4.2, 42));
      const standTierGeo = trackGeo(new THREE.BoxGeometry(6.8, 3.2, 42));
      const roofGeo = trackGeo(new THREE.BoxGeometry(11.8, 0.55, 44));
      const floodStripGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.26, 42));
      const tierLedGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.22, 41.2));
      const strutGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 10.2, 6));
      for (const side of [-1, 1]) {
        const stand = new THREE.Group();
        stand.position.copy(lmPt).addScaledVector(lmRight, (roadWidthAt(0) * 0.5 + 11.2) * side);
        stand.position.z -= 12;

        const baseDeck = new THREE.Mesh(standBaseGeo, standDeckMat);
        baseDeck.position.set(side * 1.4, 2.1, 0);
        stand.add(baseDeck);

        const upperDeck = new THREE.Mesh(standTierGeo, basaltMat);
        upperDeck.position.set(side * 3.0, 5.2, 0);
        stand.add(upperDeck);

        const tierAccent = side < 0 ? railGlowGold : railGlowCyan;
        for (const ty of [1.8, 3.6]) {
          const tLed = new THREE.Mesh(tierLedGeo, tierAccent);
          tLed.position.set(side * -3.4, ty, 0);
          stand.add(tLed);
        }

        const roof = new THREE.Mesh(roofGeo, gypsumMat);
        roof.position.set(side * 0.8, 9.9, 0);
        roof.rotation.z = side * 0.14;
        stand.add(roof);

        const ledEdge = new THREE.Mesh(floodStripGeo, tierAccent);
        ledEdge.position.set(side * -4.6, 9.0, 0);
        stand.add(ledEdge);

        for (const zOff of [-16, 0, 16]) {
          const strut = new THREE.Mesh(strutGeo, standDeckMat);
          strut.position.set(side * 3.2, 5.0, zOff);
          stand.add(strut);
        }
        root.add(stand);
      }

      // South Checkpoint Energy Barrier & twin guard towers behind start line (z = +26)
      const startHalfW = roadWidthAt(0) * 0.5;
      const rearBarrierGroup = new THREE.Group();
      rearBarrierGroup.position.set(lmPt.x, lmPt.y, lmPt.z + 26);

      const curbWall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(startHalfW * 2 + 8, 1.35, 1.8)),
        darkMetalMat,
      );
      curbWall.position.y = 0.68;
      rearBarrierGroup.add(curbWall);

      const barrierFieldMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#06b6d4',
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const barrierField = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(startHalfW * 2 + 2, 4.4)),
        barrierFieldMat,
      );
      barrierField.position.y = 3.55;
      rearBarrierGroup.add(barrierField);

      const topBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(startHalfW * 2 + 8, 0.45, 0.6)),
        railGlowGold,
      );
      topBar.position.y = 5.85;
      rearBarrierGroup.add(topBar);

      const rearPillarGeo = trackGeo(new THREE.BoxGeometry(2.8, 7.6, 2.8));
      const guardTowerGeo = trackGeo(new THREE.BoxGeometry(12, 19, 14));
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(rearPillarGeo, stoneGoldMat);
        pillar.position.set(side * (startHalfW + 3.2), 3.8, 0);
        rearBarrierGroup.add(pillar);

        const tower = new THREE.Mesh(guardTowerGeo, bldgMatStone);
        tower.position.set(side * (startHalfW + 17), 9.2, 6);
        rearBarrierGroup.add(tower);

        const towerCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.8, 1.2, 14.8)), gypsumMat);
        towerCap.position.set(side * (startHalfW + 17), 18.8, 6);
        rearBarrierGroup.add(towerCap);
      }

      const rearBackdrop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(startHalfW * 2 + 46, 12, 6)),
        basaltMat,
      );
      rearBackdrop.position.set(0, 5.5, 22);
      rearBarrierGroup.add(rearBackdrop);

      root.add(rearBarrierGroup);
    } else if (lm.type === 'roundabout' || lm.type === 'hub') {
      // 2. Dar Salm (450m) & 4. Al-Misbahi (1550m)
      const g = new THREE.Group();
      g.position.copy(_pt);

      // Wide glowing roundabout plaza apron under the road
      const plazaGeo = trackGeo(new THREE.CylinderGeometry(lm.roundaboutRadius ?? 20, (lm.roundaboutRadius ?? 20) + 3, 0.22, 28));
      const plazaMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1b212c', roughness: 0.65, metalness: 0.35 }));
      const plaza = new THREE.Mesh(plazaGeo, plazaMat);
      plaza.position.y = -0.14;
      g.add(plaza);

      // Overhead futuristic sculptural ring arch
      const ringGeo = trackGeo(new THREE.TorusGeometry(20.5, 0.72, 10, 42, Math.PI));
      const ring = new THREE.Mesh(ringGeo, lm.type === 'hub' ? railGlowGold : railGlowCyan);
      ring.lookAt(_tan.x, 0, _tan.z);
      ring.position.y = 0.5;
      g.add(ring);

      // Rotating geometric Yemeni star centerpiece suspended high above the lanes
      const monument = new THREE.Group();
      monument.position.set(0, 12.8, 0);
      const starA = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(2.6, 0)), lm.type === 'hub' ? stoneGoldMat : railGlowCyan);
      const starB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.8, 0.25, 8, 6)), railGlowGold);
      monument.add(starA, starB);
      g.add(monument);
      roundaboutMonuments.push(monument);

      // Bilingual landmark arch sign ahead
      buildArch(lm.meter - 28, lm.name.ar, lm.name.en, lm.accentColor, false);

      if (lm.type === 'hub') {
        // Extra giant neon billboards for Al-Misbahi commercial hub
        for (const side of [-1, 1]) {
          const shop = city.shopSigns[side > 0 ? 0 : 2];
          const tex = signGen.createLandmarkBanner(shop.textAr, shop.textEn, shop.accentColor, shop.bgColor);
          const bbMat = trackMat(new THREE.MeshStandardMaterial({ map: tex, emissive: shop.accentColor, emissiveMap: tex, emissiveIntensity: 1.1 }));
          const bb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 4.5, 0.5)), bbMat);
          bb.position.set(side * 24, 15, -18);
          bb.rotation.y = side * -0.4;
          g.add(bb);
        }
      }

      root.add(g);
    } else if (lm.type === 'corridor') {
      // 3. Meter 1000 — Al-Sabeen Smart Hospital (left) & Eco-Park (right)
      const g = new THREE.Group();
      g.position.copy(_pt);

      // Hospital (Left)
      const hosp = new THREE.Group();
      hosp.position.addScaledVector(_right, -34);
      const hBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 18, 36)), gypsumMat);
      hBase.position.y = 9;
      hosp.add(hBase);

      const hBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(24.6, 1.4, 36.6)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#10b981', emissive: '#10b981', emissiveIntensity: 1.25 })),
      );
      hBand.position.y = 16.5;
      hosp.add(hBand);

      // Glowing green medical cross facing road
      const crossMat = trackMat(new THREE.MeshStandardMaterial({ color: '#34d399', emissive: '#10b981', emissiveIntensity: 1.2 }));
      const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 5.2, 1.6)), crossMat);
      crossV.position.set(12.2, 11.5, 0);
      const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 1.6, 5.2)), crossMat);
      crossH.position.set(12.2, 11.5, 0);
      hosp.add(crossV, crossH);

      // Rooftop Medical Drone Helipad
      const pad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(6, 6, 0.4, 20)), darkMetalMat);
      pad.position.y = 18.2;
      const padRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(4.6, 0.25, 8, 28)), crossMat);
      padRing.rotation.x = Math.PI / 2;
      padRing.position.y = 18.5;
      hosp.add(pad, padRing);
      g.add(hosp);

      // Hospital bilingual sign
      const hTex = signGen.createShopSign('مستشفى السبعين الذكي', 'AL-SABEEN SMART HOSPITAL', '#34d399', '#0b221a');
      const hSignMat = trackMat(new THREE.MeshStandardMaterial({ map: hTex, emissive: '#10b981', emissiveMap: hTex, emissiveIntensity: 0.9 }));
      const hSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11, 3.6, 0.4)), hSignMat);
      hSign.position.set(-20.5, 7.5, 16);
      hSign.rotation.y = Math.PI / 2;
      g.add(hSign);

      // Al-Sabeen Eco-Park Pavilion Dome (Right)
      const eco = new THREE.Group();
      eco.position.addScaledVector(_right, 30);
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(10, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#06b6d4', emissive: '#0891b2', emissiveIntensity: 0.55, wireframe: false, transparent: true, opacity: 0.62, roughness: 0.15 })),
      );
      eco.add(dome);
      const domeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(10, 0.45, 8, 28)), railGlowCyan);
      domeRing.rotation.x = Math.PI / 2;
      domeRing.position.y = 0.4;
      eco.add(domeRing);
      g.add(eco);

      root.add(g);
    } else if (lm.type === 'heritage_finish') {
      // 5. Meter 2200 — Bab Al-Yemen Iconic Fortified Gate, Twin Round Towers, Cyber Truss Arch, Twin Skybridge Towers & Spotlight Drones
      const finishPt = lmPt.clone();
      const finishTan = _tan.clone();
      const babW = roadWidthAt(lm.meter) + 7;

      const babGroup = new THREE.Group();
      babGroup.position.copy(finishPt);
      babGroup.lookAt(finishPt.x - finishTan.x * 10, finishPt.y, finishPt.z - finishTan.z * 10);

      // Twin monumental circular mud-brick crenellated bastions flanking the road
      const bastionGeo = trackGeo(new THREE.CylinderGeometry(4.6, 5.2, 23, 20));
      const gypsumRingGeo = trackGeo(new THREE.TorusGeometry(4.78, 0.34, 8, 24));
      const crenelGeo = trackGeo(new THREE.BoxGeometry(1.1, 1.35, 1.1));
      const slitMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#ffd27a',
          emissive: '#f59e0b',
          emissiveIntensity: 1.15,
        }),
      );
      const slitGeo = trackGeo(new THREE.BoxGeometry(0.42, 2.2, 0.3));

      for (const side of [-1, 1]) {
        const bx = side * (babW * 0.5 + 1.2);
        const tower = new THREE.Mesh(bastionGeo, heritageBrickMat);
        tower.position.set(bx, 11.5, 0);
        babGroup.add(tower);

        // Signature white gypsum Al-Qadad horizontal bands around cylindrical towers
        for (const hy of [14.5, 18.2, 21.8]) {
          const ring = new THREE.Mesh(gypsumRingGeo, gypsumMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(bx, hy, 0);
          babGroup.add(ring);
        }

        // Crenellated rooftop battlement ring
        for (let ci = 0; ci < 10; ci++) {
          const ang = (ci / 10) * Math.PI * 2;
          const cr = new THREE.Mesh(crenelGeo, gypsumMat);
          cr.position.set(bx + Math.cos(ang) * 4.5, 23.4, Math.sin(ang) * 4.5);
          cr.rotation.y = -ang;
          babGroup.add(cr);
        }

        // Warm lit vertical archer windows
        for (const hy of [8.5, 16.3]) {
          const slit = new THREE.Mesh(slitGeo, slitMat);
          slit.position.set(bx, hy, 4.95);
          babGroup.add(slit);
        }

        // Curved fortified outer wing walls extending left & right
        const wingWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26, 15.5, 4.5)), heritageBrickMat);
        wingWall.position.set(bx + side * 14.5, 7.75, 2.6);
        wingWall.rotation.y = side * -0.24;
        babGroup.add(wingWall);

        const wingTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26.6, 1.15, 5.1)), gypsumMat);
        wingTop.position.set(bx + side * 14.5, 15.9, 2.6);
        wingTop.rotation.y = side * -0.24;
        babGroup.add(wingTop);
      }

      // Massive arched central bridge spanning above Bab Al-Yemen portal
      const bridgeWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(babW + 2, 7.6, 5.2)), heritageBrickMat);
      bridgeWall.position.set(0, 17.6, 0);
      babGroup.add(bridgeWall);

      const bridgeTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(babW + 2.6, 1.0, 5.7)), gypsumMat);
      bridgeTrim.position.set(0, 21.6, 0);
      babGroup.add(bridgeTrim);

      // Glowing golden Qamariyah horseshoe arch framing the roadway
      const qamGeo = trackGeo(new THREE.TorusGeometry(babW * 0.42, 0.52, 8, 32, Math.PI));
      const qam = new THREE.Mesh(qamGeo, railGlowGold);
      qam.position.set(0, 7.8, 2.65);
      babGroup.add(qam);

      // Crisp bilingual Bab Al-Yemen heritage banner
      const babTex = signGen.createLandmarkBanner(lm.name.ar, lm.name.en, lm.accentColor);
      const babBannerMat = trackMat(new THREE.MeshBasicMaterial({ map: babTex }));
      const babBanner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(babW - 6, 4.0, 0.42)), [
        darkMetalMat,
        darkMetalMat,
        darkMetalMat,
        darkMetalMat,
        babBannerMat,
        darkMetalMat,
      ]);
      babBanner.position.set(0, 17.6, 2.8);
      babGroup.add(babBanner);

      // Warm gateway uplight
      const heritageGlowLight = new THREE.PointLight('#ffb84d', 16, 48, 1.6);
      heritageGlowLight.position.set(0, 9.5, 7);
      babGroup.add(heritageGlowLight);

      // 2076 Holographic Curved Cyan/Amber Truss Checkpoint Arch in front of historic wall
      const cyberArchGeo = trackGeo(new THREE.TorusGeometry(babW * 0.56, 0.55, 8, 36, Math.PI));
      const cyberArch = new THREE.Mesh(cyberArchGeo, darkMetalMat);
      cyberArch.scale.set(1, 0.85, 1);
      cyberArch.position.set(0, 0.5, 22);
      babGroup.add(cyberArch);

      const cyberGlowCyan = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(babW * 0.535, 0.24, 6, 36, Math.PI)),
        railGlowCyan,
      );
      cyberGlowCyan.scale.set(1, 0.85, 1);
      cyberGlowCyan.position.set(0, 0.5, 22.35);
      babGroup.add(cyberGlowCyan);

      const cyberGlowGold = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(babW * 0.585, 0.2, 6, 36, Math.PI)),
        railGlowGold,
      );
      cyberGlowGold.scale.set(1, 0.85, 1);
      cyberGlowGold.position.set(0, 0.5, 21.65);
      babGroup.add(cyberGlowGold);

      // Twin futuristic glass skyscrapers connected by elevated skybridge rising behind Bab Al-Yemen
      const skyTowerGeo = trackGeo(new THREE.BoxGeometry(16, 68, 16));
      for (const side of [-1, 1]) {
        const sTower = new THREE.Mesh(skyTowerGeo, bldgMatNeo);
        sTower.position.set(side * (babW * 0.65 + 14), 34, -42);
        babGroup.add(sTower);

        const sCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.2, 1.4, 17.2)), railGlowCyan);
        sCrown.position.set(side * (babW * 0.65 + 14), 68, -42);
        babGroup.add(sCrown);
      }
      const twinBridge = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(babW * 1.3 + 22, 3.2, 4.2)),
        skybridgeGlassMat,
      );
      twinBridge.position.set(0, 44, -42);
      const twinBridgeGlow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(babW * 1.3 + 22, 0.4, 4.6)),
        railGlowGold,
      );
      twinBridgeGlow.position.set(0, 42.3, -42);
      babGroup.add(twinBridge, twinBridgeGlow);

      // 4 Circling Spotlight Drones casting soft volumetric light cones onto Bab Al-Yemen plaza
      const droneBodyGeo = trackGeo(new THREE.OctahedronGeometry(0.95, 1));
      const coneGeo = trackGeo(new THREE.ConeGeometry(7.2, 34, 16, 1, true));
      coneGeo.translate(0, -17, 0);
      const coneMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.085,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      for (let sd = 0; sd < 4; sd++) {
        const dGroup = new THREE.Group();
        const body = new THREE.Mesh(droneBodyGeo, darkMetalMat);
        const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.3, 0.12, 6, 16)), sd % 2 === 0 ? railGlowCyan : railGlowGold);
        halo.rotation.x = Math.PI / 2;
        const beam = new THREE.Mesh(coneGeo, coneMat);
        dGroup.add(body, halo, beam);
        const ang = (sd / 4) * Math.PI * 2;
        dGroup.position.set(Math.cos(ang) * 24, 34 + (sd % 2) * 5, 10 + Math.sin(ang) * 16);
        dGroup.rotation.z = Math.cos(ang) * 0.25;
        dGroup.userData.baseAngle = ang;
        dGroup.userData.radiusX = 24;
        dGroup.userData.radiusZ = 16;
        dGroup.userData.baseY = 34 + (sd % 2) * 5;
        babGroup.add(dGroup);
        spotlightDrones.push(dGroup);
      }

      root.add(babGroup);

      // Checkered Finish Line decal across road
      const finTex = signGen.createFinishLineTexture();
      const finMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: finTex,
          roughness: 0.4,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const finPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roadWidthAt(lm.meter) - 1, 6)), finMat);
      finPlane.rotation.order = 'YXZ';
      finPlane.rotation.y = Math.atan2(finishTan.x, finishTan.z);
      finPlane.rotation.x = -Math.PI / 2;
      finPlane.position.set(finishPt.x, finishPt.y + 0.06, finishPt.z);
      root.add(finPlane);

      // Celebratory Drone Light Show in twilight sky above Bab Al-Yemen (4 shared materials)
      droneShowGroup.position.set(finishPt.x, finishPt.y + 38, finishPt.z - 28);
      const droneGeo = trackGeo(new THREE.SphereGeometry(0.65, 8, 8));
      const droneCols = ['#fbbf24', '#38bdf8', '#34d399', '#fb7185'];
      const droneMats = droneCols.map((hex) => trackMat(new THREE.MeshBasicMaterial({ color: hex })));
      for (let d = 0; d < 42; d++) {
        const ang = (d / 42) * Math.PI * 2;
        const ringR = d % 2 === 0 ? 18 : 11;
        const dot = new THREE.Mesh(droneGeo, droneMats[d % droneMats.length]);
        dot.position.set(Math.cos(ang) * ringR, Math.sin(ang * 2) * 5.5 + (d % 3) * 2, Math.sin(ang) * 7);
        droneShowGroup.add(dot);
      }
      root.add(droneShowGroup);
    }
  }

  // 7B. ILLUMINATED JABAL NUQUM MOUNTAIN TUNNEL VAULT (meters 630 - 706, echoing Concept Image 1)
  {
    const tunnelShellMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2d3038',
        map: nuqumRockAlbedo,
        normalMap: nuqumRockNormal,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughness: 0.9,
        metalness: 0.08,
        side: THREE.BackSide,
      }),
    );
    const tunnelOuterMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#7c6556',
        map: nuqumRockAlbedo,
        normalMap: nuqumRockNormal,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughness: 0.94,
        metalness: 0.04,
      }),
    );
    const tunnelRedGlow = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f97316',
        emissive: '#f97316',
        emissiveIntensity: 1.15,
      }),
    );
    const tunnelSegments = 6;
    const tStartM = 1360;
    const tStep = 10;
    for (let ts = 0; ts < tunnelSegments; ts++) {
      const m = tStartM + ts * tStep;
      const tNorm = Math.min(0.99, m / curveLength);
      curve.getPointAt(tNorm, _pt);
      curve.getTangentAt(tNorm, _tan);
      const tRadius = roadWidthAt(m) * 0.5 + 3.2;
      const tg = new THREE.Group();
      tg.position.copy(_pt);
      tg.lookAt(_pt.x + _tan.x * 10, _pt.y, _pt.z + _tan.z * 10);

      const archShell = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(tRadius, tRadius, tStep + 1.2, 20, 1, true, 0, Math.PI)),
        tunnelShellMat,
      );
      archShell.rotation.z = Math.PI / 2;
      archShell.rotation.y = Math.PI / 2;
      archShell.position.y = 0.2;
      tg.add(archShell);

      // Open-ended hollow arch outer cladding (openEnded = true so road is NEVER blocked!)
      const outerClad = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(tRadius + 2.4, tRadius + 3.2, tStep + 1.2, 16, 1, true, 0, Math.PI)),
        tunnelOuterMat,
      );
      outerClad.rotation.z = Math.PI / 2;
      outerClad.rotation.y = Math.PI / 2;
      outerClad.position.y = 0.4;
      tg.add(outerClad);

      // Glowing overhead interior LED rib ring (cyan & warm amber portal accents)
      const isPortal = ts === 0 || ts === tunnelSegments - 1;
      const rib = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(tRadius - 0.35, isPortal ? 0.38 : 0.18, 6, 22, Math.PI)),
        isPortal ? tunnelRedGlow : railGlowCyan,
      );
      rib.position.y = 0.2;
      tg.add(rib);

      root.add(tg);
    }
  }

  // 8. ELEVATED HIGH-SPEED MONORAIL (AL-SABEEN CORRIDOR)
  const [mStart, mEnd] = city.monorailRange;
  const monoPts: THREE.Vector3[] = [];
  for (let m = mStart; m <= mEnd; m += 95) {
    const t = Math.min(0.995, m / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    monoPts.push(
      new THREE.Vector3(
        _pt.x + _right.x * 18.5,
        _pt.y + 11.2,
        _pt.z + _right.z * 18.5,
      ),
    );
  }
  const monorailCurve = new THREE.CatmullRomCurve3(monoPts);
  const trackTubeGeo = trackGeo(new THREE.TubeGeometry(monorailCurve, 64, 0.72, 6, false));
  root.add(new THREE.Mesh(trackTubeGeo, stoneGoldMat));

  // Monorail support pylons
  const monoPylonGeo = trackGeo(new THREE.CylinderGeometry(0.65, 1.0, 11.5, 8));
  monoPts.forEach((mp) => {
    const p = new THREE.Mesh(monoPylonGeo, darkMetalMat);
    p.position.set(mp.x, mp.y - 5.75, mp.z);
    root.add(p);
  });

  // Animated sleek gliding monorail train
  const monorailTrain = new THREE.Group();
  const carGeo = trackGeo(new THREE.BoxGeometry(2.6, 2.2, 11.5));
  const carMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.7, roughness: 0.2 }));
  const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#06b6d4', emissive: '#06b6d4', emissiveIntensity: 1.15 }));
  for (let c = 0; c < 3; c++) {
    const car = new THREE.Mesh(carGeo, carMat);
    car.position.z = (c - 1) * 12.2;
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.75, 0.38, 11.2)), stripeMat);
    stripe.position.set(0, -0.35, 0);
    car.add(stripe);
    monorailTrain.add(car);
  }
  monorailTrain.position.copy(monorailCurve.getPointAt(0));
  monorailTrain.lookAt(monorailCurve.getPointAt(0.02));
  root.add(monorailTrain);

  // 9. OPTIONAL NITRO JUMP RAMP (AL-MISBAHI)
  const rampChevronTex = signGen.createRampChevronTexture();
  const rampSurfaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rampChevronTex,
      emissive: '#06b6d4',
      emissiveMap: rampChevronTex,
      emissiveIntensity: 1.05,
      roughness: 0.3,
    }),
  );

  // Flush glowing cyan boost chevron decals (>>>) along asphalt lanes (Image 3 vibe)
  const boostPadMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: rampChevronTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  const boostPadGeo = trackGeo(new THREE.PlaneGeometry(4.4, 8.2));
  const boostPadMeters = [95, 290, 520, 790, 1180, 1440, 1790, 2040];
  boostPadMeters.forEach((bm, bi) => {
    const t = Math.min(0.992, bm / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const pad = new THREE.Mesh(boostPadGeo, boostPadMat);
    const laneOffset = ((bi % 3) - 1) * 4.8;
    pad.position.set(_pt.x + _right.x * laneOffset, _pt.y + 0.048, _pt.z + _right.z * laneOffset);
    pad.rotation.order = 'YXZ';
    pad.rotation.y = Math.atan2(_tan.x, _tan.z);
    pad.rotation.x = -Math.PI / 2;
    root.add(pad);
  });

  for (const ramp of city.jumpRamps) {
    const tMid = Math.min(0.995, (ramp.meter + ramp.length * 0.5) / curveLength);
    curve.getPointAt(tMid, _pt);
    curve.getTangentAt(tMid, _tan);
    _right.crossVectors(_tan, _up).normalize();

    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(0, 0);
    wedgeShape.lineTo(ramp.length, 0);
    wedgeShape.lineTo(ramp.length, ramp.height);
    wedgeShape.closePath();

    const rampGeo = trackGeo(
      new THREE.ExtrudeGeometry(wedgeShape, {
        depth: ramp.width,
        bevelEnabled: false,
      }),
    );
    // Align ramp facing forward along +Z before lookAt
    rampGeo.translate(-ramp.length * 0.5, 0, -ramp.width * 0.5);
    rampGeo.rotateY(-Math.PI / 2);

    const mesh = new THREE.Mesh(rampGeo, rampSurfaceMat);
    mesh.position.copy(_pt).addScaledVector(_right, ramp.laneOffset);
    mesh.lookAt(mesh.position.x + _tan.x * 10, mesh.position.y, mesh.position.z + _tan.z * 10);
    root.add(mesh);
  }

  // 10. COLLECTIBLE SOLAR ENERGY ORBS
  const orbs: EnergyOrb[] = [];
  const orbCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.9, 1));
  const orbRingGeo = trackGeo(new THREE.TorusGeometry(1.25, 0.08, 6, 18));
  const orbCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.25,
      roughness: 0.2,
    }),
  );
  const orbRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#06b6d4',
      emissive: '#06b6d4',
      emissiveIntensity: 1.15,
      roughness: 0.22,
    }),
  );

  for (let i = 0; i < city.orbCount; i++) {
    const dist = 75 + (i / city.orbCount) * (city.totalMeters - 165);
    const laneOffset = ((i % 3) - 1) * 5.2;
    const t = Math.min(0.995, dist / curveLength);
    curve.getPointAt(t, _pt);
    curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();

    const g = new THREE.Group();
    const core = new THREE.Mesh(orbCoreGeo, orbCoreMat);
    const ring = new THREE.Mesh(orbRingGeo, orbRingMat);
    ring.rotation.x = Math.PI / 3;
    g.add(core, ring);
    const baseY = _pt.y + 1.55;
    g.position.set(_pt.x + _right.x * laneOffset, baseY, _pt.z + _right.z * laneOffset);
    root.add(g);

    orbs.push({
      mesh: g,
      distanceMeters: dist,
      laneOffset,
      collected: false,
      baseY,
    });
  }

  // 11. AUTONOMOUS FLYING SKY-TAXIS & UPPER-SKYLINE DRONES
  const skyTaxis: SkyTaxi[] = [];
  const taxiHullGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.85, 5.4));
  const taxiWingGeo = trackGeo(new THREE.BoxGeometry(5.2, 0.16, 1.8));
  const taxiBeaconGeo = trackGeo(new THREE.SphereGeometry(0.28, 6, 6));
  const taxiBodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#e2e8f0',
      metalness: 0.72,
      roughness: 0.18,
      clearcoat: 0.9,
    }),
  );
  const taxiGlowCyan = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const taxiGlowAmber = trackMat(new THREE.MeshBasicMaterial({ color: '#fbbf24' }));

  for (let st = 0; st < 14; st++) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(taxiHullGeo, taxiBodyMat);
    const wings = new THREE.Mesh(taxiWingGeo, darkMetalMat);
    wings.position.y = -0.15;
    const beaconL = new THREE.Mesh(taxiBeaconGeo, st % 2 === 0 ? taxiGlowCyan : taxiGlowAmber);
    beaconL.position.set(-2.5, -0.15, 0);
    const beaconR = new THREE.Mesh(taxiBeaconGeo, st % 2 === 0 ? taxiGlowAmber : taxiGlowCyan);
    beaconR.position.set(2.5, -0.15, 0);
    const thrusters = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.25, 0.25)), taxiGlowCyan);
    thrusters.position.set(0, -0.1, 2.75);
    g.add(hull, wings, beaconL, beaconR, thrusters);

    const baseMeter = 120 + (st / 14) * (city.totalMeters - 260);
    const altitude = 28 + (st % 5) * 6.5;
    const lateralSpan = 26 + (st % 3) * 14;
    const direction: 1 | -1 = st % 2 === 0 ? 1 : -1;

    skyTaxis.push({
      mesh: g,
      baseMeter,
      meterOffset: st * 17,
      altitude,
      lateralSpan,
      phase: st * 1.13,
      speed: 22 + (st % 4) * 7,
      direction,
    });
    root.add(g);
  }

  // 12. SUBTLE FLOATING GOLDEN SUNSET DUST & LIGHT MOTES
  const dustCount = 260;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const meter = rand() * city.totalMeters;
    const t = Math.min(0.999, meter / curveLength);
    curve.getPointAt(t, _pt);
    dustPositions[i * 3] = _pt.x + (rand() - 0.5) * 110;
    dustPositions[i * 3 + 1] = _pt.y + 2 + rand() * 34;
    dustPositions[i * 3 + 2] = _pt.z + (rand() - 0.5) * 50;
  }
  const dustGeo = trackGeo(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustTex = signGen.createSoftParticleTexture();
  const dustMaterial = trackMat(
    new THREE.PointsMaterial({
      map: dustTex,
      color: '#ffd89a',
      size: LIGHTING_CONFIG.dust.size,
      transparent: true,
      opacity: LIGHTING_CONFIG.dust.opacityHigh,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  );
  const dustPoints = new THREE.Points(dustGeo, dustMaterial);
  root.add(dustPoints);

  // 13. REAL GEOGRAPHIC BRANCH BOULEVARDS (WEST HADDA BOULEVARD 2076) + DIRECTIONAL GANTRY
  const builtBranches: BuiltBranchRoad[] = [];
  for (const br of city.branches ?? []) {
    const brPts = br.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const brCurve = new THREE.CatmullRomCurve3(brPts, false, 'catmullrom', 0.4);
    const brLen = brCurve.getLength();
    builtBranches.push({
      id: br.id,
      name: br.name,
      curve: brCurve,
      roadWidth: br.roadWidth,
    });

    const brSegs = 80;
    const brRoadPos: number[] = [];
    const brRoadUv: number[] = [];
    const brRoadIdx: number[] = [];
    const brCurbLPos: number[] = [];
    const brCurbRPos: number[] = [];
    const brCurbUv: number[] = [];
    const brCurbIdx: number[] = [];
    const brHalfW = br.roadWidth * 0.5;
    const brCurbW = 3.4;

    for (let i = 0; i <= brSegs; i++) {
      const t = i / brSegs;
      brCurve.getPointAt(t, _pt);
      brCurve.getTangentAt(t, _tan);
      _right.crossVectors(_tan, _up).normalize();

      const lx = _pt.x - _right.x * brHalfW;
      const ly = _pt.y + 0.04;
      const lz = _pt.z - _right.z * brHalfW;
      const rx = _pt.x + _right.x * brHalfW;
      const ry = _pt.y + 0.04;
      const rz = _pt.z + _right.z * brHalfW;

      brRoadPos.push(lx, ly, lz, rx, ry, rz);
      brRoadUv.push(0, t * 0.45, 1, t * 0.45);

      brCurbLPos.push(lx - _right.x * brCurbW, ly + 0.3, lz - _right.z * brCurbW, lx, ly + 0.3, lz);
      brCurbRPos.push(rx, ly + 0.3, rz, rx + _right.x * brCurbW, ly + 0.3, rz + _right.z * brCurbW);
      brCurbUv.push(0, t * 0.45, 1, t * 0.45);

      if (i < brSegs) {
        const b = i * 2;
        brRoadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        // Keep curbs clear at junction mouths
        const distAlong = t * brLen;
        if (distAlong > 36 && distAlong < brLen - 36) {
          brCurbIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
    }

    const brRoadGeo = trackGeo(new THREE.BufferGeometry());
    brRoadGeo.setAttribute('position', new THREE.Float32BufferAttribute(brRoadPos, 3));
    brRoadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(brRoadUv, 2));
    brRoadGeo.setIndex(brRoadIdx);
    brRoadGeo.computeVertexNormals();
    const brRoadMesh = new THREE.Mesh(brRoadGeo, roadMat);
    brRoadMesh.receiveShadow = true;
    root.add(brRoadMesh);

    const brCurbLGeo = trackGeo(new THREE.BufferGeometry());
    brCurbLGeo.setAttribute('position', new THREE.Float32BufferAttribute(brCurbLPos, 3));
    brCurbLGeo.setAttribute('uv', new THREE.Float32BufferAttribute(brCurbUv, 2));
    brCurbLGeo.setIndex(brCurbIdx);
    brCurbLGeo.computeVertexNormals();
    root.add(new THREE.Mesh(brCurbLGeo, curbMat));

    const brCurbRGeo = trackGeo(new THREE.BufferGeometry());
    brCurbRGeo.setAttribute('position', new THREE.Float32BufferAttribute(brCurbRPos, 3));
    brCurbRGeo.setAttribute('uv', new THREE.Float32BufferAttribute(brCurbUv, 2));
    brCurbRGeo.setIndex(brCurbIdx);
    brCurbRGeo.computeVertexNormals();
    root.add(new THREE.Mesh(brCurbRGeo, curbMat));

    // Glowing cyan center lane dashes & futuristic buildings along Hadda Boulevard 2076
    const brDashCount = Math.floor((brLen - 60) / 16);
    if (brDashCount > 0) {
      const brDashIM = new THREE.InstancedMesh(dashGeo, railGlowCyan, brDashCount);
      for (let i = 0; i < brDashCount; i++) {
        const t = Math.min(0.97, (30 + i * 16) / brLen);
        brCurve.getPointAt(t, _pt);
        brCurve.getTangentAt(t, _tan);
        const yaw = Math.atan2(_tan.x, _tan.z);
        _dummy.position.set(_pt.x, _pt.y + 0.075, _pt.z);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        brDashIM.setMatrixAt(i, _dummy.matrix);
      }
      brDashIM.computeBoundingSphere();
      root.add(brDashIM);
    }

    // Diplomatic & commercial 2076 Neo-Heritage towers flanking Hadda Boulevard
    for (let m = 75; m < brLen - 75; m += 42) {
      const t = m / brLen;
      brCurve.getPointAt(t, _pt);
      brCurve.getTangentAt(t, _tan);
      _right.crossVectors(_tan, _up).normalize();
      const yaw = Math.atan2(_tan.x, _tan.z);
      for (const side of [-1, 1]) {
        const bx = _pt.x + _right.x * (brHalfW + 13.5) * side;
        const bz = _pt.z + _right.z * (brHalfW + 13.5) * side;
        const h = 22 + rand() * 26;
        const w = 10 + rand() * 6;
        const d = 10 + rand() * 6;
        const tower = new THREE.Mesh(bldgGeo, side === -1 ? bldgMatNeo : bldgMatStone);
        tower.position.set(bx, _pt.y + h * 0.5 - 0.4, bz);
        tower.rotation.y = yaw;
        tower.scale.set(w, h, d);
        root.add(tower);

        const cap = new THREE.Mesh(bldgGeo, railGlowCyan);
        cap.position.set(bx, _pt.y + h - 0.2, bz);
        cap.rotation.y = yaw;
        cap.scale.set(w * 1.04, 0.35, d * 1.04);
        root.add(cap);
      }
    }

    // Hadda Sky-Plaza 2076 Landmark Arch & Floating Star Monument at midpoint
    brCurve.getPointAt(0.5, _pt);
    brCurve.getTangentAt(0.5, _tan);
    const plazaGroup = new THREE.Group();
    plazaGroup.position.copy(_pt);
    plazaGroup.lookAt(_pt.x - _tan.x * 10, _pt.y, _pt.z - _tan.z * 10);
    const haddaArchTex = signGen.createShopSign(
      'شارع وساحة حدة 2076',
      'HADDA BOULEVARD 2076',
      '#38bdf8',
      '#0b192c',
    );
    const haddaArchMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: haddaArchTex,
        emissive: '#38bdf8',
        emissiveMap: haddaArchTex,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
    );
    const archSpan = br.roadWidth + 8;
    const archPillarGeo = trackGeo(new THREE.BoxGeometry(1.6, 13, 1.8));
    for (const s of [-1, 1]) {
      const pMesh = new THREE.Mesh(archPillarGeo, darkMetalMat);
      pMesh.position.set(s * (archSpan * 0.5), 6.5, 0);
      plazaGroup.add(pMesh);
    }
    const archBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(archSpan + 1.8, 3.0, 1.2)), [
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      haddaArchMat,
      haddaArchMat,
    ]);
    archBeam.position.set(0, 13.4, 0);
    plazaGroup.add(archBeam);

    const haddaStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(2.1, 0)), railGlowCyan);
    haddaStar.position.set(0, 17.5, 0);
    plazaGroup.add(haddaStar);
    roundaboutMonuments.push(haddaStar);
    root.add(plazaGroup);

    // Monumental Al-Saleh Mosque 2076 (جامع الصالح 2076) on the east side of Al-Sabeen Corridor
    const mosqueMeter = 980;
    const mNorm = Math.min(0.92, Math.max(0.05, mosqueMeter / curveLength));
    curve.getPointAt(mNorm, _pt);
    curve.getTangentAt(mNorm, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const mosqueSignTex = signGen.createShopSign(
      'جامع الصالح 2076 · ميدان السبعين',
      'AL-SALEH MOSQUE 2076 · AL-SABEEN',
      '#fbbf24',
      '#121622',
    );
    const alSalehMosque = buildAlSalehMosque2076({
      trackGeo,
      trackMat,
      emissiveMaterials,
      stoneMap: babWallAlbedo,
      stoneNormal: babWallNormal,
      signTexture: mosqueSignTex,
    });
    const mOffset = roadWidthAt(mosqueMeter) * 0.5 + 48;
    alSalehMosque.position.copy(_pt).addScaledVector(_right, mOffset);
    alSalehMosque.position.y = _pt.y;
    alSalehMosque.lookAt(
      alSalehMosque.position.x + _tan.x * 20,
      alSalehMosque.position.y,
      alSalehMosque.position.z + _tan.z * 20,
    );
    root.add(alSalehMosque);

    // Overhead Directional Highway Gantry just before the West Exit (Al-Sabeen Split)
    const gantryMeter = Math.max(40, br.exitJunctionMeter - 72);
    const gT = Math.min(0.99, gantryMeter / curveLength);
    curve.getPointAt(gT, _pt);
    curve.getTangentAt(gT, _tan);
    const gantryGroup = new THREE.Group();
    gantryGroup.position.copy(_pt);
    gantryGroup.lookAt(_pt.x - _tan.x * 10, _pt.y, _pt.z - _tan.z * 10);

    const gSpan = roadWidthAt(gantryMeter) + 6;
    const gSignTex = signGen.createShopSign(
      '↑ باب اليمن والزبيري  |  ← شارع حدة الغربي 2076',
      '↑ BAB AL-YEMEN   |   ← HADDA BLVD 2076',
      '#fbbf24',
      '#0b1320',
    );
    const gSignMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: gSignTex,
        emissive: '#fbbf24',
        emissiveMap: gSignTex,
        emissiveIntensity: 0.78,
        roughness: 0.3,
      }),
    );
    const gPillarGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.55, 11.5, 8));
    for (const s of [-1, 1]) {
      const gp = new THREE.Mesh(gPillarGeo, darkMetalMat);
      gp.position.set(s * (gSpan * 0.5), 5.75, 0);
      gantryGroup.add(gp);
    }
    const gBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gSpan + 1.2, 3.2, 0.7)), [
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      gSignMat,
      gSignMat,
    ]);
    gBoard.position.set(0, 11.8, 0);
    gantryGroup.add(gBoard);
    root.add(gantryGroup);
  }

  return {
    root,
    curve,
    curveLength,
    roadWidthAt,
    branches: builtBranches,
    orbs,
    monorailTrain,
    monorailCurve,
    windTurbineBlades,
    droneShowGroup,
    roundaboutMonuments,
    skyTaxis,
    swayingFoliage,
    pedestrians,
    dustPoints,
    dustMaterial,
    emissiveMaterials,
    rampChevronTex,
    roadMat,
    dryRoughTex: roadRough,
    wetRoughTex,
    startLights,
    spotlightDrones,
    resetOrbs: () => {
      for (const orb of orbs) {
        orb.collected = false;
        orb.mesh.visible = true;
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
