import React from 'react';
import { Home, Play, RotateCcw, Settings } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface PauseModalProps {
  open: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}) => {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.pausedTitle}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4"
    >
      <div className="game-surface-strong w-full max-w-sm rounded-2xl p-7 text-center">
        <h2 className="text-2xl font-bold text-[#f5efe6]">{t.pausedTitle}</h2>
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-base font-bold text-[#0e1016] transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Play className="h-5 w-5" />
            <span>{t.resume}</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold text-[#f5efe6] transition-colors hover:bg-white/16"
          >
            <RotateCcw className="h-4 w-4" />
            <span>{t.restart}</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/8 px-5 py-3 text-sm font-semibold text-[#e5dccd] transition-colors hover:bg-white/14"
          >
            <Settings className="h-4 w-4" />
            <span>{t.settings}</span>
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/5 px-5 py-3 text-sm font-semibold text-[#c9bfa9] transition-colors hover:bg-white/10 hover:text-[#f5efe6]"
          >
            <Home className="h-4 w-4" />
            <span>{t.mainMenu}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
