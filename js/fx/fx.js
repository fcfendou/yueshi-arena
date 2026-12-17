// 技能特效引擎：GPU 点精灵粒子、光环、刀光、光柱、裂隙、法阵、能量球、镜头闪白/压暗。
// 所有特效均由代码与程序化贴图生成。
import * as THREE from '../../vendor/three.module.js';
import { getTextures } from '../engine/textures.js';
import { clamp, lerp, TAU } from '../models/geometry.js';

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const FX_GAIN = 0.62;
function hdr(hex, intensity = 1) { return new THREE.Color(hex).multiplyScalar(intensity * FX_GAIN); }
function randDir(spread = 1, dir = null, upBias = 0) {
  // 在单位球内随机方向；spread=1 全向，越小越集中到 dir
  let x, y, z, l;
  do { x = Math.random() * 2 - 1; y = Math.random() * 2 - 1; z = Math.random() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 0.0001);
  const v = new THREE.Vector3(x / Math.sqrt(l), y / Math.sqrt(l) + upBias, z / Math.sqrt(l)).normalize();
  if (dir && spread < 1) {
    const d = new THREE.Vector3(...dir).normalize();
    v.lerp(d, 1 - spread).normalize();
  }
  return v;
}
function randomUnit() {
  const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
  return new THREE.Vector3(Math.cos(a) * s, u, Math.sin(a) * s);
}

// ───────────────────────── 粒子场 ─────────────────────────
class ParticleField {
  constructor(scene, sparkTex, capacity = 2600) {
    this.cap = capacity;
    this.pos = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 4);
    this.siz = new Float32Array(capacity);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.siz, 1));
    this.geo.setDrawRange(0, 0);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { tSpark: { value: sparkTex } },
      vertexShader: `attribute vec4 aColor; attribute float aSize; varying vec4 vColor;
        void main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * (330.0 / max(0.6, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D tSpark; varying vec4 vColor;
        void main(){ vec4 t = texture2D(tSpark, gl_PointCoord); gl_FragColor = vec4(vColor.rgb * t.a * vColor.a, t.a * vColor.a); }`,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    scene.add(this.points);
    this.list = [];
  }

  emit(o) {
    const {
      position, count = 30, colors = [0xffffff], intensity = 1.6,
      speed = [1.5, 5.0], dir = null, spread = 1.0, upBias = 0.0,
      life = [0.4, 1.0], size = [0.08, 0.22], gravity = -3.5, drag = 1.4,
      radius = 0.08, orbit = 0, swirl = 0, inherit = null,
    } = o;
    const base = position.isVector3 ? position : new THREE.Vector3(position[0], position[1], position[2]);
    for (let i = 0; i < count; i++) {
      if (this.list.length >= this.cap) this.list.shift();
      const d = randDir(spread, dir, upBias);
      const sp = lerp(speed[0], speed[1], Math.random());
      const p = base.clone().add(randomUnit().multiplyScalar(radius * Math.cbrt(Math.random())));
      const colSpec = Array.isArray(colors) && typeof colors[0] === 'string' || typeof colors[0] === 'number' ? colors[Math.floor(Math.random() * colors.length)] : colors;
      const c = colSpec && colSpec.isColor ? colSpec.clone() : hdr(colSpec, 1);
      const k = intensity * (0.65 + Math.random() * 0.7) * FX_GAIN;
      this.list.push({
        pos: p, vel: d.multiplyScalar(sp),
        age: 0, life: lerp(life[0], life[1], Math.random()), maxLife: 1,
        size0: lerp(size[0], size[1], Math.random()), r: c.r * k, g: c.g * k, b: c.b * k,
        gravity, drag, orbit, swirl, seed: Math.random() * 10,
      });
      const q = this.list[this.list.length - 1]; q.maxLife = q.life;
      if (inherit) q.vel.add(inherit);
    }
  }

  update(dt) {
    const L = this.list;
    let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      p.vel.y += p.gravity * dt;
      const damp = Math.exp(-p.drag * dt);
      p.vel.multiplyScalar(damp);
      if (p.orbit) {
        p.pos.x += Math.sin(p.age * 6 + p.seed) * p.orbit * dt;
        p.pos.z += Math.cos(p.age * 5.2 + p.seed) * p.orbit * dt;
      }
      p.pos.addScaledVector(p.vel, dt);
      const u = p.age / p.life;
      const fade = Math.min(1, u * 8) * Math.pow(1 - u, 1.4);
      const sz = p.size0 * (0.75 + 0.55 * Math.sin(u * Math.PI));
      this.pos[n * 3] = p.pos.x; this.pos[n * 3 + 1] = p.pos.y; this.pos[n * 3 + 2] = p.pos.z;
      this.col[n * 4] = p.r; this.col[n * 4 + 1] = p.g; this.col[n * 4 + 2] = p.b; this.col[n * 4 + 3] = fade;
      this.siz[n] = sz;
      L[n] = p;
      n++;
    }
    L.length = n;
    this.geo.setDrawRange(0, n);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }
}

