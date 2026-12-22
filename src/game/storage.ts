import type { GameSettings, SavedProgress } from './types';
import { DEFAULT_PROGRESS, DEFAULT_SETTINGS } from './types';

const SETTINGS_KEY = 'spiderman_ny3d_settings_v1';
const PROGRESS_KEY = 'spiderman_ny3d_progress_v1';

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      graphics: { ...DEFAULT_SETTINGS.graphics, ...(parsed.graphics ?? {}) },
      controls: { ...DEFAULT_SETTINGS.controls, ...(parsed.controls ?? {}) },
      suit: parsed.suit ?? DEFAULT_SETTINGS.suit,
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function loadProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      score: typeof parsed.score === 'number' ? parsed.score : 0,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      missionsCompleted: typeof parsed.missionsCompleted === 'number' ? parsed.missionsCompleted : 0,
      crimesStopped: typeof parsed.crimesStopped === 'number' ? parsed.crimesStopped : 0,
      collectiblesFound: Array.isArray(parsed.collectiblesFound) ? parsed.collectiblesFound : [],
      playerPos: parsed.playerPos ?? DEFAULT_PROGRESS.playerPos,
      lastSavedAt: typeof parsed.lastSavedAt === 'number' ? parsed.lastSavedAt : 0,
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors
  }
}

export function resetProgress(): SavedProgress {
  const best = loadProgress().bestScore;
  const fresh: SavedProgress = {
    ...structuredClone(DEFAULT_PROGRESS),
    bestScore: best,
    lastSavedAt: Date.now(),
  };
  saveProgress(fresh);
  return fresh;
}
