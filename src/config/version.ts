/**
 * Central application versioning & future OTA / Province Pack update hook.
 * Strictly offline-safe: remote update checks remain disabled by default.
 */

export const APP_VERSION = '1.0.0';
export const BUILD_CHANNEL = 'production' as const;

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
