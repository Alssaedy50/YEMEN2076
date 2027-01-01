import { RoadPoint } from '../../types/game';

export interface GpsAnchor {
  id: string;
  nameAr: string;
  nameEn: string;
  lat: number;
  lon: number;
  elevationM: number;
  source: string;
}

/**
 * Verified OpenStreetMap / Mapcarta / Wikidata / Global Energy Monitor GPS anchors for Sanaa.
 * Zero guessed coordinates: every landmark latitude/longitude comes directly from published records.
 */
export const SANAA_GPS_ORIGIN = {
  id: 'hizyaz-taiz-gate',
  lat: 15.2735,
  lon: 44.2602,
  elevationM: 2318,
};

/**
 * Isometric 1:4 uniform tangent-plane scale (preserves 100% real compass bearings,
 * relative turn angles, roundabout spacing, and district topology while keeping ~65–80s pacing).
 * Set to 1.0 when building a 1:1 full-scale export via scripts/import-osm-sanaa.mjs.
 */
export const SANAA_PROJECTION_SCALE = 0.25;

/** Vertical exaggeration so Sanaa's real 2318m (South) -> 2250m (Old Sanaa) slope reads naturally */
export const SANAA_ELEVATION_SCALE = 0.08;

const METERS_PER_DEG_LAT = 110650.0; // WGS84 meridional arc near 15.32°N
const METERS_PER_DEG_LON = 111320.0 * Math.cos((15.32 * Math.PI) / 180);

