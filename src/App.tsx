import { useCallback, useEffect, useRef, useState } from 'react';
import { GameOverModal, PauseModal } from './components/GameModals';
import { HUD } from './components/HUD';
import { LoadingScreen } from './components/LoadingScreen';
import { MobileControls } from './components/MobileControls';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { SpiderManEngine } from './game/engine';
import { loadProgress, loadSettings, saveSettings } from './game/storage';
import type { GameOverSnapshot, GameSettings, GameState, HudSnapshot, SavedProgress, SuitId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  stamina: 100,
  maxStamina: 100,
  focus: 40,
  maxFocus: 100,
  speedKmh: 0,
  altitudeM: 0,
  score: 0,
  bestScore: 0,
  combo: 0,
  comboTimer: 0,
  missionsCompleted: 0,
  crimesStopped: 0,
  collectiblesFound: 0,
  collectiblesTotal: 18,
  isSwinging: false,
  isGliding: false,
  isWallRunning: false,
  isCeilingHanging: false,
  inWindTunnel: false,
  spiderSenseActive: false,
  suit: 'advanced',
  hasWebAnchor: false,
  anchorScreenX: 0.5,
  anchorScreenY: 0.5,
  anchorDistance: 0,
  activeMission: null,
  toastText: '',
  toastKind: 'info',
  timeLabel: '18:00',
  weather: 'clear',
  colorGrade: 'cinema',
  dodgeCooldown: 0,
  webZipCooldown: 0,
  specialCooldown: 0,
  specialMaxCooldown: 7.5,
  districtName: 'Центральная площадь',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SpiderManEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('loading');
  const [loadPct, setLoadPct] = useState(5);
  const [loadLabel, setLoadLabel] = useState('Загрузка Нью-Йорка...');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [gameOver, setGameOver] = useState<GameOverSnapshot | null>(null);
  const [settingsModal, setSettingsModal] = useState<'graphics' | 'controls' | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const hasTouch =
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0;
    setIsTouchDevice(hasTouch);
  }, []);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new SpiderManEngine(mountRef.current, loadSettings(), {
      onLoadProgress: (pct, label) => {
        setLoadPct(pct);
        setLoadLabel(label);
      },
      onStateChange: (next) => {
        setGameState(next);
        if (next === 'playing') setSettingsModal(null);
      },
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onGameOver: (snapshot) => {
        setGameOver(snapshot);
      },
      onProgressSave: (saved) => {
        setProgress(saved);
      },
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleSelectSuit = useCallback((suit: SuitId) => {
    setSettings((prev) => {
      const next = { ...prev, suit };
      saveSettings(next);
      return next;
    });
    setHud((prev) => ({ ...prev, suit }));
    engineRef.current?.setSuit(suit);
  }, []);

  const handleMinimapReady = useCallback((canvas: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => {
      const next = {
        ...prev,
        controls: { ...prev.controls, muted: !prev.controls.muted },
      };
      saveSettings(next);
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  const showMobileControls =
    gameState === 'playing' &&
    (settings.controls.touchControls === 'on' ||
      (settings.controls.touchControls === 'auto' && isTouchDevice));

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#080d18]">
      <div ref={mountRef} data-testid="game-canvas-container" className="absolute inset-0 w-full h-full" />

      {gameState === 'loading' && <LoadingScreen progress={loadPct} label={loadLabel} />}

      {gameState === 'title' && (
        <TitleScreen
          progress={progress}
          collectiblesTotal={hud.collectiblesTotal}
          suit={settings.suit}
          onSelectSuit={handleSelectSuit}
          onPlay={() => engineRef.current?.startNewGame()}
          onOpenGraphics={() => setSettingsModal('graphics')}
          onOpenControls={() => setSettingsModal('controls')}
        />
      )}

      {gameState === 'playing' && (
        <>
          <HUD
            hud={hud}
            muted={settings.controls.muted}
            onMinimapCanvasReady={handleMinimapReady}
            onToggleMute={handleToggleMute}
            onTogglePause={() => engineRef.current?.togglePause()}
            onCycleTime={() => engineRef.current?.cycleTimeOfDay()}
            onCycleWeather={() => engineRef.current?.cycleWeather()}
            onCycleColorGrade={() => engineRef.current?.cycleColorGrade()}
            onSelectSuit={handleSelectSuit}
            onTriggerHeal={() => engineRef.current?.triggerHeal()}
            onTriggerSpecial={() => engineRef.current?.triggerSpecial()}
            onToggleGlide={() => engineRef.current?.toggleGlide()}
            showDesktopHint={!showMobileControls}
          />
          {showMobileControls && engineRef.current && (
            <MobileControls inputRef={engineRef.current.getMobileInputRef()} />
          )}
        </>
      )}

      {gameState === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.togglePause()}
          onOpenGraphics={() => setSettingsModal('graphics')}
          onOpenControls={() => setSettingsModal('controls')}
          onRestart={() => engineRef.current?.restartGame()}
          onMainMenu={() => engineRef.current?.setState('title')}
        />
      )}

      {gameState === 'gameover' && gameOver && (
        <GameOverModal
          snapshot={gameOver}
          onRetry={() => engineRef.current?.restartGame()}
          onMainMenu={() => engineRef.current?.setState('title')}
        />
      )}

      {settingsModal && (
        <SettingsModal
          initialTab={settingsModal}
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsModal(null)}
        />
      )}
    </main>
  );
}
