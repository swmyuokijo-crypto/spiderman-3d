export type GameState = 'loading' | 'title' | 'playing' | 'paused' | 'gameover';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TimeOfDayMode = 'day' | 'sunset' | 'night' | 'auto';
export type WeatherMode = 'clear' | 'rain' | 'fog' | 'storm';
export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface GraphicsSettings {
  quality: GraphicsQuality;
  timeOfDay: TimeOfDayMode;
  weather: WeatherMode;
  shadows: boolean;
  reflections: boolean;
}

export interface ControlSettings {
  sensitivity: number; // 0.4 - 2.2
  invertY: boolean;
  touchControls: TouchControlsMode;
  autoWebAnchor: boolean;
  muted: boolean;
}

export interface GameSettings {
  graphics: GraphicsSettings;
  controls: ControlSettings;
}

export interface SavedProgress {
  score: number;
  bestScore: number;
  missionsCompleted: number;
  crimesStopped: number;
  collectiblesFound: string[];
  playerPos: { x: number; y: number; z: number };
  lastSavedAt: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BuildingCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  height: number;
  hasOverhang?: boolean;
  overhangY?: number;
}

export interface WebAnchorCandidate {
  point: Vec3;
  distance: number;
  score: number;
  buildingId: string;
  normal: Vec3;
}

export type EnemyType = 'bruiser' | 'shooter' | 'heavy';

export type MissionType = 'crime' | 'rings' | 'delivery' | 'patrol';

export interface ActiveMissionInfo {
  id: string;
  type: MissionType;
  title: string;
  subtitle: string;
  progress: number;
  target: number;
  timer?: number;
  reward: number;
  targetPos: Vec3;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  speedKmh: number;
  altitudeM: number;
  score: number;
  bestScore: number;
  combo: number;
  comboTimer: number;
  missionsCompleted: number;
  crimesStopped: number;
  collectiblesFound: number;
  collectiblesTotal: number;
  isSwinging: boolean;
  isWallRunning: boolean;
  isCeilingHanging: boolean;
  hasWebAnchor: boolean;
  anchorScreenX: number;
  anchorScreenY: number;
  anchorDistance: number;
  activeMission: ActiveMissionInfo | null;
  toastText: string;
  toastKind: 'info' | 'success' | 'danger';
  timeLabel: string;
  weather: WeatherMode;
  dodgeCooldown: number;
  webZipCooldown: number;
  districtName: string;
}

export interface GameOverSnapshot {
  score: number;
  bestScore: number;
  missionsCompleted: number;
  crimesStopped: number;
  collectiblesFound: number;
  collectiblesTotal: number;
  timeSurvivedSec: number;
}

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: {
    quality: 'medium',
    timeOfDay: 'sunset',
    weather: 'clear',
    shadows: true,
    reflections: true,
  },
  controls: {
    sensitivity: 1.0,
    invertY: false,
    touchControls: 'auto',
    autoWebAnchor: true,
    muted: false,
  },
};

export const DEFAULT_PROGRESS: SavedProgress = {
  score: 0,
  bestScore: 0,
  missionsCompleted: 0,
  crimesStopped: 0,
  collectiblesFound: [],
  playerPos: { x: 0, y: 0, z: 18 },
  lastSavedAt: 0,
};

export const CITY_HALF_EXTENT = 240;
export const BLOCK_SIZE = 38;
export const ROAD_WIDTH = 16;
export const CELL_STRIDE = BLOCK_SIZE + ROAD_WIDTH; // 54m
