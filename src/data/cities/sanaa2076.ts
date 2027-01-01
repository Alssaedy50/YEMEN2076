import { CityConfig, ProvincePreview, VehicleSpec } from '../../types/game';

/**
 * Playable Yemen 2076 Vehicle Roster (studio-rendered WebP previews bundled offline).
 * Drop optional .glb models into public/models/<id>.glb to auto-upgrade any vehicle mesh.
 */
export const VEHICLES: VehicleSpec[] = [
  {
    id: 'al-sanaani-e4',
    bodyStyle: 'suv',
    drivetrain: { ar: 'دفع رباعي هجين', en: 'AWD Hybrid' },
    tagline: {
      ar: 'طراد جبال وصحارى متوازن بثبات عالٍ على كل الأسطح',
      en: 'Balanced desert & highland cruiser with sure-footed grip',
    },
    previewImage: './vehicles/horizon-e4x4.webp',
    modelUrl: './models/al-sanaani-e4x4.glb',
    hasExternalModel: true,
    name: {
      ar: 'العولقي E-4X4',
      en: 'Horizon E-4X4',
    },
    maxSpeedMs: 47, // ~169 km/h base cruising
    nitroMaxSpeedMs: 69, // ~248 km/h with Nitro boost
    accelerationMs2: 25,
    nitroAccelerationMs2: 47,
    brakingMs2: 36,
    dragCoeff: 0.46,
    steerRate: 6.8,
    lateralMaxSpeed: 17.0,
    gripCoeff: 0.94,
    driftFactor: 0.32,
    gearCount: 6,
    maxRpm: 7200,
    maxNitro: 100,
    nitroDrainPerSec: 30,
    nitroPassiveRegenPerSec: 3.0,
    orbNitroGain: 28,
    bodyColor: '#ede4d3', // Pearl sandstone ceramic
    trimColor: '#1f2530', // Carbon slate
    accentColor: '#f59e0b', // Yemeni amber gold
    rimColor: '#c9a15a',
    caliperColor: '#f59e0b',
  },
  {
    id: 'shibam-gt',
    bodyStyle: 'coupe',
    drivetrain: { ar: 'دفع خلفي GT', en: 'RWD Aero GT' },
    tagline: {
      ar: 'كوبيه هوائية بأعلى سرعة قصوى وانسيابية انجراف ممتعة',
      en: 'Low-slung aero coupe built for top speed and controlled drifts',
    },
    previewImage: './vehicles/shibam-gt.webp',
    modelUrl: './models/hypercar-2076.glb',
    hasExternalModel: true,
    name: {
      ar: 'شبام GT-2076',
      en: 'Shibam GT-2076',
    },
    maxSpeedMs: 53.5, // ~193 km/h base
    nitroMaxSpeedMs: 76, // ~274 km/h nitro
    accelerationMs2: 28,
    nitroAccelerationMs2: 52,
    brakingMs2: 39,
    dragCoeff: 0.42,
    steerRate: 7.4,
    lateralMaxSpeed: 19.0,
    gripCoeff: 0.88,
    driftFactor: 0.56,
    gearCount: 7,
    maxRpm: 8600,
    maxNitro: 100,
    nitroDrainPerSec: 32,
    nitroPassiveRegenPerSec: 2.6,
    orbNitroGain: 28,
    bodyColor: '#1d4487', // Royal cobalt metallic
    trimColor: '#141a26', // Satin obsidian
    accentColor: '#d9b571', // Champagne gold
    rimColor: '#363d4d',
    caliperColor: '#fbbf24',
  },
  {
    id: 'socotra-ev',
    bodyStyle: 'hyper_suv',
    drivetrain: { ar: 'كهربائي فائق AWD', en: 'Tri-Motor EV AWD' },
    tagline: {
      ar: 'تسارع فوري ونظام نيترو كهربائي عالي الكفاءة للمناورة السريعة',
      en: 'Instant electric torque with high-efficiency hyper-boost',
    },
    previewImage: './vehicles/socotra-ev.webp',
    modelUrl: './models/socotra-ev-x.glb',
    hasExternalModel: true,
    name: {
      ar: 'سقطرى EV-X',
      en: 'Socotra EV-X',
    },
    maxSpeedMs: 50, // ~180 km/h base
    nitroMaxSpeedMs: 73, // ~263 km/h nitro
    accelerationMs2: 33,
    nitroAccelerationMs2: 56,
    brakingMs2: 41,
    dragCoeff: 0.44,
    steerRate: 7.6,
    lateralMaxSpeed: 18.5,
    gripCoeff: 1.0,
    driftFactor: 0.24,
    gearCount: 1, // Single-speed direct EV drive (simulated seamlessly)
    maxRpm: 14000,
    maxNitro: 100,
    nitroDrainPerSec: 26,
    nitroPassiveRegenPerSec: 4.0,
    orbNitroGain: 32,
    bodyColor: '#0e5c4a', // Emerald jade metallic
    trimColor: '#11161d', // Carbon black
    accentColor: '#22d3ee', // Turquoise cyan
    rimColor: '#222b36',
    caliperColor: '#22d3ee',
  },
];

