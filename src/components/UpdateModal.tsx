import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { APP_VERSION } from '../config/version';
import { useI18n } from '../i18n/I18nContext';
import {
  fetchLatestGitHubRelease,
  formatBytes,
  getNativeUpdater,
  isNativeAndroid,
  ReleaseInfo,
  UpdaterProgressEvent,
} from '../utils/appUpdater';

interface UpdateModalProps {
  open: boolean;
  initialRelease?: ReleaseInfo | null;
  onClose: () => void;
  onReleaseFound?: (rel: ReleaseInfo) => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  initialRelease,
  onClose,
  onReleaseFound,
}) => {
  const { language } = useI18n();
  const isAr = language === 'ar';
  const nativeAndroid = isNativeAndroid();

  const [checking, setChecking] = useState(false);
  const [release, setRelease] = useState<ReleaseInfo | null>(initialRelease ?? null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progress, setProgress] = useState<UpdaterProgressEvent | null>(null);
  const [pendingBytes, setPendingBytes] = useState(0);
  const [hasExtractedApk, setHasExtractedApk] = useState(false);
  const [networkRestored, setNetworkRestored] = useState(false);

  const checkNow = useCallback(async () => {
    setChecking(true);
    setErrorMsg(null);
    try {
      const info = await fetchLatestGitHubRelease();
      setRelease(info);
      onReleaseFound?.(info);

      const plugin = getNativeUpdater();
      if (plugin && info.isNewer) {
        const st = await plugin.getPendingState({ version: info.version });
        setPendingBytes(st.downloadedBytes);
        setHasExtractedApk(st.hasExtractedApk);
      }
    } catch {
      setErrorMsg(
        isAr
          ? 'تعذر الاتصال بخادم GitHub. تحقق من الإنترنت وحاول مجدداً.'
          : 'Unable to reach GitHub. Check your internet connection and retry.',
      );
    } finally {
      setChecking(false);
    }
  }, [isAr, onReleaseFound]);

  useEffect(() => {
    if (!open) return;
    if (initialRelease) {
      setRelease(initialRelease);
    }
    // Always fetch fresh release data from GitHub when opening the updater
    void checkNow();
  }, [open, initialRelease, checkNow]);

  // Detect internet reconnection while paused so the user knows they can resume immediately
  useEffect(() => {
    if (!open) return;
    const onOnline = () => {
      if (progress?.phase === 'paused' || pendingBytes > 0) {
        setNetworkRestored(true);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [open, progress?.phase, pendingBytes]);

  useEffect(() => {
    const plugin = getNativeUpdater();
    if (!open || !plugin) return;
    let handle: { remove: () => Promise<void> } | null = null;
    void plugin.addListener('updateProgress', (ev) => {
      setProgress(ev);
      if (ev.phase === 'downloading') {
        setNetworkRestored(false);
        setPendingBytes(ev.downloadedBytes);
      }
      if (ev.phase === 'paused') {
        setPendingBytes(ev.downloadedBytes);
      }
      if (ev.phase === 'permission_required' || ev.phase === 'installing') {
        setHasExtractedApk(true);
      }
    }).then((h) => {
      handle = h;
    });
    return () => {
      if (handle) void handle.remove();
    };
  }, [open]);

  if (!open) return null;

  const handleStartOrResume = async () => {
    if (!release) return;
    const downloadUrl = release.zipUrl || release.apkUrl;
    if (!downloadUrl) return;

    const plugin = getNativeUpdater();
    if (!plugin || !nativeAndroid) {
      window.open(release.apkUrl || release.htmlUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    setErrorMsg(null);
    setNetworkRestored(false);
    if (hasExtractedApk) {
      await plugin.installExtracted({ version: release.version });
      return;
    }

    const totalSize = release.zipSizeBytes || release.apkSizeBytes || 0;
    setProgress({
      phase: 'downloading',
      downloadedBytes: pendingBytes,
      totalBytes: totalSize,
      percent:
        totalSize > 0
          ? Math.min(99, Math.round((pendingBytes / totalSize) * 100))
          : 0,
    });

    try {
      await plugin.downloadAndInstall({
        url: downloadUrl,
        version: release.version,
      });
    } catch {
      setErrorMsg(
        isAr
          ? 'تعذر بدء التحميل. تأكد من الاتصال واضغط «استئناف التحميل».'
          : 'Could not start download. Check your connection and tap Resume.',
      );
    }
  };

  const handlePause = async () => {
    const plugin = getNativeUpdater();
    if (plugin) {
      await plugin.pauseDownload();
    }
  };

  const handleRestartFromScratch = async () => {
    if (!release) return;
    const plugin = getNativeUpdater();
    if (plugin?.clearPending) {
      await plugin.clearPending({ version: release.version });
    }
    setPendingBytes(0);
    setHasExtractedApk(false);
    setProgress(null);
    setErrorMsg(null);
    setNetworkRestored(false);
  };

  const isDownloading = progress?.phase === 'downloading';
  const isExtracting = progress?.phase === 'extracting';
  const needsPerm = progress?.phase === 'permission_required';
  const isPaused = progress?.phase === 'paused';
  const hasNetworkDrop = isPaused && Boolean(progress?.error);
  const totalDisplay =
    (progress?.totalBytes && progress.totalBytes > 0
      ? progress.totalBytes
      : release?.zipSizeBytes || release?.apkSizeBytes || 0);
  const downloadedDisplay = progress?.downloadedBytes ?? pendingBytes;
  const computedPercent =
    totalDisplay > 0 ? Math.min(99, Math.round((downloadedDisplay / totalDisplay) * 100)) : 0;
  const percentDisplay =
    isExtracting || hasExtractedApk
      ? 100
      : progress && progress.percent > 0
        ? progress.percent
        : computedPercent;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="game-surface-strong w-full max-w-md rounded-2xl p-6 text-[#f5efe6] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-lg font-bold text-amber-300">
            {isAr ? 'تحديثات التطبيق' : 'App Updates'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#c9bfa9] hover:bg-white/10 hover:text-white"
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3 text-sm">
            <span className="text-[#c9bfa9]">{isAr ? 'الإصدار المثبّت حالياً' : 'Installed Version'}</span>
            <span className="font-numeral font-bold text-white">v{APP_VERSION}</span>
          </div>

          {checking && (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-cyan-300">
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>{isAr ? 'جاري فحص آخر إصدار من GitHub...' : 'Checking latest GitHub release...'}</span>
            </div>
          )}

          {errorMsg && !checking && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              {errorMsg}
            </div>
          )}

          {release && !checking && !release.isNewer && (
            <div className="flex flex-col items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-center">
              <CheckCircle2 className="h-7 w-7 text-emerald-400" />
              <div className="text-sm font-bold text-emerald-200">
                {isAr ? 'لديك أحدث إصدار متوفر' : 'You are on the latest version'}
              </div>
              <div className="text-xs text-[#c9bfa9]">
                {isAr ? `أحدث إصدار على GitHub: v${release.version}` : `Latest on GitHub: v${release.version}`}
              </div>
            </div>
          )}

          {release && !checking && release.isNewer && (
            <div className="space-y-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-cyan-300">
                  {isAr ? 'يتوفر إصدار جديد' : 'New Release Available'}
                </span>
                <span className="font-numeral rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
                  v{release.version}
                </span>
              </div>

              {totalDisplay > 0 && (
                <div className="text-xs text-[#d6ccb9]">
                  {isAr ? 'حجم حزمة التحديث المضغوطة (ZIP): ' : 'Update ZIP size: '}
                  <span className="font-numeral font-bold text-white">{formatBytes(totalDisplay)}</span>
                </div>
              )}

              {(isDownloading || isPaused || isExtracting || pendingBytes > 0) && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-cyan-200">
                      {isExtracting
                        ? isAr
                          ? 'جاري فك ضغط الحزمة والتحقق...'
                          : 'Extracting ZIP & verifying...'
                        : hasNetworkDrop
                          ? isAr
                            ? 'انقطع الاتصال — تم حفظ التقدم للإكمال'
                            : 'Connection interrupted — progress saved'
                          : isPaused || pendingBytes > 0 && !isDownloading
                            ? isAr
                              ? 'توقف التحميل — يمكنك الإكمال من نفس النقطة'
                              : 'Paused — ready to resume'
                            : isAr
                              ? 'جاري التحميل...'
                              : 'Downloading...'}
                    </span>
                    <span className="font-numeral font-bold text-white">{percentDisplay}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-black/40">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all duration-200"
                      style={{ width: `${percentDisplay}%` }}
                    />
                  </div>
                  <div className="font-numeral text-[11px] text-[#c9bfa9]">
                    {formatBytes(downloadedDisplay)} / {formatBytes(totalDisplay)}
                  </div>
                </div>
              )}

              {hasNetworkDrop && (
                <div className="flex items-start gap-2 rounded-lg bg-amber-500/15 p-2.5 text-xs text-amber-200">
                  <WifiOff className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? `تم حفظ ${formatBytes(downloadedDisplay)} محلياً. عند عودة الإنترنت اضغط «استئناف التحميل» للإكمال دون إعادة من الصفر.`
                      : `Saved ${formatBytes(downloadedDisplay)} locally. Tap Resume Download once back online to continue.`}
                  </span>
                </div>
              )}

              {networkRestored && !isDownloading && (
                <div className="rounded-lg bg-emerald-500/15 p-2 text-xs text-emerald-200">
                  {isAr
                    ? 'عاد الاتصال بالإنترنت — يمكنك الضغط على «استئناف التحميل» الآن.'
                    : 'Internet connection restored — tap Resume Download now.'}
                </div>
              )}

              {needsPerm && (
                <div className="flex items-start gap-2 rounded-lg bg-amber-500/15 p-2.5 text-xs text-amber-200">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? 'اسمح بتثبيت التطبيقات من هذا المصدر في إعدادات أندرويد ثم اضغط «تثبيت الآن».'
                      : 'Allow installing from this source in Android settings, then tap Install Now.'}
                  </span>
                </div>
              )}

              {progress?.phase === 'error' && (
                <div className="rounded-lg bg-rose-500/15 p-2.5 text-xs text-rose-200">
                  {isAr ? 'حدث خطأ أثناء التحقق من الملف. اضغط لإعادة المحاولة.' : 'Verification error. Tap to retry.'}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                {isDownloading ? (
                  <button
                    type="button"
                    onClick={() => void handlePause()}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/12 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20"
                  >
                    <Pause className="h-4 w-4" />
                    <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isExtracting}
                    onClick={() => void handleStartOrResume()}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-extrabold text-[#0a0f1c] hover:bg-amber-400 disabled:opacity-50"
                  >
                    {hasExtractedApk ? (
                      <>
                        <Play className="h-4 w-4 fill-current" />
                        <span>{isAr ? 'تثبيت الآن' : 'Install Now'}</span>
                      </>
                    ) : pendingBytes > 0 ? (
                      <>
                        <Play className="h-4 w-4 fill-current" />
                        <span>{isAr ? 'استئناف التحميل' : 'Resume Download'}</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        <span>{isAr ? 'تحميل وتثبيت التحديث' : 'Download & Install'}</span>
                      </>
                    )}
                  </button>
                )}

                {!isDownloading && !isExtracting && pendingBytes > 0 && nativeAndroid && (
                  <button
                    type="button"
                    onClick={() => void handleRestartFromScratch()}
                    className="inline-flex items-center justify-center rounded-xl bg-white/8 p-2.5 text-[#d6ccb9] hover:bg-rose-500/20 hover:text-rose-200"
                    title={isAr ? 'إعادة التحميل من البداية' : 'Restart from 0%'}
                    aria-label={isAr ? 'إعادة التحميل من البداية' : 'Restart from 0%'}
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}

                <a
                  href={release.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-xl bg-white/8 p-2.5 text-[#d6ccb9] hover:bg-white/15 hover:text-white"
                  title="GitHub Release"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={checking || isDownloading || isExtracting}
              onClick={() => void checkNow()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/8 px-3.5 py-2 text-xs font-semibold text-[#e5dccd] hover:bg-white/15 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'فحص مجدداً' : 'Check Again'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
