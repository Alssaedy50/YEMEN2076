import { APP_VERSION } from '../config/version';

/**
 * Future-proof offline-first Asset Manifest & Download-Once Cache Manager.
 * Ready for upcoming province expansion packs (Aden, Ibb, Hadramout, Socotra),
 * external GLB hero models, and Capacitor OTA live updates with zero core engine refactors.
 */

export type AssetKind = 'config' | 'glb' | 'texture' | 'audio' | 'pack';

export interface AssetEntry {
  id: string;
  version: string;
  kind: AssetKind;
  /** Local bundled path (offline-first) or future remote CDN URL for optional DLC packs */
  uri: string;
  sizeBytes: number;
  sha256?: string;
  bundledOffline: boolean;
}

export interface ProvincePackSpec {
  provinceId: string;
  version: string;
  displayName: { ar: string; en: string };
  totalSizeBytes: number;
  bundledOffline: boolean;
  assets: AssetEntry[];
}

export interface AssetManifest {
  schemaVersion: 1;
  appVersion: string;
  updatedAt: string;
  packs: ProvincePackSpec[];
}

const CACHE_NAME = 'yemen2076-packs-v1';
const META_KEY = 'yemen2076_manifest_meta_v1';

/**
 * Built-in static manifest describing Phase 1 (100% bundled offline)
 * and structured slots for future Download-Once province packs.
 */
export const DEFAULT_ASSET_MANIFEST: AssetManifest = {
  schemaVersion: 1,
  appVersion: APP_VERSION,
  updatedAt: '2027-01-01',
  packs: [
    {
      provinceId: 'sanaa-2076',
      version: '1.0.0',
      displayName: { ar: 'صنعاء 2076', en: 'Sanaa 2076' },
      totalSizeBytes: 0, // 100% procedural WebGL & bundled offline
      bundledOffline: true,
      assets: [
        {
          id: 'sanaa-2076-route',
          version: '1.0.0',
          kind: 'config',
          uri: 'builtin://cities/sanaa2076',
          sizeBytes: 0,
          bundledOffline: true,
        },
        {
          id: 'sanaa-2076-procedural-textures',
          version: '1.0.0',
          kind: 'texture',
          uri: 'builtin://procedural/canvas-signs',
          sizeBytes: 0,
          bundledOffline: true,
        },
      ],
    },
    {
      provinceId: 'aden-2076',
      version: '0.1.0-planned',
      displayName: { ar: 'عدن 2076', en: 'Aden 2076' },
      totalSizeBytes: 18_500_000,
      bundledOffline: false,
      assets: [],
    },
    {
      provinceId: 'ibb-2076',
      version: '0.1.0-planned',
      displayName: { ar: 'إب 2076', en: 'Ibb 2076' },
      totalSizeBytes: 16_200_000,
      bundledOffline: false,
      assets: [],
    },
    {
      provinceId: 'hadramout-2076',
      version: '0.1.0-planned',
      displayName: { ar: 'حضرموت 2076', en: 'Hadramout 2076' },
      totalSizeBytes: 17_800_000,
      bundledOffline: false,
      assets: [],
    },
    {
      provinceId: 'socotra-2076',
      version: '0.1.0-planned',
      displayName: { ar: 'سقطرى 2076', en: 'Socotra 2076' },
      totalSizeBytes: 21_000_000,
      bundledOffline: false,
      assets: [],
    },
  ],
};

interface CachedPackRecord {
  version: string;
  cachedAt: number;
}

/**
 * Lightweight Cache Storage wrapper for future Download-Once packs & OTA updates.
 * Strictly offline-safe: never initiates network requests in Phase 1.
 */
export class OfflineCacheManager {
  private readonly manifest: AssetManifest;

  constructor(manifest: AssetManifest = DEFAULT_ASSET_MANIFEST) {
    this.manifest = manifest;
  }

  public getManifest(): AssetManifest {
    return this.manifest;
  }

  public getPack(provinceId: string): ProvincePackSpec | undefined {
    return this.manifest.packs.find((p) => p.provinceId === provinceId);
  }

  public isPackReady(provinceId: string): boolean {
    const pack = this.getPack(provinceId);
    if (!pack) return false;
    if (pack.bundledOffline) return true;
    const records = this.readRecords();
    return records[provinceId]?.version === pack.version;
  }

  public async getCachedAssetUrl(entry: AssetEntry): Promise<string | null> {
    if (entry.bundledOffline) return entry.uri;
    if (typeof caches === 'undefined') return null;
    try {
      const cache = await caches.open(CACHE_NAME);
      const match = await cache.match(entry.uri);
      if (!match) return null;
      const blob = await match.blob();
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }

  public async cachePackManifest(provinceId: string): Promise<boolean> {
    const pack = this.getPack(provinceId);
    if (!pack) return false;
    if (pack.bundledOffline) return true;

    const records = this.readRecords();
    records[provinceId] = { version: pack.version, cachedAt: Date.now() };
    this.writeRecords(records);
    return true;
  }

  public async clearCachedPacks(): Promise<void> {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(META_KEY);
      }
      if (typeof caches !== 'undefined') {
        await caches.delete(CACHE_NAME);
      }
    } catch {
      // Safe no-op in restricted WebViews
    }
  }

  private readRecords(): Record<string, CachedPackRecord> {
    try {
      if (typeof localStorage === 'undefined') return {};
      const raw = localStorage.getItem(META_KEY);
      return raw ? (JSON.parse(raw) as Record<string, CachedPackRecord>) : {};
    } catch {
      return {};
    }
  }

  private writeRecords(records: Record<string, CachedPackRecord>): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(META_KEY, JSON.stringify(records));
      }
    } catch {
      // Ignore quota errors cleanly
    }
  }
}
