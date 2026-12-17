// 月蚀祭坛 · 星穹古战场 —— 程序化场景、平面反射、体积光、天穹与氛围
import * as THREE from '../vendor/three.module.js';
import { getTextures } from './engine/textures.js';
import { rad, TAU, clamp, lerp, ellipsoid } from './models/geometry.js';

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FRAG = /* glsl */`
precision highp float;
uniform float uTime;
uniform sampler2D tNoise;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.25, 1.0);
  vec3 zenith = vec3(0.0015, 0.0028, 0.009);
  vec3 mid = vec3(0.0045, 0.0095, 0.028);
  vec3 horizon = vec3(0.014, 0.024, 0.056);
  vec3 col = mix(horizon, mid, smoothstep(-0.02, 0.35, h));
  col = mix(col, zenith, smoothstep(0.25, 0.95, h));
  vec3 moonDir = normalize(vec3(-0.34, 0.36, -0.87));
  vec3 sunDir = normalize(vec3(0.42, 0.08, -0.9));
  float md = max(dot(d, moonDir), 0.0);
  float sd = max(dot(d, sunDir), 0.0);
  col += vec3(0.024, 0.07, 0.15) * pow(md, 9.0) * 0.8;
  col += vec3(0.008, 0.022, 0.052) * pow(md, 3.0) * 0.32;
  col += vec3(0.26, 0.1, 0.03) * pow(sd, 16.0) * 0.8;
  col += vec3(0.05, 0.018, 0.006) * pow(sd, 5.0) * 0.28;
  vec2 uv = vec2(atan(d.z, d.x) / 6.28318 + 0.5, d.y * 0.9 + 0.1);
  float n1 = texture2D(tNoise, uv * vec2(3.0, 1.6) + vec2(uTime * 0.004, 0.0)).r;
  float n2 = texture2D(tNoise, uv * vec2(6.0, 3.2) - vec2(uTime * 0.006, 0.02)).r;
  float neb = smoothstep(0.54, 0.88, n1 * 0.62 + n2 * 0.38);
  col += mix(vec3(0.004, 0.024, 0.05), vec3(0.04, 0.012, 0.055), smoothstep(-0.2, 0.7, d.x)) * neb * smoothstep(0.05, 0.5, h) * 0.65;
  col += vec3(0.014, 0.026, 0.05) * exp(-abs(h) * 26.0) * 0.55;
  col *= 0.34;
  gl_FragColor = vec4(col, 1.0);
}`;

const CLOUD_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tNoise;
uniform float uTime;
varying vec3 vWorldPos;
varying vec2 vUv;
void main() {
  vec2 p = vWorldPos.xz * 0.016;
  float t = uTime * 0.012;
  float n1 = texture2D(tNoise, p + vec2(t, t * 0.35)).r;
  float n2 = texture2D(tNoise, p * 2.3 + vec2(-t * 0.8, 0.2 + t * 0.2)).r;
  float n3 = texture2D(tNoise, p * 4.7 + vec2(t * 1.2, -t * 0.5)).r;
  float f = n1 * 0.55 + n2 * 0.3 + n3 * 0.15;
  float a = smoothstep(0.40, 0.78, f);
  vec3 dark = vec3(0.002, 0.004, 0.012);
  vec3 light = vec3(0.012, 0.022, 0.05);
  vec3 col = mix(dark, light, smoothstep(0.45, 0.9, f));
  float wx = smoothstep(-0.4, 0.95, normalize(vWorldPos.xz).x);
  col += vec3(0.085, 0.034, 0.012) * wx * smoothstep(0.55, 0.95, f) * 0.32;
  col += vec3(0.014, 0.04, 0.075) * (1.0 - wx) * smoothstep(0.55, 0.95, f) * 0.28;
  gl_FragColor = vec4(col, a * 0.88);
}`;

const CONE_FRAG = /* glsl */`
precision highp float;
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;
uniform sampler2D tNoise;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  float facing = abs(dot(normalize(vNormalV), normalize(-vViewPos)));
  float soft = smoothstep(0.08, 0.92, facing);
  float fade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y) * 0.65);
  float n = texture2D(tNoise, vec2(vUv.x * 2.4 + uTime * 0.025, vUv.y * 1.3 - uTime * 0.018)).r;
  float streak = 0.72 + 0.28 * n;
  gl_FragColor = vec4(uColor * soft * fade * streak * uIntensity, 1.0);
}`;

const RUNE_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tRune;
uniform float uTime;
uniform float uPulse;
uniform vec3 uCool;
uniform vec3 uWarm;
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vec2 uv = vUv - 0.5;
  float ang = uTime * 0.018;
  float c = cos(ang), s = sin(ang);
  uv = mat2(c, -s, s, c) * uv + 0.5;
  float a = texture2D(tRune, uv).a;
  float wx = smoothstep(-3.5, 3.5, vWorldPos.x);
  vec3 tint = mix(uCool, uWarm, wx);
  float wave = 0.72 + 0.28 * sin(uTime * 1.5 - length(vWorldPos.xz) * 0.55);
  float rim = 1.0 - smoothstep(0.34, 0.5, length(vUv - 0.5));
  gl_FragColor = vec4(tint * a * wave * (0.5 + uPulse * 0.7) * (0.45 + 0.55 * rim) * 0.95, 1.0);
}`;

const SIGIL_FRAG = /* glsl */`
precision highp float;
uniform vec3 uColor;
uniform float uTime;
uniform float uLevel;
uniform sampler2D tRune;
varying vec2 vUv;
void main() {
  vec2 uv = vUv - 0.5;
  float ang = uTime * 0.22;
  float c = cos(ang), s = sin(ang);
  uv = mat2(c, -s, s, c) * uv + 0.5;
  float a = texture2D(tRune, uv).a;
  float r = length(vUv - 0.5);
  float edge = 1.0 - smoothstep(0.42, 0.5, r);
  float pulse = 0.55 + 0.45 * sin(uTime * 2.2 + r * 9.0);
  gl_FragColor = vec4(uColor * a * edge * (0.5 + uLevel * 0.9) * pulse * 1.05, 1.0);
}`;

