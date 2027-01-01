/**
 * Safely toggles Fullscreen mode and attempts to lock landscape orientation
 * on supported mobile browsers / Capacitor WebViews with graceful fallback.
 */
export async function toggleFullscreenLandscape(): Promise<boolean> {
  try {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    const isFs = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);

    if (!isFs) {
      if (typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen();
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        await root.webkitRequestFullscreen();
      }

      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        try {
          await orientation.lock('landscape');
        } catch {
          // Orientation lock unsupported (e.g. desktop / iOS Safari / iframe)
        }
      }
      return isFullscreenActive();
    } else {
      if (typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      }
      const orientation = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      if (orientation && typeof orientation.unlock === 'function') {
        try {
          orientation.unlock();
        } catch {
          // ignore
        }
      }
      return false;
    }
  } catch {
    return false;
  }
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
}
