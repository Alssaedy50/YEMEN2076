import React, { useState } from 'react';
import { Award, Check, Copy, Home, Play, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { RunSummary } from '../types/game';
import { formatRaceTime } from '../engine/gameRules';

interface ResultCardProps {
  summary: RunSummary;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const ResultCard: React.FC<ResultCardProps> = ({
  summary,
  onPlayAgain,
  onMainMenu,
}) => {
  const { t, language } = useI18n();
  const [copied, setCopied] = useState(false);

  const handleCopyShare = async () => {
    const formatted = formatRaceTime(summary.completionTimeSeconds);
    const shareText =
      language === 'ar'
        ? `اليمن 2076: آفاق المستقبل ✦ أكملت ممر صنعاء (حزيز ← باب اليمن) بزمن ${formatted} | أعلى سرعة ${summary.topSpeedKmh} كم/س | المعالم ${summary.discoveredLandmarks.length}/${summary.totalLandmarks} | التصنيف ${summary.rank}`
        : `Yemen 2076: Future Horizons ✦ Finished Sanaa Corridor (Hizyaz → Bab Al-Yemen) in ${formatted} | Top Speed ${summary.topSpeedKmh} KM/H | Landmarks ${summary.discoveredLandmarks.length}/${summary.totalLandmarks} | Rank ${summary.rank}`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.finishTitle}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/68 p-4"
    >
      <div className="game-surface-strong relative w-full max-w-lg overflow-hidden rounded-2xl">
        {/* Top branded Qamariyah header strip */}
        <div className="bg-gradient-to-b from-amber-500/20 to-transparent px-6 pt-6 pb-5 text-center border-b border-amber-500/25">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-amber-300">
            <Award className="h-4 w-4" />
            <span>{t.appName}</span>
            <span aria-hidden="true">·</span>
            <span>{t.appSubtitle}</span>
          </div>
          <h2 className="mt-2 text-2xl font-bold text-[#f5efe6] sm:text-3xl">
            {t.finishTitle}
          </h2>
          <p className="mt-1 text-xs text-[#c9bfa9]">{t.finishSubtitle}</p>

          {/* Rank Crest */}
          <div className="mt-4 inline-flex items-center gap-3 rounded-xl bg-black/45 px-5 py-2.5 border border-amber-400/40">
            <span className="font-numeral text-4xl font-black text-amber-400 leading-none">
              {summary.rank}
            </span>
            <div className="text-start">
              <div className="text-xs text-[#c9bfa9]">{t.rank}</div>
              <div className="text-sm font-bold text-[#f5efe6]">
                {t.rankLabels[summary.rank]}
              </div>
            </div>
            {summary.isNewRecord && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                {t.newRecord}
              </span>
            )}
          </div>
        </div>

        {/* Metrics grid (clean tabular numerals, zero nested boxes clutter) */}
        <div className="grid grid-cols-3 gap-x-3 gap-y-4 px-5 py-5 sm:grid-cols-6 border-b border-white/10">
          <div className="text-center">
            <div className="text-[11px] text-[#b8afa0]">{t.completionTime}</div>
            <div className="font-numeral mt-1 text-lg font-bold text-[#f5efe6]">
              {formatRaceTime(summary.completionTimeSeconds)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[11px] text-[#b8afa0]">{t.topSpeed}</div>
            <div className="font-numeral mt-1 text-lg font-bold text-cyan-300">
              {summary.topSpeedKmh}
              <span className="ms-0.5 text-[10px] font-normal text-[#b8afa0]">{t.speedUnit}</span>
            </div>
          </div>
          <div className="text-center">
            <div className="text-[11px] text-[#b8afa0]">{t.landmarks}</div>
            <div className="font-numeral mt-1 text-lg font-bold text-amber-300">
              {summary.discoveredLandmarks.length}/{summary.totalLandmarks}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[11px] text-[#b8afa0]">{t.orbsCollected}</div>
            <div className="font-numeral mt-1 text-lg font-bold text-emerald-300">
              {summary.orbsCollected}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[11px] text-[#b8afa0]">{t.nearMisses}</div>
            <div className="font-numeral mt-1 text-lg font-bold text-sky-300">
              {summary.nearMissCount}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[11px] text-[#b8afa0]">{t.collisions}</div>
            <div
              className={`font-numeral mt-1 text-lg font-bold ${
                summary.collisions === 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {summary.collisions}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="px-6 py-5 space-y-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-base font-bold text-[#0e1016] transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Play className="h-5 w-5" />
            <span>{t.playAgain}</span>
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleCopyShare}
              className="flex items-center justify-center gap-2 rounded-xl bg-cyan-500/20 px-4 py-2.5 text-sm font-semibold text-cyan-200 ring-1 ring-cyan-400/40 transition-colors hover:bg-cyan-500/30 whitespace-nowrap"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? t.copiedToast : t.shareResult}</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="flex items-center justify-center gap-2 rounded-xl bg-white/8 px-4 py-2.5 text-sm font-semibold text-[#f5efe6] transition-colors hover:bg-white/14 whitespace-nowrap"
            >
              <Home className="h-4 w-4" />
              <span>{t.mainMenu}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
