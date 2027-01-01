import React from 'react';
import { Check, Gauge, Palette, Shield, Sparkles, X, Zap } from 'lucide-react';
import { VEHICLES } from '../data/cities/sanaa2076';
import { useI18n } from '../i18n/I18nContext';
import { VehicleCustomization, VehicleSpec } from '../types/game';

interface GarageModalProps {
  open: boolean;
  selectedVehicleId: string;
  customization: VehicleCustomization;
  onSelect: (vehicle: VehicleSpec) => void;
  onCustomizationChange: (custom: VehicleCustomization) => void;
  onClose: () => void;
  onUiClick: () => void;
}

const PAINT_SWATCHES: { id: string; color: string | null; labelAr: string; labelEn: string }[] = [
  { id: 'default', color: null, labelAr: 'الافتراضي', labelEn: 'Default' },
  { id: 'gold', color: '#d97706', labelAr: 'ذهبي سبأ', labelEn: 'Sheba Gold' },
  { id: 'emerald', color: '#059669', labelAr: 'زمرد سقطرى', labelEn: 'Socotra Emerald' },
  { id: 'crimson', color: '#dc2626', labelAr: 'قرمزي حضرمي', labelEn: 'Hadrami Red' },
  { id: 'cobalt', color: '#0284c7', labelAr: 'أزرق عدن', labelEn: 'Aden Cobalt' },
  { id: 'obsidian', color: '#1e293b', labelAr: 'بازلت داكن', labelEn: 'Obsidian' },
  { id: 'pearl', color: '#e2e8f0', labelAr: 'لؤلؤي صنعاني', labelEn: 'Pearl White' },
];

const UNDERGLOW_SWATCHES: { id: string; color: string; labelAr: string; labelEn: string }[] = [
  { id: 'none', color: 'none', labelAr: 'إيقاف', labelEn: 'Off' },
  { id: 'cyan', color: '#06b6d4', labelAr: 'سماوي', labelEn: 'Cyan' },
  { id: 'amber', color: '#fbbf24', labelAr: 'ذهبي', labelEn: 'Gold' },
  { id: 'emerald', color: '#10b981', labelAr: 'أخضر', labelEn: 'Emerald' },
  { id: 'crimson', color: '#ef4444', labelAr: 'أحمر', labelEn: 'Crimson' },
];

const RIM_SWATCHES: { id: string; color: string; labelAr: string; labelEn: string }[] = [
  { id: 'chrome', color: '#e2e8f0', labelAr: 'كروم', labelEn: 'Chrome' },
  { id: 'obsidian', color: '#1e293b', labelAr: 'أسود', labelEn: 'Obsidian' },
  { id: 'gold', color: '#d97706', labelAr: 'ذهبي', labelEn: 'Gold' },
  { id: 'cyan', color: '#06b6d4', labelAr: 'نيون', labelEn: 'Cyber' },
];

