import * as THREE from 'three';

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  update: (
    time: number,
    sunDir: THREE.Vector3,
    zenithCol: THREE.Color,
    horizonCol: THREE.Color,
    sunCol: THREE.Color,
    cloudDensity: number,
    starIntensity: number,
    lightningFlash: number,
    sunsetBand: number,
    cityBounce: number
  ) => void;
  dispose: () => void;
}

/**
 * Next-gen GLSL atmospheric sky dome inspired by GTA 6 Vice/Manhattan golden-hour cinematography:
 * multi-band Rayleigh + peach/magenta Mie horizon scattering, sun/moon corona, high cirrus + layered
 * silver-lined cumulus clouds, twinkling night stars, horizon city bounce glow, and lightning flashes.
 */
export function createSkyDome(): SkyDomeRig {
  const geo = new THREE.SphereGeometry(880, 40, 24);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.2, -0.9).normalize() },
      uZenithColor: { value: new THREE.Color(0x1b3366) },
      uHorizonColor: { value: new THREE.Color(0xf0884a) },
      uSunColor: { value: new THREE.Color(0xffe1ad) },
      uCloudDensity: { value: 0.44 },
      uStarIntensity: { value: 0.0 },
      uLightning: { value: 0.0 },
      uSunsetBand: { value: 0.9 },
      uCityBounce: { value: 0.25 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform float uCloudDensity;
      uniform float uStarIntensity;
      uniform float uLightning;
      uniform float uSunsetBand;
      uniform float uCityBounce;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDir);
        float elev = clamp(dir.y, 0.0, 1.0);

        // Multi-band Rayleigh zenith -> mid-violet/blue -> glowing horizon
        float horizonBlend = pow(1.0 - elev, 2.35);
        vec3 midBand = mix(uZenithColor, uHorizonColor, 0.42);
        vec3 sky = mix(uZenithColor, midBand, smoothstep(0.65, 0.12, elev));
        sky = mix(sky, uHorizonColor, horizonBlend);

        // Iconic GTA 6 golden-peach atmospheric belt during dusk/dawn
        float belt = exp(-elev * 5.8) * uSunsetBand;
        float sunAzimuth = pow(max(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(sunDir.x, 0.0, sunDir.z))), 0.0), 1.6);
        vec3 peachRose = mix(vec3(0.95, 0.56, 0.44), vec3(1.0, 0.78, 0.42), sunAzimuth);
        sky += peachRose * belt * 0.56;

        // Warm sodium-vapor city glow reflecting into the low sky dome at night
        sky += vec3(0.28, 0.16, 0.22) * exp(-elev * 6.5) * uCityBounce;

        // Sun / Moon Mie forward scatter glow + razor crisp disc
        float sunDot = max(dot(dir, sunDir), 0.0);
        float wideScatter = pow(sunDot, 4.0) * 0.34;
        float halo = pow(sunDot, 14.0) * 0.56;
        float corona = pow(sunDot, 100.0) * 0.96;
        float disc = smoothstep(0.9982, 0.9994, sunDot) * 2.1;
        sky += uSunColor * (wideScatter + halo + corona + disc);

        // Subtle atmospheric horizon sun-shaft striations
        if (dir.y > 0.0 && sunDot > 0.25) {
          float shaftAngle = atan(dir.y - sunDir.y, dir.x - sunDir.x);
          float ray = pow(max(0.0, sin(shaftAngle * 11.0 + uTime * 0.08)), 6.0);
          sky += uSunColor * ray * pow(sunDot, 8.0) * 0.11 * (0.4 + uSunsetBand * 0.6);
        }

        // Crisp multi-brightness twinkling night starfield
        if (uStarIntensity > 0.01 && dir.y > 0.05) {
          vec2 starUv = floor(dir.xz / max(0.16, dir.y) * 118.0);
          float s = hash(starUv);
          if (s > 0.9938) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.6 + s * 180.0);
            float warmTint = hash(starUv + 9.2);
            vec3 starCol = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.93, 0.80), warmTint);
            sky += starCol * twinkle * uStarIntensity * smoothstep(0.05, 0.36, dir.y) * (0.65 + (s - 0.9938) * 140.0);
          }
        }

        // High-altitude wispy cirrus streaks
        if (dir.y > 0.04) {
          vec2 cirrusUv = dir.xz / (dir.y + 0.18) * 2.15;
          cirrusUv = vec2(cirrusUv.x * 1.8, cirrusUv.y * 0.6) + vec2(uTime * 0.008, uTime * 0.002);
          float c = fbm(cirrusUv);
          float cMask = smoothstep(0.56, 0.82, c) * smoothstep(0.04, 0.25, dir.y);
          vec3 cCol = mix(uHorizonColor * 1.15, uSunColor * 1.4, 0.4 + pow(sunDot, 3.0) * 0.5);
          sky = mix(sky, cCol, cMask * 0.3 * (1.0 - uCloudDensity * 0.35));
        }

        // Sculpted lower volumetric-style cumulus clouds with self-shadow & golden silver-lining rim!
        if (dir.y > 0.015) {
          vec2 cloudUv = dir.xz / (dir.y + 0.20) * 1.38;
          cloudUv += vec2(uTime * 0.013, uTime * 0.0045);
          float n = fbm(cloudUv);
          float nLit = fbm(cloudUv + normalize(sunDir.xz + vec2(0.001)) * 0.14);
          float cloudMask = smoothstep(0.45 - uCloudDensity * 0.16, 0.77, n);
          float fadeHorizon = smoothstep(0.015, 0.22, dir.y);

          float lightGrad = clamp((n - nLit) * 3.0 + 0.58, 0.0, 1.0);
          float silverRim = pow(sunDot, 5.0) * smoothstep(0.42, 0.62, n) * (1.0 - smoothstep(0.62, 0.82, n));

          vec3 cloudShadow = mix(uZenithColor * 0.85, uHorizonColor * 0.78, 0.52) + vec3(0.18, 0.12, 0.14) * uSunsetBand;
          vec3 cloudLit = mix(vec3(0.96, 0.96, 1.0), uSunColor * 1.35, 0.55 + pow(sunDot, 3.0) * 0.35);
          vec3 cloudCol = mix(cloudShadow, cloudLit, lightGrad);
          cloudCol += uSunColor * silverRim * 0.95;

          sky = mix(sky, cloudCol, cloudMask * fadeHorizon * (0.54 + uCloudDensity * 0.36));
        }

        // Lightning storm sky flash
        sky += vec3(0.75, 0.86, 1.0) * uLightning * 0.78;

        // Soft warm reflection bounce just below horizon
        if (dir.y < 0.0) {
          sky = mix(uHorizonColor * 0.72, uZenithColor * 0.28, clamp(-dir.y * 4.5, 0.0, 1.0));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  const update = (
    time: number,
    sunDir: THREE.Vector3,
    zenithCol: THREE.Color,
    horizonCol: THREE.Color,
    sunCol: THREE.Color,
    cloudDensity: number,
    starIntensity: number,
    lightningFlash: number,
    sunsetBand: number,
    cityBounce: number
  ) => {
    material.uniforms.uTime.value = time;
    material.uniforms.uSunDir.value.copy(sunDir).normalize();
    material.uniforms.uZenithColor.value.copy(zenithCol);
    material.uniforms.uHorizonColor.value.copy(horizonCol);
    material.uniforms.uSunColor.value.copy(sunCol);
    material.uniforms.uCloudDensity.value = cloudDensity;
    material.uniforms.uStarIntensity.value = starIntensity;
    material.uniforms.uLightning.value = lightningFlash;
    material.uniforms.uSunsetBand.value = sunsetBand;
    material.uniforms.uCityBounce.value = cityBounce;
  };

  const dispose = () => {
    geo.dispose();
    material.dispose();
  };

  return { mesh, material, update, dispose };
}
