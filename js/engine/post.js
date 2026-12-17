// HDR 后处理管线（纯 JS + 自定义 GLSL）：
//   HalfFloat + 4x MSAA 场景缓冲 → 亮部提取 → 三级高斯辉光 → ACES 色调映射
//   → 色差 / 冷暖分离调色 / 暗角 / 胶片颗粒 / 受击闪白。
import * as THREE from '../../vendor/three.module.js';

const VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const BRIGHT_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse;
uniform float uThreshold;
uniform float uKnee;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 0.0001);
  float contrib = max(soft, br - uThreshold) / max(br, 0.0001);
  gl_FragColor = vec4(c * contrib, 1.0);
}`;

const COPY_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse;
varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.0); }`;

const BLUR_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 uDirection;
varying vec2 vUv;
void main() {
  // 9-tap gaussian (sigma≈2.4) —— 双通道 H/V 分离模糊
  vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
  sum += texture2D(tDiffuse, vUv + uDirection * 1.384615).rgb * 0.316216;
  sum += texture2D(tDiffuse, vUv - uDirection * 1.384615).rgb * 0.316216;
  sum += texture2D(tDiffuse, vUv + uDirection * 3.230769).rgb * 0.070270;
  sum += texture2D(tDiffuse, vUv - uDirection * 3.230769).rgb * 0.070270;
  // 远端补两枚大半径采样，让辉光更柔
  sum += texture2D(tDiffuse, vUv + uDirection * 5.6).rgb * 0.022;
  sum += texture2D(tDiffuse, vUv - uDirection * 5.6).rgb * 0.022;
  sum *= 0.92;
  gl_FragColor = vec4(sum, 1.0);
}`;

const COMPOSITE_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tScene;
uniform sampler2D tBloom0;
uniform sampler2D tBloom1;
uniform sampler2D tBloom2;
uniform float uTime;
uniform vec2 uResolution;
uniform float uExposure;
uniform float uBloom;
uniform float uAberration;
uniform float uVignette;
uniform float uGrain;
uniform vec3 uFlashColor;
uniform float uFlash;
uniform float uDesaturate;
varying vec2 vUv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec2 uv = vUv;
  vec2 center = uv - 0.5;
  float r2 = dot(center, center);
  float ab = (0.0009 + uAberration * 0.014) * r2 * 4.0;
  vec3 col;
  col.r = texture2D(tScene, uv + center * ab).r;
  col.g = texture2D(tScene, uv).g;
  col.b = texture2D(tScene, uv - center * ab).b;

  // 辉光三档合成（宽/中/窄）
  vec3 bloom = texture2D(tBloom0, uv).rgb * 0.55
             + texture2D(tBloom1, uv).rgb * 0.42
             + texture2D(tBloom2, uv).rgb * 0.36;
  col += bloom * uBloom;

  // 曝光 + 电影级色调映射
  col *= uExposure;
  col += uFlashColor * uFlash;
  col = aces(col);

  // 调色：阴影偏冷青，高光偏暖金，轻微提饱和
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, 1.10 - uDesaturate * 0.6);
  col += vec3(-0.014, 0.004, 0.032) * (1.0 - smoothstep(0.0, 0.42, l));
  col += vec3(0.030, 0.012, -0.016) * smoothstep(0.5, 1.0, l);
  col = clamp(col, 0.0, 1.0);
  // 胶片感轻提黑位
  col = col * 0.965 + 0.018;

  // 暗角
  float vig = smoothstep(0.92, 0.22, length(center * vec2(1.0, 0.92)));
  col *= mix(1.0 - 0.55 * uVignette, 1.0, vig);

  // 胶片颗粒
  float g = hash(uv * uResolution + fract(uTime * 7.0) * vec2(12.9898, 78.233));
  col += (g - 0.5) * uGrain;

  col = max(col, vec3(0.0));
  // 线性 → sRGB
  vec3 lo = col * 12.92;
  vec3 hi = 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055;
  col = mix(lo, hi, step(vec3(0.0031308), col));
  gl_FragColor = vec4(col, 1.0);
}`;

