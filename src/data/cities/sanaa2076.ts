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

/**
 * Level 1: Sanaa 2076 — Real Geographic Multi-Corridor Network (projected from real Sanaa GPS coordinates)
 * - Direct Main Axis (Taiz Street / شارع تعز): Straight North from Hizyaz -> Dar Salm -> Al-Shamayla -> Al-Safiyah/Khawlan -> Bab Al-Yemen (2,200m).
 * - Longer Western Corridor (Branch 1): Exits West at Dar Salm -> Al-Khamseen -> Al-Sabeen & Al-Saleh Mosque -> Al-Misbahi -> Al-Ruwaishan -> turns East on Al-Zubairi St -> rejoins Bab Al-Yemen (~3,050m).
 * - Far-West Commercial Loop (Branch 2): Exits West from Al-Sabeen -> Hadda Street & Plaza -> rejoins Al-Ruwaishan / Al-Zubairi.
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
    ar: 'شارع تعز المستقيم + شبكة السبعين والمصباحي والزبيري',
    en: 'Taiz St Direct + Al-Sabeen / Misbahi / Zubairi Network',
  },
  totalMeters: 2200,
  baseRoadWidth: 22,
  laneCount: 4,
  targetTimeSeconds: 65,
  parSpeedKmh: 122,
  controlPoints: [
    // Meter 0: Hizyaz Smart Gate — Taiz Street South (straight North / -Z)
    { x: 0, y: 0, z: 0, widthMultiplier: 1.2 },
    { x: -1, y: 0, z: -220, widthMultiplier: 1.05 },
    // Meter 450: Dar Salm Roundabout (West junction opens to Al-Khamseen / Al-Sabeen)
    { x: -4, y: 0.8, z: -450, widthMultiplier: 1.45 },
    { x: -6, y: 0.6, z: -750, widthMultiplier: 1.05 },
    // Meter 1050: Al-Shamayla Roundabout — Central Taiz Street (straight North)
    { x: -8, y: 0.2, z: -1050, widthMultiplier: 1.35 },
    { x: -9, y: 0, z: -1340, widthMultiplier: 1.05 },
    // Meter 1620: Khawlan / Al-Safiyah Roundabout — North Taiz Street
    { x: -10, y: 0.3, z: -1620, widthMultiplier: 1.4 },
    { x: -6, y: 0.4, z: -1860, widthMultiplier: 1.1 },
    // Meter 2020: Al-Zubairi East Rejoin Junction (West corridor merges back before Bab Al-Yemen)
    { x: -4, y: 0.5, z: -2020, widthMultiplier: 1.3 },
    // Meter 2200: Bab Al-Yemen & Old Sanaa Heritage Finish (direct end of Taiz Street)
    { x: 0, y: 0.5, z: -2200, widthMultiplier: 1.45 },
    { x: 0, y: 0.5, z: -2320, widthMultiplier: 1.45 },
  ],
  branches: [
    {
      id: 'sabeen-misbahi-zubairi',
      name: {
        ar: 'ممر السبعين · المصباحي · الزبيري',
        en: 'Al-Sabeen · Al-Misbahi · Al-Zubairi Corridor',
      },
      roadWidth: 20,
      accentColor: '#10b981',
      exitJunctionMeter: 450,
      rejoinJunctionMeter: 2020,
      controlPoints: [
        // Exits West from Dar Salm Roundabout (450m)
        { x: -4, y: 0.8, z: -450 },
        // Al-Khamseen Street heading West-Northwest
        { x: -95, y: 0.7, z: -495 },
        { x: -185, y: 0.5, z: -630 },
        // Al-Sabeen Square & Al-Saleh Mosque (West of Taiz St)
        { x: -245, y: 0.3, z: -860 },
        { x: -255, y: 0.2, z: -1080 },
        // Heading Northwest to Al-Misbahi Roundabout
        { x: -330, y: 0.4, z: -1240 },
        { x: -355, y: 0.5, z: -1360 },
        // Heading North to Al-Ruwaishan Roundabout
        { x: -350, y: 0.5, z: -1580 },
        { x: -310, y: 0.5, z: -1760 },
        // Turning EAST along Al-Zubairi Street toward Bab Al-Yemen
        { x: -225, y: 0.5, z: -1895 },
        { x: -115, y: 0.5, z: -1975 },
        // Seamless rejoin onto Taiz Street just before Bab Al-Yemen (2020m)
        { x: -4, y: 0.5, z: -2020 },
      ],
    },
    {
      id: 'hadda-west-2076',
      name: {
        ar: 'شارع حدة 2076',
        en: 'Hadda Boulevard 2076',
      },
      roadWidth: 18,
      accentColor: '#38bdf8',
      exitJunctionMeter: 450,
      rejoinJunctionMeter: 2020,
      controlPoints: [
        // Branches West from Al-Sabeen Square
        { x: -255, y: 0.2, z: -1080 },
        { x: -375, y: 0.4, z: -1140 },
        // Hadda Commercial & Diplomatic Plaza (Far West)
        { x: -465, y: 0.6, z: -1280 },
        { x: -455, y: 0.6, z: -1520 },
        // Curves Northeast to meet Al-Ruwaishan Roundabout & Al-Zubairi St
        { x: -385, y: 0.5, z: -1685 },
        { x: -310, y: 0.5, z: -1760 },
      ],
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
        ar: 'بداية شارع تعز المستقيم باتجاه باب اليمن',
        en: 'Direct Taiz Street Arterial Northbound',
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
        ar: 'جولة دار سلم · مفرق السبعين وتعز',
        en: 'Dar Salm Roundabout',
      },
      subtitle: {
        ar: 'مستقيم: شارع تعز ← باب اليمن · يسار: السبعين والمصباحي',
        en: 'Straight: Taiz St → Bab Al-Yemen · Left: Al-Sabeen',
      },
      accentColor: '#06b6d4',
      triggerRadius: 65,
      roundaboutRadius: 22,
    },
    {
      id: 'al-shamayla',
      meter: 1050,
      type: 'roundabout',
      name: {
        ar: 'جولة الشميلة · شارع تعز الأوسط',
        en: 'Al-Shamayla Roundabout · Taiz St',
      },
      subtitle: {
        ar: 'المحور المستقيم التجاري في قلب شارع تعز',
        en: 'Direct Commercial Spine on Taiz Street',
      },
      accentColor: '#f59e0b',
      triggerRadius: 70,
      roundaboutRadius: 20,
      hasMonorailStation: true,
    },
    {
      id: 'al-sabeen',
      meter: 1080,
      type: 'corridor',
      name: {
        ar: 'ميدان السبعين وجامع الصالح',
        en: 'Al-Sabeen Square & Al-Saleh Mosque',
      },
      subtitle: {
        ar: 'الممر الغربي · جامع الصالح والحديقة البيئية ومستشفى السبعين',
        en: 'Western Corridor · Al-Saleh Mosque & Eco-Park',
      },
      accentColor: '#10b981',
      triggerRadius: 75,
      hasHospital: true,
      hasEcoPark: true,
      branchId: 'sabeen-misbahi-zubairi',
      worldPos: { x: -255, z: -1080 },
    },
    {
      id: 'hadda-boulevard',
      meter: 1280,
      type: 'hub',
      name: {
        ar: 'شارع وجولة حدة 2076',
        en: 'Hadda Boulevard 2076',
      },
      subtitle: {
        ar: 'البوليفارد الغربي · الأبراج الزجاجية والحي الدبلوماسي',
        en: 'Far-West Boulevard · Glass Towers & Diplomatic Plaza',
      },
      accentColor: '#38bdf8',
      triggerRadius: 65,
      branchId: 'hadda-west-2076',
      worldPos: { x: -465, z: -1280 },
    },
    {
      id: 'al-misbahi',
      meter: 1360,
      type: 'hub',
      name: {
        ar: 'جولة المصباحي · تقاطع حدة والستين',
        en: 'Al-Misbahi Roundabout',
      },
      subtitle: {
        ar: 'ملتقى شارع حدة والمصباحي على المسار الغربي',
        en: 'Hadda & Al-Sabeen Western Interchange',
      },
      accentColor: '#f97316',
      triggerRadius: 70,
      branchId: 'sabeen-misbahi-zubairi',
      worldPos: { x: -355, z: -1360 },
    },
    {
      id: 'al-safiyah',
      meter: 1620,
      type: 'roundabout',
      name: {
        ar: 'جولة خولان · تقاطع الصافية',
        en: 'Khawlan & Al-Safiyah Junction',
      },
      subtitle: {
        ar: 'شارع تعز الشمالي · بوابة الدخول نحو صنعاء القديمة',
        en: 'North Taiz St · Approach to Old Sanaa',
      },
      accentColor: '#a855f7',
      triggerRadius: 70,
      hasJumpRamp: true,
      roundaboutRadius: 20,
    },
    {
      id: 'al-ruwaishan',
      meter: 1760,
      type: 'roundabout',
      name: {
        ar: 'جولة الرويشان · بداية شارع الزبيري شرقاً',
        en: 'Al-Ruwaishan Roundabout · Al-Zubairi St',
      },
      subtitle: {
        ar: 'الانعطاف شرقاً عبر شارع الزبيري باتجاه باب اليمن',
        en: 'Turning East on Al-Zubairi St toward Bab Al-Yemen',
      },
      accentColor: '#22d3ee',
      triggerRadius: 70,
      branchId: 'sabeen-misbahi-zubairi',
      worldPos: { x: -310, z: -1760 },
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
        ar: 'نهاية شارع تعز والتقاء شارع الزبيري · عرض الدرونز الاحتفالي',
        en: 'Taiz St & Al-Zubairi Convergence · Heritage Finish',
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
      id: 'safiyah-ramp',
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
      baseOffsetX: 128,
      peakHeightMin: 46,
      peakHeightMax: 118,
      ridgeColor: '#5c4134',
      solarArrays: true,
      windTurbines: true,
    },
    {
      side: 'west',
      name: { ar: 'جبل عيبان', en: 'Jabal Ayban' },
      baseOffsetX: -560,
      peakHeightMin: 42,
      peakHeightMax: 112,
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
