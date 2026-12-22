import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { ColorGradeMode } from './types';

export interface CinematicPostFx {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  gradePass: ShaderPass;
  resize: (width: number, height: number, pixelRatio: number) => void;
  update: (
    time: number,
    mode: ColorGradeMode,
    speedNorm: number,
    nightFactor: number,
    lightning: number,
    wetness: number
  ) => void;
  dispose: () => void;
}

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uWarmth: { value: 0.22 },
    uSaturation: { value: 1.16 },
    uContrast: { value: 1.09 },
    uVignette: { value: 0.36 },
    uGrain: { value: 0.022 },
    uChromatic: { value: 0.0008 },
    uShadowTint: { value: new THREE.Vector3(0.92, 0.98, 1.08) },
    uHighlightTint: { value: new THREE.Vector3(1.08, 0.99, 0.90) },
    uExposureBoost: { value: 1.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uWarmth;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uChromatic;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uExposureBoost;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 caOffset = centered * dist * uChromatic;

      float r = texture2D(tDiffuse, vUv + caOffset).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - caOffset).b;
      vec3 col = vec3(r, g, b) * uExposureBoost;

      // Filmic S-curve contrast around mid-grey
      col = max(col, vec3(0.0));
      col = (col - 0.18) * uContrast + 0.18;
      col = max(col, vec3(0.0));

      // Split-tone grading (cool teal/indigo shadows, warm golden-peach highlights)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float shadowMask = smoothstep(0.48, 0.0, luma);
      float hiMask = smoothstep(0.35, 1.05, luma);
      col = mix(col, col * uShadowTint, shadowMask * 0.55);
      col = mix(col, col * uHighlightTint, hiMask * (0.45 + uWarmth * 0.45));

      // Saturation adjustment
      float finalLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(finalLuma), col, uSaturation);

      // Subtle cinematic radial vignette
      float vig = smoothstep(0.88, 0.28, dist);
      col *= mix(1.0 - uVignette, 1.0, vig);

      // Ultra-fine organic film grain
      float grain = (rand(vUv * 512.0 + fract(uTime * 1.37)) - 0.5) * uGrain;
      col += grain;

      gl_FragColor = vec4(clamp(col, 0.0, 2.0), 1.0);
    }
  `,
};

/**
 * Real-time GPU post-processing pipeline (UnrealBloom + GTA 6 inspired split-tone film grade).
 * Only instantiated on hardware GPUs (!isSoftwareGl) so software WebGL renders crisp & responsive.
 */
export function createCinematicPostFx(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number
): CinematicPostFx {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
    0.34, // subtle photorealistic glow on headlights, windows, neons, sun halo
    0.58,
    0.82
  );
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(CinematicGradeShader);
  composer.addPass(gradePass);

  composer.addPass(new OutputPass());

  const resize = (w: number, h: number, pixelRatio: number) => {
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
  };

  const update = (
    time: number,
    mode: ColorGradeMode,
    speedNorm: number,
    nightFactor: number,
    lightning: number,
    wetness: number
  ) => {
    const u = gradePass.uniforms;
    u.uTime.value = time;
    u.uChromatic.value = 0.0007 + speedNorm * 0.0042;
    u.uExposureBoost.value = 1.0 + lightning * 0.14;

    // Bloom ramps slightly stronger at night / rain so reflections & neons gleam cinematically
    bloomPass.strength = (mode === 'neon' ? 0.52 : mode === 'cinema' ? 0.36 : 0.24) + nightFactor * 0.14 + wetness * 0.08 + lightning * 0.22;
    bloomPass.threshold = mode === 'neon' ? 0.72 : 0.82;

    if (mode === 'cinema') {
      // GTA 6 golden-peach highlights + deep teal-indigo shadows
      u.uWarmth.value = 0.28 * (1 - nightFactor * 0.45);
      u.uSaturation.value = 1.18;
      u.uContrast.value = 1.11;
      u.uVignette.value = 0.34;
      u.uGrain.value = 0.022;
      (u.uShadowTint.value as THREE.Vector3).set(0.88, 0.99, 1.1);
      (u.uHighlightTint.value as THREE.Vector3).set(1.1, 0.98, 0.88);
    } else if (mode === 'neon') {
      // Electric Vice/Midtown cyan-magenta night sheen
      u.uWarmth.value = 0.12;
      u.uSaturation.value = 1.28;
      u.uContrast.value = 1.14;
      u.uVignette.value = 0.42;
      u.uGrain.value = 0.026;
      (u.uShadowTint.value as THREE.Vector3).set(0.86, 0.94, 1.14);
      (u.uHighlightTint.value as THREE.Vector3).set(1.09, 0.92, 1.07);
    } else {
      // Clean photographic daylight balance
      u.uWarmth.value = 0.05;
      u.uSaturation.value = 1.04;
      u.uContrast.value = 1.04;
      u.uVignette.value = 0.2;
      u.uGrain.value = 0.01;
      (u.uShadowTint.value as THREE.Vector3).set(0.98, 0.99, 1.02);
      (u.uHighlightTint.value as THREE.Vector3).set(1.02, 1.01, 0.99);
    }
  };

  const dispose = () => {
    composer.dispose();
  };

  return { composer, bloomPass, gradePass, resize, update, dispose };
}
