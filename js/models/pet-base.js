// 宠物模型基类：骨架（THREE.Bone + SkinnedMesh）、材质库、关键帧动画片段、二级动力学。
import * as THREE from '../../vendor/three.module.js';

const DEG = Math.PI / 180;

/** 给 PBR 材质注入菲涅尔轮廓光：暗场中勾出毛发/灵体的电影感边光。 */
export function withRim(mat, color, strength = 0.3, power = 2.8) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: new THREE.Color(color) };
    shader.uniforms.uRimPower = { value: power };
    shader.uniforms.uRimStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimStrength;')
      .replace('#include <opaque_fragment>', `
        vec3 rimV = normalize(vViewPosition);
        vec3 rimN = normalize(normal);
        float rimF = pow(1.0 - clamp(dot(rimV, rimN), 0.0, 1.0), uRimPower);
        outgoingLight += uRimColor * rimF * uRimStrength;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `rim_${color}_${strength}_${power}`;
  return mat;
}

/** 材质库：3A 风格 PBR（金属/珐琅/缎带/绒毛/渐变灵体）。 */
export function createMaterialSet() {
  const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, ...o });
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, ...o });

  const M = {
    // 金工与宝石
    gold: phys(0xe7ad4b, { metalness: 1, roughness: 0.2, clearcoat: 0.35, clearcoatRoughness: 0.2, envMapIntensity: 2.1 }),
    goldBright: phys(0xffd37a, { metalness: 1, roughness: 0.14, envMapIntensity: 2.5, emissive: 0x3d2200, emissiveIntensity: 0.3 }),
    goldDark: phys(0x9c6526, { metalness: 1, roughness: 0.36, envMapIntensity: 1.6 }),
    teal: phys(0x0e6f76, { metalness: 0.35, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12, sheen: 1, sheenColor: 0x7bf5e6, sheenRoughness: 0.3, envMapIntensity: 1.4 }),
    jade: phys(0x2eaf8c, { metalness: 0.2, roughness: 0.24, clearcoat: 0.85, clearcoatRoughness: 0.15, sheen: 0.8, sheenColor: 0xa9ffe6, envMapIntensity: 1.3 }),
    jadeDark: phys(0x146c63, { metalness: 0.3, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    lapis: phys(0x1a3f9e, { metalness: 0.45, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.7, sheenColor: 0x76a7ff, envMapIntensity: 1.6 }),
    ceramicBlue: phys(0x1d55c4, { metalness: 0.25, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, sheen: 0.5, sheenColor: 0x9bc5ff, envMapIntensity: 1.5 }),
    ceramicDeep: phys(0x112e7c, { metalness: 0.35, roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.1 }),
    cinnabar: phys(0xb62a18, { metalness: 0.15, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.1 }),
    ribbonRed: phys(0xd02c18, { roughness: 0.46, sheen: 1, sheenRoughness: 0.35, sheenColor: 0xffa477, side: THREE.DoubleSide, clearcoat: 0.15 }),
    ribbonCrimson: phys(0x8f1512, { roughness: 0.5, sheen: 1, sheenColor: 0xff7554, side: THREE.DoubleSide }),
    lacquer: phys(0x141826, { metalness: 0.3, roughness: 0.26, clearcoat: 0.85, clearcoatRoughness: 0.15 }),
    obsidian: std(0x0b0e18, { roughness: 0.32, metalness: 0.45 }),
    pearl: phys(0xf1f7ff, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.6, sheenColor: 0xbfe6ff, envMapIntensity: 1.2 }),
    ivory: phys(0xf6f1e2, { roughness: 0.38, clearcoat: 0.25, sheen: 0.5, sheenColor: 0xfff3d0 }),
    // 眼睛 / 鼻 / 爪
    eyeGold: phys(0xffb21a, { roughness: 0.1, metalness: 0.15, emissive: 0xff9a00, emissiveIntensity: 1.25, clearcoat: 1 }),
    eyeCyan: phys(0x38dcff, { roughness: 0.1, metalness: 0.15, emissive: 0x17b9ef, emissiveIntensity: 1.35, clearcoat: 1 }),
    pupil: std(0x080a10, { roughness: 0.25 }),
    eyeWhite: phys(0xffffff, { roughness: 0.12, clearcoat: 1, emissive: 0x888888, emissiveIntensity: 0.2 }),
    nose: phys(0x18202f, { roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    mouth: std(0x3a1620, { roughness: 0.5 }),
    claw: phys(0xe8eef8, { roughness: 0.22, clearcoat: 0.6, sheen: 0.4, sheenColor: 0xbfe6ff }),
    fang: phys(0xfffaf0, { roughness: 0.2, clearcoat: 0.6 }),
    // 绒毛（带 sheen 的各向异性柔光）
    furWhite: phys(0xeff4fb, { roughness: 0.58, sheen: 1, sheenRoughness: 0.45, sheenColor: 0xc7ebff, clearcoat: 0.08 }),
    furShade: phys(0xc9d8ea, { roughness: 0.62, sheen: 1, sheenRoughness: 0.5, sheenColor: 0x9fd2ff }),
    furCream: phys(0xfff0cf, { roughness: 0.56, sheen: 1, sheenRoughness: 0.45, sheenColor: 0xfff7df }),
    furGold: phys(0xf3a125, { roughness: 0.48, sheen: 1, sheenRoughness: 0.38, sheenColor: 0xffe29a, clearcoat: 0.12 }),
    furOrange: phys(0xe27c17, { roughness: 0.5, sheen: 1, sheenRoughness: 0.4, sheenColor: 0xffc27a }),
    furAmber: phys(0xffc54f, { roughness: 0.46, sheen: 1, sheenRoughness: 0.38, sheenColor: 0xfff0be }),
    furBrown: phys(0x7e3c17, { roughness: 0.55, sheen: 0.8, sheenColor: 0xffb36e }),
    // 顶点色绒毛（白→冰蓝渐变四肢）
    furVC: phys(0xffffff, { vertexColors: true, roughness: 0.56, sheen: 1, sheenRoughness: 0.42, sheenColor: 0xd2efff, clearcoat: 0.1 }),
    // 顶点色飘带
    ribbonVC: phys(0xffffff, { vertexColors: true, roughness: 0.46, sheen: 1, sheenRoughness: 0.35, sheenColor: 0xffb082, clearcoat: 0.16, side: THREE.DoubleSide }),
    // 冰云渐变鬃毛（顶点色）
    iceMane: phys(0xffffff, {
      vertexColors: true, roughness: 0.26, clearcoat: 0.6, clearcoatRoughness: 0.2,
      sheen: 1, sheenRoughness: 0.3, sheenColor: 0xc8f4ff, emissive: 0x0d3d5e, emissiveIntensity: 0.55,
      envMapIntensity: 1.25,
    }),
    iceSmooth: phys(0x9adcf7, { roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.15, sheen: 0.8, sheenColor: 0xdcf8ff, emissive: 0x0c3957, emissiveIntensity: 0.5 }),
    // 彩焰尾（顶点色）
    flame: phys(0xffffff, {
      vertexColors: true, roughness: 0.38, clearcoat: 0.28, clearcoatRoughness: 0.3,
      sheen: 1, sheenRoughness: 0.4, sheenColor: 0xffffff, emissive: 0x2a130a, emissiveIntensity: 0.4,
      side: THREE.DoubleSide, envMapIntensity: 1.05,
    }),
    // 自发光能量
    orbSun: new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5.4, 1.6), toneMapped: false }),
    orbSunShell: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.5, 0.35), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    orbMoon: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 6.5, 9), toneMapped: false }),
    orbMoonShell: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.0, 3.2), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    wind: phys(0x66e6bd, { roughness: 0.3, clearcoat: 0.6, sheen: 1, sheenColor: 0xc8fff0, emissive: 0x0c5a48, emissiveIntensity: 0.8, transparent: true, opacity: 0.9 }),
    windLight: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.6, 2.0), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  };
  // 电影边光：冰系偏冷青、金系偏暖金
  withRim(M.furWhite, 0x7fd2ff, 0.34, 2.7);
  withRim(M.furShade, 0x7fd2ff, 0.3, 2.7);
  withRim(M.furCream, 0xffd8a2, 0.3, 2.7);
  withRim(M.furGold, 0xffd27a, 0.32, 2.7);
  withRim(M.furAmber, 0xffd27a, 0.3, 2.7);
  withRim(M.furOrange, 0xffc06a, 0.3, 2.7);
  withRim(M.furBrown, 0xffc47a, 0.24, 2.7);
  withRim(M.furVC, 0x7fd2ff, 0.28, 2.7);
  withRim(M.iceMane, 0xa9ecff, 0.7, 2.1);
  withRim(M.iceSmooth, 0xa9ecff, 0.42, 2.2);
  withRim(M.flame, 0xffe4b8, 0.42, 2.3);
  withRim(M.ribbonRed, 0xffc39a, 0.28, 2.6);
  withRim(M.ribbonVC, 0xffc8a2, 0.26, 2.6);
  withRim(M.wind, 0x9fffe0, 0.45, 2.3);
  withRim(M.pearl, 0xbfe6ff, 0.22, 2.8);
  withRim(M.ivory, 0xffe8c8, 0.2, 2.8);
  return M;
}

/** 骨骼绑定工具：所有几何都按“宠物绑定姿态局部坐标”建模，再挂到骨骼。 */
export class Rig {
  constructor(group) {
    this.group = group;
    this.armature = new THREE.Group();
    this.armature.name = 'Armature';
    group.add(this.armature);
    this.bones = {};
    this.boneList = [];
    this.boneNames = [];
    this.boneWorld = {};
    this.skinned = [];
    this.skeleton = null;
    this._pendingSkin = [];
  }

  addBone(name, parentName = null, x = 0, y = 0, z = 0) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    const parent = parentName ? this.bones[parentName] : this.armature;
    parent.add(b);
    this.bones[name] = b;
    this.boneList.push(b);
    this.boneNames.push(name);
    const pw = parentName ? this.boneWorld[parentName] : new THREE.Vector3();
    this.boneWorld[name] = pw.clone().add(new THREE.Vector3(x, y, z));
    return b;
  }

  /** 把在绑定姿态坐标系中建模的对象挂到指定骨骼上。 */
  attach(boneName, obj) {
    const world = this.boneWorld[boneName];
    const wrap = new THREE.Group();
    wrap.position.copy(world).multiplyScalar(-1);
    wrap.add(obj);
    this.bones[boneName].add(wrap);
    return obj;
  }

  /** 直接作为骨骼局部子节点（对象坐标相对于骨骼原点）。 */
  attachLocal(boneName, obj) {
    this.bones[boneName].add(obj);
    return obj;
  }

  /** 延迟绑定蒙皮：等所有骨骼（含灵尾/鬃毛链）建完后再统一生成 Skeleton。 */
  addSkinned(geometry, material) {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this._pendingSkin.push(mesh);
    return mesh;
  }

  /** 所有骨骼创建完毕后调用：生成 Skeleton 并绑定所有蒙皮网格。 */
  finalize() {
    if (this.skeleton) return this.skeleton;
    this.armature.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.boneList);
    for (const mesh of this._pendingSkin) {
      this.armature.add(mesh);
      mesh.bind(this.skeleton);
      this.skinned.push(mesh);
    }
    this._pendingSkin = [];
    return this.skeleton;
  }
}

/** 创建一个骨骼四元数轨道。keys: [[time, rxDeg, ryDeg, rzDeg], ...] */
export function quatTrack(boneName, keys) {
  const times = [];
  const values = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const k of keys) {
    times.push(k[0]);
    e.set(k[1] * DEG, k[2] * DEG, k[3] * DEG, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

/** 位置轨道。keys: [[time, x, y, z], ...] */
export function posTrack(targetName, keys) {
  const times = [], values = [];
  for (const k of keys) { times.push(k[0]); values.push(k[1], k[2], k[3]); }
  return new THREE.VectorKeyframeTrack(`${targetName}.position`, times, values);
}

export function makeClip(name, duration, tracks) {
  return new THREE.AnimationClip(name, duration, tracks);
}

export class PetBase {
  constructor({ key, def }) {
    this.key = key;
    this.def = def;
    this.group = new THREE.Group();
    this.group.name = `Pet_${key}`;
    this.rig = new Rig(this.group);
    this.M = createMaterialSet();
    this.chains = [];
    this.tickers = [];
    this.eyes = [];
    this.actions = {};
    this.clips = {};
    this.currentAction = null;
    this.currentName = '';
    this._vel = new THREE.Vector3();
    this._lastRoot = new THREE.Vector3();
    this._firstFrame = true;
    this._time = Math.random() * 10;
    this._blinkAt = 2 + Math.random() * 3;
    this._blinkT = 0;
    this.actionLock = null;
    this.shadowRadius = 1.3;
  }

  registerChain(bones, cfg = {}) {
    const chain = {
      bones, names: bones,
      sway: cfg.sway || { x: 0.05, y: 0.08, z: 0.03 },
      freq: cfg.freq ?? 1.2,
      phase: cfg.phase ?? 0,
      kick: cfg.kick ?? 0.04,
      kickY: cfg.kickY ?? 0.02,
      damping: cfg.damping ?? 5.5,
      curls: cfg.curls || null,
      state: bones.map(() => ({ x: 0, y: 0, z: 0 })),
    };
    this.chains.push(chain);
    return chain;
  }

  registerTicker(fn) { this.tickers.push(fn); }
  registerEyes(objs) { this.eyes.push(...objs.map((o) => ({ obj: o, baseY: o.scale.y }))); }

  /** 取锚点的世界坐标（供技能特效 / 镜头使用）。 */
  anchorWorld(name, out = new THREE.Vector3()) {
    const a = this.anchors && this.anchors[name];
    if (!a) return this.group.getWorldPosition(out);
    return a.getWorldPosition(out);
  }

  buildClips(clipDefs) {
    this.mixer = new THREE.AnimationMixer(this.rig.armature);
    for (const [name, def] of Object.entries(clipDefs)) {
      const clip = makeClip(name, def.duration, def.tracks);
      this.clips[name] = clip;
      const action = this.mixer.clipAction(clip);
      if (def.loop) {
        action.setLoop(THREE.LoopRepeat, Infinity);
      } else {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      this.actions[name] = action;
    }
    this.mixer.addEventListener('finished', (e) => {
      if (this._finish && e.action === this._finish.action) {
        const cb = this._finish.resolve;
        this._finish = null;
        cb();
      }
    });
  }

  /**
   * 播放一个动作片段，返回 Promise（一次性动作在骨架播完后 resolve；循环动作立即 resolve）。
   */
  play(name, { fade = 0.16, timeScale = 1, force = false } = {}) {
    const next = this.actions[name];
    if (!next) return Promise.resolve();
    const def = this.clips[name];
    const isLoop = next.loop === THREE.LoopRepeat;
    if (this.currentName === name && isLoop && !force) return Promise.resolve();
    const prev = this.currentAction;
    next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(timeScale);
    next.setEffectiveWeight(1);
    if (prev && prev !== next) {
      next.crossFadeFrom(prev, fade, false);
    }
    next.play();
    this.currentAction = next;
    this.currentName = name;
    if (isLoop) {
      this._finish = null;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this._finish = { action: next, resolve };
    });
  }

  /** 立刻打断当前动作并回到待机（用于重置/跳过）。 */
  resetToIdle() {
    this._finish = null;
    this.mixer.stopAllAction();
    this.currentAction = null;
    this.currentName = '';
    for (const b of this.rig.boneList) b.quaternion.identity();
    const root = this.rig.bones.root;
    if (root) root.position.set(0, 0, 0);
    this.play('idle', { fade: 0, force: true });
  }

  /**
   * 每帧更新：mixer、二级动力学（鬃毛/尾巴/飘带的弹簧甩动）、眨眼、悬浮物。
   * @param {number} dt 已按战斗速度缩放的秒
   * @param {number} time 累计秒
   */
  update(dt, time) {
    this._time += dt;
    // 根骨骼位移 → 局部速度（驱动二级动力学）
    const root = this.rig.bones.root;
    if (root) {
      const p = root.position;
      if (this._firstFrame) { this._lastRoot.copy(p); this._firstFrame = false; }
      const d = p.clone().sub(this._lastRoot);
      this._lastRoot.copy(p);
      const inst = d.divideScalar(Math.max(dt, 1e-3));
      inst.clampScalar(-18, 18);
      this._vel.lerp(inst, 1 - Math.exp(-dt * 14));
    }
    if (this.mixer) this.mixer.update(dt);

    for (const chain of this.chains) {
      const n = chain.bones.length;
      for (let i = 0; i < n; i++) {
        const b = this.rig.bones[chain.bones[i]];
        if (!b) continue;
        const st = chain.state[i];
        const u = n > 1 ? i / (n - 1) : 0;
        const ph = this._time * chain.freq - i * 0.72 + chain.phase;
        const amp = 0.35 + 0.65 * u;
        const tx = chain.sway.x * Math.sin(ph) * amp + chain.kick * this._vel.z * (0.35 + 0.65 * u);
        const ty = chain.sway.y * Math.sin(ph * 0.83 + 1.1) * amp + chain.kickY * this._vel.x * (0.4 + 0.6 * u);
        const tz = chain.sway.z * Math.sin(ph * 0.67 + 2.2) * amp - chain.kickY * this._vel.x * 0.4;
        const k = 1 - Math.exp(-dt * chain.damping);
        st.x += (tx - st.x) * k;
        st.y += (ty - st.y) * k;
        st.z += (tz - st.z) * k;
        b.rotation.set(st.x, st.y, st.z);
      }
    }

    // 眨眼
    if (this.eyes.length) {
      this._blinkAt -= dt;
      if (this._blinkAt <= 0) { this._blinkAt = 2.4 + Math.random() * 3.2; this._blinkT = 0.16; }
      if (this._blinkT > 0) {
        this._blinkT -= dt;
        const k = Math.max(0.08, Math.abs(this._blinkT - 0.08) / 0.08);
        for (const e of this.eyes) e.obj.scale.y = e.baseY * k;
      }
    }
    for (const fn of this.tickers) fn(dt, this._time, this);
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
  }
}
