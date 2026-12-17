// 电影运镜机位 + 自由视角环绕 + 冲击震屏
import * as THREE from '../../vendor/three.module.js';

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export const CAMERA_SHOTS = {
  battle:      { pos: [0.65, 3.75, 12.1], look: [0.12, 1.55, 0.15], fov: 35.5 },
  wide:        { pos: [0.4, 4.6, 14.2], look: [0.1, 1.9, 0.1], fov: 37 },
  introA:      { pos: [7.4, 1.7, 11.4], look: [-0.1, 2.0, 0.0], fov: 37.5 },
  introB:      { pos: [-4.6, 2.2, 11.6], look: [0.4, 2.0, 0.2], fov: 36 },
  introEnemy:  { pos: [-2.1, 2.5, 4.3], look: [-1.35, 1.82, -2.2], fov: 35.5 },
  introPlayer: { pos: [6.4, 2.35, -1.2], look: [1.5, 1.72, 2.5], fov: 35 },
  enemyCast:   { pos: [-2.32, 2.55, 3.92], look: [-1.35, 1.78, -2.15], fov: 36.5 },
  enemyStrike: { pos: [-6.4, 2.5, 6.0], look: [0.05, 1.55, 0.05], fov: 37.5 },
  enemyUlt:    { pos: [-5.4, 1.6, 5.2], look: [-0.6, 2.0, -0.3], fov: 40 },
  playerCast:  { pos: [2.65, 2.55, -3.4], look: [1.55, 1.8, 2.5], fov: 37 },
  playerUlt:   { pos: [8.4, 2.65, 7.4], look: [-0.25, 2.5, -0.7], fov: 39 },
  playerWide:  { pos: [6.6, 2.85, 6.5], look: [0.0, 1.55, 0.0], fov: 37.5 },
  impact:      { pos: [2.2, 2.9, 9.8], look: [-0.2, 1.6, -0.6], fov: 38 },
  victory:     { pos: [6.6, 2.5, 0.2], look: [1.5, 1.85, 2.5], fov: 37 },
  defeat:      { pos: [-4.6, 2.5, 3.8], look: [-1.25, 1.85, -2.1], fov: 37 },
};