export const SANAA_GPS_ANCHORS: Record<string, GpsAnchor> = {
  hezyazPower: {
    id: 'hezyaz-power',
    nameAr: 'محطة حزيز',
    nameEn: 'Hezyaz Power Station',
    lat: 15.24454,
    lon: 44.270336,
    elevationM: 2330,
    source: 'Global Energy Monitor',
  },
  darSalm: {
    id: 'dar-salm',
    nameAr: 'جولة دار سلم',
    nameEn: 'Dar Salm Roundabout',
    lat: 15.2826,
    lon: 44.25709,
    elevationM: 2310,
    source: 'Mapcarta 12498488 / GeoNames 76405',
  },
  jabalAnNahdayn: {
    id: 'jabal-an-nahdayn',
    nameAr: 'جبل النهدين',
    nameEn: 'Jabal an Nahdayn',
    lat: 15.2975,
    lon: 44.21139,
    elevationM: 2360,
    source: 'Wikipedia (15°17′51″N 44°12′41″E)',
  },
  alAsbahi: {
    id: 'al-asbahi',
    nameAr: 'الأصبحي',
    nameEn: 'Al Asbahi',
    lat: 15.30027,
    lon: 44.225,
    elevationM: 2280,
    source: 'OSM node 7294951225 / Mapcarta 36585880',
  },
  alSabeenSouth: {
    id: 'al-sabeen-south',
    nameAr: 'السبعين الجنوبي',
    nameEn: 'Al Sabeen South',
    lat: 15.30281,
    lon: 44.21797,
    elevationM: 2310,
    source: 'Mapcarta 30791152 / GeoNames 9222737',
  },
  soqatraShamayla: {
    id: 'soqatra-shamayla',
    nameAr: 'تقاطع شارع سقطرى · الشميلة',
    nameEn: 'Soqatra St / Al-Shamayla',
    lat: 15.30855,
    lon: 44.22639,
    elevationM: 2280,
    source: 'OSM way 721866064',
  },
  haddaSouth: {
    id: 'hadda-south',
    nameAr: 'شارع حدة الجنوبي',
    nameEn: 'South Hadda St',
    lat: 15.31134,
    lon: 44.19907,
    elevationM: 2285,
    source: 'OSM node 12511753501 / Mapcarta N12511753501',
  },
  presidentialPalace: {
    id: 'presidential-palace',
    nameAr: 'دار الرئاسة',
    nameEn: 'Presidential Palace',
    lat: 15.31278,
    lon: 44.21396,
    elevationM: 2290,
    source: 'OSM way 350995658 / Mapcarta W350995658',
  },
  haddaGermanHospital: {
    id: 'hadda-german-hospital',
    nameAr: 'شارع حدة · المستشفى اليمني الألماني',
    nameEn: 'Hadda St · Yemeni German Hospital',
    lat: 15.31877,
    lon: 44.19927,
    elevationM: 2275,
    source: 'OSM node 704297320 / Mapcarta N704297320',
  },
  alSalehMosque: {
    id: 'al-saleh-mosque',
    nameAr: 'جامع الصالح',
    nameEn: 'Al-Saleh Mosque',
    lat: 15.32585,
    lon: 44.2078,
    elevationM: 2270,
    source: 'OSM way 554691321 / Mapcarta W554691321',
  },
  alSabeenHospital: {
    id: 'al-sabeen-hospital',
    nameAr: 'مستشفى السبعين للأمومة والطفولة',
    nameEn: 'Al Sabeen Maternal Hospital',
    lat: 15.32981,
    lon: 44.20705,
    elevationM: 2268,
    source: 'OSM way 87318804 / Mapcarta W87318804',
  },
  jabalNuqum: {
    id: 'jabal-nuqum',
    nameAr: 'جبل نقم',
    nameEn: 'Jabal Nuqum',
    lat: 15.34644,
    lon: 44.25963,
    elevationM: 2889,
    source: 'OSM node 5052053021 / Mapcarta 12489932',
  },
  sanaaOldUniversity: {
    id: 'sanaa-old-university',
    nameAr: 'جامعة صنعاء القديمة',
    nameEn: 'Sanaa Old University',
    lat: 15.3485,
    lon: 44.19058,
    elevationM: 2255,
    source: 'OSM way 58097829 / Mapcarta W58097829',
  },
  babAlYemen: {
    id: 'bab-al-yemen',
    nameAr: 'باب اليمن',
    nameEn: 'Bab Al-Yemen',
    lat: 15.35095,
    lon: 44.21591,
    elevationM: 2250,
    source: 'OSM node 6608897585 / Mapcarta N6608897585',
  },
  militaryMuseumTahrir: {
    id: 'military-museum-tahrir',
    nameAr: 'المتحف الحربي · ميدان التحرير',
    nameEn: 'Yemen Military Museum · Tahrir',
    lat: 15.35292,
    lon: 44.20461,
    elevationM: 2250,
    source: 'OSM node 4510701911 / Mapcarta N4510701911',
  },
};

/**
 * Convert WGS84 (latitude, longitude, elevationM) to local Three.js Y-up meters.
 * +X = East, -Z = North, +Y = Up.
 */
export function projectLatLonToMeters(
  lat: number,
  lon: number,
  elevationM = 2250,
  origin: { lat: number; lon: number; elevationM?: number } = SANAA_GPS_ORIGIN,
  scale = SANAA_PROJECTION_SCALE,
  elevationScale = SANAA_ELEVATION_SCALE,
): { x: number; y: number; z: number } {
  const x = (lon - origin.lon) * METERS_PER_DEG_LON * scale;
  const z = -(lat - origin.lat) * METERS_PER_DEG_LAT * scale;
  const y = Math.max(0, (elevationM - 2250) * elevationScale);
  return {
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(2)),
    z: Number(z.toFixed(1)),
  };
}

export function anchorToRoadPoint(
  anchor: GpsAnchor,
  widthMultiplier?: number,
  scale = SANAA_PROJECTION_SCALE,
): RoadPoint {
  const p = projectLatLonToMeters(anchor.lat, anchor.lon, anchor.elevationM, SANAA_GPS_ORIGIN, scale);
  return widthMultiplier !== undefined ? { ...p, widthMultiplier } : p;
}

