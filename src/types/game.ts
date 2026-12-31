export type Language = 'ar' | 'en';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type ControlMode = 'arrows' | 'wheel' | 'gyro';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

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

export interface VehicleSpec {
  id: string;
  name: LocalizedText;
  maxSpeedMs: number; // ~190 km/h normal
  nitroMaxSpeedMs: number; // ~260 km/h nitro
  accelerationMs2: number;
  nitroAccelerationMs2: number;
  brakingMs2: number;
  dragCoeff: number;
  steerRate: number;
  lateralMaxSpeed: number;
  maxNitro: number;
  nitroDrainPerSec: number;
  nitroPassiveRegenPerSec: number;
  orbNitroGain: number;
  bodyColor: string;
  trimColor: string;
  accentColor: string;
}

export interface SaveData {
  language: Language;
  graphicsQuality: GraphicsQuality;
  controlMode: ControlMode;
  autoAccelerate: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  bestTimeSeconds: number | null;
  topSpeedKmh: number;
  discoveredLandmarks: string[];
  runsCompleted: number;
}

export interface HudSnapshot {
  speedKmh: number;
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
}

export interface RunSummary {
  cityId: string;
  completionTimeSeconds: number;
  bestTimeSeconds: number;
  isNewRecord: boolean;
  topSpeedKmh: number;
  orbsCollected: number;
  collisions: number;
  discoveredLandmarks: string[];
  totalLandmarks: number;
  rank: 'S' | 'A' | 'B' | 'C';
}