export const DEFAULT_VEHICLE: VehicleSpec = VEHICLES[0];

export function getVehicleById(id: string): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) ?? DEFAULT_VEHICLE;
}

import { buildProjectedSanaaNetwork } from './sanaaGeoProjection';

const PROJECTED_SANAA = buildProjectedSanaaNetwork();

/**
 * Level 1: Sanaa 2076 — Real Geographic Multi-Corridor Network
 * Projected from verified OpenStreetMap / Mapcarta / Wikidata GPS coordinates
 * at exact 1:4 isometric tangent-plane scale (preserving real compass bearings,
 * turn angles, relative spacing, and authentic 2318m -> 2250m elevation slope).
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
    ar: 'محاكاة جغرافية لشارع تعز · السبعين · المصباحي · حدة · الزبيري',
    en: 'GPS-Projected Taiz St · Al-Sabeen · Misbahi · Hadda · Zubairi',
  },
  totalMeters: 2573,
  baseRoadWidth: 22,
  laneCount: 4,
  targetTimeSeconds: 72,
  parSpeedKmh: 129,
  controlPoints: PROJECTED_SANAA.mainControlPoints,
  branches: [
    {
      id: 'sabeen-misbahi-zubairi',
      name: {
        ar: 'ممر السبعين · المصباحي · الزبيري',
        en: 'Al-Sabeen · Al-Misbahi · Al-Zubairi Corridor',
      },
      roadWidth: 20,
      accentColor: '#10b981',
      exitJunctionMeter: 269,
      rejoinJunctionMeter: 2380,
      junctionRadius: 28,
      controlPoints: PROJECTED_SANAA.sabeenBranchPoints,
    },
    {
      id: 'hadda-west-2076',
      name: {
        ar: 'شارع حدة 2076',
        en: 'Hadda Boulevard 2076',
      },
      roadWidth: 18,
      accentColor: '#38bdf8',
      parentBranchId: 'sabeen-misbahi-zubairi',
      exitJunctionMeter: 1120,
      rejoinJunctionMeter: 2200,
      junctionRadius: 24,
      controlPoints: PROJECTED_SANAA.haddaBranchPoints,
    },
  ],
  landmarks: [
    {
      id: 'hizyaz-gate',
      meter: 0,
      type: 'gate',
      name: {
        ar: 'بوابة حزيز · شارع تعز الجنوبي',
        en: 'Hizyaz Gate · South Taiz St',
      },
      subtitle: {
        ar: 'مدخل شارع تعز الحقيقي باتجاه الشمال الغربي ← باب اليمن',
        en: 'Authentic South Taiz Street NNW Arterial to Bab Al-Yemen',
      },
      accentColor: '#f59e0b',
      triggerRadius: 58,
      billboardText: {
        ar: 'مرحباً بكم في صنعاء 2076',
        en: 'Welcome to Sanaa 2076',
      },
    },
    {
      id: 'dar-salm',
      meter: 269,
      type: 'roundabout',
      name: {
        ar: 'جولة دار سلم · مفرق السبعين وتعز',
        en: 'Dar Salm Roundabout',
      },
      subtitle: {
        ar: 'مستقيم: شارع تعز ← الشميلة وباب اليمن · يسار: السبعين والمصباحي',
        en: 'Straight: Taiz St → Bab Al-Yemen · Left: Al-Sabeen & Al-Saleh',
      },
      accentColor: '#06b6d4',
      triggerRadius: 68,
      roundaboutRadius: 26,
    },
    {
      id: 'al-shamayla',
      meter: 1363,
      type: 'roundabout',
      name: {
        ar: 'جولة الشميلة · تقاطع شارع سقطرى',
        en: 'Al-Shamayla · Soqatra St Junction',
      },
      subtitle: {
        ar: 'المحور التجاري الرئيسي على امتداد شارع تعز',
        en: 'Central Commercial Spine on Taiz Street',
      },
      accentColor: '#f59e0b',
      triggerRadius: 72,
      roundaboutRadius: 24,
      hasMonorailStation: true,
    },
    {
      id: 'al-sabeen',
      meter: 1480,
      type: 'corridor',
      name: {
        ar: 'ميدان السبعين وجامع الصالح',
        en: 'Al-Sabeen Square & Al-Saleh Mosque',
      },
      subtitle: {
        ar: 'دار الرئاسة · جامع الصالح · مستشفى السبعين للأمومة والطفولة',
        en: 'Presidential Palace · Al-Saleh Mosque · Maternal Hospital',
      },
      accentColor: '#10b981',
      triggerRadius: 85,
      hasHospital: true,
      hasEcoPark: true,
      branchId: 'sabeen-misbahi-zubairi',
      worldPos: {
        x: PROJECTED_SANAA.anchors.alSaleh.x - 28,
        z: PROJECTED_SANAA.anchors.alSaleh.z + 32,
      },
    },
    {
      id: 'hadda-boulevard',
      meter: 1620,
      type: 'hub',
      name: {
        ar: 'شارع وجولة حدة 2076',
        en: 'Hadda Boulevard 2076',
      },
      subtitle: {
        ar: 'المستشفى اليمني الألماني · الأبراج الزجاجية والحي الدبلوماسي',
        en: 'Yemeni German Hospital · Glass Towers & Diplomatic Plaza',
      },
      accentColor: '#38bdf8',
      triggerRadius: 72,
      branchId: 'hadda-west-2076',
      worldPos: {
        x: PROJECTED_SANAA.anchors.haddaGerman.x,
        z: PROJECTED_SANAA.anchors.haddaGerman.z,
      },
      roundaboutRadius: 22,
    },
    {
      id: 'al-misbahi',
      meter: 1850,
      type: 'hub',
      name: {
        ar: 'جولة المصباحي · تقاطع حدة والستين',
        en: 'Al-Misbahi Roundabout',
      },
      subtitle: {
        ar: 'ملتقى محور السبعين والمصباحي باتجاه الرويشان',
        en: 'Al-Sabeen & Hadda Western Interchange',
      },
      accentColor: '#f97316',
      triggerRadius: 72,
      branchId: 'sabeen-misbahi-zubairi',
      worldPos: {
        x: PROJECTED_SANAA.anchors.alMisbahiPt.x,
        z: PROJECTED_SANAA.anchors.alMisbahiPt.z,
      },
      roundaboutRadius: 22,
    },
    {
      id: 'al-safiyah',
      meter: 2060,
      type: 'roundabout',
      name: {
        ar: 'جولة خولان · تقاطع الصافية',
        en: 'Khawlan & Al-Safiyah Junction',
      },
      subtitle: {
        ar: 'شارع تعز الشمالي · بوابة الدخول نحو باب اليمن وصنعاء القديمة',
        en: 'North Taiz St · Approach to Bab Al-Yemen & Old Sanaa',
      },
      accentColor: '#a855f7',
      triggerRadius: 72,
      hasJumpRamp: true,
      roundaboutRadius: 23,
    },
    {
      id: 'al-ruwaishan',
      meter: 2220,
      type: 'roundabout',
      name: {
        ar: 'جولة الرويشان · بداية شارع الزبيري شرقاً',
        en: 'Al-Ruwaishan Roundabout · Al-Zubairi St',
      },
      subtitle: {
        ar: 'الانعطاف شرقاً عبر شارع الزبيري مروراً بالتحرير نحو باب اليمن',
        en: 'Turning East on Al-Zubairi St past Tahrir toward Bab Al-Yemen',
      },
      accentColor: '#22d3ee',
      triggerRadius: 74,
      branchId: 'sabeen-misbahi-zubairi',
      worldPos: {
        x: PROJECTED_SANAA.anchors.alRuwaishanPt.x,
        z: PROJECTED_SANAA.anchors.alRuwaishanPt.z,
      },
      roundaboutRadius: 24,
    },
    {
      id: 'bab-al-yemen',
      meter: 2573,
      type: 'heritage_finish',
      name: {
        ar: 'ساحة باب اليمن وصنعاء القديمة',
        en: 'Bab Al-Yemen 2076',
      },
      subtitle: {
        ar: 'التقاء شارع تعز والزبيري عند السور التاريخي · عرض الدرونز',
        en: 'Taiz St & Al-Zubairi Convergence · Heritage Finish',
      },
      accentColor: '#fbbf24',
      triggerRadius: 78,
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
      id: 'safiyah-ramp',
      meter: 1860,
      laneOffset: 4.5,
      width: 6.4,
      length: 22,
      height: 3.1,
    },
  ],
  mountains: [
    {
      side: 'east',
      name: { ar: 'جبل نقم', en: 'Jabal Nuqum' },
      baseOffsetX: 165,
      peakHeightMin: 52,
      peakHeightMax: 126,
      ridgeColor: '#5c4134',
      solarArrays: true,
      windTurbines: true,
    },
    {
      side: 'west',
      name: { ar: 'جبل عيبان', en: 'Jabal Ayban' },
      baseOffsetX: -940,
      peakHeightMin: 48,
      peakHeightMax: 118,
      ridgeColor: '#4c3a39',
      solarArrays: true,
      windTurbines: true,
    },
  ],
  // Warm golden sunset at Hizyaz (balanced for Selective Bloom without asphalt washout)
  lightingStart: {
    skyTop: '#243456',
    skyHorizon: '#d98c4d',
    fogColor: '#b97848',
    fogDensity: 0.0022,
    sunColor: '#ffcb80',
    sunIntensity: 1.75,
    sunPosition: [75, 52, -45],
    hemiSky: '#dfa876',
    hemiGround: '#3d2a20',
    hemiIntensity: 0.78,
    ambientBoost: 0.12,
    emissiveScale: 0.72,
  },
  // Rich deep twilight-to-indigo sky by Bab Al-Yemen (never flat pitch-black!)
  lightingEnd: {
    skyTop: '#0d1b3e',
    skyHorizon: '#4c326a',
    fogColor: '#31204c',
    fogDensity: 0.002,
    sunColor: '#d977e8',
    sunIntensity: 1.0,
    sunPosition: [-60, 46, -35],
    hemiSky: '#7582e8',
    hemiGround: '#2f1c2a',
    hemiIntensity: 0.85,
    ambientBoost: 0.22,
    emissiveScale: 1.2,
  },
  trafficCount: 24,
  orbCount: 44,
  monorailRange: [760, 1780],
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
    tagline: { ar: 'شارع تعز المستقيم · السبعين · المصباحي · الزبيري', en: 'Taiz St Direct · Al-Sabeen · Misbahi · Zubairi' },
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
