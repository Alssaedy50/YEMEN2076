import React, { useMemo } from 'react';
import { Navigation } from 'lucide-react';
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
 * Live 2076 Futuristic GPS Mini-Map HUD showing the actual Sanaa branching road geography:
 * - Main North-South Spine (Hizyaz -> Dar Salm -> Al-Sabeen -> Al-Misbahi -> Bab Al-Yemen)
 * - West Branch (Hadda Boulevard 2076)
 * - Real-time player 360° heading chevron, landmark pins, and active street name.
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

    const padX = 55;
    const padZ = 95;
    minX -= padX;
    maxX += padX;
    minZ -= padZ;
    maxZ += padZ;

    const svgW = 100;
    const svgH = 128;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);

    const project = (x: number, z: number) => ({
      sx: ((x - minX) / spanX) * (svgW - 14) + 7,
      sy: ((z - minZ) / spanZ) * (svgH - 14) + 7,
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

    // Compute approximate SVG position for each landmark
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
      const lx = city.controlPoints[idx0].x + (city.controlPoints[idx1].x - city.controlPoints[idx0].x) * frac;
      const lz = city.controlPoints[idx0].z + (city.controlPoints[idx1].z - city.controlPoints[idx0].z) * frac;
      const { sx, sy } = project(lx, lz);
      return { id: lm.id, sx, sy, color: lm.accentColor };
    });

    return { svgW, svgH, project, mainLine, branchLines, landmarkPins };
  }, [city]);

  const playerSvg = mapGeometry.project(worldX, worldZ);
  // headingRad = 0 faces North (-Z = up in SVG). Positive headingRad turns CCW (West = left), so SVG rotate = -deg.
  const headingDeg = (-headingRad * 180) / Math.PI;
  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);

  return (
    <div
      className="pointer-events-none flex flex-col items-start gap-1"
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      <div
        className="relative max-h-[32dvh] overflow-hidden rounded-xl p-1.5 [@media(max-height:500px)]:p-1"
        style={{
          backgroundColor: 'rgba(10, 14, 22, 0.78)',
          border: '1px solid rgba(6, 182, 212, 0.38)',
          boxShadow: '0 4px 18px rgba(0, 0, 0, 0.35)',
        }}
      >
        <div className="flex items-center justify-between px-1 pb-0.5 text-[8px] font-bold tracking-wide text-cyan-300/90 leading-none">
          <span className="flex items-center gap-0.5">
            <Navigation className="h-2.5 w-2.5 shrink-0" />
            <span>GPS</span>
          </span>
          <span className="text-amber-300/90">N ↑</span>
        </div>

        <svg
          width={mapGeometry.svgW}
          height={mapGeometry.svgH}
          viewBox={`0 0 ${mapGeometry.svgW} ${mapGeometry.svgH}`}
          className="block h-[84px] w-[66px] sm:h-[112px] sm:w-[88px] [@media(max-height:500px)]:h-[62px] [@media(max-height:500px)]:w-[49px]"
        >
          {/* Subtle tactical grid */}
          <line x1="0" y1="32" x2="100" y2="32" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
          <line x1="0" y1="64" x2="100" y2="64" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
          <line x1="0" y1="96" x2="100" y2="96" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
          <line x1="50" y1="0" x2="50" y2="128" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />

          {/* West Branch (Hadda Boulevard 2076) */}
          {mapGeometry.branchLines.map((b) => (
            <polyline
              key={b.id}
              points={b.points}
              fill="none"
              stroke={b.color}
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.72"
            />
          ))}

          {/* Main North-South Spine (Hizyaz -> Bab Al-Yemen) */}
          <polyline
            points={mapGeometry.mainLine}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.88"
          />

          {/* Landmark Pins */}
          {mapGeometry.landmarkPins.map((pin) => {
            const done = discoveredSet.has(pin.id);
            return (
              <circle
                key={pin.id}
                cx={pin.sx}
                cy={pin.sy}
                r={done ? 3.2 : 2.6}
                fill={done ? '#fbbf24' : '#38bdf8'}
                stroke="#0a0e16"
                strokeWidth="1.2"
              />
            );
          })}

          {/* Live Player 360° Heading Chevron */}
          <g transform={`translate(${playerSvg.sx.toFixed(1)}, ${playerSvg.sy.toFixed(1)}) rotate(${headingDeg.toFixed(1)})`}>
            <circle r="5.5" fill="rgba(56, 189, 248, 0.25)" />
            <polygon
              points="0,-5.5 4.2,4.5 0,2.2 -4.2,4.5"
              fill="#ffffff"
              stroke="#06b6d4"
              strokeWidth="1.2"
            />
          </g>
        </svg>

        {/* Live Street / District Label */}
        <div className="mt-0.5 max-w-[70px] sm:max-w-[92px] [@media(max-height:500px)]:max-w-[60px] truncate text-center text-[8px] sm:text-[9px] font-extrabold text-[#fff9ee] leading-tight">
          {currentRoadName[language]}
        </div>
      </div>
    </div>
  );
};
