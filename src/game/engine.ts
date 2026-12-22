import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import { animateSpiderMan, createEnemyRig, createSpiderManRig } from './character';
import type { EnemyRig, SpiderManRig } from './character';
import { buildCity } from './city';
import type { CityBuildResult } from './city';
import {
  applyPendulumSwingStep,
  calculateComboDamage,
  clamp,
  computeFallDamage,
  computeWebReleaseBoost,
  damp,
  findBestWebAnchor,
  formatTimeClock,
  getDistrictName,
  getEnemyMaxHp,
  getScoreWithCombo,
  lerp,
  resolveWorldCollisions,
} from './rules';
import { loadProgress, saveProgress } from './storage';
import { createCityTextures } from './textures';
import type { CityTextures } from './textures';
import type {
  ActiveMissionInfo,
  EnemyType,
  GameOverSnapshot,
  GameSettings,
  GameState,
  HudSnapshot,
  MissionType,
  SavedProgress,
  Vec3,
  WebAnchorCandidate,
} from './types';
import { CITY_HALF_EXTENT } from './types';

export interface MobileInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (positive = forward)
  lookDeltaX: number;
  lookDeltaY: number;
  jumpHeld: boolean;
  sprintHeld: boolean;
  webHeld: boolean;
  webZipPressed: boolean;
  attackPressed: boolean;
  dodgePressed: boolean;
}

interface EnemyEntity {
  id: number;
  type: EnemyType;
  rig: EnemyRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  hp: number;
  maxHp: number;
  state: 'idle' | 'approach' | 'telegraph' | 'attack' | 'recover' | 'ko';
  stateTimer: number;
  hitFlash: number;
  facingYaw: number;
  hasToken: boolean;
  attackCooldown: number;
}

interface RingCheckpoint {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  collected: boolean;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface EngineCallbacks {
  onLoadProgress: (pct: number, label: string) => void;
  onStateChange: (state: GameState) => void;
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (snapshot: GameOverSnapshot) => void;
  onProgressSave: (progress: SavedProgress) => void;
}

// Reusable scratch objects (zero allocations in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dummy = new THREE.Object3D();
const _proj = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SpiderManEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private callbacks: EngineCallbacks;
  private settings: GameSettings;
  private progress: SavedProgress;
  private isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;

  private textures!: CityTextures;
  private city!: CityBuildResult;
  private spiderRig!: SpiderManRig;
  private audio = new GameAudio();

  // Web line & anchor indicator visuals
  private webLineMesh!: THREE.Mesh;
  private zipLineMesh!: THREE.Mesh;
  private zipLineTimer = 0;
  private zipTarget = new THREE.Vector3();
  private missionBeacon!: THREE.Group;

  // Pooled particle system (InstancedMesh)
  private particles: Particle[] = [];
  private particleInst!: THREE.InstancedMesh;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private lightningTimer = 6;
  private lightningFlash = 0;

  // State machine
  private gameState: GameState = 'loading';
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private timeSurvived = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private disposed = false;

  // Dynamic day/night cycle
  private cycleHour = 17.6; // Warm iconic golden sunset at boot!

  // Player physics state
  private playerPos = new THREE.Vector3(0, 0, 18);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private playerYaw = 0; // 0 faces -Z toward downtown spire landmark
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private doubleJumpReady = true;
  private isWallRunning = false;
  private isCeilingHanging = false;
  private wallNormal = new THREE.Vector3();
  private squashY = 1;
  private lastAirSpeed = 0;

  // Web swinging state
  private isSwinging = false;
  private swingAnchor = new THREE.Vector3();
  private swingRopeLen = 24;
  private swingHandSide: 1 | -1 = 1;
  private swingPhase = 0;
  private currentAnchorCandidate: WebAnchorCandidate | null = null;
  private webZipCooldown = 0;

  // Combat state
  private hp = 100;
  private maxHp = 100;
  private stamina = 100;
  private maxStamina = 100;
  private combo = 0;
  private comboTimer = 0;
  private attackStep: 1 | 2 | 3 = 1;
  private attackTimer = 0;
  private attackCooldown = 0;
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private hurtTimer = 0;
  private score = 0;
  private missionsCompleted = 0;
  private crimesStopped = 0;

  // Third-person camera state
  private camYaw = 0;
  private camPitch = 0.22;
  private camPos = new THREE.Vector3(0, 7, 30);
  private camLook = new THREE.Vector3(0, 2, 10);
  private currentFov = 62;
  private titleOrbitAngle = 0;

  // Active mission / entities
  private enemies: EnemyEntity[] = [];
  private nextEnemyId = 1;
  private activeMission: ActiveMissionInfo | null = null;
  private missionRings: RingCheckpoint[] = [];
  private missionSpawnTimer = 2.5;
  private toastText = '';
  private toastKind: 'info' | 'success' | 'danger' = 'info';
  private toastTimer = 0;

  // Unified input state
  private keys = new Set<string>();
  private mouseLeftHeld = false;
  private mouseRightHeld = false;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private jumpWasHeld = false;
  private attackWasPressed = false;
  private webZipWasPressed = false;
  private dodgeWasPressed = false;
  private mobileInput: MobileInputState = {
    moveX: 0,
    moveY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
    jumpHeld: false,
    sprintHeld: false,
    webHeld: false,
    webZipPressed: false,
    attackPressed: false,
    dodgePressed: false,
  };

  private lastHudEmit = 0;
  private lastMinimapEmit = 0;
  private lastSaveTime = 0;
  private resizeObserver: ResizeObserver | null = null;
  private webglContextLost = false;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = settings;
    this.callbacks = callbacks;
    this.progress = loadProgress();
    this.score = this.progress.score;
    this.missionsCompleted = this.progress.missionsCompleted;
    this.crimesStopped = this.progress.crimesStopped;
    this.isSoftwareGl = detectSoftwareGl();

