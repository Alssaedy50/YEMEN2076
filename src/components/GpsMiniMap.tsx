import React, { useMemo } from 'react';
import { CityConfig, Language, LocalizedText } from '../types/game';

interface GpsMiniMapProps {
  city: CityConfig;
  worldX: number;
  worldZ: number;
  headingRad: number;
  currentRoadName: LocalizedText;
  discoveredIds: string[];
  language: Language;
}

/**
 * Circular 2076 Tactical Racing Radar HUD showing the actual Sanaa branching road geography:
 * - Main North-South Spine (Hizyaz -> Dar Salm -> Al-Sabeen -> Al-Misbahi -> Bab Al-Yemen)
 * - West Branch (Hadda Boulevard 2076)
 * - Real-time player 360° heading chevron, landmark pins, and full un-truncated street badge.
 */
export const GpsMiniMap: React.FC<GpsMiniMapProps> = ({
  city,
  worldX,
  worldZ,
  headingRad,
  currentRoadName,
  discoveredIds,
  language,
}) => {
  const mapGeometry = useMemo(() => {
    const allPts: Array<{ x: number; z: number }> = [
      ...city.controlPoints.map((p) => ({ x: p.x, z: p.z })),
      ...(city.branches ?? []).flatMap((b) => b.controlPoints.map((p) => ({ x: p.x, z: p.z }))),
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
    // Uniform square scale so road geometry fits crisply inside circular radar ring
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const maxSpan = Math.max(spanX, spanZ) * 1.18;
    const midX = (minX + maxX) * 0.5;
    const midZ = (minZ + maxZ) * 0.5;

    const project = (x: number, z: number) => ({
      sx: center + ((x - midX) / maxSpan) * (size - 16),
      sy: center + ((z - midZ) / maxSpan) * (size - 16),
    });

    const toPolyline = (pts: Array<{ x: number; z: number }>) =>
      pts
        .map((p) => {
          const { sx, sy } = project(p.x, p.z);
          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
        })
        .join(' ');

    const mainLine = toPolyline(city.controlPoints);
    const branchLines = (city.branches ?? []).map((b) => ({
      id: b.id,
      color: b.accentColor,
      points: toPolyline(b.controlPoints),
    }));

    const landmarkPins = city.landmarks.map((lm) => {
      if (lm.worldPos) {
        const { sx, sy } = project(lm.worldPos.x, lm.worldPos.z);
        return { id: lm.id, sx, sy, color: lm.accentColor };
      }
      const ratio = Math.max(0, Math.min(1, lm.meter / Math.max(1, city.totalMeters)));
      const idxFloat = ratio * (city.controlPoints.length - 1);
      const idx0 = Math.floor(idxFloat);
      const idx1 = Math.min(city.controlPoints.length - 1, idx0 + 1);
      const frac = idxFloat - idx0;
      const lx =
        city.controlPoints[idx0].x + (city.controlPoints[idx1].x - city.controlPoints[idx0].x) * frac;
      const lz =
        city.controlPoints[idx0].z + (city.controlPoints[idx1].z - city.controlPoints[idx0].z) * frac;
      const { sx, sy } = project(lx, lz);
      return { id: lm.id, sx, sy, color: lm.accentColor };
    });

    return { size, project, mainLine, branchLines, landmarkPins };
  }, [city]);

  const playerSvg = mapGeometry.project(worldX, worldZ);
  const headingDeg = (-headingRad * 180) / Math.PI;
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);

  return (
    <div
      className="pointer-events-none flex flex-col items-start gap-1.5"
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Circular Tactical Radar */}
      <div
        className="relative flex h-[78px] w-[78px] sm:h-[96px] sm:w-[96px] [@media(max-height:500px)]:h-[66px] [@media(max-height:500px)]:w-[66px] items-center justify-center rounded-full"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(14, 24, 38, 0.84) 0%, rgba(8, 12, 20, 0.9) 100%)',
          border: '1.5px solid rgba(56, 189, 248, 0.58)',
          boxShadow:
            '0 0 14px rgba(6, 182, 212, 0.22), inset 0 0 12px rgba(6, 182, 212, 0.14)',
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
            {/* Subtle radar range rings & crosshairs */}
            <circle cx="50" cy="50" r="34" fill="none" stroke="rgba(56,189,248,0.16)" strokeWidth="0.7" />
            <circle cx="50" cy="50" r="19" fill="none" stroke="rgba(56,189,248,0.14)" strokeWidth="0.7" />
            <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
            <line x1="4" y1="50" x2="96" y2="50" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />

            {/* West Branch (Hadda Boulevard 2076) */}
            {mapGeometry.branchLines.map((b) => (
              <polyline
                key={b.id}
                points={b.points}
                fill="none"
                stroke={b.color}
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.82"
              />
            ))}

            {/* Main North-South Spine (Hizyaz -> Bab Al-Yemen) */}
            <polyline
              points={mapGeometry.mainLine}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="4.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.92"
            />

            {/* Landmark Pins */}
            {mapGeometry.landmarkPins.map((pin) => {
              const done = discoveredSet.has(pin.id);
              return (
                <circle
                  key={pin.id}
                  cx={pin.sx}
                  cy={pin.sy}
                  r={done ? 3.2 : 2.5}
                  fill={done ? '#fbbf24' : '#38bdf8'}
                  stroke="#0a0e16"
                  strokeWidth="1.2"
                />
              );
            })}

            {/* Live Player 360° Heading Chevron */}
            <g
              transform={`translate(${playerSvg.sx.toFixed(1)}, ${playerSvg.sy.toFixed(1)}) rotate(${headingDeg.toFixed(1)})`}
            >
              <circle r="6.5" fill="rgba(56, 189, 248, 0.28)" />
              <polygon
                points="0,-6 4.6,4.8 0,2.4 -4.6,4.8"
                fill="#ffffff"
                stroke="#06b6d4"
                strokeWidth="1.2"
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Crisp un-truncated full street name pill */}
      <div
        className="whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold text-[#fff9ee] leading-tight"
        style={{
          backgroundColor: 'rgba(10, 14, 22, 0.8)',
          border: '1px solid rgba(56, 189, 248, 0.35)',
        }}
      >
        {currentRoadName[language]}
      </div>
    </div>
  );
};