const StatBar: React.FC<{ label: string; value: number; max: number; colorClass: string; icon: React.ReactNode }> = ({
  label,
  value,
  max,
  colorClass,
  icon,
}) => {
  const pct = Math.min(100, Math.max(8, Math.round((value / max) * 100)));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#d6ccb9]">
        <span className="inline-flex items-center gap-1">
          {icon}
          <span>{label}</span>
        </span>
        <span className="font-numeral text-[#fff9ee]">{pct}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export const GarageModal: React.FC<GarageModalProps> = ({
  open,
  selectedVehicleId,
  customization,
  onSelect,
  onCustomizationChange,
  onClose,
  onUiClick,
}) => {
  const { language, t } = useI18n();
  if (!open) return null;

  const active = VEHICLES.find((v) => v.id === selectedVehicleId) ?? VEHICLES[0];
  const isAr = language === 'ar';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.garage}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2.5 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onUiClick();
          onClose();
        }
      }}
    >
      <div className="game-surface-strong relative max-h-[94dvh] w-full max-w-3xl overflow-y-auto rounded-2xl p-4 sm:p-6 text-[#f5efe6]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#fff9ee]">{t.garage}</h2>
            <p className="text-[11px] sm:text-xs text-amber-300">{t.garageSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              onUiClick();
              onClose();
            }}
            aria-label={t.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/8 text-[#e5dccd] hover:bg-white/16"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Hero studio preview card */}
        <div className="mt-4 grid gap-4 md:grid-cols-[1.35fr_1fr] items-center">
          <div className="relative overflow-hidden rounded-xl border border-amber-400/25 bg-[#0b0e16]">
            <img
              src={active.previewImage}
              alt={active.name[language]}
              className="aspect-video w-full object-cover"
              draggable={false}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[#0b0e16]/90 via-[#0b0e16]/35 to-transparent p-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  {active.drivetrain[language]}
                </div>
                <div className="text-base sm:text-lg font-black text-[#fff9ee]">
                  {active.name[language]}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/55 px-2.5 py-1 text-end">
                <div className="font-numeral text-sm font-black leading-none text-amber-300">
                  {Math.round(active.maxSpeedMs * 3.6)}
                </div>
                <div className="text-[9px] text-[#c9bfa9]">{t.speedUnit}</div>
              </div>
            </div>
          </div>

          {/* Specs panel */}
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-[#cfc6b8]">{active.tagline[language]}</p>

            <div className="space-y-2.5 rounded-xl border border-white/8 bg-white/5 p-3.5">
              <StatBar
                label={t.topSpeed}
                value={active.maxSpeedMs}
                max={58}
                colorClass="bg-amber-400"
                icon={<Gauge className="h-3.5 w-3.5 text-amber-400" />}
              />
              <StatBar
                label={t.statAccel}
                value={active.accelerationMs2}
                max={36}
                colorClass="bg-cyan-400"
                icon={<Zap className="h-3.5 w-3.5 text-cyan-400" />}
              />
              <StatBar
                label={t.statGrip}
                value={active.gripCoeff}
                max={1.05}
                colorClass="bg-emerald-400"
                icon={<Shield className="h-3.5 w-3.5 text-emerald-400" />}
              />
              <StatBar
                label={t.nitro}
                value={active.orbNitroGain}
                max={36}
                colorClass="bg-sky-400"
                icon={<Sparkles className="h-3.5 w-3.5 text-sky-400" />}
              />
            </div>

            <div className="flex items-center justify-between px-1 text-[11px] text-[#c9bfa9]">
              <span>
                {active.gearCount <= 1
                  ? isAr
                    ? 'ناقل كهربائي مباشر (EV)'
                    : 'Single-Speed EV Drive'
                  : isAr
                    ? `ناقل أوتوماتيكي ${active.gearCount} سرعات`
                    : `${active.gearCount}-Speed Auto DCT`}
              </span>
              <span className="font-numeral text-amber-300">
                Nitro {Math.round(active.nitroMaxSpeedMs * 3.6)} {t.speedUnit}
              </span>
            </div>
          </div>
        </div>

        {/* Vehicle selector thumbnails */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {VEHICLES.map((v) => {
            const selected = v.id === active.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  onUiClick();
                  onSelect(v);
                }}
                className={`group relative overflow-hidden rounded-xl border text-start transition-all ${
                  selected
                    ? 'border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50'
                    : 'border-white/12 bg-white/5 hover:border-white/30'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[#0b0e16]">
                  <img
                    src={v.previewImage}
                    alt={v.name[language]}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    draggable={false}
                  />
                  {selected && (
                    <span className="absolute top-1.5 end-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[#0e1016] shadow">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="p-2">
                  <div className="truncate text-[11px] sm:text-xs font-bold text-[#fff9ee]">
                    {v.name[language]}
                  </div>
                  <div className="truncate text-[9px] sm:text-[10px] text-[#b8afa0]">
                    {v.drivetrain[language]}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Garage Customization: Paint, Underglow Neon & Rims */}
        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <Palette className="h-3.5 w-3.5" />
            <span>{isAr ? 'تخصيص المظهر (يُحفظ تلقائياً)' : 'Customize Look (Auto-Saved)'}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {/* Paint */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-[#c9bfa9]">
                {isAr ? 'الطلاء الخارجي' : 'Exterior Paint'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PAINT_SWATCHES.map((sw) => {
                  const isSelected = customization.paintColor === sw.color;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      title={isAr ? sw.labelAr : sw.labelEn}
                      onClick={() => {
                        onUiClick();
                        onCustomizationChange({ ...customization, paintColor: sw.color });
                      }}
                      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-transform ${
                        isSelected ? 'scale-110 border-amber-400 ring-2 ring-amber-400/40' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{
                        background:
                          sw.color ??
                          `linear-gradient(135deg, ${active.bodyColor} 50%, ${active.accentColor} 50%)`,
                      }}
                    >
                      {isSelected && <Check className="h-3 w-3 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Underglow Neon */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-[#c9bfa9]">
                {isAr ? 'إضاءة النيون السفلية' : 'Underglow Neon'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {UNDERGLOW_SWATCHES.map((sw) => {
                  const isSelected = customization.underglowColor === sw.color;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      title={isAr ? sw.labelAr : sw.labelEn}
                      onClick={() => {
                        onUiClick();
                        onCustomizationChange({ ...customization, underglowColor: sw.color });
                      }}
                      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-[9px] font-bold transition-transform ${
                        isSelected ? 'scale-110 border-amber-400 ring-2 ring-amber-400/40' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{
                        backgroundColor: sw.color === 'none' ? '#1f2937' : sw.color,
                      }}
                    >
                      {sw.color === 'none' ? (
                        <X className="h-3 w-3 text-[#cbd5e1]" />
                      ) : isSelected ? (
                        <Check className="h-3 w-3 text-[#0e1016]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rim Finish */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-[#c9bfa9]">
                {isAr ? 'لون الجنوط' : 'Rim Finish'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {RIM_SWATCHES.map((sw) => {
                  const isSelected = customization.rimColor === sw.color;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      title={isAr ? sw.labelAr : sw.labelEn}
                      onClick={() => {
                        onUiClick();
                        onCustomizationChange({ ...customization, rimColor: sw.color });
                      }}
                      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-transform ${
                        isSelected ? 'scale-110 border-amber-400 ring-2 ring-amber-400/40' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.color }}
                    >
                      {isSelected && <Check className="h-3 w-3 text-white drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onUiClick();
            onClose();
          }}
          className="mt-4 w-full rounded-xl bg-amber-500 py-3 text-sm font-extrabold text-[#0e1016] transition-colors hover:bg-amber-400"
        >
          {t.confirmVehicle}
        </button>
      </div>
    </div>
  );
};
