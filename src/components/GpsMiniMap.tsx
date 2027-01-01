import React, { useMemo } from 'react';
import * as THREE from 'three';
import { CityConfig, Language, LocalizedText } from '../types/game';
import { headingRadToCompass, SANAA_GPS_ANCHORS, projectLatLonToMeters } from '../data/cities/sanaaGeoProjection';

interface GpsMiniMapProps {
  city: CityConfig;
  worldX: number;
  worldZ: number;
  headingRad: number;
  currentRoadName: LocalizedText;
  discoveredIds: string[];
  language: Language;
  isWetRoad?: boolean;
}

function sampleSmoothCurve(pts: Array<{ x: number; y: number; z: number }>, steps: number) {
  if (pts.length < 2) return pts.map((p) => ({ x: p.x, z: p.z }));
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    false,
    'catmullrom',
    0.36,
  );
  const out: Array<{ x: number; z: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPointAt(i / steps);
    out.push({ x: p.x, z: p.z });
  }
  return out;
}

/**
 * Circular 2076 Tactical GPS Radar HUD showing the true WGS84-projected Sanaa road curves:
 * - Main Arterial (Taiz St: Hizyaz -> Dar Salm -> Al-Shamayla -> Al-Safiyah -> Bab Al-Yemen)
 * - Western Corridors (Al-Sabeen / Al-Saleh Mosque / Al-Misbahi / Al-Zubairi + Hadda St)
 * - Roundabout rings, live 360° compass bearing, and wet-road grip cue.
 */
