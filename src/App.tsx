import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SoundManager } from './audio/SoundManager';
import { GarageModal } from './components/GarageModal';
import { HUD } from './components/HUD';
import { PauseModal } from './components/PauseModal';
import { ResultCard } from './components/ResultCard';
import { SettingsModal } from './components/SettingsModal';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { UpdateModal } from './components/UpdateModal';
import { fetchLatestGitHubRelease, ReleaseInfo } from './utils/appUpdater';
import { StartScreen } from './components/StartScreen';
import { WebGLErrorBoundary, WebGLRecoveryScreen } from './components/WebGLErrorBoundary';
import { getVehicleById, SANAA_2076 } from './data/cities/sanaa2076';
import { getCircuitById } from './data/cities/nuqum2076';
import { SceneManager } from './engine/SceneManager';
import { I18nProvider } from './i18n/I18nContext';
import {
  AtmosphereMode,
  CameraViewMode,
  ControlMode,
  GameMode,
  GameState,
  GraphicsQuality,
  HudSnapshot,
  LandmarkNode,
  Language,
  RunSummary,
  SaveData,
  VehicleCustomization,
  VehicleSpec,
} from './types/game';
import { isFullscreenActive, toggleFullscreenLandscape } from './utils/fullscreen';
import { loadSaveData, persistSaveData, resetSaveData } from './utils/storage';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  gear: 1,
  rpmRatio: 0.14,
  driftIntensity: 0,
  surfaceType: 'asphalt',
  nearMissCount: 0,
  nearMissFlash: 0,
  distanceMeters: 0,
  totalMeters: SANAA_2076.totalMeters,
  progress: 0,
  elapsedSeconds: 0,
  nitro: 60,
  nitroActive: false,
  orbsCollected: 0,
  collisions: 0,
  discoveredIds: [],
  activeBanner: null,
  damageFlash: 0,
  wrongSideWarning: false,
  isAirborne: false,
  worldX: 0,
  worldZ: 0,
  headingRad: 0,
  currentRoadName: { ar: 'شارع تعز الجنوبي · خط حزيز', en: 'South Taiz St · Hizyaz' },
  isReversing: false,
};

