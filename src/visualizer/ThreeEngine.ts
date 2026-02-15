import type { AudioData } from '../constants/types';
import type * as THREE from 'three';

// ---------------------------------------------------------------------------
// Inline 3D simplex-style noise (no external dependency)
// ---------------------------------------------------------------------------

function mod289(x: number): number {
  return x - Math.floor(x / 289.0) * 289.0;
}

function permute(x: number): number {
  return mod289((x * 34.0 + 1.0) * x);
}

function noise3D(x: number, y: number, z: number): number {
  const X = Math.floor(x) & 255;
  const Y = Math.floor(y) & 255;
  const Z = Math.floor(z) & 255;
  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);
  const zf = z - Math.floor(z);

  const u = xf * xf * (3.0 - 2.0 * xf);
  const v = yf * yf * (3.0 - 2.0 * yf);
  const w = zf * zf * (3.0 - 2.0 * zf);

  const A = permute(X) + Y;
  const AA = permute(A) + Z;
  const AB = permute(A + 1) + Z;
  const B = permute(X + 1) + Y;
  const BA = permute(B) + Z;
  const BB = permute(B + 1) + Z;

  const gradHash = (hash: number, dx: number, dy: number, dz: number): number => {
    const h = hash & 15;
    const u2 = h < 8 ? dx : dy;
    const v2 = h < 4 ? dy : h === 12 || h === 14 ? dx : dz;
    return ((h & 1) === 0 ? u2 : -u2) + ((h & 2) === 0 ? v2 : -v2);
  };

  const pAA = permute(AA);
  const pAB = permute(AB);
  const pBA = permute(BA);
  const pBB = permute(BB);
  const pAA1 = permute(AA + 1);
  const pAB1 = permute(AB + 1);
  const pBA1 = permute(BA + 1);
  const pBB1 = permute(BB + 1);

  const lerp = (t: number, a: number, b: number) => a + t * (b - a);

  return lerp(
    w,
    lerp(
      v,
      lerp(u, gradHash(pAA, xf, yf, zf), gradHash(pBA, xf - 1, yf, zf)),
      lerp(u, gradHash(pAB, xf, yf - 1, zf), gradHash(pBB, xf - 1, yf - 1, zf))
    ),
    lerp(
      v,
      lerp(u, gradHash(pAA1, xf, yf, zf - 1), gradHash(pBA1, xf - 1, yf, zf - 1)),
      lerp(u, gradHash(pAB1, xf, yf - 1, zf - 1), gradHash(pBB1, xf - 1, yf - 1, zf - 1))
    )
  );
}

function fbm3D(x: number, y: number, z: number, octaves: number = 4): number {
  let value = 0.0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise3D(x * freq, y * freq, z * freq);
    amp *= 0.5;
    freq *= 2.0;
  }
  return value;
}

