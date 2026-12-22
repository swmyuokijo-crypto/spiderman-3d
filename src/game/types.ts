export type GameState = 'loading' | 'title' | 'playing' | 'paused' | 'gameover';

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TimeOfDayMode = 'day' | 'sunset' | 'night' | 'auto';
export type WeatherMode = 'clear' | 'rain' | 'fog' | 'storm';
export type TouchControlsMode = 'auto' | 'on' | 'off';
export type SuitId = 'advanced' | 'symbiote' | 'miles';
export type ColorGradeMode = 'cinema' | 'neon' | 'natural';

export interface GraphicsSettings {
  quality: GraphicsQuality;
  timeOfDay: TimeOfDayMode;
  weather: WeatherMode;
  colorGrade: ColorGradeMode;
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
  suit: SuitId;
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

export interface WindTunnel {
  id: string;
  start: Vec3;
  end: Vec3;
  dir: Vec3;
  length: number;
  radius: number;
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
  focus: number; // 0..100 for Focus Heal & Finishers
  maxFocus: number;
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
  isGliding: boolean;
  isWallRunning: boolean;
  isCeilingHanging: boolean;
  inWindTunnel: boolean;
  spiderSenseActive: boolean;
  suit: SuitId;
  hasWebAnchor: boolean;
  anchorScreenX: number;
  anchorScreenY: number;
  anchorDistance: number;
  activeMission: ActiveMissionInfo | null;
  toastText: string;
  toastKind: 'info' | 'success' | 'danger';
  timeLabel: string;
  weather: WeatherMode;
  colorGrade: ColorGradeMode;
  dodgeCooldown: number;
  webZipCooldown: number;
  specialCooldown: number;
  specialMaxCooldown: number;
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

export const SUIT_META: Record<
  SuitId,
  {
    name: string;
    abilityName: string;
    abilityKey: string;
    accentHex: string;
    webHex: number;
  }
> = {
  advanced: {
    name: 'Продвинутый',
    abilityName: 'Паутинный залп',
    abilityKey: 'G',
    accentHex: '#ef4444',
    webHex: 0xf4f7fb,
  },
  symbiote: {
    name: 'Симбиот',
    abilityName: 'Удар симбиота',
    abilityKey: 'G',
    accentHex: '#a855f7',
    webHex: 0x1c1926,
  },
  miles: {
    name: 'Майлз',
    abilityName: 'Веном-разряд',
    abilityKey: 'G',
    accentHex: '#38bdf8',
    webHex: 0xf1f5f9,
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: {
    quality: 'high',
    timeOfDay: 'sunset',
    weather: 'clear',
    colorGrade: 'cinema',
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
  suit: 'advanced',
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
