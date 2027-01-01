import React, { useState } from 'react';
import {
  CarFront,
  Compass,
  Download,
  Flag,
  Ghost,
  Globe,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Mountain,
  Play,
  Settings,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { GameMode, ProvincePreview, SaveData } from '../types/game';
import { getVehicleById, SANAA_2076, YEMEN_PROVINCES } from '../data/cities/sanaa2076';
import { PLAYABLE_CIRCUITS } from '../data/cities/nuqum2076';
import { formatRaceTime } from '../engine/gameRules';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isNativeAndroid } from '../utils/appUpdater';

interface StartScreenProps {
  save: SaveData;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onStart: () => void;
  onOpenSettings: () => void;
  onOpenGarage: () => void;
  onOpenUpdater: () => void;
  onSelectCircuit: (circuitId: string) => void;
  onSelectGameMode: (mode: GameMode) => void;
  updateAvailable?: boolean;
  onUiClick: () => void;
}

/**
 * Accurate recognizable SVG outline of Yemen (mainland coastal curves + Socotra island).
 * True relative geography: Red Sea west, Bab el-Mandeb southwest, Gulf of Aden south,
 * Hadramout & Mahra east, northern Saudi border arc, and Socotra in the Arabian Sea.
 */
const YEMEN_MAINLAND_PATH =
  'M18 19 C22 17 29 17 34 15 C41 13 48 16 55 15 C64 14 75 11 86 9 C90 14 95 22 98 28 C95 33 89 37 83 41 C77 45 71 48 64 52 C57 56 49 60 42 64 C37 67 33 70 28 70 C24 69 21 67 19 64 C17 61 17 57 16 52 C15 47 13 42 12 37 C11 32 11 26 14 22 C15 20 17 19 18 19 Z';

const SOCOTRA_PATH =
  'M90 73 C93 70.5 99 70 103 71.5 C106 72.5 106 74.5 102.5 75.5 C98.5 76.5 92.5 76 90 73 Z';

const GAME_MODES: { id: GameMode; labelAr: string; labelEn: string }[] = [
  { id: 'race', labelAr: 'سباق', labelEn: 'Race' },
  { id: 'free_roam', labelAr: 'قيادة حرة', labelEn: 'Free Roam' },
  { id: 'ghost', labelAr: 'شبح الزمن', labelEn: 'Ghost' },
];