// ───────────────────────── FX 管理器 ─────────────────────────
export class FXManager {
  constructor(scene, camera, tex = getTextures()) {
    this.scene = scene;
    this.camera = camera;
    this.tex = tex;
    this.time = 0;
    this.items = [];
    this.queue = [];
    this.dims = [];
    this.flash = 0;
    this.flashDecay = 4;
    this.flashColor = new THREE.Color(1, 1, 1);
    this.onShake = null;
    this.particles = new ParticleField(scene, tex.spark, 2800);
    this.planeGeo = new THREE.PlaneGeometry(1, 1);
    this.cylGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
    this.sphereGeo = new THREE.SphereGeometry(1, 28, 18);
    this.group = new THREE.Group();
    this.group.name = 'FX';
    scene.add(this.group);
    this.ringMats = [];
  }

  // ── 基础调度 ──
  schedule(delay, fn) { this.queue.push({ t: delay, fn }); }
  addItem(life, update, dispose = null) {
    const it = { t: 0, life, update, dispose, dead: false };
    this.items.push(it);
    return it;
  }
  after(seconds, fn) { this.schedule(seconds, fn); }
  waitS(sec) { return new Promise((r) => setTimeout(r, sec * 1000)); }
  shake(amount) { if (this.onShake) this.onShake(amount); }
  doFlash(amount, color = 0xffffff, decay = 5) {
    this.flash = Math.max(this.flash, amount * 0.66);
    this.flashColor.set(color);
    this.flashDecay = decay;
  }
  dim(amount, { attack = 0.3, hold = 0.8, release = 0.8 } = {}) {
    const rec = { v: 0 };
    this.dims.push(rec);
    this.addItem(attack + hold + release, (t) => {
      if (t < attack) rec.v = amount * (t / attack);
      else if (t < attack + hold) rec.v = amount;
      else rec.v = amount * Math.max(0, 1 - (t - attack - hold) / release);
    }, () => { const i = this.dims.indexOf(rec); if (i >= 0) this.dims.splice(i, 1); });
  }
  getDim() { let m = 0; for (const r of this.dims) if (r.v > m) m = r.v; return m; }

