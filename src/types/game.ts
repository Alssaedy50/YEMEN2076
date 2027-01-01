export type Language = 'ar' | 'en';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type ControlMode = 'arrows' | 'wheel' | 'gyro';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type CameraViewMode = 'chase' | 'hood' | 'wide';

export type AtmosphereMode = 'auto' | 'sunset' | 'night' | 'rain' | 'day';

export type GameMode = 'race' | 'free_roam' | 'ghost';

export interface GhostFrame {
  t: number;
  x: number;
  y: number;
  z: number;
  h: number;
}

export type LandmarkType =
  | 'gate'
  | 'roundabout'
  | 'corridor'
  | 'hub'
  | 'heritage_finish';

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface RoadPoint {
  x: number;
  y: number;
  z: number;
  widthMultiplier?: number;
}

export interface LandmarkNode {
  id: string;
  meter: number;
  type: LandmarkType;
  name: LocalizedText;
  subtitle: LocalizedText;
  accentColor: string;
  triggerRadius: number;
  billboardText?: LocalizedText;
  hasMonorailStation?: boolean;
  hasHospital?: boolean;
  hasEcoPark?: boolean;
  hasJumpRamp?: boolean;
  roundaboutRadius?: number;
  /** Optional 3D world coordinates for landmarks situated on geographic branch boulevards */
  worldPos?: { x: number; z: number };
  branchId?: string;
}

export interface RoadBranchConfig {
  id: string;
  name: LocalizedText;
  roadWidth: number;
  accentColor: string;
  controlPoints: RoadPoint[];
  /** Main-road meter where the branch exits (left guardrail opens here) */
  exitJunctionMeter: number;
  /** Main-road meter where the branch rejoins (left guardrail opens here) */
  rejoinJunctionMeter: number;
  /** Optional parent branch id when branching off another boulevard (e.g. Hadda off Al-Sabeen) */
  parentBranchId?: string;
  /** Optional junction plaza apron radius in meters */
  junctionRadius?: number;
}

export interface ShopSignSpec {
  id: string;
  textAr: string;
  textEn: string;
  accentColor: string;
  bgColor: string;
}

export interface JumpRampSpec {
  id: string;
  meter: number;
  laneOffset: number;
  width: number;
  length: number;
  height: number;
}

export interface MountainHorizonConfig {
  side: 'east' | 'west';
  name: LocalizedText;
  baseOffsetX: number;
  peakHeightMin: number;
  peakHeightMax: number;
  ridgeColor: string;
  solarArrays: boolean;
  windTurbines: boolean;
}

export interface CityLightingPhase {
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientBoost: number;
  emissiveScale: number;
}

export interface CityConfig {
  id: string;
  order: number;
  unlocked: boolean;
  name: LocalizedText;
  tagline: LocalizedText;
  totalMeters: number;
  baseRoadWidth: number;
  laneCount: number;
  targetTimeSeconds: number;
  parSpeedKmh: number;
  controlPoints: RoadPoint[];
  branches?: RoadBranchConfig[];
  landmarks: LandmarkNode[];
  shopSigns: ShopSignSpec[];
  jumpRamps: JumpRampSpec[];
  mountains: MountainHorizonConfig[];
  lightingStart: CityLightingPhase;
  lightingEnd: CityLightingPhase;
  trafficCount: number;
  orbCount: number;
  monorailRange: [number, number];
  mapCoords: { x: number; y: number };
}

export interface ProvincePreview {
  id: string;
  order: number;
  unlocked: boolean;
  name: LocalizedText;
  regionLabel: LocalizedText;
  tagline: LocalizedText;
  accentColor: string;
  mapCoords: { x: number; y: number };
}

export type VehicleBodyStyle = 'suv' | 'coupe' | 'hyper_suv';

export type RoadSurfaceType = 'asphalt' | 'shoulder' | 'heritage_stone';

export interface VehicleSpec {
  id: string;
  bodyStyle: VehicleBodyStyle;
  drivetrain: LocalizedText;
  tagline: LocalizedText;
  previewImage: string;
  /** Optional local GLB path inside public/models/ (auto-loaded when hasExternalModel is true) */
  modelUrl?: string;
  hasExternalModel?: boolean;
  name: LocalizedText;
  maxSpeedMs: number; // ~166-198 km/h normal
  nitroMaxSpeedMs: number; // ~245-285 km/h nitro
  accelerationMs2: number;
  nitroAccelerationMs2: number;
  brakingMs2: number;
  dragCoeff: number;
  steerRate: number;
  lateralMaxSpeed: number;
  gripCoeff: number;
  driftFactor: number;
  gearCount: number;
  maxRpm: number;
  maxNitro: number;
  nitroDrainPerSec: number;
  nitroPassiveRegenPerSec: number;
  orbNitroGain: number;
  bodyColor: string;
  trimColor: string;
  accentColor: string;
  rimColor: string;
  caliperColor: string;
}

export interface SaveData {
  language: Language;
  graphicsQuality: GraphicsQuality;
  controlMode: ControlMode;
  atmosphereMode: AtmosphereMode;
  autoAccelerate: boolean;
  selectedVehicleId: string;
  musicMuted: boolean;
  sfxMuted: boolean;
  bestTimeSeconds: number | null;
  topSpeedKmh: number;
  discoveredLandmarks: string[];
  runsCompleted: number;
  vehicleCustomization: VehicleCustomization;
  gameMode: GameMode;
  selectedCircuitId: string;
}

export interface VehicleCustomization {
  paintColor: string | null;
  underglowColor: string;
  rimColor: string;
}

export interface HudSnapshot {
  speedKmh: number;
  gear: number;
  rpmRatio: number; // [0..1]
  driftIntensity: number; // [0..1]
  surfaceType: RoadSurfaceType;
  nearMissCount: number;
  nearMissFlash: number; // [0..1]
  distanceMeters: number;
  totalMeters: number;
  progress: number;
  elapsedSeconds: number;
  nitro: number;
  nitroActive: boolean;
  orbsCollected: number;
  collisions: number;
  discoveredIds: string[];
  activeBanner: {
    landmark: LandmarkNode;
    isNew: boolean;
  } | null;
  damageFlash: number;
  wrongSideWarning: boolean;
  isAirborne: boolean;
  worldX: number;
  worldZ: number;
  headingRad: number;
  currentRoadName: LocalizedText;
  isReversing: boolean;
  isWetRoad?: boolean;
  isHandbraking?: boolean;
  slipAngleDeg?: number;
  compassLabel?: string;
  racePos?: number;
  raceTotal?: number;
}

export interface RunSummary {
  cityId: string;
  vehicleId: string;
  completionTimeSeconds: number;
  bestTimeSeconds: number;
  isNewRecord: boolean;
  topSpeedKmh: number;
  orbsCollected: number;
  nearMissCount: number;
  collisions: number;
  discoveredLandmarks: string[];
  totalLandmarks: number;
  rank: 'S' | 'A' | 'B' | 'C';
}