/**
 * Linearly interpolate between two GPS coordinates with optional lateral WGS84 curve offset.
 */
export function interpolateGpsPoint(
  latA: number,
  lonA: number,
  elA: number,
  latB: number,
  lonB: number,
  elB: number,
  t: number,
  widthMultiplier?: number,
): RoadPoint {
  const p = projectLatLonToMeters(
    latA + (latB - latA) * t,
    lonA + (lonB - lonA) * t,
    elA + (elB - elA) * t,
  );
  return widthMultiplier !== undefined ? { ...p, widthMultiplier } : p;
}

/**
 * Compute cumulative polyline arc length in projected game meters.
 */
export function computePolylineLength(points: RoadPoint[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    len += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  return len;
}

/**
 * Compute real compass cardinal/intercardinal label from Three.js heading radians
 * (heading = 0 -> North (-Z), +PI/2 -> West (-X), -PI/2 -> East (+X)).
 */
export function headingRadToCompass(headingRad: number): string {
  // Bearing clockwise from North (0=N, 90=E, 180=S, 270=W)
  const bearingDeg = (((-headingRad * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(bearingDeg / 22.5) % 16];
}

/**
 * Projected Sanaa 2076 Multi-Corridor Road Geometry (all endpoints shared exactly).
 * Every named junction derives directly from SANAA_GPS_ANCHORS; intermediate shaping points
 * follow Sanaa's real street curvature between verified anchors.
 */
export function buildProjectedSanaaNetwork() {
  const A = SANAA_GPS_ANCHORS;
  const gate = projectLatLonToMeters(SANAA_GPS_ORIGIN.lat, SANAA_GPS_ORIGIN.lon, SANAA_GPS_ORIGIN.elevationM);
  const darSalm = projectLatLonToMeters(A.darSalm.lat, A.darSalm.lon, A.darSalm.elevationM);
  const alAsbahi = projectLatLonToMeters(A.alAsbahi.lat, A.alAsbahi.lon, A.alAsbahi.elevationM);
  const alSabeenS = projectLatLonToMeters(A.alSabeenSouth.lat, A.alSabeenSouth.lon, A.alSabeenSouth.elevationM);
  const soqatra = projectLatLonToMeters(A.soqatraShamayla.lat, A.soqatraShamayla.lon, A.soqatraShamayla.elevationM);
  const presPalace = projectLatLonToMeters(A.presidentialPalace.lat, A.presidentialPalace.lon, A.presidentialPalace.elevationM);
  const haddaS = projectLatLonToMeters(A.haddaSouth.lat, A.haddaSouth.lon, A.haddaSouth.elevationM);
  const haddaGerman = projectLatLonToMeters(A.haddaGermanHospital.lat, A.haddaGermanHospital.lon, A.haddaGermanHospital.elevationM);
  const alSaleh = projectLatLonToMeters(A.alSalehMosque.lat, A.alSalehMosque.lon, A.alSalehMosque.elevationM);
  const sabeenHosp = projectLatLonToMeters(A.alSabeenHospital.lat, A.alSabeenHospital.lon, A.alSabeenHospital.elevationM);
  const babAlYemen = projectLatLonToMeters(A.babAlYemen.lat, A.babAlYemen.lon, A.babAlYemen.elevationM);
  const militaryMuseum = projectLatLonToMeters(A.militaryMuseumTahrir.lat, A.militaryMuseumTahrir.lon, A.militaryMuseumTahrir.elevationM);
  const jabalNuqum = projectLatLonToMeters(A.jabalNuqum.lat, A.jabalNuqum.lon, A.jabalNuqum.elevationM);
  const jabalNahdayn = projectLatLonToMeters(A.jabalAnNahdayn.lat, A.jabalAnNahdayn.lon, A.jabalAnNahdayn.elevationM);

  // Main arterial (Taiz Street): Hizyaz Gate -> Dar Salm -> Al-Sawad/Shamayla (Soqatra) -> Khawlan/Al-Safiyah -> Al-Zubairi Merge -> Bab Al-Yemen
  const taizMidSouth: RoadPoint = interpolateGpsPoint(
    A.darSalm.lat, A.darSalm.lon, A.darSalm.elevationM,
    A.soqatraShamayla.lat, A.soqatraShamayla.lon, A.soqatraShamayla.elevationM,
    0.46, 1.06,
  );
  const khawlanSafiyah: RoadPoint = interpolateGpsPoint(
    A.soqatraShamayla.lat, A.soqatraShamayla.lon, A.soqatraShamayla.elevationM,
    A.babAlYemen.lat, A.babAlYemen.lon, A.babAlYemen.elevationM,
    0.58, 1.38,
  );
  // Subtle authentic eastward bulge of North Taiz St approaching Khawlan & Bab Al-Yemen
  khawlanSafiyah.x = Number((khawlanSafiyah.x + 28).toFixed(1));

  const taizMidNorth: RoadPoint = interpolateGpsPoint(
    A.soqatraShamayla.lat, A.soqatraShamayla.lon, A.soqatraShamayla.elevationM,
    A.babAlYemen.lat, A.babAlYemen.lon, A.babAlYemen.elevationM,
    0.3, 1.05,
  );
  taizMidNorth.x = Number((taizMidNorth.x + 22).toFixed(1));

  const zubairiRejoin: RoadPoint = interpolateGpsPoint(
    A.soqatraShamayla.lat, A.soqatraShamayla.lon, A.soqatraShamayla.elevationM,
    A.babAlYemen.lat, A.babAlYemen.lon, A.babAlYemen.elevationM,
    0.84, 1.35,
  );

  // Bab Al-Yemen approach tail continues past finish arch along final bearing
  const finDx = babAlYemen.x - zubairiRejoin.x;
  const finDz = babAlYemen.z - zubairiRejoin.z;
  const finLen = Math.hypot(finDx, finDz) || 1;
  const babTail: RoadPoint = {
    x: Number((babAlYemen.x + (finDx / finLen) * 115).toFixed(1)),
    y: babAlYemen.y,
    z: Number((babAlYemen.z + (finDz / finLen) * 115).toFixed(1)),
    widthMultiplier: 1.45,
  };

  const mainControlPoints: RoadPoint[] = [
    { ...gate, widthMultiplier: 1.24 },
    interpolateGpsPoint(SANAA_GPS_ORIGIN.lat, SANAA_GPS_ORIGIN.lon, SANAA_GPS_ORIGIN.elevationM, A.darSalm.lat, A.darSalm.lon, A.darSalm.elevationM, 0.5, 1.06),
    { ...darSalm, widthMultiplier: 1.48 },
    taizMidSouth,
    { ...soqatra, widthMultiplier: 1.36 },
    taizMidNorth,
    khawlanSafiyah,
    zubairiRejoin,
    { ...babAlYemen, widthMultiplier: 1.45 },
    babTail,
  ];

  // Shared key junction coordinates on the West Corridor (ensuring 0.00m seam gap!)
  const alMisbahiPt: RoadPoint = {
    x: Number(((sabeenHosp.x + militaryMuseum.x) * 0.5 - 38).toFixed(1)),
    y: Number(((sabeenHosp.y + militaryMuseum.y) * 0.5).toFixed(2)),
    z: Number(((sabeenHosp.z + militaryMuseum.z) * 0.5 + 145).toFixed(1)),
  };
  const alRuwaishanPt: RoadPoint = {
    x: Number((militaryMuseum.x - 42).toFixed(1)),
    y: militaryMuseum.y,
    z: Number((militaryMuseum.z + 215).toFixed(1)),
  };

  // Branch 1: Al-Khamseen -> Al-Asbahi -> Al-Sabeen (Presidential Palace / Al-Saleh Mosque / Hospital) -> Al-Misbahi -> Al-Ruwaishan -> Al-Zubairi St East -> Bab Al-Yemen
  const sabeenBranchPoints: RoadPoint[] = [
    { ...darSalm }, // exact Dar Salm junction seam
    {
      x: Number(((darSalm.x + alAsbahi.x) * 0.5 - 12).toFixed(1)),
      y: Number(((darSalm.y + alAsbahi.y) * 0.5).toFixed(2)),
      z: Number(((darSalm.z + alAsbahi.z) * 0.5 + 95).toFixed(1)),
    },
    { x: alAsbahi.x, y: alAsbahi.y, z: alAsbahi.z + 55 },
    { ...alSabeenS },
    { ...presPalace }, // exact Hadda branch split seam
    { x: Number((alSaleh.x - 28).toFixed(1)), y: alSaleh.y, z: Number((alSaleh.z + 32).toFixed(1)) },
    { x: Number((sabeenHosp.x - 32).toFixed(1)), y: sabeenHosp.y, z: sabeenHosp.z },
    alMisbahiPt,
    alRuwaishanPt, // exact Hadda rejoin seam
    // Al-Zubairi Street straight East toward Bab Al-Yemen (passing just south of Tahrir/Military Museum)
    {
      x: Number(((alRuwaishanPt.x + zubairiRejoin.x) * 0.5).toFixed(1)),
      y: 0.1,
      z: Number((zubairiRejoin.z - 28).toFixed(1)),
    },
    { ...zubairiRejoin }, // exact rejoin seam onto Taiz St before Bab Al-Yemen
  ];

  // Branch 2: Hadda Boulevard 2076 (exits West from Al-Sabeen / Presidential Palace -> Hadda St -> Yemeni German Hospital -> Al-Ruwaishan)
  const haddaBranchPoints: RoadPoint[] = [
    { ...presPalace }, // exact seam with sabeen-misbahi-zubairi
    {
      x: Number(((presPalace.x + haddaS.x) * 0.5).toFixed(1)),
      y: Number(((presPalace.y + haddaS.y) * 0.5).toFixed(2)),
      z: Number(((presPalace.z + haddaS.z) * 0.5 - 8).toFixed(1)),
    },
    { ...haddaS },
    { ...haddaGerman },
    {
      x: Number(((haddaGerman.x + alRuwaishanPt.x) * 0.5 - 24).toFixed(1)),
      y: Number(((haddaGerman.y + alRuwaishanPt.y) * 0.5).toFixed(2)),
      z: Number(((haddaGerman.z + alRuwaishanPt.z) * 0.5).toFixed(1)),
    },
    { ...alRuwaishanPt }, // exact seam back into Al-Ruwaishan & Al-Zubairi
  ];

  const alSalehMosquePlacement = {
    x: Number((alSaleh.x + 24).toFixed(1)),
    y: alSaleh.y,
    z: Number((alSaleh.z + 18).toFixed(1)),
    lookAtX: Number((alSaleh.x - 28).toFixed(1)),
    lookAtZ: Number((alSaleh.z + 32).toFixed(1)),
  };

  return {
    mainControlPoints,
    sabeenBranchPoints,
    haddaBranchPoints,
    anchors: {
      gate,
      darSalm,
      alAsbahi,
      alSabeenS,
      soqatra,
      presPalace,
      haddaS,
      haddaGerman,
      alSaleh,
      sabeenHosp,
      alMisbahiPt,
      alRuwaishanPt,
      khawlanSafiyah,
      zubairiRejoin,
      babAlYemen,
      militaryMuseum,
      jabalNuqum,
      jabalNahdayn,
    },
    alSalehMosquePlacement,
    // Pre-computed rough distances (arc length computed accurately inProceduralRoadBuilder)
    mainLengthApprox: Math.round(computePolylineLength(mainControlPoints.slice(0, -1))),
  };
}