// ---------------------------------------------------------------------------
// GLSL shaders
// ---------------------------------------------------------------------------

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uAudioBass;
  uniform float uAudioMid;
  uniform float uAudioHigh;
  uniform float uAmplitude;

  attribute float aSize;
  attribute vec3 aVelocity;

  varying vec3 vColor;
  varying float vAlpha;

  //
  // Simple 3-D noise for GPU (hash-based, cheap)
  //
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);

    vec3 g  = step(x0.yzx, x0.xyz);
    vec3 l  = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);

    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;

    i = mod289(i);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));

    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j  = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);

    vec4 x  = x_ * ns.x + ns.yyyy;
    vec4 y  = y_ * ns.x + ns.yyyy;
    vec4 h  = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);

    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);

    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  //
  // HSL to RGB conversion
  //
  vec3 hsl2rgb(float h, float s, float l) {
    vec3 rgb = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return l + s * (rgb - 0.5) * (1.0 - abs(2.0 * l - 1.0));
  }

  void main() {
    vec3 pos = position;

    // --- Noise-driven displacement ---
    float noiseScale = 0.008;
    float timeScale  = uTime * 0.15;
    float n1 = snoise(pos * noiseScale + timeScale);
    float n2 = snoise(pos * noiseScale + timeScale + 100.0);
    float n3 = snoise(pos * noiseScale + timeScale + 200.0);

    // Bass pushes outward
    float bassExpand = uAudioBass * 30.0;
    pos += normalize(pos + 0.001) * bassExpand * (0.5 + 0.5 * n1);

    // Mid frequencies twist
    float midTwist = uAudioMid * 0.6;
    float angle = midTwist * n2 * 3.14159;
    mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
    pos.xz = rot * pos.xz;

    // High frequencies scatter
    float scatter = uAudioHigh * 25.0;
    pos += vec3(n1, n2, n3) * scatter;

    // Flow field displacement
    float flowStrength = 8.0 + uAmplitude * 20.0;
    pos.x += snoise(pos * 0.01 + vec3(timeScale, 0.0, 0.0)) * flowStrength;
    pos.y += snoise(pos * 0.01 + vec3(0.0, timeScale, 0.0)) * flowStrength;
    pos.z += snoise(pos * 0.01 + vec3(0.0, 0.0, timeScale)) * flowStrength;

    // --- Color ---
    float hue = fract(uTime * 0.02 + n1 * 0.3 + uAudioBass * 0.2);
    float saturation = 0.6 + uAudioMid * 0.4;
    float lightness = 0.35 + uAmplitude * 0.45 + n2 * 0.15;
    vColor = hsl2rgb(hue, saturation, lightness);

    // Brighten particles that are far from center (rim light effect)
    float dist = length(pos) / 100.0;
    vColor += vec3(0.1, 0.05, 0.15) * dist * uAmplitude;

    // --- Size modulation ---
    float baseSize = aSize;
    float audioSize = 1.0 + uAmplitude * 3.0 + uAudioBass * 2.0;
    float noiseSize = 0.8 + 0.4 * (0.5 + 0.5 * n3);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = baseSize * audioSize * noiseSize * (300.0 / -mvPosition.z);
    gl_PointSize = clamp(gl_PointSize, 0.5, 64.0);

    vAlpha = smoothstep(0.0, 0.15, uAmplitude) * 0.7 + 0.3;
    // Fade distant particles slightly
    vAlpha *= smoothstep(800.0, 200.0, -mvPosition.z);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Circular point with soft edge
    vec2 center = gl_PointCoord - 0.5;
    float dist = length(center);

    // Discard outside circle
    if (dist > 0.5) discard;

    // Soft glow falloff
    float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
    // Extra glow ring
    float glow = exp(-dist * 6.0) * 0.6;
    alpha += glow;

    // Core brightness
    float core = exp(-dist * 18.0) * 0.8;

    vec3 color = vColor + vec3(core);

    gl_FragColor = vec4(color, alpha * vAlpha);
  }