  update(dt, time) {
    this.time = time;
    if (this.queue.length) {
      const due = [];
      for (let i = this.queue.length - 1; i >= 0; i--) {
        const e = this.queue[i];
        e.t -= dt;
        if (e.t <= 0) { due.push(e); this.queue.splice(i, 1); }
      }
      due.sort((a, b) => a.t - b.t);
      for (const e of due) { try { e.fn(); } catch (err) { console.error('[fx]', err); } }
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      try { it.update(it.t, dt, it); } catch (err) { console.error('[fx item]', err); it.t = it.life; }
      if (it.t >= it.life) {
        try { it.dispose && it.dispose(); } catch (e) { /* noop */ }
        this.items.splice(i, 1);
      }
    }
    this.particles.update(dt);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * this.flashDecay);
  }

  // ── 粒子 ──
  burst(o) { this.particles.emit(o); }

  // ── 精灵光斑 ──
  sprite({ pos, color = 0xffd27a, size = 2, life = 0.4, tex = 'flare', intensity = 1.6, grow = 1.4, fadeIn = 0.05, delay = 0, spin = 0 }) {
    const fire = () => {
      const mat = new THREE.SpriteMaterial({
        map: this.tex[tex], color: hdr(color, intensity), blending: THREE.AdditiveBlending,
        transparent: true, depthWrite: false, depthTest: true, toneMapped: false, opacity: 0,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.copy(pos);
      sp.renderOrder = 18;
      this.group.add(sp);
      this.addItem(life, (t) => {
        const u = t / life;
        const k = grow === 1 ? 1 : 1 + (grow - 1) * Math.min(1, u * 2.2);
        sp.scale.setScalar(size * k);
        mat.rotation = spin * t;
        const a = Math.min(1, t / Math.max(0.001, fadeIn)) * Math.pow(1 - u, 1.5);
        mat.opacity = a;
      }, () => { this.group.remove(sp); mat.dispose(); });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 地面光环 ──
  ring({ pos, color = 0x66d9ff, radius = 3, life = 0.7, thickness = 0.07, delay = 0, y = 0.06, intensity = 1.8, fill = 0.22, startScale = 0.15, vertical = false, normal = null, billboard = false }) {
    const fire = () => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uColor: { value: hdr(color, intensity) }, uProgress: { value: startScale }, uThickness: { value: thickness }, uOpacity: { value: 1 }, uFill: { value: fill } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `precision highp float; uniform vec3 uColor; uniform float uProgress; uniform float uThickness; uniform float uOpacity; uniform float uFill; varying vec2 vUv;
          void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p); if (r > 1.0) discard;
            float d = abs(r - uProgress * 0.95); float band = smoothstep(uThickness, 0.0, d); band = pow(band, 1.4);
            float trail = smoothstep(uProgress * 0.95, uProgress * 0.2, r) * step(r, uProgress * 0.95) * uFill;
            float a = (band + trail) * uOpacity; gl_FragColor = vec4(uColor * a, a); }`,
      });
      const m = new THREE.Mesh(this.planeGeo, mat);
      m.position.copy(pos); m.position.y += y;
      if (billboard) {
        m.quaternion.copy(this.camera.quaternion);
      } else if (vertical) {
        const n = normal ? new THREE.Vector3(...normal).normalize() : new THREE.Vector3(0, 0, 1);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      } else {
        m.rotation.x = -Math.PI / 2;
      }
      m.scale.setScalar(radius * 2);
      m.renderOrder = 12;
      this.group.add(m);
      this.addItem(life, (t) => {
        const u = t / life;
        const e = 1 - Math.pow(1 - u, 2.6);
        mat.uniforms.uProgress.value = lerp(startScale, 1.0, e);
        mat.uniforms.uOpacity.value = Math.pow(1 - u, 1.25);
        mat.uniforms.uThickness.value = thickness * (0.5 + u * 0.9);
      }, () => { this.group.remove(m); mat.dispose(); });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 地面符阵 ──
  sigil({ pos, color = 0x66d9ff, radius = 3.2, life = 1.8, y = 0.055, intensity = 1.6, spin = 0.7, delay = 0, billboard = false, normal = null, vertical = false, opacity = 1 }) {
    const fire = () => {
      const mat = new THREE.MeshBasicMaterial({
        map: this.tex.rune, color: hdr(color, intensity), transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const m = new THREE.Mesh(this.planeGeo, mat);
      m.position.copy(pos); m.position.y += y;
      if (billboard) m.quaternion.copy(this.camera.quaternion);
      else if (vertical) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...(normal || [0, 0, 1])).normalize());
      else m.rotation.x = -Math.PI / 2;
      m.scale.setScalar(radius * 2);
      m.renderOrder = 11;
      this.group.add(m);
      const startRot = m.rotation.z;
      this.addItem(life, (t) => {
        const u = t / life;
        const sIn = Math.min(1, t / 0.22);
        m.scale.setScalar(radius * 2 * (0.55 + 0.45 * (1 - Math.pow(1 - sIn, 3))));
        if (billboard) m.rotateZ(spin * 1.4 * (1 / 60));
        else m.rotation.z = startRot + spin * t;
        mat.opacity = opacity * Math.min(1, t / 0.18) * Math.pow(1 - u, 0.75);
      }, () => { this.group.remove(m); mat.dispose(); });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 刀光弧 ──
  slash({ pos, color = 0x9fe8ff, size = 4.2, rotZ = 0, flip = false, life = 0.34, delay = 0, intensity = 2.0, sweep = 1.6, tilt = 0.0, scaleY = 1, tex = 'slash', spin = null }) {
    const fire = () => {
      const mat = new THREE.MeshBasicMaterial({
        map: this.tex[tex], color: hdr(color, intensity), transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const m = new THREE.Mesh(this.planeGeo, mat);
      m.position.copy(pos);
      m.quaternion.copy(this.camera.quaternion);
      if (tilt) m.rotateY(tilt);
      m.rotateZ(rotZ);
      if (flip) m.scale.set(-1, 1, 1);
      m.renderOrder = 16;
      this.group.add(m);
      this.addItem(life, (t) => {
        const u = t / life;
        const s = size * (0.72 + 0.4 * (1 - Math.pow(1 - u, 2)));
        m.scale.set(flip ? -s : s, s * scaleY, 1);
        m.rotateZ((spin != null ? spin : sweep) * (1 / 60));
        mat.opacity = Math.min(1, t / 0.045) * Math.pow(1 - u, 1.3);
      }, () => { this.group.remove(m); mat.dispose(); });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 光束 / 光柱 ──
  beam({ from, to, color = 0x9fe8ff, radius = 0.22, life = 0.45, delay = 0, intensity = 2.2, grow = 1.2, fadePow = 1.4, delayEnd = 0 }) {
    const fire = () => {
      const A = from.isVector3 ? from.clone() : new THREE.Vector3(...from);
      const B = to.isVector3 ? to.clone() : new THREE.Vector3(...to);
      const dir = B.clone().sub(A);
      const len = dir.length();
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uColor: { value: hdr(color, intensity) }, uOpacity: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `precision highp float; uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
          void main(){ float rim = pow(sin(vUv.x * 3.14159), 1.8); float along = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y)); float core = 0.35 + 0.65 * rim; gl_FragColor = vec4(uColor * core * along * uOpacity, 1.0); }`,
      });
      const m = new THREE.Mesh(this.cylGeo, mat);
      m.position.copy(A).addScaledVector(dir, 0.5);
      m.quaternion.setFromUnitVectors(Y_AXIS, dir.clone().normalize());
      m.scale.set(radius, len, radius);
      m.renderOrder = 14;
      this.group.add(m);
      this.addItem(life, (t) => {
        const u = t / life;
        const g = 1 + (grow - 1) * Math.sin(Math.min(1, u * 2.0) * Math.PI * 0.5);
        m.scale.set(radius * g, len, radius * g);
        mat.uniforms.uOpacity.value = Math.min(1, t / 0.05) * Math.pow(1 - u, fadePow);
      }, () => { this.group.remove(m); mat.dispose(); });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 瞬时点光 ──
  lightFlash({ pos, color = 0x9fe8ff, intensity = 45, distance = 12, life = 0.45, delay = 0 }) {
    const fire = () => {
      const l = new THREE.PointLight(color, 0, distance, 2);
      l.position.copy(pos);
      this.scene.add(l);
      this.addItem(life, (t) => {
        const u = t / life;
        l.intensity = intensity * 0.72 * Math.pow(1 - u, 2.2) * Math.min(1, t / 0.04);
      }, () => { this.scene.remove(l); l.dispose && l.dispose(); });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 能量球（可移动 / 聚合）──
  orb({ pos, color = 0xffc45a, radius = 0.38, life = 0.9, from = null, to = null, delay = 0, intensity = 2.0, ringColor = null, trail = false, scaleTo = 1.6 }) {
    const fire = () => {
      const g = new THREE.Group();
      const start = from ? (from.isVector3 ? from.clone() : new THREE.Vector3(...from)) : pos.clone();
      const end = to ? (to.isVector3 ? to.clone() : new THREE.Vector3(...to)) : start.clone();
      g.position.copy(start);
      const coreMat = new THREE.MeshBasicMaterial({ color: hdr(color, intensity * 2.4), toneMapped: false });
      const core = new THREE.Mesh(this.sphereGeo, coreMat);
      core.scale.setScalar(radius * 0.5);
      const shellMat = new THREE.MeshBasicMaterial({ color: hdr(color, intensity * 0.6), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const shell = new THREE.Mesh(this.sphereGeo, shellMat);
      shell.scale.setScalar(radius);
      const glowMat = new THREE.SpriteMaterial({ map: this.tex.flare, color: hdr(ringColor || color, intensity), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
      const glow = new THREE.Sprite(glowMat);
      glow.scale.setScalar(radius * 5.2);
      const ringMat = new THREE.MeshBasicMaterial({ color: hdr(ringColor || 0xffffff, 1.6), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.35, radius * 0.04, 8, 40), ringMat);
      ring.rotation.x = 1.1;
      g.add(shell, core, glow, ring);
      g.renderOrder = 17;
      this.group.add(g);
      const fireTrail = trail;
      this.addItem(life, (t, dt) => {
        const u = t / life;
        const e = u * u * (3 - 2 * u);
        g.position.lerpVectors(start, end, e);
        g.position.y += Math.sin(u * Math.PI) * (from && to ? 0.6 : 0);
        const s = 1 + (scaleTo - 1) * Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.5);
        core.scale.setScalar(radius * 0.5 * s);
        shell.scale.setScalar(radius * s);
        glow.scale.setScalar(radius * 5.2 * (0.9 + 0.2 * Math.sin(t * 26)));
        ring.rotation.z += dt * 3.4; ring.rotation.y += dt * 1.7;
        const fade = Math.pow(1 - u, 0.8);
        shellMat.opacity = 0.35 * fade; glowMat.opacity = 0.9 * fade; ringMat.opacity = 0.8 * fade; coreMat.color.copy(hdr(color, intensity * 2.4 * fade));
        if (fireTrail && Math.random() < dt * 45) {
          this.particles.emit({ position: g.position, count: 2, colors: [color, ringColor || 0xffffff], intensity: 1.7, speed: [0.2, 0.9], life: [0.25, 0.5], size: [0.12, 0.3], gravity: 0, drag: 2.5, radius: radius * 0.5 });
        }
      }, () => { this.group.remove(g); coreMat.dispose(); shellMat.dispose(); glowMat.dispose(); ringMat.dispose(); ring.geometry.dispose(); });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 空间裂隙 ──
  rift({ pos, color = 0x8fe6ff, radius = 2.6, life = 1.0, delay = 0, intensity = 2.2, normal = null }) {
    const fire = () => {
      const g = new THREE.Group();
      g.position.copy(pos);
      if (!normal) g.quaternion.copy(this.camera.quaternion);
      else g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...normal).normalize());
      // 暗核
      const coreMat = new THREE.MeshBasicMaterial({ color: 0x01030a, transparent: true, opacity: 0.95, depthWrite: false });
      const core = new THREE.Mesh(this.sphereGeo, coreMat);
      core.scale.set(0.01, 0.01, 0.01);
      g.add(core);
      // 裂隙光缘
      const rimMat = new THREE.MeshBasicMaterial({ map: this.tex.ring, color: hdr(color, intensity * 1.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const rim = new THREE.Mesh(this.planeGeo, rimMat);
      rim.scale.setScalar(radius * 2.2);
      rim.position.z = 0.04;
      g.add(rim);
      // 放射状裂纹
      const bolts = [];
      const root = new THREE.Group();
      const n = 13;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + (Math.random() - 0.5) * 0.35;
        const len = radius * (0.65 + Math.random() * 0.72);
        const mat = new THREE.MeshBasicMaterial({ color: hdr(i % 3 === 0 ? 0xffffff : color, intensity * (1.2 + Math.random() * 0.8)), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
        const bolt = new THREE.Mesh(this.planeGeo, mat);
        bolt.position.set(Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5, 0.06 + i * 0.001);
        bolt.rotation.z = a;
        bolt.scale.set(0.001, 0.055 + Math.random() * 0.06, 1);
        root.add(bolt);
        bolts.push({ bolt, mat, len, a, delay: Math.random() * 0.1 });
      }
      g.add(root);
      this.group.add(g);
      this.addItem(life, (t) => {
        const u = t / life;
        const open = Math.min(1, t / 0.12);
        const out = Math.pow(1 - Math.max(0, (u - 0.35) / 0.65), 1.4);
        core.scale.set(radius * 0.24 * open * out, radius * 0.2 * open * out, 0.05);
        rimMat.opacity = 0.95 * open * Math.pow(1 - u, 0.9);
        rim.scale.setScalar(radius * (1.4 + 1.5 * u));
        for (const b of bolts) {
          const k = clamp((t - b.delay) / 0.14, 0, 1);
          const grow = 1 - Math.pow(1 - k, 3);
          b.bolt.scale.x = Math.max(0.001, b.len * grow * (0.55 + 0.45 * out));
          b.mat.opacity = k * Math.pow(1 - u, 1.1);
        }
      }, () => {
        this.group.remove(g);
        coreMat.dispose(); rimMat.dispose(); core.geometry.dispose();
        for (const b of bolts) { b.bolt.geometry.dispose(); b.mat.dispose(); }
      });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 能量吸取光球（从目标飞回施法者）──
  drainOrbs({ from, to, color = 0xffc45a, count = 7, life = 0.55, delay = 0, spread = 1.0 }) {
    const fire = () => {
      for (let i = 0; i < count; i++) {
        const A = from.clone().add(randomUnit().multiplyScalar(spread));
        const B = to.clone().add(randomUnit().multiplyScalar(0.25));
        const mid = A.clone().lerp(B, 0.5).add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 2.0));
        const mat = new THREE.SpriteMaterial({ map: this.tex.flare, color: hdr(color, 2.2), blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
        const sp = new THREE.Sprite(mat);
        sp.scale.setScalar(0.9 + Math.random() * 0.5);
        this.group.add(sp);
        const d0 = i * 0.045 + Math.random() * 0.05;
        const ll = life * (0.8 + Math.random() * 0.35);
        this.addItem(d0 + ll, (t, dt) => {
          const local = t - d0;
          if (local < 0) { sp.visible = false; return; }
          sp.visible = true;
          const u = clamp(local / ll, 0, 1);
          const e = u * u * (3 - 2 * u);
          const p1 = new THREE.Vector3().lerpVectors(A, mid, e);
          const p2 = new THREE.Vector3().lerpVectors(mid, B, e);
          sp.position.lerpVectors(p1, p2, e);
          mat.opacity = Math.min(1, local / 0.08) * Math.min(1, (1 - u) / 0.15);
          sp.scale.setScalar(0.9 + 0.15 * Math.sin(t * 22 + i));
          if (Math.random() < dt * 40) this.particles.emit({ position: sp.position, count: 1, colors: [color], intensity: 1.6, speed: [0.1, 0.5], life: [0.2, 0.4], size: [0.1, 0.25], gravity: 0, drag: 2 });
        }, () => { this.group.remove(sp); mat.dispose(); });
      }
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 天降巨阳（后羿落日 / 天狗食月 通用暗月）──
  fallingOrb({ pos, color = 0xffc45a, rim = 0x66d9ff, radius = 1.2, fromY = 8.5, descent = 0.6, life = 1.4, delay = 0, dark = false, beam = true }) {
    const fire = () => {
      const g = new THREE.Group();
      const ground = pos.clone();
      const start = new THREE.Vector3(pos.x, fromY, pos.z);
      g.position.copy(start);
      const coreMat = new THREE.MeshBasicMaterial({ color: dark ? 0x02040c : hdr(color, 3.4), toneMapped: false, fog: false });
      const core = new THREE.Mesh(this.sphereGeo, coreMat);
      core.scale.setScalar(radius);
      const haloMat = new THREE.SpriteMaterial({ map: this.tex.flare, color: hdr(dark ? rim : color, 2.2), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
      const halo = new THREE.Sprite(haloMat);
      halo.scale.setScalar(radius * 4.6);
      const rimMat = new THREE.MeshBasicMaterial({ map: this.tex.ring, color: hdr(rim, 2.4), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const rimMesh = new THREE.Mesh(this.planeGeo, rimMat);
      rimMesh.scale.setScalar(radius * 3.3);
      rimMesh.position.z = radius * 0.3;
      const billboard = new THREE.Group();
      billboard.add(rimMesh);
      g.add(halo, core, billboard);
      this.group.add(g);
      let beamed = false;
      this.addItem(life, (t, dt) => {
        billboard.quaternion.copy(this.camera.quaternion);
        rimMesh.rotateZ(1.8 * dt);
        const fall = clamp(t / descent, 0, 1);
        const e = fall * fall;
        g.position.lerpVectors(start, ground, e);
        const grow = 1 + 0.35 * Math.sin(Math.min(1, t / descent) * Math.PI);
        const landK = t > descent ? Math.max(0, 1 - (t - descent) / 0.24) : 1;
        core.scale.setScalar(Math.max(0.001, radius * grow * landK));
        halo.scale.setScalar(Math.max(0.001, radius * (4.0 + 1.8 * grow) * landK));
        rimMesh.scale.setScalar(Math.max(0.001, radius * (2.8 + 0.8 * grow) * landK));
        if (beam && !beamed && t > descent * 0.35) {
          beamed = true;
          const mat = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
            uniforms: { uColor: { value: hdr(color, 2.4) }, uOpacity: { value: 1 } },
            vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
            fragmentShader: `precision highp float; uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; void main(){ float rim = pow(sin(vUv.x*3.14159), 1.6); float a = (1.0 - smoothstep(0.15, 1.0, vUv.y)) * (0.3 + 0.7 * rim) * uOpacity; gl_FragColor = vec4(uColor * a, 1.0); }`,
          });
          const m = new THREE.Mesh(this.cylGeo, mat);
          const top = start.clone();
          const dir = ground.clone().sub(top); const len = dir.length();
          m.position.copy(top).addScaledVector(dir, 0.5);
          m.quaternion.setFromUnitVectors(Y_AXIS, dir.normalize());
          m.scale.set(radius * 0.85, len, radius * 0.85);
          m.renderOrder = 15;
          this.group.add(m);
          this.addItem(life, () => { mat.uniforms.uOpacity.value = Math.max(0, 1 - t / life) ** 0.8; }, () => { this.group.remove(m); mat.dispose(); });
        }
        const fade = Math.min(1, t / 0.15) * landK * (1 - Math.pow(Math.max(0, (t - life * 0.85) / (life * 0.15)), 1.3));
        haloMat.opacity = 0.95 * fade; rimMat.opacity = 0.95 * fade; core.visible = landK > 0.01;
        if (Math.random() < dt * 30) this.burst({ position: g.position, count: 1, colors: [color, rim], intensity: 1.9, speed: [0.2, 1.2], life: [0.25, 0.6], size: [0.12, 0.34], gravity: -1, drag: 2, radius: radius * 0.6 });
      }, () => { this.group.remove(g); coreMat.dispose(); haloMat.dispose(); rimMat.dispose(); });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 旋风环（自身环绕）──
  swirlRings({ pos, color = 0x6fe8c0, color2 = 0xffd27a, radius = 1.6, height = 2.2, life = 1.2, delay = 0, count = 3, duration = 1.1 }) {
    const fire = () => {
      for (let k = 0; k < count; k++) {
        const mat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          uniforms: { uColor: { value: hdr(k % 2 ? color2 : color, 2.0) }, uOpacity: { value: 0 }, uTime: { value: 0 } },
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
          fragmentShader: `precision highp float; uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec2 vUv;
            void main(){ float r = length((vUv - 0.5) * 2.0); if (r > 1.0) discard; float ring = smoothstep(0.28, 0.0, abs(r - 0.8)); float gaps = smoothstep(0.25, 0.65, 0.5 + 0.5 * sin(atan(vUv.y-0.5, vUv.x-0.5) * 3.0 + uTime * 4.0 + float(gl_FragCoord.x) * 0.0)); float a = ring * (0.25 + 0.75 * gaps) * uOpacity; gl_FragColor = vec4(uColor * a, a); }`,
        });
        const m = new THREE.Mesh(this.planeGeo, mat);
        m.rotation.x = -Math.PI / 2;
        m.renderOrder = 13;
        const dd = (k / count) * 0.22;
        this.group.add(m);
        this.addItem(life, (t, dt) => {
          const lt = t - dd;
          if (lt < 0) { m.visible = false; return; }
          m.visible = true;
          const u = clamp(lt / duration, 0, 1);
          const ang = u * TAU * 1.6 + k * (TAU / count);
          const rr = radius * (0.75 + 0.35 * Math.sin(u * Math.PI));
          m.position.set(pos.x + Math.cos(ang) * rr, pos.y + 0.25 + u * height, pos.z + Math.sin(ang) * rr * 0.8);
          const tilt = 0.35 + 0.25 * Math.sin(ang);
          m.rotation.set(-Math.PI / 2 + Math.sin(ang) * 0.35, 0, tilt);
          m.scale.setScalar(radius * 2 * (0.6 + 0.6 * Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5)));
          mat.uniforms.uTime.value = t;
          mat.uniforms.uOpacity.value = Math.min(1, lt / 0.15) * Math.pow(1 - u, 0.9);
          if (Math.random() < dt * 26) this.burst({ position: m.position, count: 1, colors: [k % 2 ? color2 : color, 0xffffff], intensity: 1.6, speed: [0.2, 0.8], life: [0.3, 0.7], size: [0.1, 0.26], gravity: 1.2, drag: 1.5, radius: 0.25 });
        }, () => { this.group.remove(m); mat.dispose(); });
      }
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  // ── 火焰 / 风刃花瓣（用粒子+刀光即可，提供便捷封装） ──
  petals({ pos, colors = [0xffb14a, 0xff5a2a], count = 40, radius = 1.6, life = 1.1, size = [0.18, 0.42], speed = [0.6, 2.4], up = 1.6, delay = 0 }) {
    const fire = () => {
      this.burst({ position: pos, count, colors, intensity: 1.9, speed, dir: [0, 1, 0], spread: 0.65, upBias: 0.4, life: [life * 0.6, life], size, gravity: -1.2 + up, drag: 1.6, radius, orbit: 0.9 });
    };
    if (delay > 0) this.schedule(delay, fire); else fire();
  }

  clear() {
    this.queue.length = 0;
    for (const it of this.items) { try { it.dispose && it.dispose(); } catch (e) { /* noop */ } }
    this.items.length = 0;
    this.dims.length = 0;
    this.flash = 0;
    this.particles.list.length = 0;
  }
}

export { hdr, randDir, randomUnit };
