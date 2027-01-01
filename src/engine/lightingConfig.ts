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
