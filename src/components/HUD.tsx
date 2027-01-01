import React from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Sparkles,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  AtmosphereMode,
  CameraViewMode,
  CityConfig,
  ControlMode,
  HudSnapshot,
  LandmarkNode,
} from '../types/game';
import { formatRaceTime } from '../engine/gameRules';
import { GpsMiniMap } from './GpsMiniMap';
import { SteeringWheel } from './SteeringWheel';
import { isNativeAndroid } from '../utils/appUpdater';

interface HUDProps {
  snapshot: HudSnapshot;
  city: CityConfig;
  landmarks: LandmarkNode[];
  muted: boolean;
  controlMode: ControlMode;
  autoAccelerate: boolean;
  cameraMode: CameraViewMode;
  onCycleCamera: () => void;
  atmosphereMode: AtmosphereMode;
  onCycleAtmosphere: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onControlChange: (key: 'left' | 'right' | 'throttle' | 'brake' | 'nitro' | 'handbrake', active: boolean) => void;
  onAnalogSteer: (steer: number) => void;
}

export const HUD: React.FC<HUDProps> = ({
  snapshot,
  city,
  landmarks,
  muted,
  controlMode,
  autoAccelerate,
  cameraMode,
  onCycleCamera,
  atmosphereMode,
  onCycleAtmosphere,
  isFullscreen,
  onToggleFullscreen,
  onToggleMute,
  onPause,
  onControlChange,
  onAnalogSteer,
}) => {
  const { t, language } = useI18n();
  const showTouchControls =
    typeof window !== 'undefined' &&
    (isNativeAndroid() || window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

  const bindPress = (key: 'left' | 'right' | 'throttle' | 'brake' | 'nitro' | 'handbrake') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      onControlChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onControlChange(key, false);
    },
    onPointerCancel: () => onControlChange(key, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 box-border flex h-[100dvh] flex-col justify-between overflow-hidden"
      style={{
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right, 0px))',
        paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Subtle collision peripheral edge flash */}
      {snapshot.damageFlash > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 border-4 border-amber-500/70 transition-opacity"
          style={{ opacity: snapshot.damageFlash * 0.65 }}
        />
      )}

      {/* TOP CLUSTER: Safe non-clipping Timer + Full-text Progress Bar + Utility Buttons */}
      <div className="flex flex-col gap-1 sm:gap-1.5 [@media(max-height:500px)]:gap-1">
        {/* Row 1: Compact safe bar (dir=ltr ensures Pause/Mute never clip on narrow RTL mobile!) */}
        <div className="flex items-center justify-between gap-2 w-full" dir="ltr">
          {/* Left utilities: Pause + Mute + Fullscreen + Camera */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              aria-label={t.pause}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="game-surface flex h-9 w-9 sm:h-10 sm:w-10 [@media(max-height:500px)]:h-8 [@media(max-height:500px)]:w-8 items-center justify-center rounded-xl text-[#f5efe6] hover:bg-white/12"
            >
              <Pause className="h-4 w-4 sm:h-5 sm:w-5 [@media(max-height:500px)]:h-4 [@media(max-height:500px)]:w-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={t.muteToggle}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="game-surface flex h-9 w-9 sm:h-10 sm:w-10 [@media(max-height:500px)]:h-8 [@media(max-height:500px)]:w-8 items-center justify-center rounded-xl text-[#f5efe6] hover:bg-white/12"
            >
              {muted ? <VolumeX className="h-4 w-4 text-amber-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              className="game-surface flex h-9 w-9 sm:h-10 sm:w-10 [@media(max-height:500px)]:h-8 [@media(max-height:500px)]:w-8 items-center justify-center rounded-xl text-[#f5efe6] hover:bg-white/12"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4 text-cyan-300" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={language === 'ar' ? 'تبديل الكاميرا' : 'Switch Camera'}
              title={language === 'ar' ? 'تبديل الكاميرا (C)' : 'Switch Camera (C)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              className="game-surface flex h-9 px-2 sm:h-10 sm:px-2.5 [@media(max-height:500px)]:h-8 items-center justify-center gap-1 rounded-xl text-[#f5efe6] hover:bg-white/12"
            >
              <Camera className={`h-4 w-4 ${cameraMode === 'hood' ? 'text-amber-300' : cameraMode === 'wide' ? 'text-cyan-300' : ''}`} />
              <span className="hidden sm:inline [@media(max-height:500px)]:hidden text-[10px] font-bold">
                {cameraMode === 'hood'
                  ? language === 'ar'
                    ? 'أمامية'
                    : 'Hood'
                  : cameraMode === 'wide'
                    ? language === 'ar'
                      ? 'واسعة'
                      : 'Wide'
                    : language === 'ar'
                      ? 'خلفية'
                      : 'Chase'}
              </span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-atmosphere-btn"
              aria-label={t.atmosphere}
              title={t.atmosphere}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleAtmosphere();
              }}
              className="game-surface flex h-9 px-2 sm:h-10 sm:px-2.5 [@media(max-height:500px)]:h-8 items-center justify-center gap-1 rounded-xl text-[#f5efe6] hover:bg-white/12"
            >
              {atmosphereMode === 'sunset' ? (
                <Sunset className="h-4 w-4 text-amber-400" />
              ) : atmosphereMode === 'night' ? (
                <Moon className="h-4 w-4 text-indigo-300" />
              ) : atmosphereMode === 'rain' ? (
                <CloudRain className="h-4 w-4 text-cyan-300" />
              ) : atmosphereMode === 'day' ? (
                <Sun className="h-4 w-4 text-yellow-300" />
              ) : (
                <Sparkles className="h-4 w-4 text-amber-300" />
              )}
              <span className="hidden sm:inline [@media(max-height:500px)]:hidden text-[10px] font-bold whitespace-nowrap">
                {atmosphereMode === 'sunset'
                  ? t.atmoSunset
                  : atmosphereMode === 'night'
                    ? t.atmoNight
                    : atmosphereMode === 'rain'
                      ? t.atmoRain
                      : atmosphereMode === 'day'
                        ? t.atmoDay
                        : t.atmoAuto}
              </span>
            </button>
          </div>

          {/* Center Progress Mini-Map Bar (full readable label — compact height on short landscape!) */}
          <div
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            className="game-surface flex-1 min-w-0 max-w-md rounded-xl px-2 py-1 sm:px-3.5 sm:py-1.5 [@media(max-height:500px)]:py-1"
          >
            <div className="flex items-center justify-between gap-2 text-[9px] sm:text-xs [@media(max-height:500px)]:text-[10px] font-bold text-[#e6dccb] whitespace-nowrap">
              <span className="shrink-0">{t.corridorLabel}</span>
              <span className="font-numeral text-amber-300 shrink-0">
                {snapshot.distanceMeters}/{snapshot.totalMeters}{t.distanceUnit}
              </span>
            </div>
            <div className="relative mt-1 h-1.5 w-full rounded-full bg-white/15">
              <div
                className="absolute inset-y-0 start-0 rounded-full bg-gradient-to-r from-amber-500 to-cyan-400"
                style={{ width: `${Math.min(100, snapshot.progress * 100)}%` }}
              />
              {landmarks.map((lm) => {
                const pct = Math.min(100, (lm.meter / snapshot.totalMeters) * 100);
                const reached = snapshot.distanceMeters >= Math.max(0, lm.meter - 24);
                return (
                  <div
                    key={lm.id}
                    title={lm.name[language]}
                    className={`absolute top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full border border-[#0e1016] ${
                      reached ? 'bg-amber-400' : 'bg-slate-400'
                    }`}
                    style={
                      language === 'ar'
                        ? { right: `calc(${pct}% - 5px)` }
                        : { left: `calc(${pct}% - 5px)` }
                    }
                  />
                );
              })}
            </div>
          </div>

          {/* Right: Compact Timer */}
          <div className="game-surface rounded-xl px-2.5 py-1.5 sm:px-3.5 [@media(max-height:500px)]:py-1 shrink-0 text-center">
            <div className="text-[9px] sm:text-[10px] font-semibold text-[#c9bfa9] leading-none">
              {t.time}
            </div>
            <div className="mt-0.5 flex items-center justify-end gap-1.5">
              {snapshot.racePos !== undefined && snapshot.raceTotal !== undefined && (
                <span className="font-numeral rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300 border border-amber-400/30 leading-none">
                  POS {snapshot.racePos}/{snapshot.raceTotal}
                </span>
              )}
              <div
                data-testid="hud-timer"
                className="font-numeral text-sm font-bold text-[#fff9ee] sm:text-lg [@media(max-height:500px)]:text-sm leading-none"
              >
                {formatRaceTime(snapshot.elapsedSeconds)}
              </div>
            </div>
          </div>
        </div>

        {/* Row 2: Compact Side-Edge Speedometer & Nitro Gauge (NEVER overlaps the 3D car!) */}
        <div className="flex items-start justify-between gap-2 w-full" dir="ltr">
          {/* Top-Left Nitro Gauge + compact GPS Mini-Map */}
          <div className="flex flex-col items-start gap-1">
            {(() => {
              const clampedNitro = Math.max(0, Math.min(100, Math.round(snapshot.nitro)));
              return (
                <div
                  className="rounded-xl px-2.5 py-1.5 [@media(max-height:500px)]:py-1 w-28 sm:w-36"
                  style={{
                    backgroundColor: 'rgba(14, 16, 22, 0.76)',
                    border: '1px solid rgba(6, 182, 212, 0.35)',
                  }}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="flex items-center gap-1 text-cyan-300">
                      <Zap className="h-3 w-3 shrink-0" />
                      <span>{t.nitro}</span>
                    </span>
                    <span className="font-numeral text-[#f5efe6]">{clampedNitro}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className={`h-full rounded-full transition-all duration-75 ${
                        snapshot.nitroActive ? 'bg-amber-400' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${clampedNitro}%` }}
                    />
                  </div>
                </div>
              );
            })()}

            <GpsMiniMap
              city={city}
              worldX={snapshot.worldX}
              worldZ={snapshot.worldZ}
              headingRad={snapshot.headingRad}
              currentRoadName={snapshot.currentRoadName}
              discoveredIds={snapshot.discoveredIds}
              language={language}
              isWetRoad={Boolean(snapshot.isWetRoad)}
            />

            {snapshot.activeBanner && (
              <div
                dir={language === 'ar' ? 'rtl' : 'ltr'}
                className="animate-landmark-reveal hidden [@media(max-height:500px)]:block max-w-[205px] rounded-xl px-2.5 py-1 text-start"
                style={{
                  backgroundColor: 'rgba(12, 14, 20, 0.68)',
                  border: '1px solid rgba(245, 158, 11, 0.42)',
                }}
              >
                <div className="flex items-center gap-1 text-[9px] font-bold text-amber-300 whitespace-nowrap">
                  <span>{t.landmarkDiscovered}</span>
                  {snapshot.activeBanner.isNew && (
                    <span className="text-emerald-300">· {t.newDiscovery}</span>
                  )}
                </div>
                <div className="text-[11px] font-extrabold text-[#fff9ee] leading-tight truncate">
                  {snapshot.activeBanner.landmark.name[language]}
                </div>
              </div>
            )}
          </div>

          {/* Center-Top Landmark Discovery Banner (portrait & tall desktop — hidden on short landscape) */}
          {snapshot.activeBanner ? (
            <div
              dir={language === 'ar' ? 'rtl' : 'ltr'}
              className="animate-landmark-reveal [@media(max-height:500px)]:hidden mx-auto max-w-[210px] sm:max-w-sm rounded-xl px-3.5 py-1.5 text-center"
              style={{
                backgroundColor: 'rgba(12, 14, 20, 0.64)',
                border: '1px solid rgba(245, 158, 11, 0.42)',
              }}
            >
              <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-amber-300">
                <span>{t.landmarkDiscovered}</span>
                {snapshot.activeBanner.isNew && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-300">{t.newDiscovery}</span>
                  </>
                )}
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-[#fff9ee] leading-tight">
                {snapshot.activeBanner.landmark.name[language]}
              </div>
            </div>
          ) : (
            <div className="flex-1" />
          )}

          {/* Top-Right Curved SVG RPM Tachometer Arc Gauge (Image 4 style) */}
          {(() => {
            const rpm = Math.max(0.06, Math.min(1, snapshot.rpmRatio));
            // 210° semicircular arc sweeping from left (-195°) to right (+15°), r=36, circumference arc ≈ 132px
            const arcLen = 132;
            const dashOffset = arcLen * (1 - rpm);
            const arcColor =
              rpm > 0.85 ? '#fb7185' : snapshot.nitroActive ? '#22d3ee' : '#fbbf24';
            return (
              <div
                className="relative flex flex-col items-center rounded-2xl px-2 py-1 min-w-[98px] sm:min-w-[116px] [@media(max-height:500px)]:px-1.5 [@media(max-height:500px)]:py-0.5 [@media(max-height:500px)]:min-w-[90px]"
                style={{
                  backgroundColor: 'rgba(10, 14, 22, 0.82)',
                  border: '1px solid rgba(56, 189, 248, 0.36)',
                  boxShadow: snapshot.nitroActive
                    ? '0 0 16px rgba(34, 211, 238, 0.28)'
                    : '0 4px 14px rgba(0, 0, 0, 0.32)',
                }}
              >
                <div className="relative flex h-[54px] w-[86px] sm:h-[62px] sm:w-[98px] [@media(max-height:500px)]:h-[48px] [@media(max-height:500px)]:w-[78px] items-end justify-center">
                  <svg viewBox="0 0 100 66" className="absolute inset-0 h-full w-full overflow-visible">
                    <path
                      d="M 12 56 A 38 38 0 1 1 88 56"
                      fill="none"
                      stroke="rgba(148,163,184,0.22)"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 12 56 A 38 38 0 1 1 88 56"
                      fill="none"
                      stroke={arcColor}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={arcLen}
                      strokeDashoffset={dashOffset}
                      style={{ transition: 'stroke-dashoffset 70ms linear, stroke 120ms ease' }}
                    />
                    <path
                      d="M 74 22 A 38 38 0 0 1 88 56"
                      fill="none"
                      stroke="rgba(244,63,94,0.45)"
                      strokeWidth="2"
                      strokeDasharray="3 3"
                    />
                  </svg>
                  <div className="relative z-10 flex flex-col items-center pb-0.5 leading-none">
                    <div
                      data-testid="hud-speed"
                      className={`font-numeral text-xl sm:text-2xl [@media(max-height:500px)]:text-lg font-black leading-none ${
                        snapshot.nitroActive ? 'text-cyan-300' : 'text-[#fff9ee]'
                      }`}
                    >
                      {snapshot.speedKmh}
                    </div>
                    <span className="mt-0.5 text-[8px] font-bold text-[#c9bfa9] leading-none">
                      {t.speedUnit}
                    </span>
                  </div>
                </div>
                <div className="mt-0.5 flex w-full items-center justify-between gap-1 text-[9px] font-semibold leading-none">
                  <span className="font-numeral rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-300 leading-none">
                    {snapshot.isReversing
                      ? 'R'
                      : snapshot.speedKmh < 1
                        ? 'N'
                        : `G${Math.max(1, snapshot.gear)}`}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-300">
                    <Zap className="h-2.5 w-2.5 shrink-0" />
                    <span className="font-numeral">{snapshot.orbsCollected}</span>
                  </span>
                </div>
                {snapshot.isWetRoad && (
                  <div className="mt-1 flex items-center gap-1 rounded-full bg-cyan-950/80 border border-cyan-400/45 px-2 py-0.5 text-[8.5px] font-bold text-cyan-200 leading-none whitespace-nowrap">
                    <CloudRain className="h-2.5 w-2.5 shrink-0" />
                    <span>{t.wetGrip}</span>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Clear unobstructed center viewport for 3D highway & car */}
      <div className="flex-1" />

      {/* Dynamic driving cues: Near Miss, Airborne Jump, Surface */}
      <div className="flex flex-col items-center gap-1.5 mb-2">
        {snapshot.nearMissFlash > 0.08 && (
          <div
            className="rounded-full bg-sky-500/90 px-4 py-1 text-xs font-extrabold text-[#0e1016] shadow-lg"
            style={{ opacity: Math.min(1, snapshot.nearMissFlash * 1.4) }}
          >
            {t.nearMiss}
          </div>
        )}
        {snapshot.isAirborne && (
          <div className="rounded-lg bg-cyan-500/85 px-4 py-1 text-xs font-extrabold text-[#0e1016]">
            {t.airborne}
          </div>
        )}
        {snapshot.surfaceType !== 'asphalt' && snapshot.speedKmh > 25 && !snapshot.isAirborne && (
          <div className="rounded-full bg-black/60 border border-amber-400/35 px-3 py-0.5 text-[10px] font-semibold text-amber-200">
            {snapshot.surfaceType === 'shoulder' ? t.surfaceShoulder : t.surfaceHeritage}
          </div>
        )}
      </div>

      {/* ERGONOMIC BOTTOM CONTROLS (Always fixed LTR positions: Steering Bottom-Left, Pedals Bottom-Right) */}
      <div
        dir="ltr"
        className={`pointer-events-none flex items-end justify-between gap-2 w-full pb-1.5 shrink-0 ${showTouchControls ? "" : "lg:hidden"}`}
      >
        {/* BOTTOM-LEFT: Arrows OR Steering Wheel OR COMPLETELY HIDDEN in Gyroscope mode */}
        <div className="pointer-events-auto flex items-end shrink-0">
          {controlMode === 'arrows' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t.steerLeft}
                {...bindPress('left')}
                className="touch-control-pad flex h-14 w-14 sm:h-16 sm:w-16 [@media(max-height:500px)]:h-12 [@media(max-height:500px)]:w-12 items-center justify-center rounded-2xl text-[#fff9ee] active:bg-amber-500 active:text-[#0e1016]"
                style={{
                  backgroundColor: 'rgba(14, 16, 22, 0.76)',
                  border: '1px solid rgba(245, 158, 11, 0.42)',
                }}
              >
                <ChevronLeft className="h-7 w-7 sm:h-8 sm:w-8" />
              </button>
              <button
                type="button"
                aria-label={t.steerRight}
                {...bindPress('right')}
                className="touch-control-pad flex h-14 w-14 sm:h-16 sm:w-16 [@media(max-height:500px)]:h-12 [@media(max-height:500px)]:w-12 items-center justify-center rounded-2xl text-[#fff9ee] active:bg-amber-500 active:text-[#0e1016]"
                style={{
                  backgroundColor: 'rgba(14, 16, 22, 0.76)',
                  border: '1px solid rgba(245, 158, 11, 0.42)',
                }}
              >
                <ChevronRight className="h-7 w-7 sm:h-8 sm:w-8" />
              </button>
            </div>
          )}

          {controlMode === 'wheel' && (
            <SteeringWheel onSteerChange={onAnalogSteer} label={t.wheelHint} />
          )}

          {/* controlMode === 'gyro': intentionally EMPTY so left side is 100% clear! */}
        </div>

        {/* BOTTOM-RIGHT: Drift/Handbrake + Nitro + Brake + Gas */}
        <div className="pointer-events-auto flex items-end gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            aria-label={t.driftBtn}
            {...bindPress('handbrake')}
            className="touch-control-pad flex h-[50px] min-w-[48px] px-1.5 py-1 sm:h-14 sm:min-w-[56px] [@media(max-height:500px)]:h-[48px] [@media(max-height:500px)]:min-w-[48px] items-center justify-center rounded-2xl text-[10px] font-extrabold leading-tight whitespace-nowrap text-amber-200 active:bg-amber-500 active:text-[#0e1016]"
            style={{
              backgroundColor: snapshot.isHandbraking ? 'rgba(245, 158, 11, 0.85)' : 'rgba(14, 16, 22, 0.8)',
              border: '1px solid rgba(245, 158, 11, 0.5)',
              color: snapshot.isHandbraking ? '#0e1016' : '#fde68a',
            }}
          >
            {t.driftBtn}
          </button>
          <button
            type="button"
            aria-label={t.nitroBtn}
            {...bindPress('nitro')}
            className="touch-control-pad flex h-[54px] min-w-[52px] px-1.5 py-1 sm:h-14 sm:min-w-[58px] [@media(max-height:500px)]:h-[52px] [@media(max-height:500px)]:min-w-[50px] flex-col items-center justify-center rounded-2xl bg-cyan-500/92 text-[#0e1016] font-extrabold active:bg-cyan-300 shadow-lg"
          >
            <Zap className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
            <span className="text-[10px] leading-tight whitespace-nowrap mt-0.5">{t.nitroBtn}</span>
          </button>
          <button
            type="button"
            aria-label={t.brake}
            {...bindPress('brake')}
            className="touch-control-pad flex h-[54px] min-w-[52px] px-1.5 sm:h-14 sm:min-w-[58px] [@media(max-height:500px)]:h-[52px] [@media(max-height:500px)]:min-w-[50px] items-center justify-center rounded-2xl text-[11px] font-bold leading-tight whitespace-nowrap text-rose-300 active:bg-rose-500 active:text-white"
            style={{
              backgroundColor: 'rgba(14, 16, 22, 0.8)',
              border: '1px solid rgba(244, 63, 94, 0.45)',
            }}
          >
            {t.brake}
          </button>
          {!autoAccelerate && (
            <button
              type="button"
              aria-label={t.gas}
              {...bindPress('throttle')}
              className="touch-control-pad flex h-16 min-w-[58px] px-2 sm:h-20 sm:min-w-[66px] [@media(max-height:500px)]:h-[64px] [@media(max-height:500px)]:min-w-[56px] items-center justify-center rounded-2xl bg-amber-500/94 text-xs sm:text-sm font-extrabold leading-tight whitespace-nowrap text-[#0e1016] active:bg-amber-300 shadow-lg"
            >
              {t.gas}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