export class PostProcessor {
  constructor(renderer) {
    this.renderer = renderer;
    this.width = 0;
    this.height = 0;
    this.pixelRatio = 1;
    this._targets = [];
    this._quadScene = new THREE.Scene();
    this._quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this._quad = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
    this._quad.frustumCulled = false;
    this._quadScene.add(this._quad);

    const mk = (frag, uniforms) => new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false,
    });
    this.brightMat = mk(BRIGHT_FRAG, { tDiffuse: { value: null }, uThreshold: { value: 1.28 }, uKnee: { value: 0.38 } });
    this.copyMat = mk(COPY_FRAG, { tDiffuse: { value: null } });
    this.blurMat = mk(BLUR_FRAG, { tDiffuse: { value: null }, uDirection: { value: new THREE.Vector2() } });
    this.compositeMat = mk(COMPOSITE_FRAG, {
      tScene: { value: null }, tBloom0: { value: null }, tBloom1: { value: null }, tBloom2: { value: null },
      uTime: { value: 0 }, uResolution: { value: new THREE.Vector2(1, 1) },
      uExposure: { value: 1.02 }, uBloom: { value: 0.9 }, uAberration: { value: 0.0 },
      uVignette: { value: 0.85 }, uGrain: { value: 0.022 },
      uFlashColor: { value: new THREE.Color(1, 1, 1) }, uFlash: { value: 0 },
      uDesaturate: { value: 0 },
    });
    this.uniforms = this.compositeMat.uniforms;
  }

  _rt(w, h, opts = {}) {
    const rt = new THREE.WebGLRenderTarget(Math.max(2, Math.floor(w)), Math.max(2, Math.floor(h)), {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: opts.depth !== false,
      stencilBuffer: false,
      samples: opts.samples || 0,
    });
    rt.texture.generateMipmaps = false;
    return rt;
  }

  setSize(cssW, cssH, dpr = 1) {
    const budget = 2560;
    let ratio = Math.min(dpr, 1.6);
    if (cssW * ratio > budget) ratio = budget / cssW;
    const pw = Math.max(320, Math.floor(cssW * ratio));
    const ph = Math.max(180, Math.floor(cssH * ratio));
    if (pw === this.width && ph === this.height) return;
    this.width = pw; this.height = ph; this.pixelRatio = ratio;
    this.disposeTargets();
    this.sceneRT = this._rt(pw, ph, { samples: 4, depth: true });
    this.levels = [];
    const counts = [2, 4, 8];
    for (let i = 0; i < 3; i++) {
      const w = Math.max(8, Math.floor(pw / counts[i]));
      const h = Math.max(8, Math.floor(ph / counts[i]));
      this.levels.push({ w, h, a: this._rt(w, h, { depth: false }), b: this._rt(w, h, { depth: false }) });
    }
    this.uniforms.uResolution.value.set(pw, ph);
  }

  disposeTargets() {
    if (this.sceneRT) { this.sceneRT.dispose(); this.sceneRT = null; }
    if (this.levels) for (const l of this.levels) { l.a.dispose(); l.b.dispose(); }
    this.levels = null;
  }

  _pass(material, target) {
    this._quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this._quadScene, this._quadCam);
  }

  render(scene, camera, time) {
    const r = this.renderer;
    if (!this.sceneRT) return;
    const prevAutoClear = r.autoClear;
    r.autoClear = true;
    // 1) 场景 → HDR MSAA 缓冲
    r.setRenderTarget(this.sceneRT);
    r.clear();
    r.render(scene, camera);

    // 2) 亮部提取 → 第 0 级
    const L = this.levels;
    this.brightMat.uniforms.tDiffuse.value = this.sceneRT.texture;
    this._pass(this.brightMat, L[0].a);
    this._blurLevel(L[0], 1.0);

    // 3) 逐级降采样 + 模糊
    for (let i = 1; i < L.length; i++) {
      this.copyMat.uniforms.tDiffuse.value = L[i - 1].a.texture;
      this._pass(this.copyMat, L[i].a);
      this._blurLevel(L[i], 1.15);
    }

    // 4) 合成到屏幕
    const u = this.uniforms;
    u.tScene.value = this.sceneRT.texture;
    u.tBloom0.value = L[0].a.texture;
    u.tBloom1.value = L[1].a.texture;
    u.tBloom2.value = L[2].a.texture;
    u.uTime.value = time;
    r.setRenderTarget(null);
    this._pass(this.compositeMat, null);
    r.autoClear = prevAutoClear;
  }

  _blurLevel(level, spread) {
    this.blurMat.uniforms.tDiffuse.value = level.a.texture;
    this.blurMat.uniforms.uDirection.value.set(spread / level.w, 0);
    this._pass(this.blurMat, level.b);
    this.blurMat.uniforms.tDiffuse.value = level.b.texture;
    this.blurMat.uniforms.uDirection.value.set(0, spread / level.h);
    this._pass(this.blurMat, level.a);
  }
}