export const StartScreen: React.FC<StartScreenProps> = ({
  save,
  isFullscreen,
  onToggleFullscreen,
  onStart,
  onOpenSettings,
  onOpenGarage,
  onOpenUpdater,
  onSelectCircuit,
  onSelectGameMode,
  updateAvailable,
  onUiClick,
}) => {
  const { t, language, toggleLanguage } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const nativeAndroid = isNativeAndroid();
  const activeVehicle = getVehicleById(save.selectedVehicleId);
  const [selectedProvince, setSelectedProvince] = useState<ProvincePreview>(YEMEN_PROVINCES[0]);
  const [showIosGuide, setShowIosGuide] = useState(false);

  const handleSelectProvince = (p: ProvincePreview) => {
    onUiClick();
    setSelectedProvince(p);
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between"
      style={{
        paddingLeft: 'max(0.875rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.875rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Subtle top/bottom gradient scrims — generous clear center window for Hizyaz arch & orbiting SUV */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0b0e17]/78 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#0b0e17]/88 via-[#0b0e17]/40 to-transparent"
      />

      {/* CLEAN UNCROWDED TOP BAR */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="./pwa-192x192.png"
            alt={t.appName}
            width={40}
            height={40}
            className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-amber-400/60 shadow-[0_3px_12px_rgba(0,0,0,0.7)]"
          />
          <div className="hud-text-shadow min-w-0">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#fff9ee] leading-none truncate">
              {t.appName}
            </h1>
            <div className="mt-0.5 text-[11px] sm:text-xs font-semibold text-amber-300 truncate">
              {t.appSubtitle}
            </div>
          </div>
        </div>

        {/* Right Utility Icons (clean, never crowded) */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!nativeAndroid && !isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={() => {
                onUiClick();
                if (isInstallable) void install();
                else setShowIosGuide(true);
              }}
              aria-label={t.installApp}
              className="game-surface hidden md:inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-cyan-200 hover:bg-white/12 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.installApp}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onUiClick();
              onToggleFullscreen();
            }}
            aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen}
            className="game-surface inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-[#f5efe6] hover:bg-white/12"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 text-cyan-300" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              onUiClick();
              toggleLanguage();
            }}
            aria-label={t.language}
            className="game-surface inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-lg px-2.5 sm:px-3.5 text-xs font-bold text-[#f5efe6] hover:bg-amber-500/20 whitespace-nowrap"
          >
            <Globe className="h-4 w-4 text-amber-400" />
            <span>{language === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onUiClick();
              onOpenSettings();
            }}
            aria-label={t.settings}
            className="game-surface inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg text-[#f5efe6] hover:bg-amber-500/20"
          >
            <Settings className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>
      </div>

      {/* LOWERED COMPACT BOTTOM DOCK: Leaves 3D Hizyaz Arch & 4x4 Cruiser 100% clear above! */}
      <div className="relative z-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        {/* Compact Accurate Yemen Map Card */}
        <div
          className="pointer-events-auto w-full sm:max-w-xl rounded-2xl p-2.5 sm:p-3"
          style={{
            backgroundColor: 'rgba(12, 15, 22, 0.78)',
            border: '1px solid rgba(217, 155, 38, 0.3)',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.5)',
          }}
        >
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            {/* Accurate Yemen SVG Map (Mainland + Socotra) */}
            <div className="relative h-20 w-28 sm:h-24 sm:w-36 shrink-0 overflow-hidden rounded-xl bg-[#09111f]/90 border border-white/10">
              <svg viewBox="0 0 116 84" className="h-full w-full" aria-label={t.selectHorizon}>
                {/* Subtle Arabian Sea & Red Sea water accent */}
                <path
                  d="M0 30 H116 M0 60 H116 M30 0 V84 M60 0 V84 M90 0 V84"
                  stroke="rgba(56,189,248,0.08)"
                  strokeWidth="0.4"
                />
                {/* Mainland Yemen silhouette */}
                <path
                  d={YEMEN_MAINLAND_PATH}
                  fill="#1a263a"
                  stroke="#d9a441"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />
                {/* Socotra Archipelago main island */}
                <path
                  d={SOCOTRA_PATH}
                  fill="#1a263a"
                  stroke="#a78bfa"
                  strokeWidth="1"
                />
                {/* Province geographic pins */}
                {YEMEN_PROVINCES.map((prov) => {
                  const isSelected = selectedProvince.id === prov.id;
                  return (
                    <g
                      key={prov.id}
                      role="button"
                      tabIndex={0}
                      aria-label={prov.name[language]}
                      onClick={() => handleSelectProvince(prov)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectProvince(prov);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {isSelected && (
                        <circle
                          cx={prov.mapCoords.x}
                          cy={prov.mapCoords.y}
                          r={prov.unlocked ? 5.8 : 4.6}
                          fill="none"
                          stroke={prov.accentColor}
                          strokeWidth="1.2"
                        />
                      )}
                      <circle
                        cx={prov.mapCoords.x}
                        cy={prov.mapCoords.y}
                        r={prov.unlocked ? 3.2 : 2.4}
                        fill={prov.unlocked ? prov.accentColor : '#94a3b8'}
                        stroke="#09111f"
                        strokeWidth="0.8"
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Province Info & Compact Pills */}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {YEMEN_PROVINCES.map((prov) => {
                  const active = selectedProvince.id === prov.id;
                  return (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => handleSelectProvince(prov)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? prov.unlocked
                            ? 'bg-amber-500 text-[#0e1016]'
                            : 'bg-white/22 text-[#f5efe6]'
                          : 'bg-white/8 text-[#cfc6b8] hover:bg-white/14'
                      }`}
                    >
                      {prov.unlocked ? (
                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                      ) : (
                        <Lock className="h-2.5 w-2.5 shrink-0 opacity-70" />
                      )}
                      <span>{prov.name[language].replace(' 2076', '')}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-[#fff9ee] truncate">
                  {selectedProvince.name[language]}
                </h2>
                <span className="text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                  {selectedProvince.unlocked ? t.playable : t.comingSoon}
                </span>
              </div>

              {selectedProvince.unlocked ? (
                <div className="space-y-1.5">
                  {/* Circuit & Game Mode Selector Pills */}
                  <div className="flex flex-wrap items-center gap-1">
                    {PLAYABLE_CIRCUITS.map((circuit) => {
                      const active = save.selectedCircuitId === circuit.id;
                      return (
                        <button
                          key={circuit.id}
                          type="button"
                          onClick={() => {
                            onUiClick();
                            onSelectCircuit(circuit.id);
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-cyan-400 text-[#09111f]'
                              : 'bg-white/8 text-[#d6ccb9] hover:bg-white/14'
                          }`}
                        >
                          {circuit.id === 'nuqum-2076' ? (
                            <Mountain className="h-2.5 w-2.5 shrink-0" />
                          ) : (
                            <MapPin className="h-2.5 w-2.5 shrink-0" />
                          )}
                          <span>{circuit.name[language]}</span>
                        </button>
                      );
                    })}
                    <span className="mx-0.5 text-white/25" aria-hidden="true">|</span>
                    {GAME_MODES.map((m) => {
                      const active = save.gameMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            onUiClick();
                            onSelectGameMode(m.id);
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-400/60'
                              : 'bg-white/6 text-[#bdb4a4] hover:bg-white/12'
                          }`}
                        >
                          {m.id === 'race' && <Flag className="h-2.5 w-2.5 shrink-0" />}
                          {m.id === 'free_roam' && <Compass className="h-2.5 w-2.5 shrink-0" />}
                          {m.id === 'ghost' && <Ghost className="h-2.5 w-2.5 shrink-0" />}
                          <span>{language === 'ar' ? m.labelAr : m.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] sm:text-[11px] text-[#c9bfa9]">
                    <span>
                      {t.bestTime}:{' '}
                      <strong className="font-numeral text-[#f5efe6]">
                        {save.bestTimeSeconds !== null
                          ? formatRaceTime(save.bestTimeSeconds)
                          : t.noRecord}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.landmarks}:{' '}
                      <strong className="font-numeral text-amber-300">
                        {save.discoveredLandmarks.length}/{SANAA_2076.landmarks.length}
                      </strong>
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[#b8afa0] truncate">
                  {selectedProvince.tagline[language]}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Primary CTA + Compact Studio Vehicle Selector + Flat Desktop Hint */}
        <div className="pointer-events-auto flex flex-col items-stretch gap-1.5 sm:items-end shrink-0">
          <button
            type="button"
            onClick={() => {
              onUiClick();
              onOpenGarage();
            }}
            className="flex items-center gap-2.5 rounded-xl bg-[#0c0f16]/82 border border-amber-400/30 p-1.5 pe-3 text-start shadow-lg transition-colors hover:border-amber-400/70 hover:bg-[#141925]/90"
          >
            <img
              src={activeVehicle.previewImage}
              alt={activeVehicle.name[language]}
              className="h-9 w-16 sm:h-10 sm:w-[72px] rounded-lg object-cover shrink-0 bg-black"
              draggable={false}
            />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1 text-[10px] font-bold text-amber-300">
                <CarFront className="h-3 w-3 shrink-0" />
                <span>{language === 'ar' ? 'المرآب' : 'Garage'}</span>
              </div>
              <div className="text-xs font-extrabold text-[#fff9ee] truncate max-w-[140px]">
                {activeVehicle.name[language]}
              </div>
            </div>
          </button>

          {updateAvailable && (
            <button
              type="button"
              onClick={() => {
                onUiClick();
                onOpenUpdater();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-bold text-cyan-200 ring-1 ring-cyan-400/40 hover:bg-cyan-500/30"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? 'تحديث جديد متوفر' : 'New Update Available'}</span>
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={() => {
              onUiClick();
              if (!selectedProvince.unlocked) {
                setSelectedProvince(YEMEN_PROVINCES[0]);
                return;
              }
              onStart();
            }}
            className={`inline-flex h-12 sm:h-14 items-center justify-center gap-2 rounded-xl px-7 text-base sm:text-lg font-extrabold transition-colors whitespace-nowrap ${
              selectedProvince.unlocked
                ? 'bg-amber-500 text-[#0e1016] shadow-[0_8px_24px_rgba(245,158,11,0.38)] hover:bg-amber-400 active:bg-amber-600'
                : 'bg-white/12 text-[#e5dccd] ring-1 ring-amber-400/40 hover:bg-white/18'
            }`}
          >
            {selectedProvince.unlocked ? (
              <>
                <Play className="h-5 w-5 fill-current" />
                <span>{t.playNow}</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4 text-amber-300" />
                <span>{language === 'ar' ? 'قريباً · العودة لصنعاء' : 'Coming Soon · Drive Sanaa'}</span>
              </>
            )}
          </button>
          <p className="hidden text-center text-[11px] text-[#d6ccb9] hud-text-shadow lg:block lg:text-end whitespace-nowrap">
            {t.desktopHint}
          </p>
        </div>
      </div>

      {showIosGuide && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="game-surface-strong max-w-sm rounded-2xl p-6 text-center">
            <h3 className="text-lg font-bold text-cyan-300">{t.installIosTitle}</h3>
            <p className="mt-2 text-sm text-[#e5dccd]">{t.installIosDesc}</p>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-4 w-full rounded-lg bg-amber-500 py-2.5 text-sm font-bold text-[#0e1016]"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