export class CameraRig {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.mode = 'cine';
    this.cur = { pos: new THREE.Vector3(...CAMERA_SHOTS.battle.pos), look: new THREE.Vector3(...CAMERA_SHOTS.battle.look), fov: 36 };
    this.from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 36 };
    this.to = { pos: new THREE.Vector3(...CAMERA_SHOTS.battle.pos), look: new THREE.Vector3(...CAMERA_SHOTS.battle.look), fov: 36 };
    this.trans = { t: 1, dur: 1, easing: easeInOut, name: 'battle' };
    this.shotName = 'battle';
    this.shakeAmt = 0;
    this.shakeSeed = Math.random() * 100;
    this.time = 0;
    this.autoReturn = null;
    // 自由视角
    this.orbit = { target: new THREE.Vector3(0.1, 1.7, 0.2), radius: 11.6, theta: 0.05, phi: 0.2 };
    this._drag = null;
    this._handlers = [];
    this._bindPointer();
  }

  _bindPointer() {
    const el = this.dom;
    const down = (e) => {
      if (this.mode !== 'free') return;
      this._drag = { x: e.clientX, y: e.clientY, theta: this.orbit.theta, phi: this.orbit.phi };
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (this.mode !== 'free' || !this._drag) return;
      const dx = e.clientX - this._drag.x, dy = e.clientY - this._drag.y;
      this.orbit.theta = this._drag.theta - dx * 0.006;
      this.orbit.phi = Math.max(0.06, Math.min(0.95, this._drag.phi + dy * 0.004));
    };
    const up = (e) => { this._drag = null; };
    const wheel = (e) => {
      if (this.mode !== 'free') return;
      e.preventDefault();
      this.orbit.radius = Math.max(5.5, Math.min(20, this.orbit.radius * (1 + Math.sign(e.deltaY) * 0.08)));
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('wheel', wheel, { passive: false });
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.autoReturn = null;
    if (mode === 'free') {
      // 从当前机位换算成环绕参数
      const c = this.cur;
      this.orbit.target.copy(c.look);
      const d = c.pos.clone().sub(c.look);
      this.orbit.radius = Math.max(5.5, Math.min(20, d.length()));
      this.orbit.theta = Math.atan2(d.x, d.z);
      this.orbit.phi = Math.max(0.06, Math.min(0.95, Math.asin(Math.max(-0.95, Math.min(0.95, d.y / d.length())))));
      this.to.fov = c.fov;
    } else {
      this.setShot('battle', { duration: 0.9 });
    }
  }

  /** 平滑切到某个机位；duration=0 为瞬切。 */
  setShot(name, { duration = 1.1, easing = easeInOut, autoReturn = null } = {}) {
    const shot = CAMERA_SHOTS[name] || CAMERA_SHOTS.battle;
    if (this.mode !== 'cine') { this.mode = 'cine'; }
    this.shotName = name;
    this.from.pos.copy(this.cur.pos); this.from.look.copy(this.cur.look); this.from.fov = this.cur.fov;
    this.to.pos.set(...shot.pos); this.to.look.set(...shot.look); this.to.fov = shot.fov;
    this.trans.t = duration <= 0 ? 1 : 0; this.trans.dur = Math.max(0.001, duration); this.trans.easing = easing;
    if (duration <= 0) { this.cur.pos.copy(this.to.pos); this.cur.look.copy(this.to.look); this.cur.fov = this.to.fov; }
    this.autoReturn = autoReturn ? { name: autoReturn.name || 'battle', after: autoReturn.after ?? duration, elapsed: 0, dur: autoReturn.duration ?? 0.9 } : null;
  }

  /** 直接覆盖一个机位（用于开场运镜关键帧） */
  setPose(pos, look, fov, duration = 1.2, easing = easeInOut) {
    this.mode = 'cine';
    this.from.pos.copy(this.cur.pos); this.from.look.copy(this.cur.look); this.from.fov = this.cur.fov;
    this.to.pos.copy(pos); this.to.look.copy(look); this.to.fov = fov;
    this.trans.t = 0; this.trans.dur = Math.max(0.001, duration); this.trans.easing = easing;
    this.autoReturn = null;
  }

  shake(amount) { this.shakeAmt = Math.min(1.6, Math.max(this.shakeAmt, amount) + amount * 0.35); }

  update(dt, time) {
    this.time += dt;
    if (this.mode === 'free') {
      const o = this.orbit;
      const target = o.target;
      const x = target.x + Math.sin(o.theta) * Math.cos(o.phi) * o.radius;
      const y = target.y + Math.sin(o.phi) * o.radius;
      const z = target.z + Math.cos(o.theta) * Math.cos(o.phi) * o.radius;
      this.cur.pos.lerp(new THREE.Vector3(x, y, z), 1 - Math.exp(-dt * 10));
      this.cur.look.lerp(target, 1 - Math.exp(-dt * 10));
      this.cur.fov += (this.to.fov - this.cur.fov) * (1 - Math.exp(-dt * 6));
    } else {
      if (this.trans.t < 1) {
        this.trans.t = Math.min(1, this.trans.t + dt / this.trans.dur);
        const e = this.trans.easing(this.trans.t);
        this.cur.pos.lerpVectors(this.from.pos, this.to.pos, e);
        this.cur.look.lerpVectors(this.from.look, this.to.look, e);
        this.cur.fov = this.from.fov + (this.to.fov - this.from.fov) * e;
      }
      if (this.autoReturn) {
        this.autoReturn.elapsed += dt;
        if (this.autoReturn.elapsed >= this.autoReturn.after) {
          const ar = this.autoReturn; this.autoReturn = null;
          this.setShot(ar.name, { duration: ar.dur });
        }
      }
    }

    // 呼吸式镜头漂移（电影模式）
    const t = this.time;
    const driftP = new THREE.Vector3(
      Math.sin(t * 0.23) * 0.09 + Math.sin(t * 0.11 + 1.3) * 0.05,
      Math.sin(t * 0.31 + 0.4) * 0.05,
      Math.cos(t * 0.19) * 0.07,
    );
    const look = this.cur.look.clone();
    const pos = this.cur.pos.clone().add(this.mode === 'cine' ? driftP : new THREE.Vector3());

    // 冲击震屏（衰减正弦噪声）
    if (this.shakeAmt > 0.002) {
      const s = this.shakeAmt;
      const ts = t * 46 + this.shakeSeed;
      pos.x += (Math.sin(ts * 1.13) + Math.sin(ts * 2.31 + 1.2) * 0.5) * 0.13 * s;
      pos.y += (Math.sin(ts * 1.47 + 0.7) + Math.sin(ts * 2.93) * 0.4) * 0.11 * s;
      look.x += Math.sin(ts * 0.97 + 2.0) * 0.06 * s;
      look.y += Math.sin(ts * 1.71 + 0.2) * 0.07 * s;
      this.shakeAmt *= Math.exp(-dt * 5.2);
    } else this.shakeAmt = 0;

    this.camera.position.copy(pos);
    this.camera.fov = this.cur.fov;
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(look);
    if (this.shakeAmt > 0.002) {
      this.camera.rotation.z += Math.sin(t * 39 + this.shakeSeed) * 0.006 * this.shakeAmt;
    }
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** 把世界坐标投影为屏幕像素（飘字用） */
  project(vec3, width, height) {
    const v = vec3.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, visible: v.z < 1 };
  }
}
