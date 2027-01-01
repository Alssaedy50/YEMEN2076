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

function fallbackCopyText(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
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

    let succeeded = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        succeeded = true;
      } else {
        succeeded = fallbackCopyText(shareText);
      }
    } catch {
      succeeded = fallbackCopyText(shareText);
    }

    if (succeeded) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.finishTitle}
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/72 p-2 sm:p-4"
    >
      <div className="game-surface-strong relative my-auto w-full max-w-lg max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl [@media(max-height:500px)]:grid [@media(max-height:500px)]:max-w-2xl [@media(max-height:500px)]:grid-cols-[0.95fr_1.15fr] [@media(max-height:500px)]:items-stretch">
        {/* Top / Side branded Qamariyah header strip */}
        <div className="flex flex-col items-center justify-center border-b border-amber-500/25 bg-gradient-to-b from-amber-500/20 to-transparent px-5 pt-5 pb-4 text-center [@media(max-height:500px)]:border-b-0 [@media(max-height:500px)]:border-e [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:py-3.5">
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-amber-300">
            <Award className="h-3.5 w-3.5 shrink-0" />
            <span>{t.appName}</span>
            <span aria-hidden="true">·</span>
            <span>{t.appSubtitle}</span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold text-[#f5efe6] sm:text-2xl [@media(max-height:500px)]:text-lg">
            {t.finishTitle}
          </h2>
          <p className="mt-0.5 text-[11px] text-[#c9bfa9]">{t.finishSubtitle}</p>

          {/* Rank Crest */}
          <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-2.5 rounded-xl border border-amber-400/40 bg-black/45 px-4 py-2 [@media(max-height:500px)]:mt-2.5 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:py-1.5">
            <span className="font-numeral text-3xl font-black leading-none text-amber-400 sm:text-4xl [@media(max-height:500px)]:text-3xl">
              {summary.rank}
            </span>
            <div className="text-start">
              <div className="text-[11px] text-[#c9bfa9]">{t.rank}</div>
              <div className="text-sm font-bold text-[#f5efe6]">
                {t.rankLabels[summary.rank]}
              </div>
            </div>
            {summary.isNewRecord && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 whitespace-nowrap">
                <Sparkles className="h-3 w-3 shrink-0" />
                {t.newRecord}
              </span>
            )}
          </div>
        </div>

        {/* Right / Bottom column: 3x2 Metrics grid + Actions */}
        <div className="flex flex-col justify-between">
          {/* Metrics grid: always 3x2 so wide numerals never collide */}
          <div className="grid grid-cols-3 gap-x-2.5 gap-y-3 border-b border-white/10 px-4 py-4 [@media(max-height:500px)]:gap-y-2 [@media(max-height:500px)]:px-3.5 [@media(max-height:500px)]:py-3">
            <div className="flex min-w-0 flex-col items-center justify-between text-center">
              <div className="flex min-h-[1.75rem] items-center justify-center text-[11px] leading-tight text-[#b8afa0]">
                {t.completionTime}
              </div>
              <div
                dir="ltr"
                className="font-numeral mt-1 whitespace-nowrap text-base font-bold tabular-nums text-[#f5efe6] sm:text-lg [@media(max-height:500px)]:text-sm"
              >
                {formatRaceTime(summary.completionTimeSeconds)}
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center justify-between text-center">
              <div className="flex min-h-[1.75rem] items-center justify-center text-[11px] leading-tight text-[#b8afa0]">
                {t.topSpeed}
              </div>
              <div className="mt-1 flex items-baseline justify-center gap-0.5 whitespace-nowrap">
                <span
                  dir="ltr"
                  className="font-numeral text-base font-bold tabular-nums text-cyan-300 sm:text-lg [@media(max-height:500px)]:text-sm"
                >
                  {summary.topSpeedKmh}
                </span>
                <span className="text-[10px] font-normal text-[#b8afa0] whitespace-nowrap">
                  {t.speedUnit}
                </span>
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center justify-between text-center">
              <div className="flex min-h-[1.75rem] items-center justify-center text-[11px] leading-tight text-[#b8afa0]">
                {t.landmarks}
              </div>
              <div
                dir="ltr"
                className="font-numeral mt-1 whitespace-nowrap text-base font-bold tabular-nums text-amber-300 sm:text-lg [@media(max-height:500px)]:text-sm"
              >
                {summary.discoveredLandmarks.length}/{summary.totalLandmarks}
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center justify-between text-center">
              <div className="flex min-h-[1.75rem] items-center justify-center text-[11px] leading-tight text-[#b8afa0]">
                {t.orbsCollected}
              </div>
              <div
                dir="ltr"
                className="font-numeral mt-1 whitespace-nowrap text-base font-bold tabular-nums text-emerald-300 sm:text-lg [@media(max-height:500px)]:text-sm"
              >
                {summary.orbsCollected}
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center justify-between text-center">
              <div className="flex min-h-[1.75rem] items-center justify-center text-[11px] leading-tight text-[#b8afa0]">
                {t.nearMisses}
              </div>
              <div
                dir="ltr"
                className="font-numeral mt-1 whitespace-nowrap text-base font-bold tabular-nums text-sky-300 sm:text-lg [@media(max-height:500px)]:text-sm"
              >
                {summary.nearMissCount}
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-center justify-between text-center">
              <div className="flex min-h-[1.75rem] items-center justify-center text-[11px] leading-tight text-[#b8afa0]">
                {t.collisions}
              </div>
              <div
                dir="ltr"
                className={`font-numeral mt-1 whitespace-nowrap text-base font-bold tabular-nums sm:text-lg [@media(max-height:500px)]:text-sm ${
                  summary.collisions === 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {summary.collisions}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-2.5 px-4 py-4 [@media(max-height:500px)]:space-y-2 [@media(max-height:500px)]:px-3.5 [@media(max-height:500px)]:py-3">
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-[#0e1016] transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-amber-300 sm:text-base [@media(max-height:500px)]:py-2"
            >
              <Play className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
              <span>{t.playAgain}</span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyShare}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500/20 px-3 py-2 text-xs font-semibold text-cyan-200 ring-1 ring-cyan-400/40 transition-colors hover:bg-cyan-500/30 whitespace-nowrap sm:text-sm [@media(max-height:500px)]:py-1.5"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300 sm:h-4 sm:w-4" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                )}
                <span>{copied ? t.copiedToast : t.shareResult}</span>
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-white/8 px-3 py-2 text-xs font-semibold text-[#f5efe6] transition-colors hover:bg-white/14 whitespace-nowrap sm:text-sm [@media(max-height:500px)]:py-1.5"
              >
                <Home className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span>{t.mainMenu}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
