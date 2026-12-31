import { CityConfig, ProvincePreview, VehicleSpec } from '../../types/game';

/**
 * Default player vehicle: Futuristic 4x4 Electric/Hybrid Desert Cruiser
 */
export const DEFAULT_VEHICLE: VehicleSpec = {
  id: 'al-sanaani-e4',
  name: {
    ar: 'العولقي E-4X4',
    en: 'Horizon E-4X4',
  },
  maxSpeedMs: 46, // ~166 km/h base cruising
  nitroMaxSpeedMs: 68, // ~245 km/h with Nitro boost
  accelerationMs2: 24,
  nitroAccelerationMs2: 46,
  brakingMs2: 34,
  dragCoeff: 0.48,
  steerRate: 6.5,
  lateralMaxSpeed: 16.5,
  maxNitro: 100,
  nitroDrainPerSec: 32,
  nitroPassiveRegenPerSec: 2.8,
  orbNitroGain: 28,
  bodyColor: '#ede4d3', // Pearl sandstone ceramic
  trimColor: '#1f2530', // Carbon slate
  accentColor: '#f59e0b', // Yemeni amber gold
};

/**
 * Level 1: Sanaa 2076 — South-to-Central Corridor (~2200m scaled ~1:10)
 * Anchored in real-world Sanaa sequence: Hizyaz -> Dar Salm -> Al-Sabeen -> Al-Misbahi -> Bab Al-Yemen.
 * Direction of travel moves toward negative Z so forward feels natural in right-handed Three.js space.
 */
