import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  AtmosphereMode,
  CameraViewMode,
  CityConfig,
  GameMode,
  GameState,
  GhostFrame,
  GraphicsQuality,
  HudSnapshot,
  LandmarkNode,
  RunSummary,
  VehicleCustomization,
  VehicleSpec,
} from '../types/game';
import { SoundManager } from '../audio/SoundManager';
import { CanvasSignGenerator } from './CanvasSignGenerator';
import {
  buildRunSummary,
  clamp,
  clampNitro,
  damp,
  getLightingProgress,
  InputState,
  speedMsToKmh,
} from './gameRules';
import {
  buildRoadNetworkIndex,
  createInitialFreeDriveState,
  FreeDriveState,
  RoadNetworkIndex,
  stepFreeDrivePhysics,
} from './freeDrivePhysics';
import { ParticlePool } from './ObjectPool';
import { buildCityWorld, BuiltCityWorld } from './ProceduralRoadBuilder';
import { TrafficAI } from './TrafficAI';
import { buildPlayerSUV, BuiltPlayerVehicle } from './VehicleBuilder';
import { LoadedGlbVehicle, tryLoadVehicleGlb } from './VehicleModelLoader';
import { loadGhostReplay, saveGhostReplay } from '../utils/storage';
import { headingRadToCompass } from '../data/cities/sanaaGeoProjection';
import { ATMOSPHERE_PRESETS, LIGHTING_CONFIG, ResolvedAtmosphere } from './lightingConfig';

export interface SceneManagerCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLandmarkDiscovered: (landmark: LandmarkNode, isNew: boolean) => void;
  onFinish: (summary: RunSummary) => void;
  onContextLost: () => void;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _pOrigin = new THREE.Vector3();
const _pVel = new THREE.Vector3();
const _tmpColA = new THREE.Color();
const _tmpColB = new THREE.Color();
const _monoPos = new THREE.Vector3();
const _monoLook = new THREE.Vector3();

/**
 * Detect software WebGL (SwiftShader / llvmpipe / WARP) from the GPU renderer string.
 * Used strictly to bound rendering cost without altering scene content, layout, or logic.
 */