const REFLECT_VERT = /* glsl */`
uniform mat4 uTextureMatrix;
varying vec4 vUv4;
varying vec3 vWorldPos;
varying vec3 vViewDir;
void main() {
  vUv4 = uTextureMatrix * vec4(position, 1.0);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vViewDir = cameraPosition - wp.xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const REFLECT_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tReflect;
uniform sampler2D tNoise;
uniform float uTime;
uniform float uStrength;
varying vec4 vUv4;
varying vec3 vWorldPos;
varying vec3 vViewDir;
void main() {
  vec2 uv = vUv4.xy / max(vUv4.w, 0.0001);
  vec2 nuv = vWorldPos.xz * 0.15;
  float n1 = texture2D(tNoise, nuv + vec2(uTime * 0.008, -uTime * 0.012)).r;
  float n2 = texture2D(tNoise, nuv * 2.4 + vec2(-uTime * 0.014, uTime * 0.008)).r;
  float puddle = smoothstep(0.36, 0.7, n1 * 0.62 + n2 * 0.38);
  vec2 dist = (vec2(n1, n2) - 0.5) * vec2(0.018, 0.026) * (0.45 + puddle);
  vec2 c = uv - 0.5;
  float blur = mix(0.017, 0.006, puddle);
  vec3 refl = vec3(0.0);
  for (int i = 0; i < 7; i++) {
    float f = float(i) / 6.0;
    vec2 o = c * blur * (f * 2.0 - 1.0) + vec2(0.0, (f - 0.5) * 0.006) + dist;
    refl += texture2D(tReflect, uv + o).rgb;
  }
  refl /= 7.0;
  refl = refl / (1.0 + refl * 0.85);
  vec3 V = normalize(vViewDir);
  float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.6);
  float alpha = mix(0.07, 0.42, puddle) * (0.3 + 0.7 * fres) * uStrength;
  gl_FragColor = vec4(refl * alpha * vec3(0.86, 0.94, 1.06), 1.0);
}`;

export class Arena {
  constructor(scene, renderer, opts = {}) {
    this.scene = scene;
    this.renderer = renderer;
    this.T = getTextures();
    this.playerPos = opts.playerPos || new THREE.Vector3(1.85, 0, 3.15);
    this.enemyPos = opts.enemyPos || new THREE.Vector3(-1.45, 0, -2.75);
    this.center = new THREE.Vector3(0.15, 0, 0.2);
    this.time = 0;
    this.rockItems = [];
    this.flames = [];
    this.gateRings = [];
    this.sigils = {};
    this._reflectCam = new THREE.PerspectiveCamera();
    this._texMatrix = new THREE.Matrix4();
    this._tmp = {
      plane: new THREE.Plane(), normal: new THREE.Vector3(), worldPos: new THREE.Vector3(), camPos: new THREE.Vector3(),
      rot: new THREE.Matrix4(), look: new THREE.Vector3(), view: new THREE.Vector3(), target: new THREE.Vector3(),
      q: new THREE.Vector4(), clip: new THREE.Vector4(),
    };
    this.reflectRT = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
    this.reflectRT.texture.generateMipmaps = false;
    this._reflectionReady = false;
    this.materials = {};
    this.build();
  }

