#!/usr/bin/env node
/**
 * Offline OpenStreetMap / Overpass Turbo GeoJSON importer for Yemen 2076.
 *
 * Usage (on any phone/Termux or PC with Node.js 18+):
 *   1. Export Sanaa roads from https://overpass-turbo.eu/ as GeoJSON (e.g. sanaa-roads.geojson)
 *      Query suggestion:
 *        [out:json][timeout:60];
 *        way["highway"~"^(trunk|primary|secondary)$"]["name"](15.26,44.18,15.37,44.28);
 *        out geom;
 *   2. Run:
 *        node scripts/import-osm-sanaa.mjs sanaa-roads.geojson --scale=0.25 > imported-sanaa.json
 *   3. Paste the desired road polyline arrays into src/data/cities/sanaaGeoProjection.ts
 *      or load them directly inside a custom CityConfig pack.
 */
import fs from 'node:fs';

const ORIGIN_LAT = 15.2735;
const ORIGIN_LON = 44.2602;
const M_PER_DEG_LAT = 110650.0;
const M_PER_DEG_LON = 111320.0 * Math.cos((15.32 * Math.PI) / 180);

const args = process.argv.slice(2);
const filePath = args.find((a) => !a.startsWith('--'));
const scaleArg = args.find((a) => a.startsWith('--scale='));
const scale = scaleArg ? Math.max(0.05, Number(scaleArg.split('=')[1]) || 0.25) : 0.25;
const simplifyArg = args.find((a) => a.startsWith('--step='));
const simplifyMinDist = simplifyArg ? Math.max(1, Number(simplifyArg.split('=')[1]) || 12) : 12;

if (!filePath) {
  console.error('Usage: node scripts/import-osm-sanaa.mjs <overpass.json|roads.geojson> [--scale=0.25] [--step=12]');
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));

function project(lat, lon) {
  return {
    x: Number(((lon - ORIGIN_LON) * M_PER_DEG_LON * scale).toFixed(2)),
    y: 0,
    z: Number((-(lat - ORIGIN_LAT) * M_PER_DEG_LAT * scale).toFixed(2)),
  };
}

function simplify(pts, minDist) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].z - prev.z) >= minDist) {
      out.push(pts[i]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const roads = [];

if (Array.isArray(raw.features)) {
  // GeoJSON FeatureCollection
  for (const f of raw.features) {
    if (f.geometry?.type !== 'LineString') continue;
    const coords = f.geometry.coordinates.map(([lon, lat]) => project(lat, lon));
    roads.push({
      name: f.properties?.name ?? f.properties?.['name:ar'] ?? 'Unnamed',
      highway: f.properties?.highway ?? 'road',
      lanes: Number(f.properties?.lanes) || undefined,
      points: simplify(coords, simplifyMinDist),
    });
  }
} else if (Array.isArray(raw.elements)) {
  // Raw Overpass API JSON with `out geom;`
  for (const el of raw.elements) {
    if (el.type !== 'way' || !Array.isArray(el.geometry)) continue;
    const coords = el.geometry.map((g) => project(g.lat, g.lon));
    roads.push({
      id: el.id,
      name: el.tags?.name ?? el.tags?.['name:ar'] ?? 'Unnamed',
      highway: el.tags?.highway ?? 'road',
      lanes: Number(el.tags?.lanes) || undefined,
      points: simplify(coords, simplifyMinDist),
    });
  }
} else {
  console.error('Unrecognized format. Expected Overpass JSON (elements[]) or GeoJSON (features[]).');
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      origin: { lat: ORIGIN_LAT, lon: ORIGIN_LON },
      scale,
      roadCount: roads.length,
      roads,
    },
    null,
    2,
  ),
);