function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SceneManager {
  private readonly container: HTMLElement;
  private readonly city: CityConfig;
  private vehicleSpec: VehicleSpec;
  private readonly sound: SoundManager;
  private readonly callbacks: SceneManagerCallbacks;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private useComposer = false;
  private skyMat: THREE.ShaderMaterial;
  private skyDome: THREE.Mesh;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private currentSunOffset = new THREE.Vector3(75, 52, -45);

  private signGen: CanvasSignGenerator;
  private contactShadowTex: THREE.CanvasTexture;
  private world: BuiltCityWorld;
  private roadNet: RoadNetworkIndex;
  private player: BuiltPlayerVehicle;
  private glbVehicle: LoadedGlbVehicle | null = null;
  private glbLoadToken = 0;
  private gameMode: GameMode = 'race';
  private ghostMesh: THREE.Group | null = null;
  private ghostPlayback: GhostFrame[] = [];
  private ghostRecording: GhostFrame[] = [];
  private ghostSampleAccum = 0;
  private vehicleCustomization: VehicleCustomization = {
    paintColor: null,
    underglowColor: '#06b6d4',
    rimColor: '#e2e8f0',
  };
  private traffic: TrafficAI;
  private particles: ParticlePool;

  private state: GameState = 'title';
  private cameraMode: CameraViewMode = 'chase';
  private atmosphereMode: AtmosphereMode = 'auto';
  private activeSkyKey: ResolvedAtmosphere = 'sunset';
  private appliedSkyKey: ResolvedAtmosphere | null = null;
  private pmrem: THREE.PMREMGenerator;
  private skyLoader = new THREE.TextureLoader();
  private skyCache = new Map<ResolvedAtmosphere, { skyTex: THREE.Texture; envTex: THREE.Texture }>();
  private loadingSkyKeys = new Set<ResolvedAtmosphere>();
  private defaultEnvTex: THREE.Texture | null = null;
  private rainLines: THREE.LineSegments;
  private rainMaterial: THREE.LineBasicMaterial;
  private rainOffsets: Float32Array;
  private rainCount = 380;
  private isWetRoad = false;
  private graphicsQuality: GraphicsQuality = 'high';
  private autoAccelerate = false;
  private vehicleState: FreeDriveState = createInitialFreeDriveState();
  private input: InputState = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    nitro: false,
    handbrake: false,
    analogSteer: 0,
  };
  private camBankRoll = 0;

  private frameId = 0;
  private lastTimestamp = 0;
  private elapsedReal = 0;
  private runElapsed = 0;
  private orbsCollected = 0;
  private nearMissCount = 0;
  private nearMissFlash = 0;
  private collisions = 0;
  private topSpeedKmh = 0;
  private trauma = 0;
  private damageFlash = 0;
  private hudEmitTimer = 0;
  private guardrailSoundCooldown = 0;
  private finishDelayTimer = 0;
  private pendingSummary: RunSummary | null = null;
  private bannerTimer = 0;
  private activeBanner: { landmark: LandmarkNode; isNew: boolean } | null = null;
  private triggeredThisRun = new Set<string>();
  private discoveredEver: Set<string>;
  private bestTimeSeconds: number | null;
  private disposed = false;

  private resizeObserver: ResizeObserver;
  private currentFov = 62;
  private wheelRotation = 0;
  private exhaustSpawnAccum = 0;
  private driftSmokeAccum = 0;
  private driftSparkAccum = 0;

  constructor(params: {
    container: HTMLElement;
    city: CityConfig;
    vehicleSpec: VehicleSpec;
    sound: SoundManager;
    initialQuality: GraphicsQuality;
    discoveredLandmarks: string[];
    bestTimeSeconds: number | null;
    callbacks: SceneManagerCallbacks;
  }) {
    this.container = params.container;
    this.city = params.city;
    this.vehicleSpec = params.vehicleSpec;
    this.sound = params.sound;
    this.graphicsQuality = params.initialQuality;
    this.discoveredEver = new Set(params.discoveredLandmarks);
    this.bestTimeSeconds = params.bestTimeSeconds;
    this.callbacks = params.callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      alpha: false,
      antialias: !this.isSoftwareGl && this.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHTING_CONFIG.toneMappingExposure;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.container.appendChild(this.renderer.domElement);

    // WebGL context safety handlers
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    // Scene + horizon fog matched to sky gradient
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(this.city.lightingStart.fogColor, this.city.lightingStart.fogDensity);
    this.scene.fog = this.fog;

    // Camera
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.4, 620);

    // Studio fallback envMap until equirectangular HDRI-style skybox WebP finishes loading
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    this.defaultEnvTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.defaultEnvTex;
    this.scene.environmentIntensity = LIGHTING_CONFIG.envMapIntensity;

    // Rich multi-stop sky dome shader (warm golden sunset -> deep twilight indigo with glowing stars)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(this.city.lightingStart.skyTop) },
        uMidColor: { value: new THREE.Color('#2a355c') },
        uHorizonColor: { value: new THREE.Color(this.city.lightingStart.skyHorizon) },
        uSunDir: { value: new THREE.Vector3(0.45, 0.25, -0.85).normalize() },
        uSunColor: { value: new THREE.Color(this.city.lightingStart.sunColor) },
        uNightFactor: { value: 0.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNightFactor;
        uniform float uTime;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);

          // 3-stop atmospheric gradient (warm horizon -> mid indigo -> deep twilight zenith)
          vec3 lowBand = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          vec3 sky = mix(lowBand, uTopColor, smoothstep(0.22, 0.85, h));

          // Distant horizon glow band + subtle city-light wash by Bab Al-Yemen twilight
          float horizonBand = exp(-abs(dir.y - 0.02) * 11.0);
          vec3 sunsetWash = vec3(0.92, 0.52, 0.22);
          vec3 cityTwilightGlow = mix(vec3(0.52, 0.26, 0.64), vec3(0.92, 0.56, 0.22), smoothstep(-0.3, 0.5, -dir.z));
          sky += mix(sunsetWash, cityTwilightGlow, uNightFactor) * horizonBand * mix(0.24, 0.34, uNightFactor);

          // Solar / twilight directional halo (controlled so Selective Bloom never washes out sky)
          float sunDot = max(dot(dir, uSunDir), 0.0001);
          sky += uSunColor * pow(sunDot, 18.0) * mix(0.26, 0.16, uNightFactor);

          // Procedural subtle twinkling stars fading in as twilight deepens
          float starMask = smoothstep(0.08, 0.34, dir.y) * smoothstep(0.20, 0.85, uNightFactor);
          if (starMask > 0.005) {
            vec2 starUv = dir.xz / (dir.y + 0.32) * 42.0;
            vec2 gv = fract(starUv) - 0.5;
            vec2 id = floor(starUv);
            float n = hash21(id);
            if (n > 0.93) {
              float d = length(gv);
              float twinkle = 0.72 + 0.28 * sin(uTime * 2.2 + n * 48.0);
              float star = (1.0 - smoothstep(0.0, 0.095, d)) * twinkle;
              vec3 starTint = mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.92, 0.72), fract(n * 19.0));
              sky += starTint * star * starMask * 1.45;
            }
          }

          gl_FragColor = vec4(sky, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.skyMat.depthWrite = false;
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 24, 16), this.skyMat);
    this.skyDome.renderOrder = -1;
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    // Warm/cool 3-point lighting rig (1 shadow-casting directional key + Hemisphere fill)
    this.hemiLight = new THREE.HemisphereLight(
      this.city.lightingStart.hemiSky,
      this.city.lightingStart.hemiGround,
      this.city.lightingStart.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      this.city.lightingStart.sunColor,
      this.city.lightingStart.sunIntensity,
    );
    this.sunLight.position.set(...this.city.lightingStart.sunPosition);
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 160;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build procedural textures, city world, player SUV, traffic AI & particle pool
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.signGen = new CanvasSignGenerator(maxAniso);
    this.world = buildCityWorld(this.city, this.signGen, maxAniso);
    this.roadNet = buildRoadNetworkIndex(
      this.world.curve,
      this.world.roadWidthAt,
      this.world.branches,
      this.world.junctionZones,
    );
    const startHeading = Math.atan2(-this.world.startTangent.x, -this.world.startTangent.z);
    this.vehicleState = createInitialFreeDriveState(
      this.world.startPoint.x,
      this.world.startPoint.y,
      this.world.startPoint.z,
      startHeading,
    );
    this.scene.add(this.world.root);

    // Cinematic Selective Bloom post-processing pipeline (Medium/High GPU only)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        LIGHTING_CONFIG.bloom.strengthHigh,
        LIGHTING_CONFIG.bloom.radius,
        LIGHTING_CONFIG.bloom.threshold,
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    this.contactShadowTex = this.signGen.createContactShadowTexture();
    this.player = buildPlayerSUV(this.vehicleSpec, this.contactShadowTex);
    this.scene.add(this.player.root);
    void this.attachGlbIfAvailable(this.vehicleSpec);

    this.traffic = new TrafficAI(
      this.world.curve,
      this.city.totalMeters,
      this.city.trafficCount,
      this.city.baseRoadWidth,
      this.world.branches.map((b) => ({ curve: b.curve, roadWidth: b.roadWidth })),
    );
    this.scene.add(this.traffic.group);

    this.particles = new ParticlePool(96);
    this.scene.add(this.particles.mesh);

    // Holographic Ghost Car mesh for Ghost Time Trial mode
    this.ghostMesh = this.buildGhostCarMesh();
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);
    this.ghostPlayback = loadGhostReplay(this.city.id);

    // Lightweight 3D falling rain streaks wrapping smoothly around the camera in Rain mode
    this.rainOffsets = new Float32Array(this.rainCount * 3);
    const rainVerts = new Float32Array(this.rainCount * 2 * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 62;
      this.rainOffsets[i * 3 + 1] = Math.random() * 28;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 62;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainVerts, 3));
    this.rainMaterial = new THREE.LineBasicMaterial({
      color: '#cfe2f3',
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMaterial);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // Begin async offline WebP skybox + PMREM reflection loading (fallback shader covers frame 0)
    this.ensureSkyboxLoaded('sunset');
    if (!this.isSoftwareGl) {
      this.ensureSkyboxLoaded('rain');
      this.ensureSkyboxLoaded('night');
      this.ensureSkyboxLoaded('day');
    }

    this.applyGraphicsQuality(this.graphicsQuality);
    this.updateDynamicLighting(0);
    this.updateAmbientAnimations(0);
    this.syncPlayerTransform();
    this.snapTitleCamera(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Paint initial frame synchronously so the canvas is never blank on mount
    this.renderFrame();

    // Responsive ResizeObserver
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Start animation loop
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.cancelLoop();
    this.callbacks.onContextLost();
  };

  private handleContextRestored = (): void => {
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  };

  public applyGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    const isLow = quality === 'low';
    const isMed = quality === 'medium';

    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.camera.far = isLow ? 320 : 540;
    } else if (isLow) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
      this.camera.far = 360;
    } else if (isMed) {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.camera.far = 500;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.camera.far = 640;
    }

    // Scale luxury reflections, particles, sky-taxis, headlight cones & tire trails cleanly
    this.player.bodyMat.envMapIntensity = isLow
      ? LIGHTING_CONFIG.vehicle.bodyEnvMapIntensity.low
      : isMed
        ? LIGHTING_CONFIG.vehicle.bodyEnvMapIntensity.medium
        : LIGHTING_CONFIG.vehicle.bodyEnvMapIntensity.high;
    this.player.glassMat.envMapIntensity = isLow
      ? LIGHTING_CONFIG.vehicle.glassEnvMapIntensity.low
      : isMed
        ? LIGHTING_CONFIG.vehicle.glassEnvMapIntensity.medium
        : LIGHTING_CONFIG.vehicle.glassEnvMapIntensity.high;
    this.world.dustPoints.visible = !isLow;
    this.rainLines.visible = this.isWetRoad && !isLow;
    this.sound.setWeatherRain(this.isWetRoad);
    this.world.dustMaterial.opacity = isMed
      ? LIGHTING_CONFIG.dust.opacityMedium
      : LIGHTING_CONFIG.dust.opacityHigh;
    this.world.skyTaxis.forEach((taxi, idx) => {
      taxi.mesh.visible = !isLow || idx % 3 === 0;
    });
    this.world.pedestrians.forEach((ped, idx) => {
      ped.group.visible = !isLow || idx % 2 === 0;
    });
    this.player.headlightCones.forEach((cone) => {
      cone.visible = !isLow;
    });
    if (isLow) {
      this.player.tireTrails.forEach((tr) => {
        tr.visible = false;
      });
    }

    // Selective Bloom enabled on Medium/High hardware WebGL; bypassed on Low/Software for 60 FPS
    this.useComposer = !this.isSoftwareGl && !isLow && this.composer !== null;
    if (this.composer && this.bloomPass) {
      this.bloomPass.strength = isMed
        ? LIGHTING_CONFIG.bloom.strengthMedium
        : LIGHTING_CONFIG.bloom.strengthHigh;
      this.bloomPass.radius = LIGHTING_CONFIG.bloom.radius;
      this.bloomPass.threshold = LIGHTING_CONFIG.bloom.threshold;
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }

    this.camera.updateProjectionMatrix();
  }

  public setSavedRecords(bestTimeSeconds: number | null, discovered: string[]): void {
    this.bestTimeSeconds = bestTimeSeconds;
    this.discoveredEver = new Set(discovered);
  }

  public cycleCameraMode(): CameraViewMode {
    const order: CameraViewMode[] = ['chase', 'hood', 'wide'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    return this.cameraMode;
  }

  public getCameraMode(): CameraViewMode {
    return this.cameraMode;
  }

  public setAtmosphereMode(mode: AtmosphereMode): void {
    this.atmosphereMode = mode;
    const progress = getLightingProgress(
      this.vehicleState.currentRoadId === 'main'
        ? this.vehicleState.distanceMeters
        : clamp(-this.vehicleState.worldZ, 0, this.city.totalMeters),
      this.city.totalMeters,
    );
    this.updateDynamicLighting(progress);
  }

  public getAtmosphereMode(): AtmosphereMode {
    return this.atmosphereMode;
  }

  private resolveAtmosphere(progress: number): ResolvedAtmosphere {
    if (this.atmosphereMode !== 'auto') return this.atmosphereMode;
    return progress >= 0.56 ? 'night' : 'sunset';
  }

  private ensureSkyboxLoaded(key: ResolvedAtmosphere): void {
    if (this.skyCache.has(key) || this.loadingSkyKeys.has(key) || this.disposed) return;
    this.loadingSkyKeys.add(key);
    const preset = ATMOSPHERE_PRESETS[key];
    this.skyLoader.load(
      preset.skyUrl,
      (tex) => {
        this.loadingSkyKeys.delete(key);
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        const envTex = this.pmrem.fromEquirectangular(tex).texture;
        this.skyCache.set(key, { skyTex: tex, envTex });
        if (this.activeSkyKey === key) {
          this.appliedSkyKey = null;
          const progress = getLightingProgress(
            this.vehicleState.currentRoadId === 'main'
              ? this.vehicleState.distanceMeters
              : clamp(-this.vehicleState.worldZ, 0, this.city.totalMeters),
            this.city.totalMeters,
          );
          this.updateDynamicLighting(progress);
        }
      },
      undefined,
      () => {
        this.loadingSkyKeys.delete(key);
      },
    );
  }

  public setAutoAccelerate(enabled: boolean): void {
    this.autoAccelerate = enabled;
  }

  public setGameMode(mode: GameMode): void {
    this.gameMode = mode;
    if (this.ghostMesh) {
      this.ghostMesh.visible = mode === 'ghost' && this.state === 'playing' && this.ghostPlayback.length > 2;
    }
  }

  private buildGhostCarMesh(): THREE.Group {
    const g = new THREE.Group();
    const holoMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: '#67e8f9',
      wireframe: true,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const bodyGeo = new THREE.BoxGeometry(2.05, 0.72, 4.65);
    const body = new THREE.Mesh(bodyGeo, holoMat);
    body.position.y = 0.65;
    g.add(body);
    const bodyWire = new THREE.Mesh(bodyGeo, wireMat);
    bodyWire.position.y = 0.65;
    g.add(bodyWire);

    const cabinGeo = new THREE.BoxGeometry(1.56, 0.56, 2.15);
    const cabin = new THREE.Mesh(cabinGeo, holoMat);
    cabin.position.set(0, 1.24, 0.12);
    g.add(cabin);
    return g;
  }

  public setVehicleCustomization(custom: VehicleCustomization): void {
    this.vehicleCustomization = { ...custom };
    this.player.bodyMat.color.set(custom.paintColor ?? this.vehicleSpec.bodyColor);
    this.glbVehicle?.applyCustomization(this.vehicleCustomization);
  }

  public setVehicleSpec(spec: VehicleSpec): void {
    if (this.vehicleSpec.id === spec.id) return;
    this.vehicleSpec = spec;
    const prevPos = this.player.root.position.clone();
    const prevQuat = this.player.root.quaternion.clone();

    if (this.glbVehicle) {
      this.glbVehicle.dispose();
      this.glbVehicle = null;
    }
    this.scene.remove(this.player.root);
    this.player.dispose();

    this.player = buildPlayerSUV(spec, this.contactShadowTex);
    this.player.root.position.copy(prevPos);
    this.player.root.quaternion.copy(prevQuat);
    this.scene.add(this.player.root);
    this.applyGraphicsQuality(this.graphicsQuality);
    this.syncPlayerTransform();
    void this.attachGlbIfAvailable(spec);
  }

  private async attachGlbIfAvailable(spec: VehicleSpec): Promise<void> {
    const token = ++this.glbLoadToken;
    const loaded = await tryLoadVehicleGlb(spec, this.vehicleCustomization);
    if (!loaded) return;
    if (this.disposed || token !== this.glbLoadToken || this.vehicleSpec.id !== spec.id) {
      loaded.dispose();
      return;
    }
    if (this.glbVehicle) {
      this.player.root.remove(this.glbVehicle.root);
      this.glbVehicle.dispose();
    }
    // Hide fallback composite body/wheels while keeping headlight cones, nitro flames & shadow
    this.player.bodyGroup.visible = false;
    this.player.wheels.forEach((w) => {
      if (w.parent) w.parent.visible = false;
    });
    this.glbVehicle = loaded;
    this.glbVehicle.applyCustomization(this.vehicleCustomization);
    this.player.root.add(loaded.root);
  }

  public setInput(partial: Partial<InputState>): void {
    Object.assign(this.input, partial);
  }

  private createStartState(): FreeDriveState {
    const startHeading = Math.atan2(-this.world.startTangent.x, -this.world.startTangent.z);
    return createInitialFreeDriveState(
      this.world.startPoint.x,
      this.world.startPoint.y,
      this.world.startPoint.z,
      startHeading,
    );
  }

  public clearInput(): void {
    this.input.throttle = false;
    this.input.brake = false;
    this.input.left = false;
    this.input.right = false;
    this.input.nitro = false;
    this.input.handbrake = false;
    this.input.analogSteer = 0;
  }

  public startRun(): void {
    this.state = 'playing';
    this.vehicleState = this.createStartState();
    this.vehicleState.nitro = clampNitro(65, this.vehicleSpec.maxNitro);
    this.camBankRoll = 0;
    this.clearInput();
    this.runElapsed = 0;
    this.orbsCollected = 0;
    this.ghostRecording = [];
    this.ghostSampleAccum = 0;
    this.ghostPlayback = loadGhostReplay(this.city.id);
    if (this.ghostMesh) {
      this.ghostMesh.visible = this.gameMode === 'ghost' && this.ghostPlayback.length > 2;
    }
    this.nearMissCount = 0;
    this.nearMissFlash = 0;
    this.collisions = 0;
    this.topSpeedKmh = 0;
    this.trauma = 0;
    this.damageFlash = 0;
    this.guardrailSoundCooldown = 0;
    this.finishDelayTimer = 0;
    this.pendingSummary = null;
    this.triggeredThisRun.clear();
    this.activeBanner = null;
    this.bannerTimer = 0;
    this.world.resetOrbs();
    this.traffic.reset();
    this.syncPlayerTransform();
    this.snapChaseCamera();
    this.updateDynamicLighting(0);
    this.sound.setEngineRunning(true);

    // Trigger Hizyaz Smart Gate banner right as run starts!
    const hizyaz = this.city.landmarks[0];
    if (hizyaz) {
      this.triggerLandmark(hizyaz);
    }
    this.emitHud();
  }

  public pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.sound.setEngineRunning(false);
    this.clearInput();
  }

  public resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.sound.setEngineRunning(true);
    this.lastTimestamp = performance.now();
  }

  public returnToTitle(): void {
    this.state = 'title';
    this.sound.setEngineRunning(false);
    this.clearInput();
    this.vehicleState = this.createStartState();
    this.camBankRoll = 0;
    this.activeBanner = null;
    this.bannerTimer = 0;
    this.damageFlash = 0;
    this.nearMissFlash = 0;
    this.nearMissCount = 0;
    this.trauma = 0;
    this.currentFov = this.getBaseFov() - 2;
    this.guardrailSoundCooldown = 0;
    this.finishDelayTimer = 0;
    this.pendingSummary = null;
    this.traffic.reset();
    for (const orb of this.world.orbs) {
      orb.collected = false;
      orb.mesh.visible = true;
    }
    this.updateDynamicLighting(0);
    this.syncPlayerTransform();
    this.snapTitleCamera(this.elapsedReal);
  }

  private vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Capacitor / browser safe no-op
    }
  }

  private triggerLandmark(lm: LandmarkNode): void {
    this.triggeredThisRun.add(lm.id);
    const isNew = !this.discoveredEver.has(lm.id);
    this.discoveredEver.add(lm.id);
    this.activeBanner = { landmark: lm, isNew };
    this.bannerTimer = 3.4;
    this.sound.playLandmarkChime();
    this.callbacks.onLandmarkDiscovered(lm, isNew);
  }

  private updateDynamicLighting(progress: number): void {
    const resolved = this.resolveAtmosphere(progress);
    this.activeSkyKey = resolved;
    this.ensureSkyboxLoaded(resolved);
    const preset = ATMOSPHERE_PRESETS[resolved];

    const start = this.city.lightingStart;
    const end = this.city.lightingEnd;
    const useAutoBlend = this.atmosphereMode === 'auto';

    _tmpColA.set(useAutoBlend ? start.skyTop : preset.fogColor);
    _tmpColB.set(useAutoBlend ? end.skyTop : preset.fogColor);
    this.skyMat.uniforms.uTopColor.value.copy(_tmpColA).lerp(_tmpColB, useAutoBlend ? progress : 0);

    _tmpColA.set(useAutoBlend ? '#5e6288' : preset.hemiSky);
    _tmpColB.set(useAutoBlend ? '#1f326e' : preset.hemiSky);
    this.skyMat.uniforms.uMidColor.value.copy(_tmpColA).lerp(_tmpColB, useAutoBlend ? progress : 0);

    _tmpColA.set(useAutoBlend ? start.skyHorizon : preset.sunColor);
    _tmpColB.set(useAutoBlend ? end.skyHorizon : preset.sunColor);
    this.skyMat.uniforms.uHorizonColor.value.copy(_tmpColA).lerp(_tmpColB, useAutoBlend ? progress : 0);

    this.skyMat.uniforms.uNightFactor.value = useAutoBlend
      ? progress
      : resolved === 'night'
        ? 1.0
        : resolved === 'rain'
          ? 0.55
          : resolved === 'day'
            ? 0.0
            : 0.25;

    if (useAutoBlend) {
      _tmpColA.set(start.fogColor);
      _tmpColB.set(end.fogColor);
      this.fog.color.copy(_tmpColA).lerp(_tmpColB, progress);
      this.fog.density = THREE.MathUtils.lerp(start.fogDensity, end.fogDensity, progress);
    } else {
      this.fog.color.set(preset.fogColor);
      this.fog.density = preset.fogDensity;
    }

    // Apply loaded equirectangular skybox & PMREM reflections when available (fallback to shader skyDome before load)
    const cachedSky = this.skyCache.get(resolved);
    if (cachedSky) {
      if (this.appliedSkyKey !== resolved) {
        this.scene.background = cachedSky.skyTex;
        this.scene.environment = cachedSky.envTex;
        this.appliedSkyKey = resolved;
      }
      this.scene.backgroundIntensity = preset.backgroundIntensity;
      this.scene.environmentIntensity = preset.envMapIntensity;
      this.skyDome.visible = false;
    } else {
      this.scene.background = this.fog.color;
      this.skyDome.visible = true;
    }

    if (useAutoBlend) {
      this.currentSunOffset.set(
        THREE.MathUtils.lerp(start.sunPosition[0], end.sunPosition[0], progress),
        THREE.MathUtils.lerp(start.sunPosition[1], end.sunPosition[1], progress),
        THREE.MathUtils.lerp(start.sunPosition[2], end.sunPosition[2], progress),
      );
      _tmpColA.set(start.sunColor);
      _tmpColB.set(end.sunColor);
      this.sunLight.color.copy(_tmpColA).lerp(_tmpColB, progress);
      this.sunLight.intensity = THREE.MathUtils.lerp(start.sunIntensity, end.sunIntensity, progress);

      _tmpColA.set(start.hemiSky);
      _tmpColB.set(end.hemiSky);
      this.hemiLight.color.copy(_tmpColA).lerp(_tmpColB, progress);

      _tmpColA.set(start.hemiGround);
      _tmpColB.set(end.hemiGround);
      this.hemiLight.groundColor.copy(_tmpColA).lerp(_tmpColB, progress);
      this.hemiLight.intensity = THREE.MathUtils.lerp(start.hemiIntensity, end.hemiIntensity, progress);
    } else {
      this.currentSunOffset.set(...preset.sunPosition);
      this.sunLight.color.set(preset.sunColor);
      this.sunLight.intensity = preset.sunIntensity;
      this.hemiLight.color.set(preset.hemiSky);
      this.hemiLight.groundColor.set(preset.hemiGround);
      this.hemiLight.intensity = preset.hemiIntensity;
    }

    this.skyMat.uniforms.uSunColor.value.copy(this.sunLight.color);
    const sunDir = this.skyMat.uniforms.uSunDir.value as THREE.Vector3;
    sunDir.copy(this.currentSunOffset).normalize();

    // Tone mapping & Selective Bloom calibration (threshold always >= 0.90 to avoid whiteout)
    this.renderer.toneMappingExposure = preset.toneMappingExposure;
    if (this.bloomPass) {
      this.bloomPass.threshold = preset.bloomThreshold;
      this.bloomPass.strength =
        this.graphicsQuality === 'medium'
          ? preset.bloomStrengthMedium
          : preset.bloomStrengthHigh;
    }

    // Wet rain-slick asphalt reflections vs dry matte-satin asphalt
    const wantWet = resolved === 'rain';
    if (this.isWetRoad !== wantWet) {
      this.isWetRoad = wantWet;
      this.sound.setWeatherRain(wantWet);
      this.world.roadMat.roughnessMap = wantWet ? this.world.wetRoughTex : this.world.dryRoughTex;
      this.world.roadMat.needsUpdate = true;
    }
    this.world.roadMat.color.set(preset.asphalt.color);
    this.world.roadMat.roughness = preset.asphalt.roughness;
    this.world.roadMat.metalness = preset.asphalt.metalness;
    this.world.roadMat.envMapIntensity = preset.asphalt.envMapIntensity;

    // 3D rain streaks visible only in Rain mode on Medium/High graphics
    this.rainLines.visible = wantWet && this.graphicsQuality !== 'low';

    // Increase neon Qamariyah / road emissive intensity & volumetric LED cones per atmosphere
    const glowFactor = useAutoBlend
      ? THREE.MathUtils.lerp(start.emissiveScale, end.emissiveScale, progress)
      : preset.emissiveScale;
    for (const m of this.world.emissiveMaterials) {
      if (!m.userData.baseEmissive) m.userData.baseEmissive = m.emissiveIntensity;
      m.emissiveIntensity = (m.userData.baseEmissive as number) * glowFactor;
    }
    this.player.headlightConeMat.opacity = useAutoBlend
      ? THREE.MathUtils.lerp(0.024, 0.085, progress)
      : preset.headlightOpacity;
    this.world.dustMaterial.opacity =
      (this.graphicsQuality === 'medium'
        ? LIGHTING_CONFIG.dust.opacityMedium
        : LIGHTING_CONFIG.dust.opacityHigh) *
      (useAutoBlend ? THREE.MathUtils.lerp(1.0, 0.45, progress) : preset.dustOpacityScale);
  }

  private syncPlayerTransform(): void {
    this.player.root.position.set(
      this.vehicleState.worldX,
      this.vehicleState.worldY + this.vehicleState.verticalOffset,
      this.vehicleState.worldZ,
    );
    // heading = 0 faces North (-Z), matching player SUV local -Z headlights
    this.player.root.rotation.set(0, this.vehicleState.heading, 0);
    this.player.bodyGroup.position.y = this.vehicleState.bounceOffset;
    this.player.bodyGroup.rotation.z = this.vehicleState.rollAngle;
    this.player.bodyGroup.rotation.x = this.vehicleState.pitchAngle;
    this.player.bodyGroup.rotation.y = this.vehicleState.driftAngle;

    // Front wheel steering & spin (procedural + optional GLB)
    for (const fp of this.player.frontWheelPivots) {
      fp.rotation.y = this.vehicleState.steeringAngle;
    }
    for (const w of this.player.wheels) {
      w.rotation.x = this.wheelRotation;
    }
    if (this.glbVehicle) {
      this.glbVehicle.root.position.y = this.vehicleState.bounceOffset;
      this.glbVehicle.root.rotation.set(
        this.vehicleState.pitchAngle,
        this.vehicleState.driftAngle,
        this.vehicleState.rollAngle,
      );
      for (const fp of this.glbVehicle.frontWheelPivots) {
        fp.rotation.y = this.vehicleState.steeringAngle;
      }
      for (const w of this.glbVehicle.wheels) {
        w.rotation.x = this.wheelRotation;
      }
      for (const m of this.glbVehicle.brakeLightMats) {
        m.emissiveIntensity = this.input.brake
          ? LIGHTING_CONFIG.vehicle.brakeActiveEmissive
          : LIGHTING_CONFIG.vehicle.brakeIdleEmissive;
      }
    }

    // Keep contact shadow anchored on asphalt surface (softening subtly while airborne)
    const airH = Math.max(0, this.vehicleState.verticalOffset);
    this.player.shadowMesh.position.y = LIGHTING_CONFIG.vehicle.shadowGroundY - airH;
    const shadowScale = 1 + Math.min(0.45, airH * 0.12);
    this.player.shadowMesh.scale.set(shadowScale, 1, shadowScale);
    this.player.shadowMat.opacity = Math.max(
      0.22,
      LIGHTING_CONFIG.vehicle.shadowOpacity - airH * 0.18,
    );

    // Balanced brake light brightness (crisp glowing red without bloom whiteout), tire trails & Nitro flames
    this.player.brakeLightMat.emissiveIntensity = this.input.brake
      ? LIGHTING_CONFIG.vehicle.brakeActiveEmissive
      : LIGHTING_CONFIG.vehicle.brakeIdleEmissive;
    this.player.brakeLightMat.color.set(
      this.input.brake
        ? LIGHTING_CONFIG.vehicle.brakeActiveColor
        : LIGHTING_CONFIG.vehicle.brakeIdleColor,
    );
    const kmhNow = speedMsToKmh(Math.abs(this.vehicleState.speed));
    const drifting = this.vehicleState.driftIntensity > 0.25 && !this.vehicleState.isAirborne;
    const trailTarget =
      this.graphicsQuality !== 'low' && (this.vehicleState.nitroActive || drifting || kmhNow > 105)
        ? this.vehicleState.nitroActive
          ? 0.26
          : drifting
            ? clamp(0.14 + this.vehicleState.driftIntensity * 0.22, 0, 0.34)
            : clamp((kmhNow - 105) / 85, 0, 0.14)
        : 0;
    this.player.tireTrailMat.opacity = trailTarget;
    this.player.tireTrailMat.color.set(
      this.vehicleState.nitroActive
        ? '#38bdf8'
        : drifting
          ? this.vehicleState.surfaceType === 'shoulder'
            ? '#d6a468'
            : '#e2e8f0'
          : '#f59e0b',
    );
    for (const tr of this.player.tireTrails) {
      tr.visible = trailTarget > 0.01 && !this.vehicleState.isAirborne;
      if (tr.visible) {
        tr.scale.z = this.vehicleState.nitroActive ? 1.35 : 0.85;
      }
    }
    for (const flame of this.player.nitroFlames) {
      flame.visible = this.vehicleState.nitroActive;
      if (this.vehicleState.nitroActive) {
        const flicker = 0.85 + Math.random() * 0.4;
        flame.scale.set(1, 1, flicker);
      }
    }

    // Keep shadow camera centered around the player vehicle following the dynamic sun offset
    this.sunLight.position.copy(this.player.root.position).add(this.currentSunOffset);
    this.sunLight.target.position.copy(this.player.root.position);
  }

  private getBaseFov(): number {
    const aspect = this.camera.aspect || 1.6;
    if (aspect < 0.75) return 76; // Portrait mobile: keep both sides of road & towers visible
    if (aspect < 1.1) return 68;
    if (aspect > 1.85) return 56; // Ultra-wide landscape cinema framing
    return 60;
  }

  private snapTitleCamera(time: number): void {
    // Slow cinematic hero orbit aligned strictly along startTangent inside Hizyaz checkpoint plaza
    const sp = this.world.startPoint;
    const st = this.world.startTangent;
    _right.crossVectors(st, _up).normalize();
    const angle = Math.sin(time * 0.22) * 0.44;
    const dist = this.camera.aspect < 1 ? 15.2 : 12.8;
    const height = this.camera.aspect < 1 ? 4.8 : 3.9 + Math.sin(time * 0.3) * 0.32;
    this.camera.position
      .copy(sp)
      .addScaledVector(st, -Math.cos(angle) * dist + 0.6)
      .addScaledVector(_right, Math.sin(angle) * dist);
    this.camera.position.y += height;
    this.camera.lookAt(sp.x + st.x * 28, sp.y + 3.6, sp.z + st.z * 28);
    const titleFov = this.getBaseFov() - 2;
    if (Math.abs(this.camera.fov - titleFov) > 0.1) {
      this.camera.fov = titleFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private snapChaseCamera(): void {
    const t = clamp(this.vehicleState.distanceMeters / this.world.curveLength, 0, 0.998);
    this.world.curve.getPointAt(t, _pt);
    this.world.curve.getTangentAt(t, _tan);
    _right.crossVectors(_tan, _up).normalize();
    const isPortrait = this.camera.aspect < 1;
    const camDist = isPortrait ? 12.2 : 11.2;
    const camHeight = isPortrait ? 5.2 : 4.55;
    this.camera.position
      .copy(_pt)
      .addScaledVector(_right, this.vehicleState.lateralOffset * 0.8)
      .addScaledVector(_tan, -camDist);
    this.camera.position.y += camHeight;
    this.camera.lookAt(_pt.x + _tan.x * 20, _pt.y + 1.9, _pt.z + _tan.z * 20);
  }

  private updateAmbientAnimations(dt: number): void {
    // Wind turbines spin on Jabal Nuqum & Jabal Ayban
    for (const hub of this.world.windTurbineBlades) {
      hub.rotation.z -= dt * 1.35;
    }

    // Roundabout floating geometric Yemeni stars rotate
    for (const m of this.world.roundaboutMonuments) {
      m.rotation.y += dt * 0.9;
    }

    // Animated jump ramp chevron texture scrolling
    this.world.rampChevronTex.offset.y -= dt * 1.6;

    // Monorail glides smoothly back and forth along elevated Al-Sabeen track (no instant teleport)
    const cycle = (this.elapsedReal * 0.048) % 2;
    const monoT = cycle <= 1 ? cycle : 2 - cycle;
    const lookDelta = cycle <= 1 ? 0.015 : -0.015;
    this.world.monorailCurve.getPointAt(clamp(monoT, 0.001, 0.999), _monoPos);
    this.world.monorailCurve.getPointAt(clamp(monoT + lookDelta, 0.001, 0.999), _monoLook);
    this.world.monorailTrain.position.copy(_monoPos);
    this.world.monorailTrain.lookAt(_monoLook);

    // Drone Light Show gently dances above Bab Al-Yemen
    this.world.droneShowGroup.rotation.y += dt * 0.35;
    this.world.droneShowGroup.children.forEach((dot, idx) => {
      dot.position.y += Math.sin(this.elapsedReal * 2.2 + idx * 0.4) * dt * 0.9;
    });

    // Floating energy orbs bob & rotate
    for (const orb of this.world.orbs) {
      if (orb.collected) continue;
      orb.mesh.rotation.y += dt * 2.1;
      orb.mesh.position.y = orb.baseY + Math.sin(this.elapsedReal * 3.0 + orb.distanceMeters) * 0.25;
    }

    // Autonomous flying sky-taxis gliding gracefully across upper skyline
    for (const taxi of this.world.skyTaxis) {
      if (!taxi.mesh.visible) continue;
      const travel = (taxi.baseMeter + this.elapsedReal * taxi.speed * taxi.direction) % this.world.curveLength;
      const mNorm = (travel < 0 ? travel + this.world.curveLength : travel) / this.world.curveLength;
      this.world.curve.getPointAt(clamp(mNorm, 0.002, 0.998), _monoPos);
      this.world.curve.getTangentAt(clamp(mNorm, 0.002, 0.998), _monoLook);
      _right.crossVectors(_monoLook, _up).normalize();
      const sway = Math.sin(this.elapsedReal * 0.48 + taxi.phase) * taxi.lateralSpan;
      const bob = Math.sin(this.elapsedReal * 1.4 + taxi.phase) * 1.4;
      taxi.mesh.position
        .copy(_monoPos)
        .addScaledVector(_right, sway);
      taxi.mesh.position.y += taxi.altitude + bob;
      taxi.mesh.lookAt(
        taxi.mesh.position.x + _monoLook.x * taxi.direction * 14,
        taxi.mesh.position.y,
        taxi.mesh.position.z + _monoLook.z * taxi.direction * 14,
      );
      taxi.mesh.rotation.z = Math.cos(this.elapsedReal * 0.48 + taxi.phase) * -0.14;
    }

    // Gentle highland breeze swaying 2076 Yemeni date palms & solar canopy trees
    for (const fol of this.world.swayingFoliage) {
      const sway = Math.sin(this.elapsedReal * 1.45 + fol.phase) * fol.amplitude;
      fol.crown.rotation.z = fol.baseRotZ + sway;
      fol.crown.rotation.x = fol.baseRotX + Math.cos(this.elapsedReal * 1.1 + fol.phase) * (fol.amplitude * 0.55);
    }

    // Articulated 2076 futuristic pedestrians walking naturally along both illuminated sidewalks
    const minPedMeter = 55;
    const maxPedMeter = Math.max(120, this.city.totalMeters - 75);
    const pedSpan = maxPedMeter - minPedMeter;
    const playerMeterLod = this.state === 'playing' ? this.vehicleState.distanceMeters : 0;
    for (const ped of this.world.pedestrians) {
      ped.distanceMeters += ped.speed * ped.direction * dt;
      if (this.state === 'playing' && Math.abs(ped.distanceMeters - playerMeterLod) > 180) {
        ped.group.visible = false;
        continue;
      }
      if (!ped.group.visible && this.graphicsQuality !== 'low') {
        ped.group.visible = true;
      }
      if (!ped.group.visible) continue;
      if (ped.distanceMeters > maxPedMeter) {
        ped.distanceMeters -= pedSpan;
      } else if (ped.distanceMeters < minPedMeter) {
        ped.distanceMeters += pedSpan;
      }
      const pNorm = clamp(ped.distanceMeters / this.world.curveLength, 0.002, 0.998);
      this.world.curve.getPointAt(pNorm, _monoPos);
      this.world.curve.getTangentAt(pNorm, _monoLook);
      _right.crossVectors(_monoLook, _up).normalize();

      const sideDist = this.world.roadWidthAt(ped.distanceMeters) * 0.5 + ped.lateralOffset;
      const stride = this.elapsedReal * (ped.speed * 3.8) + ped.phase;
      const swing = Math.sin(stride) * 0.46;
      const bob = Math.abs(Math.cos(stride)) * 0.055;

      ped.group.position.copy(_monoPos).addScaledVector(_right, sideDist * ped.side);
      ped.group.position.y += 0.34 + bob;
      ped.group.lookAt(
        ped.group.position.x + _monoLook.x * ped.direction * 8,
        ped.group.position.y,
        ped.group.position.z + _monoLook.z * ped.direction * 8,
      );
      ped.leftLeg.rotation.x = swing;
      ped.rightLeg.rotation.x = -swing;
      ped.leftArm.rotation.x = -swing * 0.72;
      ped.rightArm.rotation.x = swing * 0.72;
    }

    // Gentle vertical drift for floating golden sunset dust motes
    if (this.world.dustPoints.visible) {
      this.world.dustPoints.position.y = Math.sin(this.elapsedReal * 0.35) * 0.85;
    }

    // Circling spotlight drones patrolling above Bab Al-Yemen (distance-culled LOD)
    const showDrones = this.state !== 'playing' || Math.abs(this.city.totalMeters - playerMeterLod) < 520;
    for (const drone of this.world.spotlightDrones) {
      drone.visible = showDrones;
      if (!showDrones) continue;
      const ang = (drone.userData.baseAngle as number) + this.elapsedReal * 0.36;
      const rx = drone.userData.radiusX as number;
      const rz = drone.userData.radiusZ as number;
      const by = drone.userData.baseY as number;
      drone.position.set(Math.cos(ang) * rx, by + Math.sin(ang * 2) * 2.2, 10 + Math.sin(ang) * rz);
      drone.rotation.z = Math.cos(ang) * 0.24;
      drone.rotation.x = Math.sin(ang) * 0.16;
    }

    // Sanaa Grand Prix 2076 5-light start gantry (glowing red on title/countdown, emerald once running!)
    if (this.world.startLights.length > 0) {
      const isGo = this.state === 'playing' && this.runElapsed > 0.4;
      const pulse = 1.05 + Math.sin(this.elapsedReal * 4.5) * 0.25;
      this.world.startLights.forEach((mat, idx) => {
        if (isGo) {
          mat.color.set('#22c55e');
          mat.emissive.set('#22c55e');
          mat.emissiveIntensity = 0.85;
        } else {
          const lit = this.state !== 'playing' || this.runElapsed * 12 >= idx;
          mat.color.set('#ef4444');
          mat.emissive.set('#ef4444');
          mat.emissiveIntensity = lit ? 1.3 * pulse : 0.18;
        }
      });
    }

    // Animated falling rain streaks anchored seamlessly around active camera
    if (this.rainLines.visible) {
      const posAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const cx = this.camera.position.x;
      const cy = this.camera.position.y;
      const cz = this.camera.position.z;
      const fallSpeed = 34;
      const windX = 2.8;
      for (let i = 0; i < this.rainCount; i++) {
        let oy = this.rainOffsets[i * 3 + 1] - fallSpeed * dt;
        let ox = this.rainOffsets[i * 3] + windX * dt;
        const oz = this.rainOffsets[i * 3 + 2];
        if (oy < -8) oy += 32;
        if (ox > 31) ox -= 62;
        this.rainOffsets[i * 3] = ox;
        this.rainOffsets[i * 3 + 1] = oy;
        const baseIdx = i * 6;
        const wx = cx + ox;
        const wy = cy + oy;
        const wz = cz + oz;
        arr[baseIdx] = wx;
        arr[baseIdx + 1] = wy;
        arr[baseIdx + 2] = wz;
        arr[baseIdx + 3] = wx - 0.12;
        arr[baseIdx + 4] = wy + 1.55;
        arr[baseIdx + 5] = wz + 0.08;
      }
      posAttr.needsUpdate = true;
    }
  }

  private fpsSampleTime = 0;
  private fpsSampleFrames = 0;
  private autoScaledDown = false;

  private tick = (now: number): void => {
    if (this.disposed) return;

    const rawDt = (now - this.lastTimestamp) * 0.001;
    this.lastTimestamp = now;
    const dt = clamp(rawDt, 0.001, 0.05);
    this.elapsedReal += dt;

    // Lightweight Auto FPS Scaling: protects smooth gameplay on mid-range mobile GPUs
    if (this.state === 'playing' && !this.autoScaledDown && this.graphicsQuality !== 'low') {
      this.fpsSampleTime += rawDt;
      this.fpsSampleFrames += 1;
      if (this.fpsSampleTime >= 2.5) {
        const avgFps = this.fpsSampleFrames / this.fpsSampleTime;
        if (avgFps < 36) {
          this.autoScaledDown = true;
          this.renderer.setPixelRatio(1);
          this.composer?.setPixelRatio(1);
          if (this.bloomPass) {
            this.bloomPass.strength *= 0.65;
          }
        }
        this.fpsSampleTime = 0;
        this.fpsSampleFrames = 0;
      }
    }

    this.skyMat.uniforms.uTime.value = this.elapsedReal;
    this.updateAmbientAnimations(dt);
    this.particles.update(dt);

    if (this.state === 'title') {
      this.traffic.update(dt * 0.7, -999, 0, 10);
      this.snapTitleCamera(this.elapsedReal);
    } else if (this.state === 'playing') {
      this.runElapsed += dt;
      const effectiveInput: InputState = this.autoAccelerate && !this.input.brake
        ? { ...this.input, throttle: true }
        : this.input;
      const step = stepFreeDrivePhysics(
        this.vehicleState,
        effectiveInput,
        this.vehicleSpec,
        this.roadNet,
        this.city.jumpRamps,
        dt,
        Math.max(0, this.city.totalMeters - 260),
        this.isWetRoad,
      );

      this.wheelRotation -= this.vehicleState.speed * dt * 1.95;

      if (this.guardrailSoundCooldown > 0) {
        this.guardrailSoundCooldown = Math.max(0, this.guardrailSoundCooldown - dt);
      }
      if (step.upshifted) {
        this.sound.playShiftPop();
      }
      if (step.bouncedGuardrail && this.guardrailSoundCooldown <= 0) {
        this.guardrailSoundCooldown = 0.38;
        this.trauma = Math.min(1, this.trauma + 0.28);
        this.damageFlash = 0.32;
        this.sound.playGuardrailScrape();
        this.vibrate(25);
      }
      if (step.launchedRamp) {
        this.trauma = Math.min(1, this.trauma + 0.2);
        this.sound.playJumpWhoosh();
        this.vibrate(30);
      }
      if (step.landed) {
        this.trauma = Math.min(1, this.trauma + 0.38);
        this.sound.playLandingThud();
      }

      // Autonomous traffic update (active when on main Sanaa highway)
      const onMainRoad = this.vehicleState.currentRoadId === 'main';
      const tHit = this.traffic.update(
        dt,
        onMainRoad ? this.vehicleState.distanceMeters : -999,
        this.vehicleState.lateralOffset,
        this.vehicleState.verticalOffset,
        Math.abs(this.vehicleState.speed),
        this.vehicleState.worldX,
        this.vehicleState.worldZ,
      );

      // Tire drift smoke puffs alongside sparks on hard turns & wet slides
      if (this.vehicleState.driftIntensity > 0.25 && Math.abs(this.vehicleState.speed) > 12 && Math.random() < 0.65) {
        const backX = Math.sin(this.vehicleState.heading) * 1.9;
        const backZ = Math.cos(this.vehicleState.heading) * 1.9;
        _pOrigin.set(
          this.vehicleState.worldX + backX + (Math.random() - 0.5) * 1.4,
          this.vehicleState.worldY + 0.25,
          this.vehicleState.worldZ + backZ + (Math.random() - 0.5) * 0.6,
        );
        _pVel.set((Math.random() - 0.5) * 2.4, 1.2 + Math.random() * 1.5, (Math.random() - 0.5) * 2.4);
        this.particles.spawn(_pOrigin, _pVel, this.isWetRoad ? 0xcbd5e1 : 0x94a3b8, 0.95, 0.45);
      }
      if (tHit.collided && this.vehicleState.cooldownBump <= 0) {
        this.collisions++;
        this.vehicleState.cooldownBump = 0.65;
        this.vehicleState.speed *= 0.54;
        this.vehicleState.heading += tHit.pushDir * 0.14;
        this.trauma = Math.min(1, this.trauma + 0.72);
        this.damageFlash = 0.68;
        this.sound.playCollision();
        this.vibrate([45, 30, 35]);

        // Collision spark burst
        for (let s = 0; s < 10; s++) {
          _pOrigin.copy(this.player.root.position);
          _pOrigin.y += 1.0;
          _pVel.set((Math.random() - 0.5) * 14, 3 + Math.random() * 8, (Math.random() - 0.5) * 14);
          this.particles.spawn(_pOrigin, _pVel, 0xfbbf24, 1.1, 0.38);
        }
      } else if (tHit.nearMiss) {
        this.nearMissCount++;
        this.nearMissFlash = 1.0;
        this.vehicleState.nitro = clampNitro(this.vehicleState.nitro + 12, this.vehicleSpec.maxNitro);
        this.sound.playNearMiss();
        this.vibrate(20);
        for (let s = 0; s < 5; s++) {
          _pOrigin.copy(this.player.root.position);
          _pOrigin.y += 1.1;
          _pVel.set((Math.random() - 0.5) * 8, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 8);
          this.particles.spawn(_pOrigin, _pVel, 0x38bdf8, 0.75, 0.3);
        }
      }

      // Solar energy orb collection via 3D world distance
      for (const orb of this.world.orbs) {
        if (orb.collected) continue;
        const dx = orb.mesh.position.x - this.vehicleState.worldX;
        const dz = orb.mesh.position.z - this.vehicleState.worldZ;
        if (dx * dx + dz * dz < 12.2 && Math.abs(this.vehicleState.verticalOffset) < 2.2) {
          orb.collected = true;
          orb.mesh.visible = false;
          this.orbsCollected++;
          this.vehicleState.nitro = clampNitro(
            this.vehicleState.nitro + this.vehicleSpec.orbNitroGain,
            this.vehicleSpec.maxNitro,
          );
          this.sound.playOrbPickup();
          this.vibrate(18);
          for (let s = 0; s < 7; s++) {
            _pVel.set((Math.random() - 0.5) * 9, 2 + Math.random() * 6, (Math.random() - 0.5) * 9);
            this.particles.spawn(orb.mesh.position, _pVel, 0x06b6d4, 0.9, 0.42);
          }
        }
      }

      // Tire smoke / desert shoulder dust & golden drift spark showers when carving hard corners
      if (
        !this.vehicleState.isAirborne &&
        (this.vehicleState.driftIntensity > 0.28 ||
          (this.vehicleState.surfaceType === 'shoulder' && Math.abs(this.vehicleState.speed) > 14))
      ) {
        this.driftSmokeAccum += dt;
        if (this.driftSmokeAccum > 0.032) {
          this.driftSmokeAccum = 0;
          const smokeCol = this.vehicleState.surfaceType === 'shoulder' ? 0xd2a46d : 0xdbe4ee;
          this.player.exhaustLeft.getWorldPosition(_pOrigin);
          _pOrigin.x -= 0.42;
          _pOrigin.y = 0.25;
          _pVel.set((Math.random() - 0.5) * 3.1, 1.0 + Math.random() * 1.8, (Math.random() - 0.5) * 3.1);
          this.particles.spawn(_pOrigin, _pVel, smokeCol, 1.15, 0.44);

          this.player.exhaustRight.getWorldPosition(_pOrigin);
          _pOrigin.x += 0.42;
          _pOrigin.y = 0.25;
          _pVel.set((Math.random() - 0.5) * 3.1, 1.1 + Math.random() * 1.9, (Math.random() - 0.5) * 3.1);
          this.particles.spawn(_pOrigin, _pVel, smokeCol, 1.15, 0.44);
        }

        if (this.vehicleState.driftIntensity > 0.34 && Math.abs(this.vehicleState.speed) > 18) {
          this.driftSparkAccum += dt;
          if (this.driftSparkAccum > 0.028) {
            this.driftSparkAccum = 0;
            this.player.exhaustLeft.getWorldPosition(_pOrigin);
            _pOrigin.x -= 0.46;
            _pOrigin.y = 0.16;
            _pVel.set((Math.random() - 0.5) * 7.5, 2.2 + Math.random() * 3.8, (Math.random() - 0.5) * 6.5);
            this.particles.spawn(_pOrigin, _pVel, Math.random() > 0.4 ? 0xfbbf24 : 0xf97316, 0.55, 0.24);

            this.player.exhaustRight.getWorldPosition(_pOrigin);
            _pOrigin.x += 0.46;
            _pOrigin.y = 0.16;
            _pVel.set((Math.random() - 0.5) * 7.5, 2.2 + Math.random() * 3.8, (Math.random() - 0.5) * 6.5);
            this.particles.spawn(_pOrigin, _pVel, Math.random() > 0.4 ? 0xfbbf24 : 0xf97316, 0.55, 0.24);
          }
        }
      }

      // Nitro exhaust particle trails
      if (this.vehicleState.nitroActive) {
        this.exhaustSpawnAccum += dt;
        if (this.exhaustSpawnAccum > 0.025) {
          this.exhaustSpawnAccum = 0;
          this.player.exhaustLeft.getWorldPosition(_pOrigin);
          _pVel.set((Math.random() - 0.5) * 2.2, Math.random() * 1.4, (Math.random() - 0.5) * 2.2);
          this.particles.spawn(_pOrigin, _pVel, 0x38bdf8, 0.95, 0.28);

          this.player.exhaustRight.getWorldPosition(_pOrigin);
          _pVel.set((Math.random() - 0.5) * 2.2, Math.random() * 1.6, (Math.random() - 0.5) * 2.2);
          this.particles.spawn(_pOrigin, _pVel, 0xf59e0b, 0.85, 0.26);
        }
      }

      // Landmark discovery check (supports both Main Spine & Branch 3D worldPos landmarks like Hadda 2076)
      for (const lm of this.city.landmarks) {
        if (this.triggeredThisRun.has(lm.id)) continue;
        if (lm.worldPos) {
          const dLm = Math.hypot(
            this.vehicleState.worldX - lm.worldPos.x,
            this.vehicleState.worldZ - lm.worldPos.z,
          );
          if (dLm <= lm.triggerRadius) {
            this.triggerLandmark(lm);
          }
        } else if (onMainRoad && this.vehicleState.distanceMeters >= Math.max(0, lm.meter - 24)) {
          this.triggerLandmark(lm);
        }
      }

      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) {
          this.activeBanner = null;
        }
      }

      // Top speed & dynamic lighting shift (projected start -> finish axis works for any bearing!)
      const kmh = speedMsToKmh(Math.abs(this.vehicleState.speed));
      if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;
      const axisX = this.world.finishPoint.x - this.world.startPoint.x;
      const axisZ = this.world.finishPoint.z - this.world.startPoint.z;
      const axisLenSq = Math.max(1, axisX * axisX + axisZ * axisZ);
      const axisProgressMeters = clamp(
        (((this.vehicleState.worldX - this.world.startPoint.x) * axisX +
          (this.vehicleState.worldZ - this.world.startPoint.z) * axisZ) /
          axisLenSq) *
          this.city.totalMeters,
        0,
        this.city.totalMeters,
      );
      const northProgressMeters = onMainRoad
        ? this.vehicleState.distanceMeters
        : axisProgressMeters;
      const lightProgress = getLightingProgress(northProgressMeters, this.city.totalMeters);
      this.updateDynamicLighting(lightProgress);

      this.syncPlayerTransform();
      this.sound.updateTelemetry(
        kmh,
        this.vehicleState.nitroActive,
        this.vehicleState.rpmRatio,
        this.vehicleState.driftIntensity,
        this.vehicleSpec.gearCount <= 1,
        this.isWetRoad,
      );

      // Multi-mode 360-degree camera with Velocity-Vector Drift Follow & Steer-Apex Look-Ahead
      const fwdX = -Math.sin(this.vehicleState.heading);
      const fwdZ = -Math.cos(this.vehicleState.heading);
      const rightCamX = Math.cos(this.vehicleState.heading);
      const rightCamZ = -Math.sin(this.vehicleState.heading);
      const velMag = Math.hypot(this.vehicleState.velX, this.vehicleState.velZ);
      const trailX =
        velMag > 8
          ? fwdX * 0.68 + (this.vehicleState.velX / velMag) * 0.32
          : fwdX;
      const trailZ =
        velMag > 8
          ? fwdZ * 0.68 + (this.vehicleState.velZ / velMag) * 0.32
          : fwdZ;
      const isPortrait = this.camera.aspect < 1;

      if (this.cameraMode === 'hood') {
        _camTarget.set(
          this.vehicleState.worldX + fwdX * 0.45,
          this.vehicleState.worldY + 1.95 + this.vehicleState.verticalOffset + this.vehicleState.bounceOffset * 0.6,
          this.vehicleState.worldZ + fwdZ * 0.45,
        );
        this.camera.position.lerp(_camTarget, 1 - Math.exp(-24 * dt));
      } else {
        const isWide = this.cameraMode === 'wide';
        const baseDist = isWide ? (isPortrait ? 17.8 : 16.2) : isPortrait ? 12.2 : 11.2;
        const baseHeight = isWide ? (isPortrait ? 7.8 : 7.0) : isPortrait ? 5.2 : 4.55;
        const camDist = this.vehicleState.nitroActive ? baseDist + 1.5 : baseDist;

        _camTarget.set(
          this.vehicleState.worldX - trailX * camDist,
          this.vehicleState.worldY + baseHeight + this.vehicleState.verticalOffset * 0.65,
          this.vehicleState.worldZ - trailZ * camDist,
        );
        this.camera.position.lerp(_camTarget, 1 - Math.exp(-8.8 * dt));
      }

      this.trauma = Math.max(0, this.trauma - dt * 1.9);
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
      this.nearMissFlash = Math.max(0, this.nearMissFlash - dt * 1.15);
      const shake = this.trauma * this.trauma * (this.cameraMode === 'hood' ? 0.35 : 0.65);
      if (shake > 0.001) {
        this.camera.position.x += (Math.random() - 0.5) * shake;
        this.camera.position.y += (Math.random() - 0.5) * shake * 0.7;
      }

      const lookAhead = this.cameraMode === 'hood' ? 36 : this.cameraMode === 'wide' ? 28 : 22;
      const apexSteerLead =
        clamp(-this.vehicleState.steeringAngle * 2.2, -1, 1) *
        clamp(kmh / 120, 0, 1) *
        (this.cameraMode === 'hood' ? 1.8 : 3.4);
      _camLook.set(
        this.vehicleState.worldX + trailX * lookAhead + rightCamX * apexSteerLead,
        this.vehicleState.worldY + (this.cameraMode === 'hood' ? 1.75 : 2.3) + this.vehicleState.verticalOffset * 0.5,
        this.vehicleState.worldZ + trailZ * lookAhead + rightCamZ * apexSteerLead,
      );
      this.camera.lookAt(_camLook);

      // Subtle dynamic corner banking roll so fast sweepers feel alive (never nauseating)
      const targetBank =
        this.cameraMode === 'hood'
          ? clamp(this.vehicleState.steeringAngle * 0.025, -0.015, 0.015)
          : clamp(this.vehicleState.steeringAngle * 0.065 * clamp(kmh / 100, 0, 1), -0.032, 0.032);
      this.camBankRoll = damp(this.camBankRoll, targetBank, 7.5, dt);
      if (Math.abs(this.camBankRoll) > 0.0005) {
        this.camera.rotateZ(this.camBankRoll);
      }

      const baseFov = this.getBaseFov();
      const targetFov = this.vehicleState.nitroActive
        ? baseFov + 13
        : baseFov + clamp(kmh / 180, 0, 1) * 5;
      this.currentFov = damp(this.currentFov, targetFov, 7, dt);
      if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }

      // Ghost Car Recording & Holographic Replay
      this.ghostSampleAccum += dt;
      if (this.ghostSampleAccum >= 0.12 && this.ghostRecording.length < 1200) {
        this.ghostSampleAccum = 0;
        this.ghostRecording.push({
          t: Number(this.runElapsed.toFixed(2)),
          x: Number(this.vehicleState.worldX.toFixed(2)),
          y: Number((this.vehicleState.worldY + this.vehicleState.verticalOffset).toFixed(2)),
          z: Number(this.vehicleState.worldZ.toFixed(2)),
          h: Number(this.vehicleState.heading.toFixed(3)),
        });
      }
      if (this.ghostMesh && this.gameMode === 'ghost' && this.ghostPlayback.length > 2) {
        this.ghostMesh.visible = true;
        const frames = this.ghostPlayback;
        let idx = frames.length - 1;
        for (let k = 0; k < frames.length - 1; k++) {
          if (frames[k + 1].t >= this.runElapsed) {
            idx = k;
            break;
          }
        }
        const f0 = frames[Math.min(idx, frames.length - 1)];
        const f1 = frames[Math.min(idx + 1, frames.length - 1)];
        const span = Math.max(0.001, f1.t - f0.t);
        const alpha = clamp((this.runElapsed - f0.t) / span, 0, 1);
        this.ghostMesh.position.set(
          f0.x + (f1.x - f0.x) * alpha,
          f0.y + (f1.y - f0.y) * alpha,
          f0.z + (f1.z - f0.z) * alpha,
        );
        this.ghostMesh.rotation.y = f0.h + (f1.h - f0.h) * alpha;
      } else if (this.ghostMesh) {
        this.ghostMesh.visible = false;
      }

      // Check Finish Line (skipped in Free Roam mode so players can explore freely!)
      if (this.gameMode !== 'free_roam' && onMainRoad && this.vehicleState.distanceMeters >= this.city.totalMeters) {
        if (this.bestTimeSeconds === null || this.runElapsed < this.bestTimeSeconds || this.ghostPlayback.length === 0) {
          saveGhostReplay(this.city.id, this.ghostRecording);
        }
        this.state = 'gameover';
        this.sound.setEngineRunning(false);
        this.sound.playFinishFanfare();
        this.vibrate([50, 40, 80]);
        // Ensure final landmark is marked discovered
        const finishLm = this.city.landmarks[this.city.landmarks.length - 1];
        if (finishLm && !this.discoveredEver.has(finishLm.id)) {
          this.discoveredEver.add(finishLm.id);
        }
        const summary = buildRunSummary({
          cityId: this.city.id,
          vehicleId: this.vehicleSpec.id,
          completionTimeSeconds: this.runElapsed,
          previousBestTime: this.bestTimeSeconds,
          targetTimeSeconds: this.city.targetTimeSeconds,
          topSpeedKmh: this.topSpeedKmh,
          orbsCollected: this.orbsCollected,
          nearMissCount: this.nearMissCount,
          collisions: this.collisions,
          discoveredLandmarks: Array.from(this.discoveredEver),
          totalLandmarks: this.city.landmarks.length,
        });
        this.bestTimeSeconds = summary.bestTimeSeconds;
        this.pendingSummary = summary;
        this.finishDelayTimer = 1.1; // Let player enjoy Bab Al-Yemen banner & drone show briefly!
        this.emitHud();
      } else {
        // Throttled HUD updates (~12Hz) so React never fights 60fps loop
        this.hudEmitTimer += dt;
        if (this.hudEmitTimer >= 0.08) {
          this.hudEmitTimer = 0;
          this.emitHud();
        }
      }
    } else if (this.state === 'gameover') {
      if (this.pendingSummary) {
        this.finishDelayTimer -= dt;
        if (this.finishDelayTimer <= 0) {
          const summary = this.pendingSummary;
          this.pendingSummary = null;
          this.callbacks.onFinish(summary);
        }
      }
      // Celebratory orbiting camera around Bab Al-Yemen & Drone Light Show
      const angle = this.elapsedReal * 0.25;
      const center = this.player.root.position;
      this.camera.position.set(
        center.x + Math.sin(angle) * 20,
        center.y + 8.5,
        center.z + Math.cos(angle) * 20,
      );
      this.camera.lookAt(center.x, center.y + 9, center.z - 12);
    }

    this.renderFrame();
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick(performance.now());
      });
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  /**
   * Required software-WebGL loop pacing: waits for GPU fence flush + 80ms pause
   * so headless SwiftShader stays responsive and never starves the main thread.
   */
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private emitHud(): void {
    const axisX = this.world.finishPoint.x - this.world.startPoint.x;
    const axisZ = this.world.finishPoint.z - this.world.startPoint.z;
    const axisLenSq = Math.max(1, axisX * axisX + axisZ * axisZ);
    const axisProgress = clamp(
      (((this.vehicleState.worldX - this.world.startPoint.x) * axisX +
        (this.vehicleState.worldZ - this.world.startPoint.z) * axisZ) /
        axisLenSq) *
        this.city.totalMeters,
      0,
      this.city.totalMeters,
    );
    const rawDist =
      this.vehicleState.currentRoadId === 'main'
        ? this.vehicleState.distanceMeters
        : axisProgress;
    const dist = Math.min(this.city.totalMeters, Math.max(0, rawDist));
    this.callbacks.onHudUpdate({
      speedKmh: speedMsToKmh(Math.abs(this.vehicleState.speed)),
      gear: this.vehicleState.gear,
      rpmRatio: this.vehicleState.rpmRatio,
      driftIntensity: this.vehicleState.driftIntensity,
      surfaceType: this.vehicleState.surfaceType,
      nearMissCount: this.nearMissCount,
      nearMissFlash: this.nearMissFlash,
      distanceMeters: Math.round(dist),
      totalMeters: this.city.totalMeters,
      progress: clamp(dist / this.city.totalMeters, 0, 1),
      elapsedSeconds: this.runElapsed,
      nitro: Math.round(clampNitro(this.vehicleState.nitro, this.vehicleSpec.maxNitro)),
      nitroActive: this.vehicleState.nitroActive,
      orbsCollected: this.orbsCollected,
      collisions: this.collisions,
      discoveredIds: Array.from(this.discoveredEver),
      activeBanner: this.activeBanner,
      damageFlash: this.damageFlash,
      wrongSideWarning: false,
      isAirborne: this.vehicleState.isAirborne,
      worldX: this.vehicleState.worldX,
      worldZ: this.vehicleState.worldZ,
      headingRad: this.vehicleState.heading,
      currentRoadName: this.vehicleState.currentRoadName,
      isReversing: this.vehicleState.isReversing,
      isWetRoad: this.isWetRoad,
      isHandbraking: this.vehicleState.isHandbraking,
      slipAngleDeg: Math.round((Math.abs(this.vehicleState.slipAngle) * 180) / Math.PI),
      compassLabel: headingRadToCompass(this.vehicleState.heading),
      racePos: this.traffic.getRacePosition(dist).pos,
      raceTotal: this.traffic.getRacePosition(dist).total,
    });
  }

  private renderFrame(): void {
    this.skyDome.position.copy(this.camera.position);
    if (this.useComposer && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    if (this.state === 'title') {
      this.snapTitleCamera(this.elapsedReal);
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
    if (!this.disposed) {
      this.renderFrame();
    }
  }

  private cancelLoop(): void {
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelLoop();
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.glbVehicle?.dispose();
    this.glbVehicle = null;
    this.world.dispose();
    this.player.dispose();
    this.traffic.dispose();
    this.particles.dispose();
    this.signGen.dispose();
    this.skyDome.geometry.dispose();
    this.skyMat.dispose();
    this.rainLines.geometry.dispose();
    this.rainMaterial.dispose();
    this.skyCache.forEach(({ skyTex, envTex }) => {
      skyTex.dispose();
      envTex.dispose();
    });
    this.skyCache.clear();
    this.defaultEnvTex?.dispose();
    this.defaultEnvTex = null;
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