  _mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.1, ...opts });
  }

  build() {
    this.scene.fog = new THREE.FogExp2(0x0a1024, 0.0155);
    this._buildEnv();
    this._buildSky();
    this._buildCelestial();
    this._buildLights();
    this._buildFloor();
    this._buildGates();
    this._buildPillars();
    this._buildBraziers();
    this._buildRocksAndMist();
    this._buildVolumetrics();
    this._buildMotes();
    this._buildPetSigils();
  }

  // ── 环境反射贴图（程序化 equirect → PMREM） ──
  _buildEnv() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#111b3d'); g.addColorStop(0.38, '#2a4a80'); g.addColorStop(0.5, '#a9c7ee');
    g.addColorStop(0.56, '#463c54'); g.addColorStop(1, '#090c16');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    const blob = (cx, cy, r, col) => {
      const gg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      gg.addColorStop(0, col); gg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gg; x.fillRect(0, 0, 1024, 512);
    };
    blob(180, 140, 220, 'rgba(120,200,255,0.95)');
    blob(850, 210, 230, 'rgba(255,170,80,0.9)');
    blob(520, 60, 160, 'rgba(210,230,255,0.65)');
    blob(520, 330, 280, 'rgba(30,50,100,0.55)');
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.scene.environment = pmrem.fromEquirectangular(tex).texture;
    this.scene.environmentIntensity = 0.9;
    pmrem.dispose(); tex.dispose();
  }

  _buildSky() {
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: { uTime: { value: 0 }, tNoise: { value: this.T.noise } },
    });
    this.skyMat = skyMat;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(95, 48, 32), skyMat);
    sky.renderOrder = -1000;
    this.scene.add(sky);
    this.sky = sky;

    // 星空
    const N = 1500;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), ph = new Float32Array(N);
    let seed = 9911;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < N; i++) {
      const th = rnd() * TAU, u = rnd() * 0.92 + 0.06;
      const r = 78 + rnd() * 10;
      const y = Math.sqrt(1 - u * u + 1e-4) * 0.75 + 0.08;
      pos[i * 3] = Math.cos(th) * Math.sqrt(Math.max(0, 1 - y * y)) * r;
      pos[i * 3 + 1] = y * r;
      pos[i * 3 + 2] = Math.sin(th) * Math.sqrt(Math.max(0, 1 - y * y)) * r;
      const warm = rnd() < 0.18;
      const b = 0.65 + rnd() * 1.9;
      col[i * 3] = (warm ? 1.0 : 0.72 + rnd() * 0.28) * b;
      col[i * 3 + 1] = (warm ? 0.74 : 0.84 + rnd() * 0.16) * b;
      col[i * 3 + 2] = (warm ? 0.45 : 1.0) * b;
      ph[i] = rnd();
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    sg.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    const starMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, tSpark: { value: this.T.spark } },
      vertexShader: `attribute float aPhase; attribute vec3 color; uniform float uTime; varying vec3 vColor; varying float vTw;
        void main(){ vColor = color; vTw = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.4 + aPhase * 40.0)); vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = (1.5 + aPhase * 3.0) * (120.0 / max(10.0, -mv.z)) * 2.15; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D tSpark; varying vec3 vColor; varying float vTw; void main(){ vec4 t = texture2D(tSpark, gl_PointCoord); gl_FragColor = vec4(vColor * vTw * 1.85, t.a); }`,
    });
    const stars = new THREE.Points(sg, starMat);
    stars.frustumCulled = false;
    stars.renderOrder = -990;
    this.scene.add(stars);
    this.starMat = starMat;

    // 云海
    const cloudMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { tNoise: { value: this.T.softNoise }, uTime: { value: 0 } },
      vertexShader: `varying vec3 vWorldPos; varying vec2 vUv; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: CLOUD_FRAG,
    });
    this.cloudMat = cloudMat;
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(240, 240, 1, 1), cloudMat);
    cloud.rotation.x = -Math.PI / 2;
    cloud.position.set(0, -2.6, -30);
    cloud.renderOrder = -980;
    this.scene.add(cloud);
  }

  _buildCelestial() {
    // 月蚀：程序化弯月（片元着色器绘制月牙、月海与冷色光晕）
    const crescentMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, fog: false,
      uniforms: { tNoise: { value: this.T.noise } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `precision highp float; uniform sampler2D tNoise; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * 2.0; float r = length(p);
          float halo = exp(-r * 3.4) * 0.34 + exp(-r * 8.0) * 0.24;
          vec3 col = vec3(0.12, 0.28, 0.58) * halo;
          float disc = smoothstep(0.37, 0.358, r);
          vec2 pc = p - vec2(0.14, 0.075); float rc = length(pc);
          float cut = smoothstep(0.352, 0.34, rc);
          float crescent = disc * (1.0 - cut);
          float tex = 0.7 + 0.3 * texture2D(tNoise, vUv * 2.6 + 0.13).r;
          col += vec3(0.5, 0.82, 1.25) * crescent * tex * 1.05;
          col += vec3(0.25, 0.55, 1.05) * smoothstep(0.44, 0.36, r) * 0.18;
          float alpha = clamp(halo * 0.9 + crescent + smoothstep(0.44, 0.36, r) * 0.18, 0.0, 1.0);
          gl_FragColor = vec4(col, alpha);
        }`,
    });
    this.moonCrescentMat = crescentMat;
    const moonQuad = new THREE.Mesh(new THREE.PlaneGeometry(23, 23), crescentMat);
    moonQuad.position.set(-17.8, 22.6, -56.5);
    moonQuad.lookAt(0.7, 4.4, 12.0);
    moonQuad.renderOrder = -995;
    this.scene.add(moonQuad);
    const moonGroup = new THREE.Group();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.T.flare, color: 0x6fc4ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false, fog: false }));
    halo.position.set(-17.5, 22.7, -60);
    halo.scale.set(19, 19, 1);
    const halo2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.T.glow, color: 0x77c6ff, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false, fog: false }));
    halo2.position.set(-17.5, 22.7, -60.5);
    halo2.scale.set(24, 24, 1);
    moonGroup.add(halo2, halo);
    this.scene.add(moonGroup);
    this.moonHalo = halo;

    // 暖日余晖（右后地平线）
    const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.T.glow, color: 0xff9a3c, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false, fog: false }));
    sunGlow.position.set(25, 7, -62); sunGlow.scale.set(19, 19, 1);
    const sunFlare = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.T.flare, color: 0xffc06a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.26, depthWrite: false, toneMapped: false, fog: false }));
    sunFlare.position.set(25, 7, -61.5); sunFlare.scale.set(13, 13, 1);
    const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(3.0, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.3, 0.06), toneMapped: false, fog: false }));
    sunDisc.position.set(26, 5.2, -62);
    this.scene.add(sunGlow, sunFlare, sunDisc);
    this.sunGlow = sunGlow;
  }

  _buildLights() {
    const hemi = new THREE.HemisphereLight(0x86b4ff, 0x1a1326, 0.26);
    this.scene.add(hemi);

    // 冷色主光（月侧，投影）
    const key = new THREE.DirectionalLight(0xcfe2ff, 1.06);
    key.position.set(-7.5, 13.5, 8.0);
    key.target.position.set(0.2, 0.8, 0.1);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -11; key.shadow.camera.right = 11;
    key.shadow.camera.top = 11; key.shadow.camera.bottom = -8;
    key.shadow.camera.near = 1; key.shadow.camera.far = 38;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 2.5;
    this.scene.add(key, key.target);
    this.keyLight = key;

    // 暖色辅光（日侧）
    const warm = new THREE.DirectionalLight(0xffb35e, 0.55);
    warm.position.set(9, 6.5, 3.5);
    warm.target.position.set(0.4, 1.2, 0.2);
    this.scene.add(warm, warm.target);

    // 冷色轮廓光（后上）
    const rim = new THREE.DirectionalLight(0x6cc4ff, 0.66);
    rim.position.set(-3, 8, -9);
    rim.target.position.set(0.2, 1.4, 0.2);
    this.scene.add(rim, rim.target);

    // 聚焦主光：月照神武月，日耀战无炎
    const spCool = new THREE.SpotLight(0x8fd8ff, 50, 22, 0.52, 0.7, 2);
    spCool.position.set(-5.5, 9.5, -6.5);
    spCool.target.position.copy(this.enemyPos).add(new THREE.Vector3(0, 1.5, 0));
    this.scene.add(spCool, spCool.target);
    const spWarm = new THREE.SpotLight(0xffc070, 58, 22, 0.52, 0.7, 2);
    spWarm.position.set(5.0, 9.0, 8.0);
    spWarm.target.position.copy(this.playerPos).add(new THREE.Vector3(0, 1.6, 0));
    this.scene.add(spWarm, spWarm.target);
    this.spotCool = spCool; this.spotWarm = spWarm;
  }

  _buildFloor() {
    const T = this.T;
    const stoneTex = T.stone.clone();
    stoneTex.needsUpdate = true;
    stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
    stoneTex.repeat.set(3.2, 3.2);

    // 基底圆台
    const floorMat = new THREE.MeshStandardMaterial({
      map: stoneTex, color: 0x4a5570, roughness: 0.54, metalness: 0.22, bumpMap: stoneTex, bumpScale: 0.35, envMapIntensity: 0.5,
    });
    const floorBase = new THREE.Mesh(new THREE.CircleGeometry(9.86, 96), floorMat);
    floorBase.rotation.x = -Math.PI / 2;
    floorBase.receiveShadow = true;
    this.scene.add(floorBase);
    this.floorBase = floorBase;

    const sideMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x5a6580, roughness: 0.62, metalness: 0.2 });
    for (const [rTop, rBot, y, h] of [[9.86, 9.86, -0.18, 0.36], [10.5, 10.1, -0.34, 0.34], [11.25, 10.9, -0.58, 0.3], [12.1, 11.7, -0.86, 0.34]]) {
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 96, 1, false), sideMat);
      tier.position.y = y;
      tier.receiveShadow = true;
      this.scene.add(tier);
    }

    // 中央墨玉盘 + 金边
    const innerMat = new THREE.MeshPhysicalMaterial({
      map: stoneTex, color: 0x182038, roughness: 0.26, metalness: 0.5, clearcoat: 0.75, clearcoatRoughness: 0.2, envMapIntensity: 0.7,
    });
    const innerTex = stoneTex.clone(); innerTex.repeat.set(1.2, 1.2); innerTex.needsUpdate = true;
    innerMat.map = innerTex;
    const inner = new THREE.Mesh(new THREE.CircleGeometry(3.5, 72), innerMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(this.center.x, 0.008, this.center.z);
    inner.receiveShadow = true;
    this.scene.add(inner);

    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd7a04a, metalness: 1, roughness: 0.28, envMapIntensity: 1.7 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1c2338, metalness: 0.8, roughness: 0.34, envMapIntensity: 1.2 });
    for (const [r, tube, mat, y] of [
      [9.78, 0.055, goldMat, 0.012], [9.42, 0.085, darkMetal, 0.01], [7.4, 0.045, darkMetal, 0.009],
      [5.85, 0.04, goldMat, 0.011], [4.55, 0.07, darkMetal, 0.01], [3.52, 0.075, goldMat, 0.018], [2.15, 0.035, goldMat, 0.012],
    ]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 160), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(r < 3.6 ? this.center.x : 0, y, r < 3.6 ? this.center.z : 0);
      ring.castShadow = false; ring.receiveShadow = true;
      this.scene.add(ring);
    }

    // 地面符阵（月蚀祭坛）
    const runeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {
        tRune: { value: T.rune }, uTime: { value: 0 }, uPulse: { value: 0 },
        uCool: { value: new THREE.Color(0.22, 0.62, 1.15) }, uWarm: { value: new THREE.Color(1.15, 0.58, 0.18) },
      },
      vertexShader: `varying vec2 vUv; varying vec3 vWorldPos; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: RUNE_FRAG,
    });
    this.runeMat = runeMat;
    const rune = new THREE.Mesh(new THREE.PlaneGeometry(17.8, 17.8), runeMat);
    rune.rotation.x = -Math.PI / 2;
    rune.position.set(0, 0.032, 0);
    rune.renderOrder = 2;
    this.scene.add(rune);
    this.runeMesh = rune;

    // 裂隙金纹：从中央向外的几条熔金裂纹
    const crackMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uNoise: { value: T.noise } },
      vertexShader: `varying vec2 vUv; varying vec3 vWorldPos; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0); vWorldPos=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `precision highp float; uniform float uTime; uniform sampler2D uNoise; varying vec2 vUv; varying vec3 vWorldPos;
        void main(){ float n = texture2D(uNoise, vWorldPos.xz*0.07 + vec2(uTime*0.006,0.0)).r; float line = smoothstep(0.44,0.5,n)*smoothstep(0.58,0.5,n); float tip = smoothstep(0.0,0.15,vUv.x)*(1.0-smoothstep(0.7,1.0,vUv.x)); float glow = 0.55+0.45*sin(uTime*1.8+vUv.x*8.0); vec3 col = mix(vec3(0.35,1.2,2.2), vec3(2.3,1.2,0.4), vUv.y); gl_FragColor = vec4(col*line*tip*glow*2.4, 1.0); }`,
    });
    this.crackMat = crackMat;
    const crackRoot = new THREE.Group();
    const rnd = mulberry(4411);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rnd() * 0.3;
      const len = 2.7 + rnd() * 3.6;
      const w = 0.22 + rnd() * 0.18;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(len, w), crackMat);
      strip.rotation.x = -Math.PI / 2;
      strip.rotation.z = -a;
      strip.position.set(this.center.x + Math.cos(a) * (3.6 + len / 2), 0.036, this.center.z + Math.sin(a) * (3.6 + len / 2));
      strip.renderOrder = 2;
      crackRoot.add(strip);
    }
    this.scene.add(crackRoot);

    // 平面反射叠加层
    const reflMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
      uniforms: {
        tReflect: { value: null }, tNoise: { value: T.noise }, uTime: { value: 0 }, uStrength: { value: 0.3 },
        uTextureMatrix: { value: this._texMatrix },
      },
      vertexShader: REFLECT_VERT, fragmentShader: REFLECT_FRAG,
    });
    this.reflMat = reflMat;
    const overlay = new THREE.Mesh(new THREE.CircleGeometry(9.84, 96), reflMat);
    overlay.rotation.x = -Math.PI / 2;
    overlay.position.set(0, 0.018, 0);
    overlay.renderOrder = 1;
    this.scene.add(overlay);
    this.floorOverlay = overlay;
  }

  _makeGate(sideSign, x, y, z, cool) {
    const T = this.T;
    const g = new THREE.Group();
    const color = cool ? new THREE.Color(0.16, 0.42, 0.82) : new THREE.Color(0.82, 0.4, 0.13);
    const stoneTex = T.stone.clone(); stoneTex.needsUpdate = true; stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(2, 1);
    const stone = new THREE.MeshStandardMaterial({ map: stoneTex, color: cool ? 0x6f7f9f : 0x8f7f70, roughness: 0.6, metalness: 0.25, envMapIntensity: 0.8 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xdba750, metalness: 1, roughness: 0.26, envMapIntensity: 1.8 });
    const outer = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.34, 14, 96), stone);
    outer.castShadow = true;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(2.88, 0.075, 10, 96), gold);
    const glowMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const inner = new THREE.Mesh(new THREE.TorusGeometry(2.66, 0.036, 8, 96), glowMat);
    g.add(outer, trim, inner);

    // 符文环（贴图 + 呼吸）
    const runeMat = new THREE.MeshBasicMaterial({ map: T.rune, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color, toneMapped: false, opacity: 0.6, side: THREE.DoubleSide });
    const rune = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), runeMat);
    rune.position.z = 0.02;
    g.add(rune);
    // 门心能量膜
    const portalMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, tNoise: { value: T.softNoise }, uColor: { value: color } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `precision highp float; uniform float uTime; uniform sampler2D tNoise; uniform vec3 uColor; varying vec2 vUv;
        void main(){ vec2 p = vUv - 0.5; float r = length(p); float ang = atan(p.y, p.x); float swirl = texture2D(tNoise, vec2(ang/6.28318*2.0 + r*1.2 - uTime*0.05, r*1.6 - uTime*0.08)).r; float ring = smoothstep(0.5,0.1,r); float band = smoothstep(0.3,0.65,swirl); gl_FragColor = vec4(uColor * (band*0.42 + 0.05) * ring * smoothstep(0.5,0.44,r) * 0.62, 1.0); }`,
    });
    const portal = new THREE.Mesh(new THREE.CircleGeometry(2.62, 64), portalMat);
    portal.position.z = -0.03;
    g.add(portal);
    g.userData.portalMat = portalMat; g.userData.rune = rune;
    // 环绕门环的流光弧与灵珠（缓慢绕行）
    const orbiters = [];
    for (let i = 0; i < 3; i++) {
      const arcMat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.25), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(3.52 + i * 0.16, 0.022 + i * 0.006, 8, 64, 0.55 + i * 0.22), arcMat);
      arc.position.z = 0.18 + i * 0.06;
      g.add(arc);
      const bead = ellipsoid(0.07 + i * 0.02, 0.07 + i * 0.02, 0.05, arcMat, 10, 8);
      bead.position.set(3.52 + i * 0.16, 0, 0.2);
      arc.add(bead);
      orbiters.push({ arc, dir: i % 2 === 0 ? 1 : -1, speed: 0.35 + i * 0.16, phase: i * 2.1 });
    }
    g.userData.orbiters = orbiters;

    // 门环外侧的漂浮碎岩（每座门三块）
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x2a3350, roughness: 0.8, metalness: 0.15, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.5;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36 + i * 0.07, 0), rockMat);
      rock.position.set(Math.cos(a) * 3.9, Math.sin(a) * 3.9, 0.2 + (i % 2) * 0.3);
      rock.scale.set(1.2, 0.8, 1.0);
      rock.rotation.set(i, i * 2.1, i * 0.7);
      g.add(rock);
      this.rockItems.push({ mesh: rock, base: rock.position.clone(), phase: i * 1.3 + x, amp: 0.12 + i * 0.03, speed: 0.5 + i * 0.12, rot: 0.05 + i * 0.02, local: true });
    }
    // 基座石柱（两根支撑柱脚）
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 3.4, 10), stone);
      leg.position.set(sx * 2.35, -2.5, -0.1);
      leg.rotation.z = sx * 0.36;
      leg.castShadow = true;
      g.add(leg);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.4, 1.0), gold);
      cap.position.set(sx * 1.95, -4.05, -0.1);
      cap.rotation.z = sx * 0.2;
      g.add(cap);
    }
    g.position.set(x, y, z);
    g.rotation.set(rad(-4), -sideSign * rad(22), sideSign * rad(7));
    g.scale.setScalar(0.94);
    this.scene.add(g);
    this.gateRings.push(g);
    return g;
  }

  _buildGates() {
    this.moonGate = this._makeGate(-1, -6.0, 5.15, -9.2, true);
    this.sunGate = this._makeGate(1, 6.0, 4.95, -9.0, false);
  }

  _buildPillars() {
    const T = this.T;
    const texA = T.stone.clone(); texA.needsUpdate = true; texA.wrapS = texA.wrapT = THREE.RepeatWrapping; texA.repeat.set(1, 2);
    const matA = new THREE.MeshStandardMaterial({ map: texA, color: 0x6a7694, roughness: 0.62, metalness: 0.18, envMapIntensity: 0.75 });
    const matB = new THREE.MeshStandardMaterial({ map: texA, color: 0x515c78, roughness: 0.68, metalness: 0.15, envMapIntensity: 0.65 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd5a04a, metalness: 1, roughness: 0.3, envMapIntensity: 1.6 });
    const runeCool = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.1, 2.0), toneMapped: false });
    const runeWarm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.05, 0.36), toneMapped: false });
    const specs = [
      { a: 6, r: 12.3, h: 6.6, br: false }, { a: 27, r: 12.7, h: 5.2, br: false }, { a: 152, r: 12.5, h: 6.8, br: false },
      { a: 173, r: 12.2, h: 4.4, br: true }, { a: 196, r: 12.4, h: 6.0, br: false }, { a: 224, r: 12.8, h: 6.9, br: false },
      { a: 250, r: 12.5, h: 5.4, br: false }, { a: 278, r: 12.4, h: 4.2, br: true }, { a: 308, r: 12.7, h: 6.2, br: false },
      { a: 336, r: 12.3, h: 5.8, br: false }, { a: 357, r: 12.5, h: 6.7, br: false },
    ];
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const a = rad(s.a);
      const x = Math.cos(a) * s.r, z = Math.sin(a) * s.r;
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = -a;
      // 底座与柱础
      const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 1.9), matB); base1.position.y = 0.15; base1.castShadow = true; base1.receiveShadow = true;
      const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.05, 0.5, 8), matA); base2.position.y = 0.62; base2.castShadow = true; base2.receiveShadow = true;
      g.add(base1, base2);
      const shaftH = s.br ? s.h * 0.62 : s.h;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, shaftH, 12, 6), i % 2 ? matA : matB);
      shaft.position.y = 0.85 + shaftH / 2;
      shaft.castShadow = true; shaft.receiveShadow = true;
      g.add(shaft);
      // 金箍
      for (const y of [1.25, 0.85 + shaftH * 0.55, 0.85 + shaftH - 0.2]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.62 + (y < 2 ? 0.04 : 0), 0.055, 8, 20), gold);
        band.rotation.x = Math.PI / 2; band.position.y = y;
        g.add(band);
      }
      // 发光符条（朝向场内 -Z 即局部 -Z? 组绕 Y 转了 -a，柱面朝中心方向为局部 -X? 用朝外 +X 偏内即可）
      const rm = (i + (s.a > 100 && s.a < 280 ? 0 : 1)) % 2 === 0 ? runeCool : runeWarm;
      for (const [ang, yy, hh] of [[0, 0.85 + shaftH * 0.34, 1.5], [Math.PI * 0.5, 0.85 + shaftH * 0.42, 1.0], [Math.PI, 0.85 + shaftH * 0.3, 1.3]]) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.2, hh), rm);
        strip.position.set(Math.cos(ang) * 0.655, yy, Math.sin(ang) * 0.655);
        strip.rotation.y = -ang + Math.PI / 2;
        g.add(strip);
      }
      if (!s.br) {
        const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.62, 0.36, 8), matA); cap1.position.y = 0.85 + shaftH + 0.12; cap1.castShadow = true;
        const cap2 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.32, 1.65), matB); cap2.position.y = 0.85 + shaftH + 0.48; cap2.castShadow = true;
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.8, 8), gold); finial.position.y = 0.85 + shaftH + 1.0; finial.castShadow = true;
        g.add(cap1, cap2, finial);
      } else {
        const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.66, 0), matB);
        rubble.position.y = 0.85 + shaftH + 0.12; rubble.scale.set(1.0, 0.5, 1.0); rubble.rotation.set(0.3, i, 0.2); rubble.castShadow = true;
        g.add(rubble);
      }
      this.scene.add(g);
    }
  }

  _buildBraziers() {
    const stone = new THREE.MeshStandardMaterial({ color: 0x4c5770, roughness: 0.66, metalness: 0.2 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xdba750, metalness: 1, roughness: 0.28, envMapIntensity: 1.7 });
    const coal = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 0.45, 0.12), toneMapped: false });
    const positions = [[-8.7, 0, 4.9], [8.7, 0, 4.5], [-7.4, 0, -6.4], [7.4, 0, -6.5]];
    for (let i = 0; i < positions.length; i++) {
      const [x, y, z] = positions[i];
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 1.25, 8), stone); ped.position.y = 0.625; ped.castShadow = true; ped.receiveShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 1.1), stone); base.position.y = 0.14; base.castShadow = true;
      const bowlPts = [];
      for (let k = 0; k <= 10; k++) {
        const u = k / 10;
        bowlPts.push(new THREE.Vector2(0.22 + Math.sin(u * Math.PI * 0.55) * 0.46, u * 0.46));
      }
      const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 20), gold);
      bowl.position.y = 1.22; bowl.castShadow = true;
      const coals = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), coal); coals.position.y = 1.62; coals.scale.y = 0.5;
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.T.glow, color: 0xff8a34, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
      glow.position.y = 1.88; glow.scale.set(1.5, 1.9, 1);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.T.glow, color: 0xffc46a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
      flame.position.y = 1.95; flame.scale.set(0.8, 1.25, 1);
      const light = new THREE.PointLight(0xff8f3a, 4.6, 8, 2); light.position.y = 2.0;
      g.add(base, ped, bowl, coals, glow, flame, light);
      this.scene.add(g);
      this.flames.push({ glow, flame, light, phase: i * 1.7 });
    }
  }

  _buildRocksAndMist() {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x1f2942, roughness: 0.86, metalness: 0.18, flatShading: true });
    const rockMat2 = new THREE.MeshStandardMaterial({ color: 0x2c3856, roughness: 0.8, metalness: 0.22, flatShading: true });
    const rnd = mulberry(7163);
    const geo = new THREE.IcosahedronGeometry(1, 1);
    // 让原始几何带点棱角
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const s = 0.82 + rnd() * 0.36;
      pos.setXYZ(i, pos.getX(i) * s, pos.getY(i) * s * 0.85, pos.getZ(i) * s);
    }
    geo.computeVertexNormals();
    for (let i = 0; i < 16; i++) {
      const a = rnd() * TAU;
      const r = 15 + rnd() * 16;
      const y = 1.2 + rnd() * 9.5;
      const sc = 0.5 + rnd() * 1.5;
      const m = new THREE.Mesh(geo, i % 2 ? rockMat : rockMat2);
      m.position.set(Math.cos(a) * r, y, Math.sin(a) * r - 3);
      m.scale.set(sc * (0.8 + rnd() * 0.6), sc * (0.6 + rnd() * 0.5), sc * (0.8 + rnd() * 0.5));
      m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      m.castShadow = false;
      this.scene.add(m);
      this.rockItems.push({ mesh: m, base: m.position.clone(), phase: rnd() * 6, amp: 0.18 + rnd() * 0.35, speed: 0.25 + rnd() * 0.35, rot: (rnd() - 0.5) * 0.12 });
    }
    // 低空流雾（薄片）
    const mistMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, tNoise: { value: this.T.softNoise } },
      vertexShader: `varying vec2 vUv; varying vec3 vWorldPos; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0); vWorldPos=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `precision highp float; uniform sampler2D tNoise; uniform float uTime; varying vec2 vUv; varying vec3 vWorldPos;
        void main(){ float n = texture2D(tNoise, vWorldPos.xz*0.045 + vec2(uTime*0.01, -uTime*0.006)).r; float n2 = texture2D(tNoise, vWorldPos.xz*0.09 - vec2(uTime*0.013, 0.0)).r; float m = smoothstep(0.45,0.85,n*0.6+n2*0.4); float edge = sin(vUv.x*3.14159)*sin(vUv.y*3.14159); vec3 col = mix(vec3(0.1,0.2,0.4), vec3(0.35,0.2,0.1), smoothstep(-4.0,6.0,vWorldPos.x)); gl_FragColor = vec4(col * m * edge * 0.16, 1.0); }`,
    });
    this.mistMat = mistMat;
    for (const [x, y, z, w, h] of [[-2, 0.55, 2.5, 16, 7], [2, 0.9, -2.2, 18, 8], [0, 0.35, 5.5, 20, 6]]) {
      const mist = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mistMat);
      mist.rotation.x = -Math.PI / 2;
      mist.position.set(x, y, z);
      mist.renderOrder = 3;
      this.scene.add(mist);
    }
  }

  _buildVolumetrics() {
    const T = this.T;
    const cone = (from, to, radius, color, intensity) => {
      const A = new THREE.Vector3(...from), B = new THREE.Vector3(...to);
      const dir = A.clone().sub(B);
      const len = dir.length();
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uIntensity: { value: intensity }, tNoise: { value: T.softNoise } },
        vertexShader: `varying vec2 vUv; varying vec3 vNormalV; varying vec3 vViewPos; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vViewPos = mv.xyz; vNormalV = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: CONE_FRAG,
      });
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(radius, len, 48, 1, true), mat);
      mesh.position.copy(A).add(B).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      mesh.renderOrder = 5;
      this.scene.add(mesh);
      mat.userData = { mesh };
      this.coneMeshes = this.coneMeshes || [];
      this.coneMeshes.push(mesh);
      return mat;
    };
    this.coneMatCool = cone([-10.5, 13.5, -4.5], [1.2, 0.05, 1.6], 3.6, [0.3, 0.72, 1.35], 0.055);
    this.coneMatWarm = cone([11.2, 11.0, -3.4], [0.5, 0.05, 1.2], 3.2, [1.35, 0.66, 0.22], 0.04);
  }

  _buildMotes() {
    const N = 170;
    const rnd = mulberry(1205);
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = rnd() * TAU, r = 1.2 + rnd() * 11.5;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.25 + rnd() * 5.4;
      pos[i * 3 + 2] = Math.sin(a) * r * 0.9 - 0.8;
      const warm = rnd() < 0.45;
      const b = 0.45 + rnd() * 0.75;
      col[i * 3] = (warm ? 1.4 : 0.28) * b;
      col[i * 3 + 1] = (warm ? 0.8 : 0.78) * b;
      col[i * 3 + 2] = (warm ? 0.24 : 1.3) * b;
      size[i] = 1.6 + rnd() * 3.4;
      ph[i] = rnd() * 20;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, tSpark: { value: this.T.spark }, uPixelRatio: { value: 1 } },
      vertexShader: `attribute float aSize; attribute float aPhase; attribute vec3 aColor; uniform float uTime; varying vec3 vColor; varying float vTw;
        void main(){ vec3 p = position; p.x += sin(uTime*0.22 + aPhase)*0.9; p.y += sin(uTime*0.38 + aPhase*1.6)*0.55; p.z += cos(uTime*0.2 + aPhase*0.8)*0.7;
          vec4 mv = modelViewMatrix * vec4(p,1.0); gl_PointSize = aSize * (30.0 / max(1.0, -mv.z)); gl_Position = projectionMatrix * mv;
          vColor = aColor; vTw = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime*1.8 + aPhase*4.0)); }`,
      fragmentShader: `uniform sampler2D tSpark; varying vec3 vColor; varying float vTw; void main(){ vec4 t = texture2D(tSpark, gl_PointCoord); gl_FragColor = vec4(vColor * vTw * t.a * 1.15, t.a); }`,
    });
    this.moteMat = mat;
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 6;
    this.scene.add(pts);
  }

  _buildPetSigils() {
    const makeSigil = (pos, color) => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uLevel: { value: 0.15 }, tRune: { value: this.T.rune } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: SIGIL_FRAG,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(pos.x, 0.045, pos.z);
      mesh.renderOrder = 4;
      this.scene.add(mesh);
      // 外圈光弧
      const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.85, 1.92, 72, 1, 0.3, TAU - 0.6), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = 0.6;
      ring.position.set(pos.x, 0.05, pos.z);
      this.scene.add(ring);
      return { mat, ring, ringMat, level: 0.15, target: 0.15 };
    };
    // 脚底接触阴影（柔边径向渐变，与真实投影叠加）
    const cc = document.createElement('canvas'); cc.width = 128; cc.height = 128;
    const cx = cc.getContext('2d');
    const grad = cx.createRadialGradient(64, 64, 6, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,0.92)'); grad.addColorStop(0.42, 'rgba(0,0,0,0.62)');
    grad.addColorStop(0.78, 'rgba(0,0,0,0.18)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = grad; cx.fillRect(0, 0, 128, 128);
    const blobTex = new THREE.CanvasTexture(cc);
    const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.78 });
    for (const pos of [this.enemyPos, this.playerPos]) {
      const blob = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 5.0), blobMat);
      blob.rotation.x = -Math.PI / 2;
      blob.position.set(pos.x, 0.022, pos.z);
      blob.renderOrder = 0;
      this.scene.add(blob);
    }
    this.sigils.enemy = makeSigil(this.enemyPos, [0.22, 0.66, 1.25]);
    this.sigils.player = makeSigil(this.playerPos, [1.25, 0.64, 0.20]);
  }

  setSigilActive(side, amount = 1) {
    const s = this.sigils[side];
    if (s) s.target = amount;
  }

  setSize(w, h) {
    const rw = Math.max(256, Math.floor(w * 0.5)), rh = Math.max(144, Math.floor(h * 0.5));
    this.reflectRT.setSize(rw, rh);
  }

  update(dt, time) {
    this.time = time;
    this.skyMat.uniforms.uTime.value = time;
    this.starMat.uniforms.uTime.value = time;
    this.cloudMat.uniforms.uTime.value = time;
    this.runeMat.uniforms.uTime.value = time;
    this.crackMat.uniforms.uTime.value = time;
    this.reflMat.uniforms.uTime.value = time;
    this.coneMatCool.uniforms.uTime.value = time;
    this.coneMatWarm.uniforms.uTime.value = time;
    this.moteMat.uniforms.uTime.value = time;
    this.mistMat.uniforms.uTime.value = time;
    if (this.runeMat.uniforms.uPulse) this.runeMat.uniforms.uPulse.value = 0.22 + 0.12 * Math.sin(time * 1.1);
    this.moonHalo.material.opacity = 0.25 + 0.04 * Math.sin(time * 0.8);
    this.sunGlow.material.opacity = 0.18 + 0.03 * Math.sin(time * 0.6 + 1.0);

    for (const g of this.gateRings) {
      g.userData.portalMat.uniforms.uTime.value = time;
      g.userData.rune.rotation.z = time * 0.07 * (g === this.moonGate ? 1 : -1);
      if (g.userData.orbiters) for (const o of g.userData.orbiters) {
        o.arc.rotation.z = time * o.speed * o.dir + o.phase;
        o.arc.rotation.x = Math.sin(time * 0.4 + o.phase) * 0.35;
      }
    }
    for (const r of this.rockItems) {
      const p = r.local ? r.base : r.base;
      r.mesh.position.y = p.y + Math.sin(time * r.speed + r.phase) * r.amp;
      r.mesh.rotation.y += dt * r.rot;
      r.mesh.rotation.x += dt * r.rot * 0.4;
    }
    for (const f of this.flames) {
      const n = Math.sin(time * 7.5 + f.phase) * 0.5 + Math.sin(time * 13.1 + f.phase * 2.0) * 0.3;
      f.flame.scale.set(0.78 + n * 0.1, 1.2 + n * 0.22, 1);
      f.flame.material.opacity = 0.85 + n * 0.1;
      f.glow.scale.set(1.5 + n * 0.12, 1.9 + n * 0.25, 1);
      f.light.intensity = 4.6 + n * 1.2;
    }
    for (const key of ['enemy', 'player']) {
      const s = this.sigils[key];
      s.level += (s.target - s.level) * (1 - Math.exp(-dt * 3.5));
      s.mat.uniforms.uTime.value = time;
      s.mat.uniforms.uLevel.value = s.level;
      s.ring.rotation.z += dt * (0.25 + s.level * 0.8) * (key === 'player' ? -1 : 1);
      s.ringMat.opacity = 0.25 + s.level * 0.6;
      s.ring.scale.setScalar(1 + s.level * 0.08);
    }
  }

  /** 平面反射：镜像相机把场景渲染到 tReflect（在主渲染前调用）。 */
  renderReflection(renderer, camera) {
    const T = this._tmp;
    const scope = this.floorOverlay;
    if (!scope || !this.floorBase) return;
    camera.updateMatrixWorld();
    scope.updateMatrixWorld();
    T.worldPos.setFromMatrixPosition(scope.matrixWorld);
    T.camPos.setFromMatrixPosition(camera.matrixWorld);
    T.rot.extractRotation(scope.matrixWorld);
    T.normal.set(0, 0, 1).applyMatrix4(T.rot);
    T.view.subVectors(T.worldPos, T.camPos);
    if (T.view.dot(T.normal) > 0) return;
    T.view.reflect(T.normal).negate().add(T.worldPos);
    T.rot.extractRotation(camera.matrixWorld);
    T.look.set(0, 0, -1).applyMatrix4(T.rot).add(T.camPos);
    T.target.subVectors(T.worldPos, T.look).reflect(T.normal).negate().add(T.worldPos);
    const vc = this._reflectCam;
    vc.position.copy(T.view);
    vc.up.set(0, 1, 0).applyMatrix4(T.rot).reflect(T.normal);
    vc.lookAt(T.target);
    vc.near = 0.1; vc.far = camera.far;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);

    this._texMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this._texMatrix.multiply(vc.projectionMatrix);
    this._texMatrix.multiply(vc.matrixWorldInverse);
    this._texMatrix.multiply(scope.matrixWorld);

    // 斜切近裁剪面：剔除镜面以下几何
    T.plane.setFromNormalAndCoplanarPoint(T.normal, T.worldPos);
    T.plane.applyMatrix4(vc.matrixWorldInverse);
    T.clip.set(T.plane.normal.x, T.plane.normal.y, T.plane.normal.z, T.plane.constant);
    const pm = vc.projectionMatrix;
    T.q.x = (Math.sign(T.clip.x) + pm.elements[8]) / pm.elements[0];
    T.q.y = (Math.sign(T.clip.y) + pm.elements[9]) / pm.elements[5];
    T.q.z = -1.0;
    T.q.w = (1.0 + pm.elements[10]) / pm.elements[14];
    T.clip.multiplyScalar(2.0 / T.clip.dot(T.q));
    pm.elements[2] = T.clip.x;
    pm.elements[6] = T.clip.y;
    pm.elements[10] = T.clip.z + 1.0 - 0.003;
    pm.elements[14] = T.clip.w;

    // 隐藏地面叠加层再渲染
    const hidden = [this.floorOverlay, this.floorBase, this.runeMesh, this.crackMat ? null : null];
    scope.visible = false; this.floorBase.visible = false; this.runeMesh.visible = false;
    const hid = [this.moonGate, this.sunGate, ...(this.coneMeshes || [])].filter(Boolean);
    const prevVis = hid.map((o) => o.visible);
    hid.forEach((o) => { o.visible = false; });
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.reflectRT);
    renderer.clear();
    renderer.render(this.scene, vc);
    renderer.setRenderTarget(prevTarget);
    hid.forEach((o, i) => { o.visible = prevVis[i]; });
    scope.visible = true; this.floorBase.visible = true; this.runeMesh.visible = true;

    this.reflMat.uniforms.tReflect.value = this.reflectRT.texture;
    this._reflectionReady = true;
  }
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
