/**
 * Central application versioning, official brand identity, and future OTA hook.
 * Single source of truth synced with package.json & Android Gradle via CI.
 * Strictly offline-safe: remote update checks remain disabled by default.
 */

export const APP_VERSION = '1.5.0';
export const APP_VERSION_CODE = 10500;
export const BUILD_CHANNEL = 'production' as const;

export const APP_BRAND = {
  appId: 'com.yemen2076.futurehorizons',
  nameAr: 'اليمن 2076',
  nameEn: 'Yemen 2076',
  subtitleAr: 'آفاق المستقبل',
  subtitleEn: 'Future Horizons',
  colors: {
    background: '#0a0f1c',
    surface: '#111827',
    gold: '#fbbf24',
    goldDeep: '#d97706',
    cyan: '#06b6d4',
    text: '#f5efe6',
  },
} as const;

export interface UpdateCheckResult {
  checked: boolean;
  updateAvailable: boolean;
  latestVersion: string;
  availablePacks: string[];
}

/**
 * Placeholder hook for future Download-Once province pack & OTA manifest checks.
 * Returns immediately with zero network traffic while offlineMode is true.
 */
export async function checkForPackUpdates(options?: {
  enableRemoteCheck?: boolean;
}): Promise<UpdateCheckResult> {
  if (!options?.enableRemoteCheck) {
    return {
      checked: false,
      updateAvailable: false,
      latestVersion: APP_VERSION,
      availablePacks: [],
    };
  }

  return {
    checked: true,
    updateAvailable: false,
    latestVersion: APP_VERSION,
    availablePacks: [],
  };
}