    this.initScene();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = settings;
    this.audio.setMuted(settings.controls.muted);
    this.applyGraphicsSettings();
  }

  public getMobileInputRef(): MobileInputState {
    return this.mobileInput;
  }

  public setState(next: GameState): void {
    if (this.gameState === next) return;
    this.gameState = next;
    document.body.dataset.state = next;
    this.callbacks.onStateChange(next);

    if (next === 'playing') {
      this.keys.clear();
      this.mouseLeftHeld = false;
      this.mouseRightHeld = false;
      this.jumpWasHeld = false;
      this.camYaw = this.playerYaw;
      this.camPitch = 0.2;
      if (this.hp <= 0) {
        this.resetRunStats(false);
      }
      this.showToast('Удерживайте E или ЛКМ для полёта на паутине', 'info', 4.5);
    } else {
      document.exitPointerLock?.();
      this.audio.updateAmbience(0, this.settings.graphics.weather, false);
    }
  }

  public startNewGame(): void {
    this.resetRunStats(false);
    this.setState('playing');
  }

  public restartGame(): void {
    this.resetRunStats(false);
    this.setState('playing');
  }

  public togglePause(): void {
    if (this.gameState === 'playing') this.setState('paused');
    else if (this.gameState === 'paused') this.setState('playing');
  }

  public cycleTimeOfDay(): void {
    const order: Array<GameSettings['graphics']['timeOfDay']> = ['day', 'sunset', 'night', 'auto'];
    const idx = (order.indexOf(this.settings.graphics.timeOfDay) + 1) % order.length;
    this.settings = {
      ...this.settings,
      graphics: { ...this.settings.graphics, timeOfDay: order[idx] },
    };
    const labels = { day: 'День', sunset: 'Закат', night: 'Ночь', auto: 'Авто-цикл' };
    this.showToast(`Время суток: ${labels[order[idx]]}`, 'info', 2.2);
  }

  public cycleWeather(): void {
    const order: Array<GameSettings['graphics']['weather']> = ['clear', 'rain', 'fog', 'storm'];
    const idx = (order.indexOf(this.settings.graphics.weather) + 1) % order.length;
    this.settings = {
      ...this.settings,
      graphics: { ...this.settings.graphics, weather: order[idx] },
    };
    const labels = { clear: 'Ясно', rain: 'Дождь', fog: 'Туман', storm: 'Гроза' };
    this.showToast(`Погода: ${labels[order[idx]]}`, 'info', 2.2);
  }

  private showToast(text: string, kind: 'info' | 'success' | 'danger' = 'info', duration = 3): void {
    this.toastText = text;
    this.toastKind = kind;
    this.toastTimer = duration;
  }

  private resetRunStats(wipeCollectibles: boolean): void {
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.combo = 0;
    this.comboTimer = 0;
    this.timeSurvived = 0;
    this.playerPos.set(0, 0, 18);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = 0;
    this.camYaw = 0;
    this.camPitch = 0.2;
    this.isSwinging = false;
    this.isWallRunning = false;
    this.isCeilingHanging = false;
    this.webLineMesh.visible = false;
    this.zipLineMesh.visible = false;
    this.hurtTimer = 0;
    this.dodgeTimer = 0;
    this.attackTimer = 0;

    if (wipeCollectibles) {
      this.progress.collectiblesFound = [];
      this.city.collectibles.forEach((c) => {
        c.collected = false;
        c.mesh.visible = true;
      });
    }

    // Clear old mission entities
    this.clearMissionEntities();
    this.spawnNextMission();
  }

  private async initScene(): Promise<void> {
    this.callbacks.onLoadProgress(15, 'Инициализация 3D-рендера...');

    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphics.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphics.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.webglContextLost = true;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.webglContextLost = false;
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x283a56);
    this.fog = new THREE.FogExp2(0x3a4d66, 0.0022);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.25, 950);
    this.camera.position.copy(this.camPos);

    // Studio environment reflections (PMREM RoomEnvironment — zero external HDR!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm/Cool 3-point lighting rig (1 shadow caster max)
    this.hemiLight = new THREE.HemisphereLight(0x9ec5f0, 0x3b3340, 0.9);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffcf94, 2.2);
    this.sunLight.position.set(110, 140, -90);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.graphics.shadows;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 380;
    const sd = 95;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7caee8, 0.55);
    this.rimLight.position.set(-80, 60, 100);
    this.scene.add(this.rimLight);

    this.callbacks.onLoadProgress(42, 'Создание текстур Нью-Йорка...');
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createCityTextures(this.isSoftwareGl ? 1 : maxAniso);

    this.callbacks.onLoadProgress(68, 'Строительство небоскрёбов и трафика...');
    this.city = buildCity(this.textures, this.progress.collectiblesFound);
    this.scene.add(this.city.group);

    this.callbacks.onLoadProgress(84, 'Подготовка костюма Человека-паука...');
    this.spiderRig = createSpiderManRig(this.textures);
    this.spiderRig.root.position.copy(this.playerPos);
    this.scene.add(this.spiderRig.root);

    // Web swing silk beam (cylinder aligned between hand & anchor)
    const webGeo = new THREE.CylinderGeometry(0.045, 0.032, 1, 6);
    webGeo.translate(0, 0.5, 0);
    webGeo.rotateX(Math.PI / 2);
    const webMat = new THREE.MeshBasicMaterial({ color: 0xf4f7fb });
    this.webLineMesh = new THREE.Mesh(webGeo, webMat);
    this.webLineMesh.visible = false;
    this.webLineMesh.frustumCulled = false;
    this.scene.add(this.webLineMesh);

    const zipMat = new THREE.MeshBasicMaterial({ color: 0xe2f0ff, transparent: true, opacity: 0.92 });
    this.zipLineMesh = new THREE.Mesh(webGeo.clone(), zipMat);
    this.zipLineMesh.visible = false;
    this.zipLineMesh.frustumCulled = false;
    this.scene.add(this.zipLineMesh);

    // Mission beacon pillar
    this.missionBeacon = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 1.35, 120, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 60;
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xf87171, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.25;
    this.missionBeacon.add(beam, baseRing);
    this.missionBeacon.visible = false;
    this.scene.add(this.missionBeacon);

    // Pooled spark/impact particles (single InstancedMesh)
    const pGeo = new THREE.OctahedronGeometry(0.18, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pCount = 84;
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, pCount);
    this.particleInst.frustumCulled = false;
    for (let i = 0; i < pCount; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        scale: 1,
        color: new THREE.Color(0xffffff),
      });
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, _dummy.matrix);
    }
    this.scene.add(this.particleInst);

    // Rain particle streaks
    const rainCount = 420;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 60;
      const rz = (Math.random() - 0.5) * 90;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx;
      this.rainPositions[idx + 4] = ry - 2.6;
      this.rainPositions[idx + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xc2d8ee,
      transparent: true,
      opacity: 0.52,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    this.applyGraphicsSettings();
    this.updateAtmosphere(0);
    this.spawnNextMission();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.callbacks.onLoadProgress(100, 'Готово!');
    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    this.setState(autostart ? 'playing' : 'title');

    this.lastTime = performance.now();
    this.tick();
  }

  private applyGraphicsSettings(): void {
    if (!this.renderer) return;
    const q = this.settings.graphics.quality;
    const targetPr = this.isSoftwareGl
      ? 1
      : q === 'high'
        ? Math.min(window.devicePixelRatio || 1, 2)
        : q === 'medium'
          ? Math.min(window.devicePixelRatio || 1, 1.35)
          : 0.9;
    this.renderer.setPixelRatio(targetPr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphics.shadows && q !== 'low';
    this.sunLight.castShadow = this.renderer.shadowMap.enabled;
    this.scene.environmentIntensity = this.settings.graphics.reflections ? 1.0 : 0.35;
  }

  private bindEvents(): void {
    const onResize = () => {
      if (this.disposed) return;
      const w = Math.max(1, this.container.clientWidth || window.innerWidth);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    this.resizeObserver = new ResizeObserver(onResize);
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', onResize);

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    dom.addEventListener('contextmenu', this.handleContextMenu);
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.mouseLeftHeld = false;
    this.mouseRightHeld = false;
    this.isDraggingCam = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (this.gameState === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.gameState === 'playing' || this.gameState === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      this.audio.setMuted(!this.settings.controls.muted);
      this.settings.controls.muted = !this.settings.controls.muted;
      return;
    }

    if (code === 'KeyT' && this.gameState === 'playing') {
      this.cycleTimeOfDay();
      return;
    }
    if (code === 'KeyY' && this.gameState === 'playing') {
      this.cycleWeather();
      return;
    }

    if (code === 'KeyF' && !this.keys.has(code)) this.attackWasPressed = true;
    if (code === 'KeyQ' && !this.keys.has(code)) this.webZipWasPressed = true;
    if (code === 'KeyC' && !this.keys.has(code)) this.dodgeWasPressed = true;

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    this.audio.unlock();
    if (e.button === 0) {
      this.mouseLeftHeld = true;
      this.isDraggingCam = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 2) {
      this.mouseRightHeld = true;
      this.webZipWasPressed = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseLeftHeld = false;
      this.isDraggingCam = false;
    } else if (e.button === 2) {
      this.mouseRightHeld = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    const sens = this.settings.controls.sensitivity * 0.0042;
    const inv = this.settings.controls.invertY ? -1 : 1;

    if (document.pointerLockElement === this.renderer.domElement) {
      this.camYaw -= e.movementX * sens;
      this.camPitch = clamp(this.camPitch + e.movementY * sens * inv, -0.58, 1.05);
    } else if (this.isDraggingCam) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * sens;
      this.camPitch = clamp(this.camPitch + dy * sens * inv, -0.58, 1.05);
    }
  };

  private spawnParticles(origin: THREE.Vector3, count: number, colorHex: number, speed = 8, scale = 1): void {
    const color = new THREE.Color(colorHex);
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.pos.copy(origin);
        p.vel.set(
          (Math.random() - 0.5) * 2 * speed,
          (Math.random() * 0.8 + 0.2) * speed,
          (Math.random() - 0.5) * 2 * speed
        );
        p.life = 0.28 + Math.random() * 0.28;
        p.maxLife = p.life;
        p.scale = scale * (0.7 + Math.random() * 0.6);
        p.color.copy(color);
        this.particleInst.setColorAt(i, p.color);
        spawned++;
      }
    }
    if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
  }

  private clearMissionEntities(): void {
    this.enemies.forEach((e) => this.scene.remove(e.rig.root));
    this.enemies = [];
    this.missionRings.forEach((r) => this.scene.remove(r.mesh));
    this.missionRings = [];
    this.activeMission = null;
    this.missionBeacon.visible = false;
  }

  private spawnNextMission(): void {
    this.clearMissionEntities();
    const types: MissionType[] = ['crime', 'rings', 'crime', 'delivery'];
    const type = types[this.missionsCompleted % types.length];

    const roads = [-108, -54, 0, 54, 108];
    const rx = roads[Math.floor(Math.random() * roads.length)];
    const rz = roads[Math.floor(Math.random() * roads.length)];
    // Make sure the first crime spawns nicely down the main avenue in front of the player!
    const mx = this.missionsCompleted === 0 ? 0 : rx === 0 && rz === 0 ? 54 : rx;
    const mz = this.missionsCompleted === 0 ? -48 : rz;

    if (type === 'crime') {
      const count = Math.min(5, 3 + Math.floor(this.missionsCompleted / 2));
      for (let i = 0; i < count; i++) {
        const et: EnemyType = i === count - 1 && count >= 4 ? 'heavy' : i === 1 ? 'shooter' : 'bruiser';
        const angle = (i / count) * Math.PI * 2;
        const pos = new THREE.Vector3(mx + Math.cos(angle) * 5.2, 0, mz + Math.sin(angle) * 5.2);
        const rig = createEnemyRig(et, this.textures);
        rig.root.position.copy(pos);
        this.scene.add(rig.root);
        const maxHp = getEnemyMaxHp(et);
        this.enemies.push({
          id: this.nextEnemyId++,
          type: et,
          rig,
          pos,
          vel: new THREE.Vector3(),
          hp: maxHp,
          maxHp,
          state: 'idle',
          stateTimer: 0.4 + Math.random() * 0.5,
          hitFlash: 0,
          facingYaw: 0,
          hasToken: false,
          attackCooldown: 1 + Math.random() * 1.2,
        });
      }
      this.activeMission = {
        id: `m_${Date.now()}`,
        type: 'crime',
        title: 'Остановите банду',
        subtitle: `Обезвредьте преступников (${getDistrictName(mx, mz)})`,
        progress: 0,
        target: count,
        reward: 350 + count * 50,
        targetPos: { x: mx, y: 0, z: mz },
      };
      this.missionBeacon.position.set(mx, 0, mz);
      (this.missionBeacon.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.setHex(0xef4444);
      this.missionBeacon.visible = true;
    } else if (type === 'rings') {
      const ringGeo = new THREE.TorusGeometry(4.2, 0.36, 10, 26);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const count = 5;
      for (let i = 0; i < count; i++) {
        const angle = i * 0.55;
        const rPos = new THREE.Vector3(
          Math.sin(angle) * 70,
          24 + (i % 3) * 14,
          -30 - i * 32
        );
        const mesh = new THREE.Mesh(ringGeo, ringMat);
        mesh.position.copy(rPos);
        this.scene.add(mesh);
        this.missionRings.push({ mesh, pos: rPos, collected: false });
      }
      const first = this.missionRings[0].pos;
      this.activeMission = {
        id: `m_${Date.now()}`,
        type: 'rings',
        title: 'Полёт через кольца',
        subtitle: 'Пролетите на паутине через золотые кольца',
        progress: 0,
        target: count,
        timer: 65,
        reward: 450,
        targetPos: { x: first.x, y: first.y, z: first.z },
      };
      this.missionBeacon.position.set(first.x, 0, first.z);
      (this.missionBeacon.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.setHex(0xfacc15);
      this.missionBeacon.visible = true;
    } else {
      // High-altitude rooftop delivery beacon
      const targetBuilding = this.city.colliders.find((c) => c.height > 40 && Math.hypot(c.centerX, c.centerZ) > 65);
      const tx = targetBuilding ? targetBuilding.centerX : 54;
      const tz = targetBuilding ? targetBuilding.centerZ : -108;
      const ty = targetBuilding ? targetBuilding.maxY : 0;
      this.activeMission = {
        id: `m_${Date.now()}`,
        type: 'delivery',
        title: 'Срочный патруль',
        subtitle: `Доберитесь до крыши (${getDistrictName(tx, tz)})`,
        progress: 0,
        target: 1,
        timer: 55,
        reward: 400,
        targetPos: { x: tx, y: ty, z: tz },
      };
      this.missionBeacon.position.set(tx, ty, tz);
      (this.missionBeacon.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.setHex(0x38bdf8);
      this.missionBeacon.visible = true;
    }
  }

  private completeActiveMission(): void {
    if (!this.activeMission) return;
    const m = this.activeMission;
    this.missionsCompleted++;
    if (m.type === 'crime') this.crimesStopped++;
    const bonus = getScoreWithCombo(m.reward, this.combo);
    this.score += bonus;
    this.hp = Math.min(this.maxHp, this.hp + 25);
    this.audio.playMissionComplete();
    this.showToast(`Задание выполнено! +${bonus} очков`, 'success', 3.5);
    this.persistProgress();
    this.clearMissionEntities();
    this.missionSpawnTimer = 2.8;
  }

  private persistProgress(): void {
    const best = Math.max(this.progress.bestScore, this.score);
    this.progress = {
      ...this.progress,
      score: this.score,
      bestScore: best,
      missionsCompleted: this.missionsCompleted,
      crimesStopped: this.crimesStopped,
      playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      lastSavedAt: Date.now(),
    };
    saveProgress(this.progress);
    this.callbacks.onProgressSave(this.progress);
    this.lastSaveTime = this.elapsed;
  }

  private updateAtmosphere(dt: number): void {
    const mode = this.settings.graphics.timeOfDay;
    if (mode === 'auto') {
      this.cycleHour = (this.cycleHour + dt * 0.09) % 24;
    } else if (mode === 'day') {
      this.cycleHour = damp(this.cycleHour, 13.5, 2.2, dt);
    } else if (mode === 'sunset') {
      this.cycleHour = damp(this.cycleHour, 18.2, 2.2, dt);
    } else {
      this.cycleHour = damp(this.cycleHour, 23.0, 2.2, dt);
    }

    // Compute normalized solar elevation
    const h = this.cycleHour;
    const dayFactor = clamp(Math.sin(((h - 6) / 12) * Math.PI), 0, 1); // 0 at night, 1 at noon
    const sunsetFactor = clamp(1 - Math.abs(h - 18.2) / 2.2, 0, 1) + clamp(1 - Math.abs(h - 6.3) / 2.0, 0, 1);
    const weather = this.settings.graphics.weather;
    const overcast = weather === 'rain' || weather === 'storm' ? 0.55 : weather === 'fog' ? 0.4 : 0;

    // Sky & fog color blend
    const nightSky = new THREE.Color(0x0b1224);
    const daySky = new THREE.Color(0x6ba8e0);
    const sunsetSky = new THREE.Color(0xe68452);
    const overcastSky = new THREE.Color(0x334155);

    const skyCol = nightSky.clone().lerp(daySky, dayFactor).lerp(sunsetSky, clamp(sunsetFactor, 0, 1) * 0.72);
    if (overcast > 0) skyCol.lerp(overcastSky, overcast);

    // Storm lightning flash
    if (weather === 'storm' && this.gameState === 'playing') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 0.9;
        this.lightningTimer = 5 + Math.random() * 8;
        this.audio.playThunder();
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    if (this.lightningFlash > 0) {
      skyCol.lerp(new THREE.Color(0xe2eeff), this.lightningFlash * 0.7);
    }

    this.scene.background = skyCol;
    this.fog.color.copy(skyCol);
    const baseFog = weather === 'fog' ? 0.0085 : weather === 'storm' ? 0.0046 : weather === 'rain' ? 0.0036 : 0.0021;
    this.fog.density = damp(this.fog.density, baseFog, 2.5, dt);

    // Sun / moon position & intensities
    const sunAngle = ((h - 6) / 12) * Math.PI;
    this.sunLight.position.set(
      this.playerPos.x + Math.cos(sunAngle) * 140,
      Math.max(40, Math.abs(Math.sin(sunAngle)) * 165),
      this.playerPos.z - 85
    );
    this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);

    const sunCol = new THREE.Color(0x9fbce8).lerp(new THREE.Color(0xfff4df), dayFactor).lerp(new THREE.Color(0xff9c5b), clamp(sunsetFactor, 0, 1) * 0.8);
    this.sunLight.color.copy(sunCol);
    this.sunLight.intensity = (0.75 + dayFactor * 1.85) * (1 - overcast * 0.45) + this.lightningFlash * 2.2;
    this.hemiLight.intensity = 0.52 + dayFactor * 0.55;

    // Window emissive & streetlamp glow ramp up smoothly at dusk/night!
    const nightGlow = clamp(1 - dayFactor * 1.15 + sunsetFactor * 0.25 + overcast * 0.35, 0.14, 1.35);
    this.city.facadeMaterials.forEach((m) => {
      m.emissiveIntensity = nightGlow * 0.85;
    });
    this.city.streetLampBulbs.color.setHex(nightGlow > 0.45 ? 0xffe09a : 0xcbd5e1);
    this.city.carHeadlights.color.setHex(nightGlow > 0.4 ? 0xfff7cc : 0xe2e8f0);

    // Animate rain streaks centered around player
    const raining = weather === 'rain' || weather === 'storm';
    this.rainLines.visible = raining;
    if (raining) {
      const speed = weather === 'storm' ? 46 : 34;
      const windX = weather === 'storm' ? 8 : 2;
      const posArr = this.rainPositions;
      for (let i = 0; i < posArr.length; i += 6) {
        posArr[i] += windX * dt;
        posArr[i + 1] -= speed * dt;
        posArr[i + 3] = posArr[i] + windX * 0.06;
        posArr[i + 4] = posArr[i + 1] - (weather === 'storm' ? 3.4 : 2.5);
        if (posArr[i + 1] < -2) {
          posArr[i] = (Math.random() - 0.5) * 90;
          posArr[i + 1] = 48 + Math.random() * 14;
          posArr[i + 2] = (Math.random() - 0.5) * 90;
          posArr[i + 3] = posArr[i];
          posArr[i + 4] = posArr[i + 1] - 2.5;
          posArr[i + 5] = posArr[i + 2];
        }
      }
      this.rainLines.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Subtle river shimmer
    if (this.textures.waterNormal) {
      this.textures.waterNormal.offset.x = (this.elapsed * 0.012) % 1;
      this.textures.waterNormal.offset.y = (this.elapsed * 0.008) % 1;
    }
  }

  private updateLivingCity(dt: number): void {
    // Move traffic smoothly along avenues/streets
    for (let i = 0; i < this.city.traffic.length; i++) {
      const c = this.city.traffic[i];
      c.pos += c.dir * c.speed * dt;
      if (c.pos > c.limit) c.pos = -c.limit;
      else if (c.pos < -c.limit) c.pos = c.limit;
      if (c.axis === 'z') {
        c.mesh.position.set(c.lanePos, 0.04, c.pos);
      } else {
        c.mesh.position.set(c.pos, 0.04, c.lanePos);
      }
    }

    // Move pedestrians strolling on sidewalks
    for (let i = 0; i < this.city.pedestrians.length; i++) {
      const p = this.city.pedestrians[i];
      p.pos += p.dir * p.speed * dt;
      p.walkPhase += dt * 7;
      if (p.pos > p.limit) p.pos = -p.limit;
      else if (p.pos < -p.limit) p.pos = p.limit;
      const bob = Math.abs(Math.sin(p.walkPhase)) * 0.06;
      if (p.axis === 'z') {
        p.mesh.position.set(p.lanePos, 0.22 + bob, p.pos);
      } else {
        p.mesh.position.set(p.pos, 0.22 + bob, p.lanePos);
      }
    }

    // Rotate glowing collectible spider-tokens
    for (let i = 0; i < this.city.collectibles.length; i++) {
      const tok = this.city.collectibles[i];
      if (!tok.collected) {
        tok.mesh.rotation.y += dt * 2.2;
        tok.mesh.position.y = tok.pos.y + Math.sin(this.elapsed * 2.8 + i) * 0.45;
      }
    }

    // Spin mission rings
    for (let i = 0; i < this.missionRings.length; i++) {
      const r = this.missionRings[i];
      if (!r.collected) {
        r.mesh.rotation.y += dt * 1.4;
      }
    }
  }

  private updatePlayer(dt: number): void {
    // Cooldowns & timers
    this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.webZipCooldown = Math.max(0, this.webZipCooldown - dt);
    this.zipLineTimer = Math.max(0, this.zipLineTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Apply mobile touch look deltas
    if (this.mobileInput.lookDeltaX !== 0 || this.mobileInput.lookDeltaY !== 0) {
      const sens = this.settings.controls.sensitivity * 0.0055;
      const inv = this.settings.controls.invertY ? -1 : 1;
      this.camYaw -= this.mobileInput.lookDeltaX * sens;
      this.camPitch = clamp(this.camPitch + this.mobileInput.lookDeltaY * sens * inv, -0.58, 1.05);
      this.mobileInput.lookDeltaX = 0;
      this.mobileInput.lookDeltaY = 0;
    }

    // Gather unified movement input
    let inRight = this.mobileInput.moveX;
    let inFwd = this.mobileInput.moveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inFwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inFwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inRight -= 1;
    const inLen = Math.hypot(inRight, inFwd);
    if (inLen > 1) {
      inRight /= inLen;
      inFwd /= inLen;
    }

    const sprintHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileInput.sprintHeld;
    const jumpHeld = this.keys.has('Space') || this.mobileInput.jumpHeld;
    const webHeld = this.keys.has('KeyE') || this.mouseLeftHeld || this.mobileInput.webHeld;

    // Edge-trigger jump
    if (jumpHeld && !this.jumpWasHeld) {
      this.jumpBufferTimer = 0.14;
    }
    this.jumpWasHeld = jumpHeld;

    // Camera-relative world movement direction
    const camFwdX = -Math.sin(this.camYaw);
    const camFwdZ = -Math.cos(this.camYaw);
    const camRightX = Math.cos(this.camYaw);
    const camRightZ = -Math.sin(this.camYaw);

    const moveX = camFwdX * inFwd + camRightX * inRight;
    const moveZ = camFwdZ * inFwd + camRightZ * inRight;
    const hasMove = Math.hypot(moveX, moveZ) > 0.08;

    // Find best web anchor ahead
    this.currentAnchorCandidate = findBestWebAnchor(
      { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      { x: camFwdX, y: 0.2, z: camFwdZ },
      this.city.colliders,
      92,
      8
    );

    // Web Zip quick burst (Q / RMB / Mobile Zip)
    const wantZip = this.webZipWasPressed || this.mobileInput.webZipPressed;
    this.webZipWasPressed = false;
    this.mobileInput.webZipPressed = false;
    if (wantZip && this.webZipCooldown <= 0) {
      const targetAnchor = this.currentAnchorCandidate;
      if (targetAnchor) {
        this.isSwinging = false;
        this.isWallRunning = false;
        this.isCeilingHanging = false;
        _v1.set(targetAnchor.point.x, targetAnchor.point.y, targetAnchor.point.z);
        this.zipTarget.copy(_v1);
        this.zipLineTimer = 0.24;
        const dir = _v1.sub(this.playerPos).normalize();
        this.playerVel.set(dir.x * 46, Math.max(dir.y * 36, 15), dir.z * 46);
        this.playerYaw = Math.atan2(-dir.x, -dir.z);
        this.grounded = false;
        this.doubleJumpReady = true;
        this.webZipCooldown = 1.0;
        this.audio.playWebShoot(true);
        this.trauma = Math.min(1, this.trauma + 0.22);
        this.spawnParticles(this.playerPos, 8, 0xe2e8f0, 7, 0.8);
      } else {
        // Forward aerial web-dash even when looking toward an open plaza
        this.playerVel.x = camFwdX * 34;
        this.playerVel.z = camFwdZ * 34;
        this.playerVel.y = Math.max(this.playerVel.y, 13);
        this.grounded = false;
        this.webZipCooldown = 0.9;
        this.audio.playWebShoot(true);
      }
    }

    // Dodge roll with i-frames (C)
    const wantDodge = this.dodgeWasPressed || this.mobileInput.dodgePressed;
    this.dodgeWasPressed = false;
    this.mobileInput.dodgePressed = false;
    if (wantDodge && this.dodgeCooldown <= 0 && this.stamina >= 18) {
      this.dodgeTimer = 0.36;
      this.dodgeCooldown = 0.65;
      this.stamina = Math.max(0, this.stamina - 18);
      const dx = hasMove ? moveX : -Math.sin(this.playerYaw);
      const dz = hasMove ? moveZ : -Math.cos(this.playerYaw);
      this.playerVel.x = dx * 26;
      this.playerVel.z = dz * 26;
      if (this.grounded) this.playerVel.y = 6;
      this.playerYaw = Math.atan2(-dx, -dz);
      this.audio.playDodge();
    }

    // 3-hit Melee Combo Attack (F / Mobile Attack)
    const wantAttack = this.attackWasPressed || this.mobileInput.attackPressed;
    this.attackWasPressed = false;
    this.mobileInput.attackPressed = false;
    if (wantAttack && this.attackCooldown <= 0) {
      this.executeMeleeAttack();
    }

    // Web swinging attach / hold / release
    const GRAVITY = 28;
    if (webHeld && !this.isWallRunning && !this.isCeilingHanging && !this.isSwinging && this.currentAnchorCandidate) {
      // Attach web to skyscraper facade!
      if (!this.grounded || this.playerPos.y > 0.6 || inFwd >= 0) {
        const a = this.currentAnchorCandidate;
        this.isSwinging = true;
        this.swingAnchor.set(a.point.x, a.point.y, a.point.z);
        this.swingRopeLen = clamp(this.playerPos.distanceTo(this.swingAnchor) * 0.94, 14, 62);
        this.swingHandSide = Math.random() > 0.5 ? 1 : -1;
        this.swingPhase = 0;
        if (this.grounded) {
          this.playerPos.y += 1.4;
          this.playerVel.y = 9.5;
          this.grounded = false;
        }
        // Kick off forward momentum along camera direction
        if (Math.hypot(this.playerVel.x, this.playerVel.z) < 16) {
          this.playerVel.x += camFwdX * 14;
          this.playerVel.z += camFwdZ * 14;
        }
        this.doubleJumpReady = true;
        this.audio.playWebShoot(false);
        this.spawnParticles(this.swingAnchor, 6, 0xf8fafc, 5, 0.7);
      }
    } else if (!webHeld && this.isSwinging) {
      // Release web smoothly with launch arc!
      this.isSwinging = false;
      const launch = computeWebReleaseBoost(
        { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
        false
      );
      this.playerVel.set(launch.x, launch.y, launch.z);
      this.audio.playJump(true);
    }

    // Jump release from swing gives super high skyscraper launch!
    if (this.isSwinging && this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      this.isSwinging = false;
      const launch = computeWebReleaseBoost(
        { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
        true
      );
      this.playerVel.set(launch.x, launch.y, launch.z);
      this.doubleJumpReady = true;
      this.squashY = 1.24;
      this.audio.playWebShoot(true);
    }

    // Apply locomotion forces
    if (this.isSwinging) {
      this.swingPhase += dt * 4;
      const res = applyPendulumSwingStep(
        { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
        { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
        { x: this.swingAnchor.x, y: this.swingAnchor.y, z: this.swingAnchor.z },
        this.swingRopeLen,
        GRAVITY,
        { x: moveX || camFwdX * 0.7, y: 0, z: moveZ || camFwdZ * 0.7 },
        dt,
        sprintHeld
      );
      this.playerPos.set(res.pos.x, res.pos.y, res.pos.z);
      this.playerVel.set(res.vel.x, res.vel.y, res.vel.z);
      this.swingRopeLen = res.ropeLength;
      if (Math.hypot(this.playerVel.x, this.playerVel.z) > 1.5) {
        const targetYaw = Math.atan2(-this.playerVel.x, -this.playerVel.z);
        this.playerYaw = dampAngle(this.playerYaw, targetYaw, 10, dt);
      }
      this.stamina = Math.min(this.maxStamina, this.stamina + 14 * dt);
    } else if (this.isCeilingHanging) {
      // Upside-down crawling under skybridges
      this.playerVel.y = 0;
      const crawlSpeed = sprintHeld ? 11 : 6.5;
      this.playerVel.x = damp(this.playerVel.x, moveX * crawlSpeed, 12, dt);
      this.playerVel.z = damp(this.playerVel.z, moveZ * crawlSpeed, 12, dt);
      this.playerPos.x += this.playerVel.x * dt;
      this.playerPos.z += this.playerVel.z * dt;
      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = 0;
        this.isCeilingHanging = false;
        this.playerVel.y = -4;
      }
    } else if (this.isWallRunning) {
      // Vertical skyscraper wall sprint!
      const climbSpeed = sprintHeld ? 24 : 15;
      if (hasMove && inFwd > 0.05) {
        this.playerVel.y = climbSpeed;
        this.playerVel.x = damp(this.playerVel.x, moveX * 6, 8, dt);
        this.playerVel.z = damp(this.playerVel.z, moveZ * 6, 8, dt);
      } else if (inFwd < -0.1) {
        this.playerVel.y = -climbSpeed * 0.7;
      } else {
        this.playerVel.y = 0;
      }
      this.playerPos.addScaledVector(this.playerVel, dt);
      // Face wall
      if (this.wallNormal.lengthSq() > 0.5) {
        this.playerYaw = Math.atan2(this.wallNormal.x, this.wallNormal.z);
      }
      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = 0;
        this.isWallRunning = false;
        this.playerVel.x = this.wallNormal.x * 18;
        this.playerVel.z = this.wallNormal.z * 18;
        this.playerVel.y = 19;
        this.doubleJumpReady = true;
        this.audio.playJump(true);
      }
    } else {
      // Normal ground run / sprint & airborne control
      const targetSpeed = sprintHeld && this.stamina > 2 ? 20.5 : 11.5;
      if (sprintHeld && hasMove && this.grounded) {
        this.stamina = Math.max(0, this.stamina - 10 * dt);
      } else {
        this.stamina = Math.min(this.maxStamina, this.stamina + 20 * dt);
      }

      const accel = this.grounded ? 14 : 4.2;
      if (this.dodgeTimer <= 0) {
        this.playerVel.x = damp(this.playerVel.x, moveX * targetSpeed, accel, dt);
        this.playerVel.z = damp(this.playerVel.z, moveZ * targetSpeed, accel, dt);
      }

      if (hasMove && this.dodgeTimer <= 0) {
        const targetYaw = Math.atan2(-moveX, -moveZ);
        this.playerYaw = dampAngle(this.playerYaw, targetYaw, 14, dt);
      }

      // Apply gravity
      if (!this.grounded) {
        this.playerVel.y -= GRAVITY * dt;
        this.lastAirSpeed = Math.abs(this.playerVel.y);
      }

      // Jump / Double Jump with coyote time & buffering
      if (this.jumpBufferTimer > 0) {
        if (this.grounded || this.coyoteTimer > 0) {
          this.jumpBufferTimer = 0;
          this.coyoteTimer = 0;
          this.grounded = false;
          this.playerVel.y = sprintHeld ? 18.5 : 15.2;
          this.squashY = 1.24;
          this.audio.playJump(false);
        } else if (this.doubleJumpReady) {
          this.jumpBufferTimer = 0;
          this.doubleJumpReady = false;
          this.playerVel.y = 17.5;
          this.squashY = 1.2;
          this.audio.playJump(true);
          this.spawnParticles(this.playerPos, 6, 0xe2e8f0, 4, 0.65);
        }
      }

      this.playerPos.addScaledVector(this.playerVel, dt);
    }

    // Resolve world AABB collisions (ground, rooftops, walls, skybridges)
    const wasGrounded = this.grounded;
    const col = resolveWorldCollisions(
      {
        pos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
        vel: { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
        radius: 0.58,
        height: 1.85,
      },
      this.city.colliders,
      CITY_HALF_EXTENT
    );

    this.playerPos.set(col.pos.x, col.pos.y, col.pos.z);
    this.playerVel.set(col.vel.x, col.vel.y, col.vel.z);
    this.grounded = col.grounded;

    if (this.grounded) {
      if (!wasGrounded) {
        const impact = this.lastAirSpeed;
        this.squashY = clamp(1 - impact * 0.012, 0.68, 0.88);
        this.audio.playLand(impact / 35);
        if (impact > 20) {
          this.trauma = Math.min(1, this.trauma + Math.min(0.45, impact * 0.008));
          this.spawnParticles(this.playerPos, 10, 0xd1d5db, 6, 0.7);
        }
        const fd = computeFallDamage(impact);
        if (fd > 0) this.applyPlayerDamage(fd);
        this.lastAirSpeed = 0;
      }
      this.coyoteTimer = 0.12;
      this.doubleJumpReady = true;
      this.isSwinging = false;
      this.isWallRunning = false;
      this.isCeilingHanging = false;
    }

    // Engage wall run when touching a building facade while moving into it!
    if (col.wallNormal && !this.grounded && !this.isSwinging) {
      this.wallNormal.set(col.wallNormal.x, col.wallNormal.y, col.wallNormal.z);
      const intoWall = moveX * -col.wallNormal.x + moveZ * -col.wallNormal.z;
      if (intoWall > 0.25 || this.isWallRunning) {
        this.isWallRunning = true;
        this.doubleJumpReady = true;
      }
    } else if (!col.wallNormal && this.isWallRunning) {
      // Vault cleanly onto the rooftop edge!
      this.isWallRunning = false;
      this.playerVel.y = Math.max(this.playerVel.y, 11);
      this.playerVel.x += -this.wallNormal.x * 10;
      this.playerVel.z += -this.wallNormal.z * 10;
    }

    // Engage ceiling hanging beneath skybridges
    if (col.ceilingNormal && !this.grounded) {
      this.isCeilingHanging = true;
      this.isSwinging = false;
      this.isWallRunning = false;
    } else if (!col.ceilingNormal && this.isCeilingHanging) {
      this.isCeilingHanging = false;
    }

    // Squash recovery
    this.squashY = damp(this.squashY, 1, 14, dt);

    // Sync character mesh transform
    this.spiderRig.root.position.copy(this.playerPos);
    this.spiderRig.root.rotation.y = this.playerYaw;
    // Keep contact shadow flush on ground directly beneath player
    this.spiderRig.shadow.position.y = Math.max(0.03, -this.playerPos.y + 0.04);
    const shadowScale = clamp(1 - this.playerPos.y / 38, 0.25, 1);
    this.spiderRig.shadow.scale.setScalar(shadowScale);
    (this.spiderRig.shadow.material as THREE.MeshBasicMaterial).opacity = shadowScale * 0.48;

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    animateSpiderMan(this.spiderRig, {
      time: this.elapsed,
      speed: horizSpeed,
      grounded: this.grounded,
      isSwinging: this.isSwinging,
      isWallRunning: this.isWallRunning,
      isCeilingHanging: this.isCeilingHanging,
      isSprinting: sprintHeld && horizSpeed > 12,
      attackTimer: this.attackTimer,
      attackCombo: this.attackStep,
      dodgeTimer: this.dodgeTimer,
      hurtTimer: this.hurtTimer,
      swingPhase: this.swingPhase,
      handSide: this.swingHandSide,
      squashY: this.squashY,
    });

    // Update web line visual between Spider-Man's active hand and anchor
    this.spiderRig.root.updateMatrixWorld(true);
    if (this.isSwinging) {
      const handObj = this.swingHandSide === 1 ? this.spiderRig.rightHandAnchor : this.spiderRig.leftHandAnchor;
      handObj.getWorldPosition(_v1);
      const dist = _v1.distanceTo(this.swingAnchor);
      this.webLineMesh.visible = true;
      this.webLineMesh.position.copy(_v1);
      this.webLineMesh.lookAt(this.swingAnchor);
      this.webLineMesh.scale.set(1, 1, dist);
    } else {
      this.webLineMesh.visible = false;
    }

    if (this.zipLineTimer > 0) {
      this.spiderRig.rightHandAnchor.getWorldPosition(_v1);
      const dist = _v1.distanceTo(this.zipTarget);
      this.zipLineMesh.visible = true;
      this.zipLineMesh.position.copy(_v1);
      this.zipLineMesh.lookAt(this.zipTarget);
      this.zipLineMesh.scale.set(1, 1, Math.max(0.2, dist));
    } else {
      this.zipLineMesh.visible = false;
    }

    // Collect Spider-Tokens
    for (let i = 0; i < this.city.collectibles.length; i++) {
      const tok = this.city.collectibles[i];
      if (!tok.collected && this.playerPos.distanceTo(tok.mesh.position) < 3.4) {
        tok.collected = true;
        tok.mesh.visible = false;
        this.progress.collectiblesFound.push(tok.id);
        this.score += 150;
        this.hp = Math.min(this.maxHp, this.hp + 12);
        this.audio.playPickup();
        this.spawnParticles(tok.mesh.position, 14, 0xfacc15, 8, 1.0);
        this.showToast(`Жетон Паука найден! (${this.progress.collectiblesFound.length}/${this.city.collectibles.length})`, 'success', 2.8);
        this.persistProgress();
      }
    }

    // Update ambient wind & rain audio
    this.audio.updateAmbience(this.playerVel.length(), this.settings.graphics.weather, true);
  }

  private executeMeleeAttack(): void {
    this.attackTimer = 0.28;
    this.attackCooldown = 0.26;
    this.attackStep = this.attackStep === 3 ? 1 : ((this.attackStep + 1) as 1 | 2 | 3);

    // Subtle forward lunge toward nearest enemy within 7m
    let hitAny = false;
    let targetEnemy: EnemyEntity | null = null;
    let bestDist = 8.5;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const d = this.playerPos.distanceTo(e.pos);
      if (d < bestDist) {
        bestDist = d;
        targetEnemy = e;
      }
    }

    if (targetEnemy) {
      _v1.copy(targetEnemy.pos).sub(this.playerPos);
      _v1.y = 0;
      if (_v1.lengthSq() > 0.01) {
        _v1.normalize();
        this.playerYaw = Math.atan2(-_v1.x, -_v1.z);
        // Quick web-lunge step if enemy is slightly out of reach
        if (bestDist > 2.6) {
          this.playerPos.addScaledVector(_v1, Math.min(bestDist - 2.0, 2.8));
        }
      }
    }

    // Deal damage to enemies in melee arc
    const reach = this.attackStep === 3 ? 5.2 : 4.2;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const d = this.playerPos.distanceTo(e.pos);
      if (d <= reach) {
        hitAny = true;
        const dmg = calculateComboDamage(this.attackStep, this.combo, !this.grounded);
        e.hp -= dmg;
        e.hitFlash = 0.14;
        this.combo++;
        this.comboTimer = 4.2;
        this.score += getScoreWithCombo(this.attackStep === 3 ? 35 : 20, this.combo);

        const push = _v2.copy(e.pos).sub(this.playerPos).setY(0).normalize();
        e.vel.addScaledVector(push, this.attackStep === 3 ? 16 : 8);
        e.vel.y = this.attackStep === 3 ? 6 : 2;
        e.stateTimer = 0.35;

        this.spawnParticles(e.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), this.attackStep === 3 ? 16 : 9, 0xfef08a, 9, 0.9);
        this.hitstopTimer = this.attackStep === 3 ? 0.055 : 0.025;
        this.trauma = Math.min(1, this.trauma + (this.attackStep === 3 ? 0.36 : 0.18));

        if (e.hp <= 0) {
          e.state = 'ko';
          e.stateTimer = 0.7;
          e.hp = 0;
          e.hasToken = false;
          this.score += getScoreWithCombo(120, this.combo);
        }
      }
    }

    this.audio.playPunch(this.attackStep === 3 && hitAny);
  }

  private applyPlayerDamage(amount: number): void {
    if (this.dodgeTimer > 0 || this.hurtTimer > 0 || this.gameState !== 'playing') return;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtTimer = 0.42;
    this.combo = 0;
    this.trauma = Math.min(1, this.trauma + 0.42);
    this.audio.playHurt();

    if (this.hp <= 0) {
      this.persistProgress();
      this.setState('gameover');
      this.callbacks.onGameOver({
        score: this.score,
        bestScore: Math.max(this.progress.bestScore, this.score),
        missionsCompleted: this.missionsCompleted,
        crimesStopped: this.crimesStopped,
        collectiblesFound: this.progress.collectiblesFound.length,
        collectiblesTotal: this.city.collectibles.length,
        timeSurvivedSec: Math.round(this.timeSurvived),
      });
    }
  }

  private updateEnemies(dt: number): void {
    let activeAttackers = 0;
    for (const e of this.enemies) {
      if (e.hasToken && e.state !== 'ko') activeAttackers++;
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.state === 'ko') {
        e.stateTimer -= dt;
        e.vel.y -= 24 * dt;
        e.pos.addScaledVector(e.vel, dt);
        if (e.pos.y < 0) {
          e.pos.y = 0;
          e.vel.y = 0;
          e.vel.multiplyScalar(0.8);
        }
        e.rig.root.position.copy(e.pos);
        e.rig.body.rotation.x = damp(e.rig.body.rotation.x, Math.PI / 2, 10, dt);
        if (e.rig.laserLine) e.rig.laserLine.visible = false;
        if (e.stateTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Flash white on hit
      e.rig.torsoMat.emissive.setHex(e.hitFlash > 0 ? 0xffffff : 0x000000);
      e.rig.torsoMat.emissiveIntensity = e.hitFlash > 0 ? 1.1 : 0;

      // Update mini HP bar
      const pct = clamp(e.hp / e.maxHp, 0, 1);
      e.rig.hpBarFill.scale.x = Math.max(0.001, pct);
      e.rig.hpBarFill.parent!.lookAt(this.camera.position);

      const toPlayer = _v1.copy(this.playerPos).sub(e.pos);
      const dist = Math.hypot(toPlayer.x, toPlayer.z);
      const dirX = dist > 0.01 ? toPlayer.x / dist : 0;
      const dirZ = dist > 0.01 ? toPlayer.z / dist : -1;
      e.facingYaw = Math.atan2(-dirX, -dirZ);
      e.rig.root.rotation.y = e.facingYaw;

      // Apply knockback & gravity
      e.vel.x = damp(e.vel.x, 0, 8, dt);
      e.vel.z = damp(e.vel.z, 0, 8, dt);
      e.vel.y -= 24 * dt;
      e.pos.addScaledVector(e.vel, dt);
      if (e.pos.y < 0) {
        e.pos.y = 0;
        e.vel.y = 0;
      }

      // Acquire attack token (crowd limit: max 2 simultaneous attackers!)
      if (!e.hasToken && activeAttackers < 2 && e.attackCooldown <= 0 && dist < (e.type === 'shooter' ? 28 : 16)) {
        e.hasToken = true;
        activeAttackers++;
      }

      // 3 distinct AI movement/combat policies!
      if (e.state === 'telegraph') {
        e.stateTimer -= dt;
        e.rig.torsoMat.emissive.setHex(e.type === 'shooter' ? 0xfacc15 : 0xef4444);
        e.rig.torsoMat.emissiveIntensity = 0.7;
        if (e.rig.laserLine) e.rig.laserLine.visible = true;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.25;
          if (e.rig.laserLine) e.rig.laserLine.visible = false;
          if (e.type === 'shooter') {
            if (dist < 34 && Math.abs(this.playerPos.y - e.pos.y) < 10) {
              this.applyPlayerDamage(11);
            }
            this.audio.playPunch(false);
          } else if (e.type === 'heavy') {
            // Line-of-sight heavy charge
            e.vel.x = dirX * 22;
            e.vel.z = dirZ * 22;
            if (dist < 4.5 && Math.abs(this.playerPos.y - e.pos.y) < 3) {
              this.applyPlayerDamage(18);
            }
          } else {
            if (dist < 3.4 && Math.abs(this.playerPos.y - e.pos.y) < 3) {
              this.applyPlayerDamage(10);
            }
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'approach';
          e.hasToken = false;
          e.attackCooldown = e.type === 'heavy' ? 2.4 : e.type === 'shooter' ? 2.8 : 1.7;
        }
      } else if (dist < 38) {
        if (e.type === 'shooter') {
          // Kiter: keep ideal mid-range 14-20m
          if (dist < 10) {
            e.pos.x -= dirX * 4.5 * dt;
            e.pos.z -= dirZ * 4.5 * dt;
          } else if (dist > 20) {
            e.pos.x += dirX * 4.2 * dt;
            e.pos.z += dirZ * 4.2 * dt;
          }
          if (e.hasToken && dist < 26) {
            e.state = 'telegraph';
            e.stateTimer = 0.72;
            this.audio.playEnemyTelegraph();
          }
        } else {
          // Chaser (bruiser) or Heavy charger
          const moveSpd = e.type === 'heavy' ? 4.2 : 6.2;
          const engageDist = e.type === 'heavy' ? 8.5 : 2.6;
          if (dist > engageDist) {
            e.pos.x += dirX * moveSpd * dt;
            e.pos.z += dirZ * moveSpd * dt;
          } else if (e.hasToken) {
            e.state = 'telegraph';
            e.stateTimer = e.type === 'heavy' ? 0.65 : 0.48;
            this.audio.playEnemyTelegraph();
          }
        }
      }

      // Simple walk swing animation
      const walkBob = Math.sin(this.elapsed * 8 + e.id) * (dist < 36 && dist > 3 ? 0.5 : 0.05);
      e.rig.leftLeg.rotation.x = walkBob;
      e.rig.rightLeg.rotation.x = -walkBob;
      e.rig.leftArm.rotation.x = -walkBob * 0.8;
      e.rig.rightArm.rotation.x = e.state === 'telegraph' ? 1.5 : walkBob * 0.8;
      e.rig.root.position.copy(e.pos);
    }

    // Update mission progress
    if (this.activeMission) {
      if (this.activeMission.timer !== undefined) {
        this.activeMission.timer = Math.max(0, this.activeMission.timer - dt);
        if (this.activeMission.timer <= 0) {
          this.showToast('Время вышло! Попробуйте новое задание', 'danger', 3);
          this.clearMissionEntities();
          this.missionSpawnTimer = 2.5;
          return;
        }
      }

      if (this.activeMission.type === 'crime') {
        const alive = this.enemies.length;
        this.activeMission.progress = this.activeMission.target - alive;
        if (alive === 0) {
          this.completeActiveMission();
        }
      } else if (this.activeMission.type === 'rings') {
        let nextRing: RingCheckpoint | null = null;
        let done = 0;
        for (const r of this.missionRings) {
          if (r.collected) {
            done++;
            continue;
          }
          if (!nextRing) nextRing = r;
          if (this.playerPos.distanceTo(r.pos) < 6.4) {
            r.collected = true;
            r.mesh.visible = false;
            done++;
            this.score += 100;
            this.audio.playPickup();
            this.spawnParticles(r.pos, 16, 0xfacc15, 10, 1.1);
          }
        }
        this.activeMission.progress = done;
        if (nextRing) {
          this.activeMission.targetPos = { x: nextRing.pos.x, y: nextRing.pos.y, z: nextRing.pos.z };
          this.missionBeacon.position.set(nextRing.pos.x, 0, nextRing.pos.z);
        } else {
          this.completeActiveMission();
        }
      } else if (this.activeMission.type === 'delivery') {
        const tp = this.activeMission.targetPos;
        const d = Math.hypot(this.playerPos.x - tp.x, this.playerPos.z - tp.z);
        if (d < 8.5 && Math.abs(this.playerPos.y - tp.y) < 6) {
          this.completeActiveMission();
        }
      }
    } else {
      this.missionSpawnTimer -= dt;
      if (this.missionSpawnTimer <= 0) {
        this.spawnNextMission();
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.scale.setScalar(0);
      } else {
        p.vel.y -= 14 * dt;
        p.pos.addScaledVector(p.vel, dt);
        const s = (p.life / p.maxLife) * p.scale;
        _dummy.position.copy(p.pos);
        _dummy.scale.setScalar(s);
        _dummy.rotation.set(p.life * 6, p.life * 4, 0);
      }
      _dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, _dummy.matrix);
    }
    if (anyDirty) this.particleInst.instanceMatrix.needsUpdate = true;
  }

  private updateCamera(dt: number): void {
    if (this.gameState === 'title') {
      // Heroic framing: Spider-Man stands crisp on the right third while NYC skyline towers ahead!
      this.titleOrbitAngle += dt * 0.12;
      const sway = Math.sin(this.titleOrbitAngle) * 1.4;
      this.camera.position.set(this.playerPos.x - 1.9 + sway * 0.5, this.playerPos.y + 2.35, this.playerPos.z + 5.6);
      this.camera.lookAt(this.playerPos.x + 1.15, this.playerPos.y + 2.0, this.playerPos.z - 12);
      return;
    }

    // Dynamic chase camera behind Spider-Man
    const speed = this.playerVel.length();
    const targetDist = this.isSwinging ? 11.2 : clamp(7.8 + speed * 0.08, 7.6, 11.8);
    const targetHeight = this.isSwinging ? 2.4 : 2.85;

    const desiredOffsetX = Math.sin(this.camYaw) * Math.cos(this.camPitch) * targetDist;
    const desiredOffsetY = Math.sin(this.camPitch) * targetDist + targetHeight;
    const desiredOffsetZ = Math.cos(this.camYaw) * Math.cos(this.camPitch) * targetDist;

    _v1.set(
      this.playerPos.x + desiredOffsetX,
      Math.max(1.2, this.playerPos.y + desiredOffsetY),
      this.playerPos.z + desiredOffsetZ
    );

    // Pull camera inside bounds if clipped into a building wall
    const anchor = _v2.set(this.playerPos.x, this.playerPos.y + 1.6, this.playerPos.z);
    for (let i = 0; i < this.city.colliders.length; i++) {
      const b = this.city.colliders[i];
      if (
        _v1.x > b.minX - 0.8 &&
        _v1.x < b.maxX + 0.8 &&
        _v1.z > b.minZ - 0.8 &&
        _v1.z < b.maxZ + 0.8 &&
        _v1.y > b.minY &&
        _v1.y < b.maxY + 0.6
      ) {
        _v1.lerp(anchor, 0.55);
        break;
      }
    }

    this.camPos.x = damp(this.camPos.x, _v1.x, 12, dt);
    this.camPos.y = damp(this.camPos.y, _v1.y, 12, dt);
    this.camPos.z = damp(this.camPos.z, _v1.z, 12, dt);

    _v3.set(
      this.playerPos.x - Math.sin(this.camYaw) * 1.4,
      this.playerPos.y + 1.85,
      this.playerPos.z - Math.cos(this.camYaw) * 1.4
    );
    this.camLook.x = damp(this.camLook.x, _v3.x, 16, dt);
    this.camLook.y = damp(this.camLook.y, _v3.y, 16, dt);
    this.camLook.z = damp(this.camLook.z, _v3.z, 16, dt);

    this.camera.position.copy(this.camPos);

    // Decaying trauma*trauma camera shake
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    if (this.trauma > 0.01) {
      const shake = this.trauma * this.trauma;
      this.camera.position.x += (Math.random() - 0.5) * shake * 1.1;
      this.camera.position.y += (Math.random() - 0.5) * shake * 1.1;
    }

    this.camera.lookAt(this.camLook);

    // Dynamic FOV widening during high-speed web swinging!
    const targetFov = clamp(62 + (speed - 12) * 0.45, 62, 82);
    if (Math.abs(targetFov - this.currentFov) > 0.1) {
      this.currentFov = damp(this.currentFov, targetFov, 7, dt);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private drawMinimap(): void {
    const c = this.minimapCanvas;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const w = c.width;
    const h = c.height;
    const r = w / 2;
    const scale = 0.48; // pixels per world meter

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.clip();

    // River / city base
    ctx.fillStyle = '#0c1626';
    ctx.fillRect(0, 0, w, h);

    // Translate relative to player & rotate slightly? North-up is super clear for open-world navigation!
    const px = this.playerPos.x;
    const pz = this.playerPos.z;

    // Draw city roads
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 7 * scale * 2;
    for (const rp of this.city.roadPositions) {
      const sx = r + (rp - px) * scale;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();

      const sy = r + (rp - pz) * scale;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    }

    // Draw buildings footprints
    ctx.fillStyle = '#1e293b';
    for (const b of this.city.colliders) {
      if (b.minY > 0.5) continue;
      const bx = r + (b.minX - px) * scale;
      const bz = r + (b.minZ - pz) * scale;
      const bw = b.width * scale;
      const bd = b.depth * scale;
      if (bx + bw < 0 || bx > w || bz + bd < 0 || bz > h) continue;
      ctx.fillRect(bx, bz, bw, bd);
    }

    // Collectibles (gold dots)
    ctx.fillStyle = '#facc15';
    for (const tok of this.city.collectibles) {
      if (tok.collected) continue;
      const tx = r + (tok.pos.x - px) * scale;
      const tz = r + (tok.pos.z - pz) * scale;
      if (Math.hypot(tx - r, tz - r) > r - 6) continue;
      ctx.beginPath();
      ctx.arc(tx, tz, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies (crimson dots)
    ctx.fillStyle = '#ef4444';
    for (const e of this.enemies) {
      const ex = r + (e.pos.x - px) * scale;
      const ez = r + (e.pos.z - pz) * scale;
      ctx.beginPath();
      ctx.arc(ex, ez, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mission target marker (clamped to rim if far)
    if (this.activeMission) {
      const tp = this.activeMission.targetPos;
      let mx = (tp.x - px) * scale;
      let mz = (tp.z - pz) * scale;
      const md = Math.hypot(mx, mz);
      const maxR = r - 10;
      if (md > maxR) {
        mx = (mx / md) * maxR;
        mz = (mz / md) * maxR;
      }
      ctx.fillStyle = this.activeMission.type === 'rings' ? '#facc15' : this.activeMission.type === 'delivery' ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.arc(r + mx, r + mz, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Player directional chevron at center
    ctx.translate(r, r);
    ctx.rotate(-this.playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  private emitHud(): void {
    let anchorScreenX = 0.5;
    let anchorScreenY = 0.5;
    let anchorDistance = 0;
    const hasAnchor = Boolean(this.currentAnchorCandidate && this.settings.controls.autoWebAnchor);

    if (this.currentAnchorCandidate) {
      anchorDistance = Math.round(this.currentAnchorCandidate.distance);
      _proj.set(
        this.currentAnchorCandidate.point.x,
        this.currentAnchorCandidate.point.y,
        this.currentAnchorCandidate.point.z
      );
      _proj.project(this.camera);
      if (_proj.z >= -1 && _proj.z <= 1) {
        anchorScreenX = (_proj.x + 1) * 0.5;
        anchorScreenY = (1 - _proj.y) * 0.5;
      }
    }

    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      speedKmh: Math.round(this.playerVel.length() * 3.6),
      altitudeM: Math.max(0, Math.round(this.playerPos.y)),
      score: Math.round(this.score),
      bestScore: Math.round(Math.max(this.progress.bestScore, this.score)),
      combo: this.combo,
      comboTimer: this.comboTimer,
      missionsCompleted: this.missionsCompleted,
      crimesStopped: this.crimesStopped,
      collectiblesFound: this.progress.collectiblesFound.length,
      collectiblesTotal: this.city.collectibles.length,
      isSwinging: this.isSwinging,
      isWallRunning: this.isWallRunning,
      isCeilingHanging: this.isCeilingHanging,
      hasWebAnchor: hasAnchor,
      anchorScreenX,
      anchorScreenY,
      anchorDistance,
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      toastText: this.toastTimer > 0 ? this.toastText : '',
      toastKind: this.toastKind,
      timeLabel: formatTimeClock(this.cycleHour),
      weather: this.settings.graphics.weather,
      dodgeCooldown: this.dodgeCooldown,
      webZipCooldown: this.webZipCooldown,
      districtName: getDistrictName(this.playerPos.x, this.playerPos.z),
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.gameState !== 'paused' && !this.webglContextLost) {
      this.elapsed += dt;
      this.toastTimer = Math.max(0, this.toastTimer - dt);

      this.updateAtmosphere(dt);
      this.updateLivingCity(dt);

      if (this.gameState === 'playing') {
        this.timeSurvived += dt;
        if (this.hitstopTimer > 0) {
          this.hitstopTimer -= dt;
        } else {
          this.updatePlayer(dt);
          this.updateEnemies(dt);
        }
        this.updateParticles(dt);

        if (this.elapsed - this.lastSaveTime > 15) {
          this.persistProgress();
        }
      } else {
        // Gentle hero idle animation on title screen
        animateSpiderMan(this.spiderRig, {
          time: this.elapsed,
          speed: 0,
          grounded: true,
          isSwinging: false,
          isWallRunning: false,
          isCeilingHanging: false,
          isSprinting: false,
          attackTimer: 0,
          attackCombo: 1,
          dodgeTimer: 0,
          hurtTimer: 0,
          swingPhase: 0,
          handSide: 1,
          squashY: 1,
        });
      }

      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);

      // Throttled HUD & minimap updates (~10Hz — zero React reconciliation overhead!)
      if (this.gameState === 'playing' && now - this.lastHudEmit > 95) {
        this.lastHudEmit = now;
        this.emitHud();
      }
      if (this.gameState === 'playing' && now - this.lastMinimapEmit > 85) {
        this.lastMinimapEmit = now;
        this.drawMinimap();
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleBlur);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('mousedown', this.handleMouseDown);
      dom.removeEventListener('contextmenu', this.handleContextMenu);
      dom.remove();
    }

    this.city?.dispose();
    this.textures?.dispose();
    this.audio.dispose();
    this.renderer?.dispose();
  }
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}