export const GpsMiniMap: React.FC<GpsMiniMapProps> = ({
  city,
  worldX,
  worldZ,
  headingRad,
  currentRoadName,
  discoveredIds,
  language,
  isWetRoad = false,
}) => {
  const mapGeometry = useMemo(() => {
    const mainSmooth = sampleSmoothCurve(city.controlPoints, 72);
    const branchSmooth = (city.branches ?? []).map((b) => ({
      id: b.id,
      color: b.accentColor,
      pts: sampleSmoothCurve(b.controlPoints, 48),
    }));

    const allPts: Array<{ x: number; z: number }> = [
      ...mainSmooth,
      ...branchSmooth.flatMap((b) => b.pts),
    ];

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of allPts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    const size = 100;
    const center = size * 0.5;
    // Uniform square isometric scale preserves 100% real compass angles & Sanaa street shapes
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const maxSpan = Math.max(spanX, spanZ) * 1.18;
    const midX = (minX + maxX) * 0.5;
    const midZ = (minZ + maxZ) * 0.5;

    const project = (x: number, z: number) => ({
      sx: center + ((x - midX) / maxSpan) * (size - 18),
      sy: center + ((z - midZ) / maxSpan) * (size - 18),
    });

    const toPolyline = (pts: Array<{ x: number; z: number }>) =>
      pts
        .map((p) => {
          const { sx, sy } = project(p.x, p.z);
          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
        })
        .join(' ');

    const mainLine = toPolyline(mainSmooth);
    const branchLines = branchSmooth.map((b) => ({
      id: b.id,
      color: b.color,
      points: toPolyline(b.pts),
    }));

    const mainCurve = new THREE.CatmullRomCurve3(
      city.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
      false,
      'catmullrom',
      0.35,
    );
    const mainLen = Math.max(1, mainCurve.getLength());

    const landmarkPins = city.landmarks.map((lm) => {
      if (lm.worldPos) {
        const { sx, sy } = project(lm.worldPos.x, lm.worldPos.z);
        return {
          id: lm.id,
          sx,
          sy,
          color: lm.accentColor,
          isRoundabout: lm.type === 'roundabout' || lm.type === 'hub',
        };
      }
      const p = mainCurve.getPointAt(Math.max(0, Math.min(0.995, lm.meter / mainLen)));
      const { sx, sy } = project(p.x, p.z);
      return {
        id: lm.id,
        sx,
        sy,
        color: lm.accentColor,
        isRoundabout: lm.type === 'roundabout' || lm.type === 'hub',
      };
    });

    const mosquePin =
      city.id === 'sanaa-2076'
        ? (() => {
            const mp = projectLatLonToMeters(
              SANAA_GPS_ANCHORS.alSalehMosque.lat,
              SANAA_GPS_ANCHORS.alSalehMosque.lon,
              SANAA_GPS_ANCHORS.alSalehMosque.elevationM,
            );
            return project(mp.x + 24, mp.z + 18);
          })()
        : null;

    return { size, project, mainLine, branchLines, landmarkPins, mosquePin };
  }, [city]);

  const playerSvg = mapGeometry.project(worldX, worldZ);
  const headingDeg = (-headingRad * 180) / Math.PI;
  const compass = headingRadToCompass(headingRad);
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);

  return (
    <div
      className="pointer-events-none flex flex-col items-start gap-1"
      dir="ltr"
    >
      {/* Circular Tactical Radar */}
      <div className="relative flex items-center gap-1.5">
        <div
          className="relative flex h-[78px] w-[78px] sm:h-[98px] sm:w-[98px] [@media(max-height:500px)]:h-[64px] [@media(max-height:500px)]:w-[64px] items-center justify-center rounded-full"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(14, 24, 38, 0.86) 0%, rgba(8, 12, 20, 0.92) 100%)',
            border: `1.5px solid ${isWetRoad ? 'rgba(34, 211, 238, 0.78)' : 'rgba(56, 189, 248, 0.56)'}`,
            boxShadow: isWetRoad
              ? '0 0 16px rgba(34, 211, 238, 0.34), inset 0 0 12px rgba(34, 211, 238, 0.16)'
              : '0 0 14px rgba(6, 182, 212, 0.22), inset 0 0 12px rgba(6, 182, 212, 0.14)',
          }}
        >
          <span className="pointer-events-none absolute top-0.5 left-1/2 -translate-x-1/2 text-[7px] font-black tracking-wider text-amber-300 leading-none">
            N
          </span>

          <svg
            width="100"
            height="100"
            viewBox="0 0 100 100"
            className="h-full w-full rounded-full"
          >
            <defs>
              <clipPath id="gps-radar-clip">
                <circle cx="50" cy="50" r="46" />
              </clipPath>
            </defs>

            <g clipPath="url(#gps-radar-clip)">
              <circle cx="50" cy="50" r="35" fill="none" stroke="rgba(56,189,248,0.16)" strokeWidth="0.7" />
              <circle cx="50" cy="50" r="19" fill="none" stroke="rgba(56,189,248,0.14)" strokeWidth="0.7" />
              <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
              <line x1="4" y1="50" x2="96" y2="50" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />

              {/* Branch Corridors (Al-Sabeen / Misbahi / Zubairi & Hadda St) */}
              {mapGeometry.branchLines.map((b) => (
                <polyline
                  key={b.id}
                  points={b.points}
                  fill="none"
                  stroke={b.color}
                  strokeWidth="3.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.88"
                />
              ))}

              {/* Main Projected Taiz Street Arterial */}
              <polyline
                points={mapGeometry.mainLine}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.96"
              />

              {/* Al-Saleh Mosque emerald halo pin */}
              {mapGeometry.mosquePin && (
                <circle
                  cx={mapGeometry.mosquePin.sx}
                  cy={mapGeometry.mosquePin.sy}
                  r="3.6"
                  fill="#10b981"
                  stroke="#fef3c7"
                  strokeWidth="1.1"
                />
              )}

              {/* Roundabout rings & landmark pins */}
              {mapGeometry.landmarkPins.map((pin) => {
                const done = discoveredSet.has(pin.id);
                return (
                  <g key={pin.id}>
                    {pin.isRoundabout && (
                      <circle
                        cx={pin.sx}
                        cy={pin.sy}
                        r="3.8"
                        fill="#0a1220"
                        stroke={done ? '#fbbf24' : '#38bdf8'}
                        strokeWidth="1.2"
                      />
                    )}
                    <circle
                      cx={pin.sx}
                      cy={pin.sy}
                      r={done ? 2.4 : 1.9}
                      fill={done ? '#fbbf24' : pin.color}
                    />
                  </g>
                );
              })}

              {/* Live Player 360° Heading Chevron */}
              <g
                transform={`translate(${playerSvg.sx.toFixed(1)}, ${playerSvg.sy.toFixed(1)}) rotate(${headingDeg.toFixed(1)})`}
              >
                <circle r="6.8" fill="rgba(56, 189, 248, 0.28)" />
                <polygon
                  points="0,-6.2 4.6,4.8 0,2.3 -4.6,4.8"
                  fill="#ffffff"
                  stroke="#06b6d4"
                  strokeWidth="1.2"
                />
              </g>
            </g>
          </svg>
        </div>

        {/* Crisp live compass bearing badge tucked cleanly beside radar */}
        <span
          className="font-numeral rounded-md px-1.5 py-0.5 text-[8px] font-extrabold text-cyan-200 leading-none"
          style={{
            backgroundColor: 'rgba(10, 14, 22, 0.8)',
            border: '1px solid rgba(56, 189, 248, 0.32)',
          }}
        >
          {compass}
        </span>
      </div>

      {/* Crisp un-truncated full street name pill */}
      <div
        dir={language === 'ar' ? 'rtl' : 'ltr'}
        className="whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold text-[#fff9ee] leading-tight"
        style={{
          backgroundColor: 'rgba(10, 14, 22, 0.82)',
          border: '1px solid rgba(56, 189, 248, 0.36)',
        }}
      >
        {currentRoadName[language]}
      </div>
    </div>
  );
};
