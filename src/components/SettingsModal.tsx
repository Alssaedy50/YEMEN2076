import React, { useState } from 'react';
import {
  ArrowLeftRight,
  CloudRain,
  Compass,
  Download,
  Gauge,
  Globe,
  Moon,
  Music,
  RotateCcw,
  Smartphone,
  Sparkles,
  Sun,
  Sunset,
  Volume2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { AtmosphereMode, ControlMode, GraphicsQuality } from '../types/game';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { APP_VERSION } from '../config/version';
import { isNativeAndroid } from '../utils/appUpdater';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  quality: GraphicsQuality;
  onQualityChange: (q: GraphicsQuality) => void;
  atmosphereMode: AtmosphereMode;
  onAtmosphereChange: (mode: AtmosphereMode) => void;
  musicMuted: boolean;
  sfxMuted: boolean;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  controlMode: ControlMode;
  onControlModeChange: (mode: ControlMode) => void;
  autoAccelerate: boolean;
  onToggleAutoAccelerate: () => void;
  onResetSave: () => void;
  onOpenUpdater: () => void;
  latestAvailableVersion?: string | null;
  onUiClick: () => void;
}

const ToggleSwitch: React.FC<{ checked: boolean; onLabel: string; offLabel: string }> = ({
  checked,
  onLabel,
  offLabel,
}) => (
  <span className="inline-flex items-center gap-2 shrink-0">
    <span className="text-xs font-semibold text-[#d9d0c0]">{checked ? onLabel : offLabel}</span>
    <span
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
        checked ? 'bg-cyan-500' : 'bg-white/15'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'ltr:translate-x-6 rtl:-translate-x-6' : 'ltr:translate-x-1 rtl:-translate-x-1'
        }`}
      />
    </span>
  </span>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  quality,
  onQualityChange,
  atmosphereMode,
  onAtmosphereChange,
  musicMuted,
  sfxMuted,
  onToggleMusic,
  onToggleSfx,
  controlMode,
  onControlModeChange,
  autoAccelerate,
  onToggleAutoAccelerate,
  onResetSave,
  onOpenUpdater,
  latestAvailableVersion,
  onUiClick,
}) => {
  const { t, language, setLanguage } = useI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const nativeAndroid = isNativeAndroid();
  const [gyroNotice, setGyroNotice] = useState<string | null>(null);

  if (!open) return null;

  const handleGyroSelect = async () => {
    onUiClick();
    setGyroNotice(null);
    const devOri =
      typeof DeviceOrientationEvent !== 'undefined'
        ? (DeviceOrientationEvent as unknown as {
            requestPermission?: () => Promise<'granted' | 'denied'>;
          })
        : null;
    if (devOri && typeof devOri.requestPermission === 'function') {
      try {
        const perm = await devOri.requestPermission();
        if (perm !== 'granted') {
          setGyroNotice(t.gyroPermissionDenied);
          onControlModeChange('arrows');
          return;
        }
      } catch {
        setGyroNotice(t.gyroPermissionDenied);
        onControlModeChange('arrows');
        return;
      }
    }
    onControlModeChange('gyro');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.settings}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onUiClick();
          setConfirmReset(false);
          onClose();
        }
      }}
    >
      <div className="game-surface-strong relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl p-5 text-[#f5efe6]">
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
          <h2 className="text-xl font-bold">{t.settings}</h2>
          <button
            type="button"
            onClick={() => {
              onUiClick();
              setConfirmReset(false);
              onClose();
            }}
            aria-label={t.close}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/8 text-[#e5dccd] transition-colors hover:bg-white/16"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Language */}
          <div>
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[#c9bfa9]">
              <Globe className="h-4 w-4 text-amber-400" />
              <span>{t.language}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-white/5 p-1">
              <button
                type="button"
                onClick={() => {
                  onUiClick();
                  setLanguage('ar');
                }}
                className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  language === 'ar' ? 'bg-amber-500 text-[#0e1016]' : 'text-[#d9d0c0] hover:bg-white/8'
                }`}
              >
                {t.arabic}
              </button>
              <button
                type="button"
                onClick={() => {
                  onUiClick();
                  setLanguage('en');
                }}
                className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  language === 'en' ? 'bg-amber-500 text-[#0e1016]' : 'text-[#d9d0c0] hover:bg-white/8'
                }`}
              >
                {t.english}
              </button>
            </div>
          </div>

          {/* 3 Steering Modes */}
          <div>
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-[#c9bfa9]">
              <Smartphone className="h-4 w-4 text-amber-400" />
              <span>{t.controls}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-white/5 p-1">
              <button
                type="button"
                onClick={() => {
                  onUiClick();
                  setGyroNotice(null);
                  onControlModeChange('arrows');
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-md px-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  controlMode === 'arrows'
                    ? 'bg-amber-500 text-[#0e1016]'
                    : 'text-[#d9d0c0] hover:bg-white/8'
                }`}
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span>{t.modeArrows}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onUiClick();
                  setGyroNotice(null);
                  onControlModeChange('wheel');
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-md px-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  controlMode === 'wheel'
                    ? 'bg-amber-500 text-[#0e1016]'
                    : 'text-[#d9d0c0] hover:bg-white/8'
                }`}
              >
                <Compass className="h-4 w-4" />
                <span>{t.modeWheel}</span>
              </button>
              <button
                type="button"
                onClick={handleGyroSelect}
                className={`flex flex-col items-center justify-center gap-1 rounded-md px-2 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  controlMode === 'gyro'
                    ? 'bg-amber-500 text-[#0e1016]'
                    : 'text-[#d9d0c0] hover:bg-white/8'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>{t.modeGyro}</span>
              </button>
            </div>
            {controlMode === 'gyro' && (
              <p className="mt-1.5 text-xs text-cyan-300 leading-relaxed">{t.gyroNote}</p>
            )}
            {gyroNotice && <p className="mt-1.5 text-xs text-amber-300">{gyroNotice}</p>}
          </div>

          {/* Auto-Accelerate Toggle Switch */}
          <button
            type="button"
            onClick={() => {
              onUiClick();
              onToggleAutoAccelerate();
            }}
            className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/5 px-3.5 py-2.5 text-start transition-colors hover:bg-white/10"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#f5efe6]">
                <Gauge className="h-4 w-4 text-amber-400 shrink-0" />
                <span>{t.autoAccelerate}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#b8afa0]">{t.autoAccelerateNote}</div>
            </div>
            <ToggleSwitch checked={autoAccelerate} onLabel={t.on} offLabel={t.off} />
          </button>

          {/* Atmosphere & Weather Selector */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-[#c9bfa9]">{t.atmosphere}</div>
            <div className="grid grid-cols-5 gap-1 rounded-lg bg-white/5 p-1">
              {(
                [
                  { id: 'auto', label: t.atmoAuto, Icon: Sparkles },
                  { id: 'sunset', label: t.atmoSunset, Icon: Sunset },
                  { id: 'rain', label: t.atmoRain, Icon: CloudRain },
                  { id: 'night', label: t.atmoNight, Icon: Moon },
                  { id: 'day', label: t.atmoDay, Icon: Sun },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onUiClick();
                    onAtmosphereChange(id);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    atmosphereMode === id
                      ? 'bg-cyan-500 text-[#0e1016]'
                      : 'text-[#d9d0c0] hover:bg-white/8'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Graphics Quality */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-[#c9bfa9]">{t.graphicsQuality}</div>
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-white/5 p-1">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    onUiClick();
                    onQualityChange(q);
                  }}
                  className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                    quality === q ? 'bg-amber-500 text-[#0e1016]' : 'text-[#d9d0c0] hover:bg-white/8'
                  }`}
                >
                  {q === 'low' ? t.qualityLow : q === 'medium' ? t.qualityMedium : t.qualityHigh}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Toggle Switches — clean short labels with zero truncation */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#c9bfa9]">{t.audio}</div>
            <button
              type="button"
              onClick={() => {
                onUiClick();
                onToggleMusic();
              }}
              className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/5 px-3.5 py-2.5 text-sm font-semibold text-[#f5efe6] transition-colors hover:bg-white/10"
            >
              <span className="flex items-center gap-2 whitespace-nowrap">
                <Music className="h-4 w-4 text-cyan-400 shrink-0" />
                <span>{t.music}</span>
              </span>
              <ToggleSwitch checked={!musicMuted} onLabel={t.on} offLabel={t.off} />
            </button>

            <button
              type="button"
              onClick={() => {
                onUiClick();
                onToggleSfx();
              }}
              className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/5 px-3.5 py-2.5 text-sm font-semibold text-[#f5efe6] transition-colors hover:bg-white/10"
            >
              <span className="flex items-center gap-2 whitespace-nowrap">
                <Volume2 className="h-4 w-4 text-cyan-400 shrink-0" />
                <span>{t.sfx}</span>
              </span>
              <ToggleSwitch checked={!sfxMuted} onLabel={t.on} offLabel={t.off} />
            </button>
          </div>

          {/* PWA Install & Reset Save */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                onUiClick();
                onOpenUpdater();
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold ring-1 transition-colors whitespace-nowrap ${
                latestAvailableVersion
                  ? 'bg-cyan-500/20 text-cyan-100 ring-cyan-400/50 hover:bg-cyan-500/30'
                  : 'bg-amber-500/20 text-amber-200 ring-amber-400/35 hover:bg-amber-500/30'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? `التحديثات · v${APP_VERSION}` : `Updates · v${APP_VERSION}`}</span>
              {latestAvailableVersion && (
                <span className="font-numeral rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-[#0a0f1c]">
                  {language === 'ar' ? `يتوفر v${latestAvailableVersion}` : `v${latestAvailableVersion} New`}
                </span>
              )}
            </button>
            {!nativeAndroid && !isInstalled && (isInstallable || isIOS) ? (
              <button
                type="button"
                onClick={() => {
                  onUiClick();
                  if (isInstallable) {
                    void install();
                  } else {
                    setShowIosGuide(true);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.installApp}</span>
              </button>
            ) : (
              <span className="text-xs text-[#9ca3af]">
                {t.offlineReady}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                onUiClick();
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                setConfirmReset(false);
                onResetSave();
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                confirmReset
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'text-[#c9bfa9] hover:bg-white/8 hover:text-amber-300'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                {confirmReset
                  ? language === 'ar'
                    ? 'تأكيد المسح؟'
                    : 'Confirm Reset?'
                  : t.resetSave}
              </span>
            </button>
          </div>
        </div>

        {showIosGuide && (
          <div className="mt-4 rounded-xl bg-black/65 p-4 text-xs text-[#e5dccd] border border-cyan-500/30">
            <div className="font-bold text-cyan-300">{t.installIosTitle}</div>
            <p className="mt-1 leading-relaxed">{t.installIosDesc}</p>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-3 rounded-md bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20"
            >
              {t.close}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