export const SANAA_2076: CityConfig = {
  id: 'sanaa-2076',
  order: 1,
  unlocked: true,
  name: {
    ar: 'صنعاء 2076',
    en: 'Sanaa 2076',
  },
  tagline: {
    ar: 'ممر حزيز ← باب اليمن',
    en: 'Hizyaz → Bab Al-Yemen Corridor',
  },
  totalMeters: 2200,
  baseRoadWidth: 22,
  laneCount: 4,
  targetTimeSeconds: 65,
  parSpeedKmh: 122,
  controlPoints: [
    // Meter 0: Hizyaz Smart Gate (straight grand entrance facing north / -Z)
    { x: 0, y: 0, z: 0, widthMultiplier: 1.2 },
    { x: 0, y: 0, z: -180, widthMultiplier: 1.05 },
    { x: -16, y: 1.2, z: -340, widthMultiplier: 1.0 },
    // Meter 450: Dar Salm Elevated Roundabout
    { x: -30, y: 2.5, z: -450, widthMultiplier: 1.45 },
    { x: -12, y: 2.0, z: -610, widthMultiplier: 1.0 },
    { x: 18, y: 0.5, z: -800, widthMultiplier: 1.05 },
    // Meter 1000: Al-Sabeen Corridor & Eco-Park / Hospital
    { x: 26, y: 0, z: -1000, widthMultiplier: 1.35 },
    { x: 22, y: 0, z: -1210, widthMultiplier: 1.2 },
    { x: -6, y: -0.5, z: -1390, widthMultiplier: 1.0 },
    // Meter 1550: Al-Misbahi Roundabout & Future Hub (tighter curve + Nitro jump)
    { x: -42, y: -0.8, z: -1550, widthMultiplier: 1.45 },
    { x: -14, y: 0.6, z: -1760, widthMultiplier: 1.0 },
    { x: 32, y: 1.5, z: -1950, widthMultiplier: 1.05 },
    { x: 18, y: 1.2, z: -2090, widthMultiplier: 1.15 },
    // Meter 2200: Bab Al-Yemen & Old Sanaa Heritage Finish
    { x: 0, y: 0.5, z: -2200, widthMultiplier: 1.4 },
    { x: 0, y: 0.5, z: -2320, widthMultiplier: 1.4 },
  ],
  landmarks: [
    {
      id: 'hizyaz-gate',
      meter: 0,
      type: 'gate',
      name: {
        ar: 'بوابة حزيز الذكية',
        en: 'Hizyaz Smart Gate',
      },
      subtitle: {
        ar: 'بوابة الطاقة الشمسية والشحن الفائق',
        en: 'Solar Toll Arch & EV Hyper-Charging',
      },
      accentColor: '#f59e0b',
      triggerRadius: 55,
      billboardText: {
        ar: 'مرحباً بكم في صنعاء 2076',
        en: 'Welcome to Sanaa 2076',
      },
    },
    {
      id: 'dar-salm',
      meter: 450,
      type: 'roundabout',
      name: {
        ar: 'جولة دار سلم المعلقة',
        en: 'Dar Salm Elevated Roundabout',
      },
      subtitle: {
        ar: 'تقاطع ذكي انسيابي ونصب هندسي مضيء',
        en: 'Smooth-Flow Elevated Interchange',
      },
      accentColor: '#06b6d4',
      triggerRadius: 65,
      roundaboutRadius: 20,
    },
    {
      id: 'al-sabeen',
      meter: 1000,
      type: 'corridor',
      name: {
        ar: 'خط وميدان السبعين',
        en: 'Al-Sabeen Corridor & Park',
      },
      subtitle: {
        ar: 'مستشفى السبعين الذكي · الحديقة البيئية · المونوريل',
        en: 'Smart Hospital · Eco-Park · Monorail',
      },
      accentColor: '#10b981',
      triggerRadius: 80,
      hasHospital: true,
      hasEcoPark: true,
      hasMonorailStation: true,
    },
    {
      id: 'al-misbahi',
      meter: 1550,
      type: 'hub',
      name: {
        ar: 'جولة المصباحي ونفق المستقبل',
        en: 'Al-Misbahi Roundabout',
      },
      subtitle: {
        ar: 'المركز التجاري المضيء ومنصة قفز النيترو',
        en: 'Neon Commercial Hub & Nitro Jump Ramp',
      },
      accentColor: '#f97316',
      triggerRadius: 70,
      hasJumpRamp: true,
      roundaboutRadius: 22,
    },
    {
      id: 'bab-al-yemen',
      meter: 2200,
      type: 'heritage_finish',
      name: {
        ar: 'ساحة باب اليمن وصنعاء القديمة',
        en: 'Bab Al-Yemen 2076',
      },
      subtitle: {
        ar: 'المنطقة التراثية المحمية · عرض الدرونز الاحتفالي',
        en: 'Protected Heritage Zone · Drone Light Show',
      },
      accentColor: '#fbbf24',
      triggerRadius: 75,
    },
  ],
  shopSigns: [
    {
      id: 'coffee',
      textAr: 'بن يمني 2076',
      textEn: 'YEMENI COFFEE 2076',
      accentColor: '#fbbf24',
      bgColor: '#231710',
    },
    {
      id: 'mandi',
      textAr: 'مطعم ومندي ذكي',
      textEn: 'SMART MANDI HOUSE',
      accentColor: '#fb923c',
      bgColor: '#1f1512',
    },
    {
      id: 'adeni',
      textAr: 'شاي عدني آلي',
      textEn: 'AUTO ADENI TEA',
      accentColor: '#38bdf8',
      bgColor: '#101d28',
    },
    {
      id: 'market',
      textAr: 'سوبر ماركت ذكي',
      textEn: 'SMART HYPERMARKET',
      accentColor: '#34d399',
      bgColor: '#0e221b',
    },
    {
      id: 'pharmacy',
      textAr: 'صيدلية آلية',
      textEn: 'AUTO PHARMACY',
      accentColor: '#22d3ee',
      bgColor: '#0f1f26',
    },
  ],
  jumpRamps: [
    {
      id: 'misbahi-ramp',
      meter: 1470,
      laneOffset: 4.5,
      width: 6.2,
      length: 22,
      height: 3.1,
    },
  ],
  mountains: [
    {
      side: 'east',
      name: { ar: 'جبل نقم', en: 'Jabal Nuqum' },
      baseOffsetX: 118,
      peakHeightMin: 42,
      peakHeightMax: 112,
      ridgeColor: '#5c4134',
      solarArrays: true,
      windTurbines: true,
    },
    {
      side: 'west',
      name: { ar: 'جبل عيبان', en: 'Jabal Ayban' },
      baseOffsetX: -124,
      peakHeightMin: 38,
      peakHeightMax: 104,
      ridgeColor: '#4c3a39',
      solarArrays: true,
      windTurbines: true,
    },
  ],
  // Warm golden sunset at Hizyaz
  lightingStart: {
    skyTop: '#243456',
    skyHorizon: '#e59a5a',
    fogColor: '#cf8e5a',
    fogDensity: 0.0021,
    sunColor: '#ffd28e',
    sunIntensity: 2.8,
    sunPosition: [75, 52, -45],
    hemiSky: '#f2b880',
    hemiGround: '#4a352a',
    hemiIntensity: 1.05,
    ambientBoost: 0.15,
    emissiveScale: 0.9,
  },
  // Rich deep twilight-to-indigo sky by Bab Al-Yemen (never flat pitch-black!)
  lightingEnd: {
    skyTop: '#0d1b3e',
    skyHorizon: '#4c326a',
    fogColor: '#362454',
    fogDensity: 0.0019,
    sunColor: '#e879f9',
    sunIntensity: 1.35,
    sunPosition: [-60, 46, -35],
    hemiSky: '#818cf8',
    hemiGround: '#3b2434',
    hemiIntensity: 1.15,
    ambientBoost: 0.28,
    emissiveScale: 1.65,
  },
  trafficCount: 22,
  orbCount: 38,
  monorailRange: [640, 1420],
  mapCoords: { x: 43, y: 36 },
};

