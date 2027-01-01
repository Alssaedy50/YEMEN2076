import { AtmosphereMode } from '../types/game';

export type ResolvedAtmosphere = Exclude<AtmosphereMode, 'auto'>;

export interface AtmospherePreset {
  skyUrl: string;
  backgroundIntensity: number;
  envMapIntensity: number;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  toneMappingExposure: number;
  bloomThreshold: number;
  bloomStrengthHigh: number;
  bloomStrengthMedium: number;
  emissiveScale: number;
  headlightOpacity: number;
  dustOpacityScale: number;
  asphalt: {
    color: string;
    roughness: number;
    metalness: number;
    envMapIntensity: number;
  };
}

/**
 * Centralized lighting, tone-mapping, Selective Bloom, PBR asphalt, emissive, and grounding constants.
 * Prevents white washout / blown-out bloom across desktop GPUs and mobile WebViews.
 */
export const LIGHTING_CONFIG = {
  toneMappingExposure: 0.92,
  envMapIntensity: 0.55,
  bloom: {
    threshold: 0.92,
    strengthHigh: 0.35,
    strengthMedium: 0.22,
    radius: 0.25,
  },
  asphalt: {
    color: '#c8d0dc',
    roughness: 0.88,
    metalness: 0.08,
    envMapIntensity: 0.28,
    normalScale: 1.05,
  },
  vehicle: {
    bodyEnvMapIntensity: { low: 0.45, medium: 0.72, high: 0.92 },
    glassEnvMapIntensity: { low: 0.5, medium: 0.8, high: 1.0 },
    brakeIdleEmissive: 0.65,
    brakeActiveEmissive: 1.15,
    brakeIdleColor: '#7f1d1d',
    brakeActiveColor: '#ef4444',
    headlightEmissive: 1.2,
    cyanAccentEmissive: 0.95,
    shadowOpacity: 0.92,
    shadowWidth: 3.7,
    shadowLength: 6.4,
    shadowGroundY: 0.04,
  },
  dust: {
    size: 0.78,
    opacityMedium: 0.16,
    opacityHigh: 0.24,
  },
} as const;

export const ATMOSPHERE_PRESETS: Record<ResolvedAtmosphere, AtmospherePreset> = {
  sunset: {
    skyUrl: './sky/sunset.webp',
    backgroundIntensity: 1.08,
    envMapIntensity: 0.72,
    fogColor: '#5c404d',
    fogDensity: 0.0019,
    sunColor: '#ffae60',
    sunIntensity: 1.95,
    sunPosition: [82, 34, -55],
    hemiSky: '#c48ea6',
    hemiGround: '#4a3024',
    hemiIntensity: 1.02,
    toneMappingExposure: 0.96,
    bloomThreshold: 0.92,
    bloomStrengthHigh: 0.34,
    bloomStrengthMedium: 0.22,
    emissiveScale: 1.05,
    headlightOpacity: 0.045,
    dustOpacityScale: 0.95,
    asphalt: {
      color: '#ccd3de',
      roughness: 0.88,
      metalness: 0.08,
      envMapIntensity: 0.32,
    },
  },
  night: {
    skyUrl: './sky/night.webp',
    backgroundIntensity: 1.0,
    envMapIntensity: 0.74,
    fogColor: '#13203b',
    fogDensity: 0.0022,
    sunColor: '#98bcff',
    sunIntensity: 1.22,
    sunPosition: [-45, 58, -60],
    hemiSky: '#4769ad',
    hemiGround: '#242030',
    hemiIntensity: 1.24,
    toneMappingExposure: 1.05,
    bloomThreshold: 0.9,
    bloomStrengthHigh: 0.42,
    bloomStrengthMedium: 0.26,
    emissiveScale: 1.48,
    headlightOpacity: 0.11,
    dustOpacityScale: 0.42,
    asphalt: {
      color: '#b4c2d8',
      roughness: 0.8,
      metalness: 0.14,
      envMapIntensity: 0.54,
    },
  },
  rain: {
    skyUrl: './sky/rain.webp',
    backgroundIntensity: 0.9,
    envMapIntensity: 0.78,
    fogColor: '#334155',
    fogDensity: 0.0028,
    sunColor: '#d4e0ee',
    sunIntensity: 1.2,
    sunPosition: [45, 62, -40],
    hemiSky: '#788aa3',
    hemiGround: '#262d38',
    hemiIntensity: 1.08,
    toneMappingExposure: 0.94,
    bloomThreshold: 0.92,
    bloomStrengthHigh: 0.36,
    bloomStrengthMedium: 0.22,
    emissiveScale: 1.28,
    headlightOpacity: 0.085,
    dustOpacityScale: 0.25,
    asphalt: {
      color: '#aab6c8',
      roughness: 0.68,
      metalness: 0.16,
      envMapIntensity: 0.72,
    },
  },
  day: {
    skyUrl: './sky/day.webp',
    backgroundIntensity: 0.84,
    envMapIntensity: 0.64,
    fogColor: '#8f8479',
    fogDensity: 0.0016,
    sunColor: '#ffe0a8',
    sunIntensity: 1.85,
    sunPosition: [68, 58, -42],
    hemiSky: '#b7cee6',
    hemiGround: '#5d4736',
    hemiIntensity: 0.96,
    toneMappingExposure: 0.86,
    bloomThreshold: 0.94,
    bloomStrengthHigh: 0.24,
    bloomStrengthMedium: 0.16,
    emissiveScale: 0.72,
    headlightOpacity: 0.018,
    dustOpacityScale: 0.9,
    asphalt: {
      color: '#bec6d2',
      roughness: 0.9,
      metalness: 0.06,
      envMapIntensity: 0.24,
    },
  },
};

