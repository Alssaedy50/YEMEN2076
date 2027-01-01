import { CityConfig } from '../../types/game';
import { SANAA_2076 } from './sanaa2076';

/**
 * Phase 4 Circuit 2: Jabal Nuqum Mountain Switchback Circuit 2076 (مسار جبل نقم الجبلي)
 * Dramatic ascending/descending cliffside switchbacks overlooking Sanaa's glowing valley,
 * echoing Concept Image 1 (sharp alpine curves, solar mountain ridges, high-altitude summit).
 */
export const NUQUM_CIRCUIT_2076: CityConfig = {
  id: 'nuqum-2076',
  order: 2,
  unlocked: true,
  name: {
    ar: 'جبل نقم 2076',
    en: 'Jabal Nuqum 2076',
  },
  tagline: {
    ar: 'مسار منعطفات نقم الجبلي',
    en: 'Nuqum Switchback Mountain Circuit',
  },
  totalMeters: 1850,
  baseRoadWidth: 19,
  laneCount: 3,
  targetTimeSeconds: 58,
  parSpeedKmh: 112,
  controlPoints: [
    // Meter 0: Nuqum Foothill Start Gate
    { x: 0, y: 0, z: 0, widthMultiplier: 1.15 },
    { x: 0, y: 3, z: -150, widthMultiplier: 1.0 },
    // Hairpin 1 — East cliff sweep
    { x: 72, y: 10, z: -310, widthMultiplier: 1.15 },
    { x: 115, y: 16, z: -480, widthMultiplier: 1.05 },
    // Hairpin 2 — West panoramic overlook above Old Sanaa
    { x: 25, y: 24, z: -660, widthMultiplier: 1.2 },
    { x: -78, y: 30, z: -850, widthMultiplier: 1.15 },
    // Mid-climb switchback toward Nuqum Sky Tunnel
    { x: -115, y: 36, z: -1040, widthMultiplier: 1.05 },
    { x: -24, y: 40, z: -1230, widthMultiplier: 1.1 },
    // High-altitude ridge & illuminated mountain underpass
    { x: 82, y: 44, z: -1420, widthMultiplier: 1.15 },
    { x: 64, y: 42, z: -1610, widthMultiplier: 1.1 },
    // Final sweeping ridge straight to Nuqum Observatory Summit
    { x: 10, y: 38, z: -1760, widthMultiplier: 1.25 },
    { x: 0, y: 36, z: -1870, widthMultiplier: 1.35 },
    { x: 0, y: 36, z: -1980, widthMultiplier: 1.35 },
  ],
  landmarks: [
    {
      id: 'nuqum-base-gate',
      meter: 0,
      type: 'gate',
      name: {
        ar: 'بوابة سفح جبل نقم',
        en: 'Nuqum Foothill Gate',
      },
      subtitle: {
        ar: 'بداية الصعود الجبلي · مسار المنعطفات 2076',
        en: 'Mountain Ascent Start · Switchback 2076',
      },
      accentColor: '#f97316',
      triggerRadius: 55,
      billboardText: {
        ar: 'مسار جبل نقم الجبلي 2076',
        en: 'NUQUM MOUNTAIN CIRCUIT 2076',
      },
    },
    {
      id: 'nuqum-overlook',
      meter: 620,
      type: 'corridor',
      name: {
        ar: 'منعطف الإطلالة السماوية',
        en: 'Skyline Overlook Hairpin',
      },
      subtitle: {
        ar: 'إطلالة بانورامية على صنعاء القديمة والأبراج',
        en: 'Panoramic View Over Old Sanaa & Towers',
      },
      accentColor: '#fbbf24',
      triggerRadius: 70,
    },
    {
      id: 'nuqum-ridge-hub',
      meter: 1260,
      type: 'hub',
      name: {
        ar: 'مرتفع ومنصة قفز نقم',
        en: 'Nuqum Ridge & Jump Hub',
      },
      subtitle: {
        ar: 'منعطفات الجرف الصخري · حاجز الأمان الزجاجي',
        en: 'Cliffside Switchbacks · Glass Sky-Barriers',
      },
      accentColor: '#38bdf8',
      triggerRadius: 70,
      hasJumpRamp: true,
    },
    {
      id: 'nuqum-summit',
      meter: 1850,
      type: 'heritage_finish',
      name: {
        ar: 'قمة ومرصد نقم 2076',
        en: 'Nuqum Summit Observatory 2076',
      },
      subtitle: {
        ar: 'خط النهاية الجبلي · أفق صنعاء الشامل',
        en: 'Mountain Finish Line · Sanaa Horizon',
      },
      accentColor: '#f59e0b',
      triggerRadius: 75,
    },
  ],
  shopSigns: SANAA_2076.shopSigns,
  jumpRamps: [
    {
      id: 'nuqum-ramp',
      meter: 1220,
      laneOffset: 0,
      width: 8.5,
      length: 20,
      height: 2.3,
    },
  ],
  mountains: [
    {
      side: 'east',
      name: { ar: 'قمة جبل نقم الشرقية', en: 'East Nuqum Cliff' },
      baseOffsetX: 46,
      peakHeightMin: 58,
      peakHeightMax: 128,
      ridgeColor: '#5c4033',
      solarArrays: true,
      windTurbines: true,
    },
    {
      side: 'west',
      name: { ar: 'وادي صنعاء وجبل عيبان', en: 'Sanaa Valley & Ayban' },
      baseOffsetX: -145,
      peakHeightMin: 44,
      peakHeightMax: 95,
      ridgeColor: '#4a3d4d',
      solarArrays: true,
      windTurbines: true,
    },
  ],
  lightingStart: SANAA_2076.lightingStart,
  lightingEnd: SANAA_2076.lightingEnd,
  trafficCount: 10,
  orbCount: 16,
  monorailRange: [200, 900],
  mapCoords: { x: 104, y: 126 },
};

export const PLAYABLE_CIRCUITS: CityConfig[] = [SANAA_2076, NUQUM_CIRCUIT_2076];

export function getCircuitById(id: string): CityConfig {
  return PLAYABLE_CIRCUITS.find((c) => c.id === id) ?? SANAA_2076;
}