`;

// ---------------------------------------------------------------------------
// Particle count
// ---------------------------------------------------------------------------

const PARTICLE_COUNT = 8000;
const BOUNDS = 150.0;

// ---------------------------------------------------------------------------
// ThreeEngine class
// ---------------------------------------------------------------------------

export class ThreeEngine {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private composer: any = null; // EffectComposer (typed loosely to avoid import issues)
  private particleGeometry: THREE.BufferGeometry | null = null;
  private particleMaterial: THREE.ShaderMaterial | null = null;
  private particles: THREE.Points | null = null;
  private container: HTMLElement | null = null;
  private THREE: typeof import('three') | null = null;

  // Particle CPU-side arrays for update logic
  private positions!: Float32Array;
  private colors!: Float32Array;
  private sizes!: Float32Array;
  private velocities!: Float32Array;

  // Camera orbit state
  private cameraTheta = 0;
  private cameraPhi = Math.PI / 3;
  private cameraRadius = 300;

  // Track if initialised
  private initialised = false;

  // -----------------------------------------------------------------------
  // init
  // -----------------------------------------------------------------------

  async init(container: HTMLElement): Promise<void> {
    this.container = container;

    // Dynamic import to avoid SSR issues
    const THREE = await import('three');
    this.THREE = THREE;

    const { EffectComposer } = await import(
      'three/examples/jsm/postprocessing/EffectComposer.js'
    );
    const { RenderPass } = await import(
      'three/examples/jsm/postprocessing/RenderPass.js'
    );
    const { UnrealBloomPass } = await import(
      'three/examples/jsm/postprocessing/UnrealBloomPass.js'
    );

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // --- Renderer ---
    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    // --- Scene ---
    const scene = new THREE.Scene();
    this.scene = scene;

    // --- Camera ---
    const camera = new THREE.PerspectiveCamera(60, width / height, 1, 2000);
    camera.position.set(0, 100, 300);
    camera.lookAt(0, 0, 0);
    this.camera = camera;

    // --- Particle system ---
    this.createParticles(THREE);

    // --- Post-processing ---
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor(width / 2), Math.floor(height / 2)),
      0.8,  // strength (reduced)
      0.3,  // radius
      0.3   // threshold (higher = less bloom)
    );
    composer.addPass(bloomPass);
    this.composer = composer;

    this.initialised = true;
  }

  // -----------------------------------------------------------------------
  // Create particle system
  // -----------------------------------------------------------------------

  private createParticles(THREE: typeof import('three')): void {
    const count = PARTICLE_COUNT;

    this.positions = new Float32Array(count * 3);
    this.colors = new Float32Array(count * 3);
    this.sizes = new Float32Array(count);
    this.velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;

      // Spherical distribution with varying density
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2.0 * Math.random() - 1.0);
      const r = Math.pow(Math.random(), 0.5) * BOUNDS;

      this.positions[i3] = r * Math.sin(phi) * Math.cos(theta);
      this.positions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      this.positions[i3 + 2] = r * Math.cos(phi);

      // Initial HSL-based color (will be overridden by shader, but set a default)
      const hue = Math.random();
      const [cr, cg, cb] = hslToRgb(hue, 0.7, 0.5);
      this.colors[i3] = cr;
      this.colors[i3 + 1] = cg;
      this.colors[i3 + 2] = cb;

      // Random sizes
      this.sizes[i] = 1.0 + Math.random() * 3.0;

      // Random initial velocities
      this.velocities[i3] = (Math.random() - 0.5) * 0.5;
      this.velocities[i3 + 1] = (Math.random() - 0.5) * 0.5;
      this.velocities[i3 + 2] = (Math.random() - 0.5) * 0.5;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geometry.setAttribute('aVelocity', new THREE.BufferAttribute(this.velocities, 3));

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0.0 },
        uAudioBass: { value: 0.0 },
        uAudioMid: { value: 0.0 },
        uAudioHigh: { value: 0.0 },
        uAmplitude: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.particleGeometry = geometry;
    this.particleMaterial = material;

    const points = new THREE.Points(geometry, material);
    this.particles = points;
    this.scene!.add(points);
  }

  // -----------------------------------------------------------------------
  // update – called every animation frame
  // -----------------------------------------------------------------------

  update(audioData: AudioData, time: number): void {
    if (!this.initialised) return;

    const { bass, mid, high, amplitude } = audioData;

    // --- Update shader uniforms ---
    if (this.particleMaterial) {
      this.particleMaterial.uniforms.uTime.value = time;
      this.particleMaterial.uniforms.uAudioBass.value = bass;
      this.particleMaterial.uniforms.uAudioMid.value = mid;
      this.particleMaterial.uniforms.uAudioHigh.value = high;
      this.particleMaterial.uniforms.uAmplitude.value = amplitude;
    }

    // --- CPU-side particle update (flow field + boundary wrap) ---
    this.updateParticlePositions(audioData, time);

    // --- Camera orbit ---
    this.updateCamera(audioData, time);

    // --- Render via composer ---
    if (this.composer) {
      this.composer.render();
    }
  }

  // -----------------------------------------------------------------------
  // CPU particle position update
  // -----------------------------------------------------------------------

  private updateParticlePositions(audioData: AudioData, time: number): void {
    if (!this.particleGeometry) return;

    const posAttr = this.particleGeometry.getAttribute('position') as THREE.BufferAttribute;
    const positions = posAttr.array as Float32Array;
    const velocities = this.velocities;
    const count = PARTICLE_COUNT;
    const { bass, mid, high, amplitude } = audioData;

    const noiseTime = time * 0.08;
    const noiseScale = 0.012;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;

      let px = positions[i3];
      let py = positions[i3 + 1];
      let pz = positions[i3 + 2];

      // --- Noise-based flow field (single octave for performance) ---
      const nx = noise3D(px * noiseScale + noiseTime, py * noiseScale, pz * noiseScale);
      const ny = noise3D(px * noiseScale, py * noiseScale + noiseTime, pz * noiseScale);
      const nz = noise3D(px * noiseScale, py * noiseScale, pz * noiseScale + noiseTime);

      const flowStrength = 0.3 + amplitude * 1.5;

      velocities[i3] += nx * flowStrength * 0.1;
      velocities[i3 + 1] += ny * flowStrength * 0.1;
      velocities[i3 + 2] += nz * flowStrength * 0.1;

      // Bass amplifies movement
      const bassForce = bass * 0.8;
      velocities[i3] += nx * bassForce * 0.15;
      velocities[i3 + 1] += ny * bassForce * 0.15;
      velocities[i3 + 2] += nz * bassForce * 0.15;

      // High frequencies cause scatter / explosion
      if (high > 0.3) {
        const scatterForce = (high - 0.3) * 2.0;
        velocities[i3] += (Math.random() - 0.5) * scatterForce;
        velocities[i3 + 1] += (Math.random() - 0.5) * scatterForce;
        velocities[i3 + 2] += (Math.random() - 0.5) * scatterForce;
      }

      // Damping
      const damping = 0.96;
      velocities[i3] *= damping;
      velocities[i3 + 1] *= damping;
      velocities[i3 + 2] *= damping;

      // Apply velocity
      px += velocities[i3];
      py += velocities[i3 + 1];
      pz += velocities[i3 + 2];

      // --- Wrap around boundaries ---
      const bound = BOUNDS * 1.5;
      if (px > bound) px -= bound * 2;
      else if (px < -bound) px += bound * 2;
      if (py > bound) py -= bound * 2;
      else if (py < -bound) py += bound * 2;
      if (pz > bound) pz -= bound * 2;
      else if (pz < -bound) pz += bound * 2;

      positions[i3] = px;
      positions[i3 + 1] = py;
      positions[i3 + 2] = pz;
    }

    posAttr.needsUpdate = true;
  }

  // -----------------------------------------------------------------------
  // Camera animation (spherical orbit)
  // -----------------------------------------------------------------------

  private updateCamera(audioData: AudioData, time: number): void {
    if (!this.camera) return;

    const { amplitude, bass } = audioData;

    // Theta rotates steadily over time
    this.cameraTheta = time * 0.1;

    // Phi oscillates with a sin wave
    this.cameraPhi = Math.PI / 3 + Math.sin(time * 0.07) * 0.3;

    // Radius zooms in response to amplitude
    const targetRadius = 300 - amplitude * 80 - bass * 40;
    this.cameraRadius += (targetRadius - this.cameraRadius) * 0.05;
    this.cameraRadius = Math.max(120, Math.min(450, this.cameraRadius));

    const r = this.cameraRadius;
    const theta = this.cameraTheta;
    const phi = this.cameraPhi;

    this.camera.position.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );

    this.camera.lookAt(0, 0, 0);
  }

  // -----------------------------------------------------------------------
  // resize
  // -----------------------------------------------------------------------

  resize(width: number, height: number): void {
    if (!this.renderer || !this.camera || !this.composer) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
  }

  // -----------------------------------------------------------------------
  // dispose – full cleanup
  // -----------------------------------------------------------------------

  dispose(): void {
    if (this.particles && this.scene) {
      this.scene.remove(this.particles);
    }

    if (this.particleGeometry) {
      this.particleGeometry.dispose();
      this.particleGeometry = null;
    }

    if (this.particleMaterial) {
      this.particleMaterial.dispose();
      this.particleMaterial = null;
    }

    if (this.composer) {
      // EffectComposer disposes render targets internally
      this.composer.passes.forEach((pass: any) => {
        if (pass.dispose) pass.dispose();
      });
      this.composer = null;
    }

    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentElement) {
        this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
      }
      this.renderer = null;
    }

    this.scene = null;
    this.camera = null;
    this.particles = null;
    this.container = null;
    this.initialised = false;
  }
}

// ---------------------------------------------------------------------------
// Utility: HSL to RGB (for CPU-side initial colors)
// ---------------------------------------------------------------------------

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  let r: number, g: number, b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  return [r, g, b];
}

export default ThreeEngine;