function GameShell() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [gameState, setGameState] = useState<GameState>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [updaterOpen, setUpdaterOpen] = useState(false);
  const [latestRelease, setLatestRelease] = useState<ReleaseInfo | null>(null);
  const [webglLost, setWebglLost] = useState(false);
  const [mountNonce, setMountNonce] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('chase');

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SceneManager | null>(null);
  const soundRef = useRef<SoundManager | null>(null);
  const gameStateRef = useRef<GameState>('title');
  const saveRef = useRef<SaveData>(save);

  gameStateRef.current = gameState;
  saveRef.current = save;

  const activeCity = getCircuitById(save.selectedCircuitId);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  useEffect(() => {
    const syncFs = () => setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreenLandscape().then((active) => setIsFullscreen(active));
  }, []);

  const handleCycleCamera = useCallback(() => {
    const next = sceneRef.current?.cycleCameraMode();
    if (next) setCameraMode(next);
  }, []);

  const handleCycleAtmosphere = useCallback(() => {
    const order: AtmosphereMode[] = ['auto', 'sunset', 'rain', 'night', 'day'];
    updateSave((prev) => {
      const idx = order.indexOf(prev.atmosphereMode);
      const next = order[(idx + 1) % order.length];
      sceneRef.current?.setAtmosphereMode(next);
      return { ...prev, atmosphereMode: next };
    });
  }, [updateSave]);

  useEffect(() => {
    const sm = new SoundManager(saveRef.current.musicMuted, saveRef.current.sfxMuted);
    soundRef.current = sm;
    return () => {
      sm.dispose();
      soundRef.current = null;
    };
  }, []);

  useEffect(() => {
    soundRef.current?.setMuted(save.musicMuted, save.sfxMuted);
  }, [save.musicMuted, save.sfxMuted]);

  // Silent non-blocking check for newer GitHub Release (strictly offline-safe)
  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    void fetchLatestGitHubRelease(6000)
      .then((info) => {
        if (info.isNewer) setLatestRelease(info);
      })
      .catch(() => {});
  }, []);

  const handleStart = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.setPaused(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setSummary(null);
    setSettingsOpen(false);
    setGarageOpen(false);
    setGameState('playing');
    sceneRef.current?.startRun();
  }, []);

  const handlePause = useCallback(() => {
    if (gameStateRef.current !== 'playing') return;
    setGameState('paused');
    soundRef.current?.setPaused(true);
    sceneRef.current?.pause();
  }, []);

  const handleResume = useCallback(() => {
    if (gameStateRef.current !== 'paused') return;
    setSettingsOpen(false);
    setGameState('playing');
    soundRef.current?.setPaused(false);
    sceneRef.current?.resume();
  }, []);

  const handleMainMenu = useCallback(() => {
    setSettingsOpen(false);
    setGarageOpen(false);
    setSummary(null);
    setGameState('title');
    soundRef.current?.setPaused(false);
    sceneRef.current?.returnToTitle();
  }, []);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container || !soundRef.current) return;

    setWebglLost(false);
    const city = getCircuitById(save.selectedCircuitId);
    const manager = new SceneManager({
      container,
      city,
      vehicleSpec: getVehicleById(saveRef.current.selectedVehicleId),
      sound: soundRef.current,
      initialQuality: saveRef.current.graphicsQuality,
      discoveredLandmarks: saveRef.current.discoveredLandmarks,
      bestTimeSeconds: saveRef.current.bestTimeSeconds,
      callbacks: {
        onHudUpdate: (snap) => setHud(snap),
        onLandmarkDiscovered: (lm: LandmarkNode) => {
          updateSave((prev) => {
            if (prev.discoveredLandmarks.includes(lm.id)) return prev;
            return {
              ...prev,
              discoveredLandmarks: [...prev.discoveredLandmarks, lm.id],
            };
          });
        },
        onFinish: (runSummary: RunSummary) => {
          setSummary(runSummary);
          setGameState('gameover');
          updateSave((prev) => ({
            ...prev,
            bestTimeSeconds: runSummary.bestTimeSeconds,
            topSpeedKmh: Math.max(prev.topSpeedKmh, runSummary.topSpeedKmh),
            discoveredLandmarks: Array.from(
              new Set([...prev.discoveredLandmarks, ...runSummary.discoveredLandmarks]),
            ),
            runsCompleted: prev.runsCompleted + 1,
          }));
        },
        onContextLost: () => setWebglLost(true),
      },
    });
    manager.setAutoAccelerate(saveRef.current.autoAccelerate);
    manager.setAtmosphereMode(saveRef.current.atmosphereMode);
    manager.setGameMode(saveRef.current.gameMode);
    manager.setVehicleCustomization(saveRef.current.vehicleCustomization);
    sceneRef.current = manager;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setGameState('playing');
      manager.startRun();
    }

    return () => {
      manager.dispose();
      sceneRef.current = null;
    };
  }, [mountNonce, save.selectedCircuitId, updateSave]);

  useEffect(() => {
    sceneRef.current?.setVehicleSpec(getVehicleById(save.selectedVehicleId));
  }, [save.selectedVehicleId]);

  useEffect(() => {
    sceneRef.current?.setVehicleCustomization(save.vehicleCustomization);
  }, [save.vehicleCustomization]);

  useEffect(() => {
    sceneRef.current?.applyGraphicsQuality(save.graphicsQuality);
  }, [save.graphicsQuality]);

  useEffect(() => {
    sceneRef.current?.setAtmosphereMode(save.atmosphereMode);
  }, [save.atmosphereMode]);

  useEffect(() => {
    sceneRef.current?.setAutoAccelerate(save.autoAccelerate);
  }, [save.autoAccelerate]);

  useEffect(() => {
    sceneRef.current?.setGameMode(save.gameMode);
  }, [save.gameMode]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const state = gameStateRef.current;

      if ((state === 'title' || state === 'gameover') && (code === 'Enter' || code === 'Space') && !settingsOpen && !garageOpen && !updaterOpen) {
        const active = document.activeElement;
        if (active instanceof HTMLButtonElement) {
          return;
        }
        e.preventDefault();
        handleStart();
        return;
      }

      if (code === 'KeyP' || code === 'Escape') {
        if (garageOpen) {
          setGarageOpen(false);
          return;
        }
        if (updaterOpen) {
          setUpdaterOpen(false);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (state === 'playing') {
          e.preventDefault();
          handlePause();
        } else if (state === 'paused') {
          e.preventDefault();
          handleResume();
        }
        return;
      }

      if (state !== 'playing') return;

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      soundRef.current?.unlock();
      soundRef.current?.setPaused(false);
      if (code === 'KeyW' || code === 'ArrowUp') sceneRef.current?.setInput({ throttle: true });
      if (code === 'KeyS' || code === 'ArrowDown') sceneRef.current?.setInput({ brake: true });
      if (code === 'KeyA' || code === 'ArrowLeft') sceneRef.current?.setInput({ left: true });
      if (code === 'KeyD' || code === 'ArrowRight') sceneRef.current?.setInput({ right: true });
      if (code === 'Space') sceneRef.current?.setInput({ nitro: true });
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyB') {
        sceneRef.current?.setInput({ handbrake: true });
      }
      if (code === 'KeyC' && !e.repeat) {
        handleCycleCamera();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') sceneRef.current?.setInput({ throttle: false });
      if (code === 'KeyS' || code === 'ArrowDown') sceneRef.current?.setInput({ brake: false });
      if (code === 'KeyA' || code === 'ArrowLeft') sceneRef.current?.setInput({ left: false });
      if (code === 'KeyD' || code === 'ArrowRight') sceneRef.current?.setInput({ right: false });
      if (code === 'Space') sceneRef.current?.setInput({ nitro: false });
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyB') {
        sceneRef.current?.setInput({ handbrake: false });
      }
    };

    const clearAll = () => sceneRef.current?.clearInput();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAll);
    document.addEventListener('visibilitychange', clearAll);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAll);
      document.removeEventListener('visibilitychange', clearAll);
    };
  }, [handleCycleCamera, handlePause, handleResume, handleStart, settingsOpen, garageOpen, updaterOpen]);

  // Gyroscope steering when mode === 'gyro'
  useEffect(() => {
    if (save.controlMode !== 'gyro' || gameState !== 'playing') {
      if (save.controlMode !== 'wheel') {
        sceneRef.current?.setInput({ analogSteer: 0 });
      }
      return;
    }
    let zeroOffset: number | null = null;
    const handleOrientation = (e: DeviceOrientationEvent) => {
      const gamma = e.gamma ?? 0;
      const beta = e.beta ?? 0;
      const isLandscape = window.innerWidth > window.innerHeight;
      const angle =
        typeof screen !== 'undefined' && screen.orientation
          ? screen.orientation.angle
          : (window as Window & { orientation?: number }).orientation ?? 0;
      const landscapeSign = angle === 270 || angle === -90 ? -1 : 1;
      const rawTilt = isLandscape ? beta * landscapeSign : gamma;
      if (zeroOffset === null) {
        zeroOffset = Math.max(-15, Math.min(15, rawTilt));
      }
      const tiltDeg = rawTilt - zeroOffset;
      const normalized = Math.max(-1, Math.min(1, tiltDeg / 22));
      sceneRef.current?.setInput({ analogSteer: Math.abs(normalized) < 0.08 ? 0 : normalized });
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [save.controlMode, gameState]);

  const handleTouchControl = useCallback(
    (key: 'left' | 'right' | 'throttle' | 'brake' | 'nitro' | 'handbrake', active: boolean) => {
      soundRef.current?.unlock();
      soundRef.current?.setPaused(false);
      sceneRef.current?.setInput({ [key]: active });
    },
    [],
  );

  const handleAnalogSteer = useCallback((steer: number) => {
    soundRef.current?.unlock();
    soundRef.current?.setPaused(false);
    sceneRef.current?.setInput({ analogSteer: steer });
  }, []);

  const handleUiClick = useCallback(() => {
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
  }, []);

  const handleToggleMuteAll = useCallback(() => {
    updateSave((prev) => {
      const allMuted = prev.musicMuted && prev.sfxMuted;
      return { ...prev, musicMuted: !allMuted, sfxMuted: !allMuted };
    });
  }, [updateSave]);

  const handleResetSave = useCallback(() => {
    const fresh = resetSaveData();
    setSave(fresh);
    sceneRef.current?.setSavedRecords(null, []);
    sceneRef.current?.setAutoAccelerate(fresh.autoAccelerate);
  }, []);

  return (
    <I18nProvider
      initialLanguage={save.language}
      onLanguageChange={(lang: Language) => updateSave((prev) => ({ ...prev, language: lang }))}
    >
      <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#0e1016]">
        <WebGLErrorBoundary
          fallback={<WebGLRecoveryScreen onRetry={() => setMountNonce((n) => n + 1)} />}
        >
          <div
            ref={canvasMountRef}
            data-testid="webgl-canvas-container"
            className="absolute inset-0 h-full w-full"
          />
        </WebGLErrorBoundary>

        {webglLost && <WebGLRecoveryScreen onRetry={() => setMountNonce((n) => n + 1)} />}

        {gameState === 'title' && (
          <StartScreen
            save={save}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onStart={handleStart}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenGarage={() => setGarageOpen(true)}
            onOpenUpdater={() => setUpdaterOpen(true)}
            onSelectCircuit={(selectedCircuitId: string) =>
              updateSave((prev) => ({ ...prev, selectedCircuitId }))
            }
            onSelectGameMode={(gameMode: GameMode) =>
              updateSave((prev) => ({ ...prev, gameMode }))
            }
            updateAvailable={Boolean(latestRelease?.isNewer)}
            onUiClick={handleUiClick}
          />
        )}

        {gameState === 'playing' && (
          <HUD
            snapshot={hud}
            city={activeCity}
            landmarks={activeCity.landmarks}
            muted={save.musicMuted && save.sfxMuted}
            controlMode={save.controlMode}
            autoAccelerate={save.autoAccelerate}
            cameraMode={cameraMode}
            onCycleCamera={handleCycleCamera}
            atmosphereMode={save.atmosphereMode}
            onCycleAtmosphere={handleCycleAtmosphere}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            onToggleMute={handleToggleMuteAll}
            onPause={handlePause}
            onControlChange={handleTouchControl}
            onAnalogSteer={handleAnalogSteer}
          />
        )}

        <PauseModal
          open={gameState === 'paused'}
          onResume={handleResume}
          onRestart={handleStart}
          onOpenSettings={() => setSettingsOpen(true)}
          onMainMenu={handleMainMenu}
        />

        {gameState === 'gameover' && summary && (
          <ResultCard
            summary={summary}
            onPlayAgain={handleStart}
            onMainMenu={handleMainMenu}
          />
        )}

        <GarageModal
          open={garageOpen}
          selectedVehicleId={save.selectedVehicleId}
          customization={save.vehicleCustomization}
          onSelect={(vehicle: VehicleSpec) =>
            updateSave((prev) => ({ ...prev, selectedVehicleId: vehicle.id }))
          }
          onCustomizationChange={(vehicleCustomization: VehicleCustomization) =>
            updateSave((prev) => ({ ...prev, vehicleCustomization }))
          }
          onClose={() => setGarageOpen(false)}
          onUiClick={handleUiClick}
        />

        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          quality={save.graphicsQuality}
          onQualityChange={(q: GraphicsQuality) =>
            updateSave((prev) => ({ ...prev, graphicsQuality: q }))
          }
          atmosphereMode={save.atmosphereMode}
          onAtmosphereChange={(mode: AtmosphereMode) =>
            updateSave((prev) => ({ ...prev, atmosphereMode: mode }))
          }
          musicMuted={save.musicMuted}
          sfxMuted={save.sfxMuted}
          onToggleMusic={() =>
            updateSave((prev) => ({ ...prev, musicMuted: !prev.musicMuted }))
          }
          onToggleSfx={() =>
            updateSave((prev) => ({ ...prev, sfxMuted: !prev.sfxMuted }))
          }
          controlMode={save.controlMode}
          onControlModeChange={(mode: ControlMode) =>
            updateSave((prev) => ({ ...prev, controlMode: mode }))
          }
          autoAccelerate={save.autoAccelerate}
          onToggleAutoAccelerate={() =>
            updateSave((prev) => ({ ...prev, autoAccelerate: !prev.autoAccelerate }))
          }
          onResetSave={handleResetSave}
          onOpenUpdater={() => {
            setSettingsOpen(false);
            setUpdaterOpen(true);
          }}
          latestAvailableVersion={latestRelease?.isNewer ? latestRelease.version : null}
          onUiClick={handleUiClick}
        />

        <AppErrorBoundary
          onReset={() => setUpdaterOpen(false)}
          titleAr="تعذر فتح نافذة التحديثات"
          titleEn="Unable to open Updates"
        >
          <UpdateModal
            open={updaterOpen}
            initialRelease={latestRelease}
            onClose={() => setUpdaterOpen(false)}
            onReleaseFound={(rel) => setLatestRelease(rel)}
          />
        </AppErrorBoundary>
      </div>
    </I18nProvider>
  );
}

export default function App() {
  return <GameShell />;
}
