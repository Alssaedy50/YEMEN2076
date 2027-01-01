import { GameMode, GhostFrame, SaveData, VehicleCustomization } from '../types/game';

const STORAGE_KEY = 'yemen2076_save_v1';

export const DEFAULT_VEHICLE_CUSTOMIZATION: VehicleCustomization = {
  paintColor: null,
  underglowColor: '#06b6d4',
  rimColor: '#e2e8f0',
};

export const DEFAULT_SAVE: SaveData = {
  language: 'ar',
  graphicsQuality: 'high',
  controlMode: 'arrows',
  atmosphereMode: 'auto',
  autoAccelerate: false,
  selectedVehicleId: 'al-sanaani-e4',
  musicMuted: false,
  sfxMuted: false,
  bestTimeSeconds: null,
  topSpeedKmh: 0,
  discoveredLandmarks: [],
  runsCompleted: 0,
  vehicleCustomization: { ...DEFAULT_VEHICLE_CUSTOMIZATION },
  gameMode: 'race',
  selectedCircuitId: 'sanaa-2076',
};

const GHOST_STORAGE_PREFIX = 'yemen2076_ghost_v1_';

export function loadGhostReplay(circuitId: string): GhostFrame[] {
  try {
    const raw = window.localStorage.getItem(`${GHOST_STORAGE_PREFIX}${circuitId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GhostFrame[]) : [];
  } catch {
    return [];
  }
}

export function saveGhostReplay(circuitId: string, frames: GhostFrame[]): void {
  try {
    if (frames.length < 4) return;
    const capped = frames.slice(0, 1200);
    window.localStorage.setItem(`${GHOST_STORAGE_PREFIX}${circuitId}`, JSON.stringify(capped));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData> & { controlMode?: string; atmosphereMode?: string };
    let mode: SaveData['controlMode'] = 'arrows';
    if (parsed.controlMode === 'wheel') mode = 'wheel';
    else if (parsed.controlMode === 'gyro') mode = 'gyro';
    else mode = 'arrows'; // migrates legacy 'touch' cleanly

    const allowedAtmo = ['auto', 'sunset', 'night', 'rain', 'day'];
    const atmosphereMode: SaveData['atmosphereMode'] =
      typeof parsed.atmosphereMode === 'string' && allowedAtmo.includes(parsed.atmosphereMode)
        ? (parsed.atmosphereMode as SaveData['atmosphereMode'])
        : 'auto';

    const allowedVehicles = ['al-sanaani-e4', 'shibam-gt', 'socotra-ev'];
    const selectedVehicleId =
      typeof parsed.selectedVehicleId === 'string' && allowedVehicles.includes(parsed.selectedVehicleId)
        ? parsed.selectedVehicleId
        : DEFAULT_SAVE.selectedVehicleId;

    return {
      language: parsed.language === 'en' ? 'en' : 'ar',
      graphicsQuality:
        parsed.graphicsQuality === 'low' ||
        parsed.graphicsQuality === 'medium' ||
        parsed.graphicsQuality === 'high'
          ? parsed.graphicsQuality
          : 'high',
      controlMode: mode,
      atmosphereMode,
      autoAccelerate: Boolean(parsed.autoAccelerate),
      selectedVehicleId,
      musicMuted: Boolean(parsed.musicMuted),
      sfxMuted: Boolean(parsed.sfxMuted),
      bestTimeSeconds:
        typeof parsed.bestTimeSeconds === 'number' && parsed.bestTimeSeconds > 0
          ? parsed.bestTimeSeconds
          : null,
      topSpeedKmh:
        typeof parsed.topSpeedKmh === 'number' && parsed.topSpeedKmh >= 0
          ? parsed.topSpeedKmh
          : 0,
      discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks)
        ? parsed.discoveredLandmarks.filter((id): id is string => typeof id === 'string')
        : [],
      runsCompleted:
        typeof parsed.runsCompleted === 'number' && parsed.runsCompleted >= 0
          ? parsed.runsCompleted
          : 0,
      vehicleCustomization: {
        paintColor:
          typeof parsed.vehicleCustomization?.paintColor === 'string'
            ? parsed.vehicleCustomization.paintColor
            : null,
        underglowColor:
          typeof parsed.vehicleCustomization?.underglowColor === 'string'
            ? parsed.vehicleCustomization.underglowColor
            : DEFAULT_VEHICLE_CUSTOMIZATION.underglowColor,
        rimColor:
          typeof parsed.vehicleCustomization?.rimColor === 'string'
            ? parsed.vehicleCustomization.rimColor
            : DEFAULT_VEHICLE_CUSTOMIZATION.rimColor,
      },
      gameMode: (
        parsed.gameMode === 'free_roam' || parsed.gameMode === 'ghost' ? parsed.gameMode : 'race'
      ) as GameMode,
      selectedCircuitId:
        parsed.selectedCircuitId === 'nuqum-2076' ? 'nuqum-2076' : 'sanaa-2076',
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

export function resetSaveData(): SaveData {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return { ...DEFAULT_SAVE };
}