/**
 * Yemen Map Preview Metadata (Phase 1 playable + future expansions)
 */
export const YEMEN_PROVINCES: ProvincePreview[] = [
  {
    id: 'sanaa-2076',
    order: 1,
    unlocked: true,
    name: { ar: 'صنعاء 2076', en: 'Sanaa 2076' },
    regionLabel: { ar: 'الهضبة الشمالية', en: 'Northern Highlands' },
    tagline: { ar: 'حزيز ← السبعين ← باب اليمن', en: 'Hizyaz → Al-Sabeen → Bab Al-Yemen' },
    accentColor: '#f59e0b',
    mapCoords: { x: 26, y: 39 },
  },
  {
    id: 'aden-2076',
    order: 2,
    unlocked: false,
    name: { ar: 'عدن 2076', en: 'Aden 2076' },
    regionLabel: { ar: 'الساحل الجنوبي', en: 'Southern Coast' },
    tagline: { ar: 'جسر صيرة وكريتر المائي', en: 'Sira Bridge & Crater Bay' },
    accentColor: '#06b6d4',
    mapCoords: { x: 35, y: 67 },
  },
  {
    id: 'ibb-2076',
    order: 3,
    unlocked: false,
    name: { ar: 'إب 2076', en: 'Ibb 2076' },
    regionLabel: { ar: 'اللواء الأخضر', en: 'Green Highlands' },
    tagline: { ar: 'مدرجات الغيم والجسور المعلقة', en: 'Cloud Terraces & Skyways' },
    accentColor: '#10b981',
    mapCoords: { x: 25, y: 54 },
  },
  {
    id: 'hadramout-2076',
    order: 4,
    unlocked: false,
    name: { ar: 'حضرموت 2076', en: 'Hadramout 2076' },
    regionLabel: { ar: 'وادي شبام', en: 'Wadi Shibam' },
    tagline: { ar: 'ناطحات الطين الشمسية', en: 'Solar Mud-Brick Towers' },
    accentColor: '#fb923c',
    mapCoords: { x: 64, y: 40 },
  },
  {
    id: 'socotra-2076',
    order: 5,
    unlocked: false,
    name: { ar: 'سقطرى 2076', en: 'Socotra 2076' },
    regionLabel: { ar: 'الأرخبيل النادر', en: 'Biosphere Archipelago' },
    tagline: { ar: 'محمية دم الأخوين البيئية', en: "Dragon's Blood Eco-Reserve" },
    accentColor: '#a78bfa',
    mapCoords: { x: 97, y: 72 },
  },
];

export const CITIES_BY_ID: Record<string, CityConfig> = {
  [SANAA_2076.id]: SANAA_2076,
};
