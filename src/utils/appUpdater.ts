import { APP_VERSION, APP_VERSION_CODE } from '../config/version';

export interface ReleaseInfo {
  version: string;
  versionCode: number;
  tagName: string;
  title: string;
  notes: string;
  zipUrl: string | null;
  zipSizeBytes: number;
  apkUrl: string | null;
  apkSizeBytes: number;
  htmlUrl: string;
  isNewer: boolean;
}

export interface UpdaterProgressEvent {
  phase: 'downloading' | 'paused' | 'extracting' | 'permission_required' | 'installing' | 'error';
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  error?: string;
}

interface NativeAppUpdaterPlugin {
  getPendingState(opts: { version: string }): Promise<{
    downloadedBytes: number;
    hasExtractedApk: boolean;
    isDownloading: boolean;
  }>;
  clearPending?(opts: { version: string }): Promise<{ cleared: boolean }>;
  downloadAndInstall(opts: { url: string; version: string; sha256?: string }): Promise<void>;
  pauseDownload(): Promise<{ paused: boolean }>;
  installExtracted(opts: { version: string }): Promise<{ launched: boolean }>;
  addListener(
    eventName: 'updateProgress',
    cb: (event: UpdaterProgressEvent) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      AppUpdater?: NativeAppUpdaterPlugin;
    };
  };
}

interface GitHubReleasePayload {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: Array<{ name?: string; size?: number; browser_download_url?: string }>;
}

const GITHUB_RELEASES_LIST_API =
  'https://api.github.com/repos/Alssaedy50/YEMEN2076/releases?per_page=10';
const GITHUB_LATEST_RELEASE_API =
  'https://api.github.com/repos/Alssaedy50/YEMEN2076/releases/latest';

export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as CapacitorWindow).Capacitor;
  if (!cap) return false;
  if (typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
    return typeof cap.getPlatform === 'function' ? cap.getPlatform() === 'android' : true;
  }
  return false;
}

export function getNativeUpdater(): NativeAppUpdaterPlugin | null {
  if (typeof window === 'undefined') return null;
  return (window as CapacitorWindow).Capacitor?.Plugins?.AppUpdater ?? null;
}

export function parseSemverToCode(raw: string): number {
  const cleaned = raw.trim().replace(/^v/i, '');
  const m = cleaned.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!m) return 0;
  return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}

function mapReleasePayload(data: GitHubReleasePayload): ReleaseInfo {
  const tagName = String(data.tag_name || '').trim();
  const version = tagName.replace(/^v/i, '') || APP_VERSION;
  const versionCode = parseSemverToCode(version);
  const assets = Array.isArray(data.assets) ? data.assets : [];

  const zipAsset = assets.find((a) => (a.name || '').toLowerCase().endsWith('.zip'));
  const apkAsset = assets.find((a) => (a.name || '').toLowerCase().endsWith('.apk'));

  return {
    version,
    versionCode,
    tagName: tagName || `v${version}`,
    title: data.name || `Yemen 2076 ${tagName}`,
    notes: data.body || '',
    zipUrl: zipAsset?.browser_download_url ?? null,
    zipSizeBytes: zipAsset?.size ?? 0,
    apkUrl: apkAsset?.browser_download_url ?? null,
    apkSizeBytes: apkAsset?.size ?? 0,
    htmlUrl: data.html_url || 'https://github.com/Alssaedy50/YEMEN2076/releases',
    isNewer: versionCode > APP_VERSION_CODE,
  };
}

export async function fetchLatestGitHubRelease(timeoutMs = 10000): Promise<ReleaseInfo> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Bypass browser/WebView/ServiceWorker caches and pick the highest published semver release
    const listRes = await fetch(GITHUB_RELEASES_LIST_API, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });

    if (listRes.ok) {
      const list = (await listRes.json()) as GitHubReleasePayload[];
      if (Array.isArray(list) && list.length > 0) {
        const candidates = list
          .filter((r) => !r.draft)
          .map(mapReleasePayload)
          .filter((r) => r.versionCode > 0)
          .sort((a, b) => {
            if (b.versionCode !== a.versionCode) return b.versionCode - a.versionCode;
            const aHasBin = a.apkUrl || a.zipUrl ? 1 : 0;
            const bHasBin = b.apkUrl || b.zipUrl ? 1 : 0;
            return bHasBin - aHasBin;
          });

        const withBinary = candidates.find((c) => c.apkUrl || c.zipUrl);
        if (withBinary) return withBinary;
        if (candidates[0]) return candidates[0];
      }
    }

    const res = await fetch(GITHUB_LATEST_RELEASE_API, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as GitHubReleasePayload;
    return mapReleasePayload(data);
  } finally {
    window.clearTimeout(timer);
  }
}
