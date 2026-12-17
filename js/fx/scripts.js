// 八个官方技能的演出时间轴（特效部分；伤害结算与数值飘字由 main.js 在 impact 时刻触发）
import * as THREE from '../../vendor/three.module.js';

const CY = 0x6fdcff, ICE = 0xc4f2ff, WH = 0xffffff, GOLD = 0xffc45a, AMBER = 0xff9a38, CRIM = 0xff4526,
  AQUA = 0x4fe0e8, LIME = 0xb8f06a, LILAC = 0xd7a2ff, VIOLET = 0x8c7bff, DEEP = 0x3a72ff;

const V = () => new THREE.Vector3();

function addAt(events, t, fn) { events.push({ t, fn }); }

const SKILLS = {
  // ── 神武月 · 八荒拳 ──
  bagua: {
    impact: 0.45, duration: 1.2,
    build(fx, ctx, ev) {
      const A = ctx.actorPos.clone(), B = ctx.targetPos.clone();
      addAt(ev, 0.04, () => {
        fx.sigil({ pos: A, color: CY, radius: 2.7, life: 1.0, intensity: 1.9 });
        fx.swirlRings({ pos: A, color: CY, color2: ICE, radius: 1.2, height: 1.4, count: 2, duration: 0.5, life: 0.7 });
      });
      addAt(ev, 0.22, () => {
        const c = ctx.actorPet.anchorWorld('chest', V()); c.y = 1.1;
        fx.ring({ pos: A, color: ICE, radius: 2.0, life: 0.38, thickness: 0.1 });
        fx.burst({ position: c, count: 22, colors: [CY, ICE], intensity: 1.9, speed: [2, 5.5], dir: [B.x - A.x, 0.15, B.z - A.z], spread: 0.35, life: [0.3, 0.55], size: [0.1, 0.3], gravity: -1, drag: 2.2 });
      });
      addAt(ev, 0.44, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        const tb = ctx.targetPos.clone(); tb.y = 0.05;
        fx.doFlash(0.16, 0xc8f2ff, 5); fx.shake(0.42);
        fx.sprite({ pos: tp, color: ICE, size: 4.4, life: 0.3, tex: 'flare', intensity: 2.4 });
        fx.ring({ pos: tb, color: CY, radius: 4.4, life: 0.75, thickness: 0.07, intensity: 2.2 });
        fx.ring({ pos: tb, color: ICE, radius: 3.2, life: 0.65, thickness: 0.09, delay: 0.08 });
        fx.ring({ pos: tb, color: WH, radius: 2.0, life: 0.5, thickness: 0.11, delay: 0.16, fill: 0.3 });
        fx.sigil({ pos: tb, color: CY, radius: 2.7, life: 0.9, intensity: 1.9 });
        // 八荒：八方拳柱
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.22;
          const p = tb.clone().add(new THREE.Vector3(Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45));
          const h = 3.2 + (i % 2) * 0.8;
          fx.beam({ from: p, to: p.clone().add(new THREE.Vector3(0, h, 0)), color: i % 2 ? ICE : CY, radius: 0.17, life: 0.42, delay: i * 0.014, intensity: 2.5, grow: 1.35 });
          fx.ring({ pos: p, color: CY, radius: 0.95, life: 0.42, delay: i * 0.014, thickness: 0.11, intensity: 1.7 });
        }
        fx.slash({ pos: tp, color: ICE, size: 5.3, rotZ: -0.7, life: 0.3, intensity: 2.2 });
        fx.slash({ pos: tp.clone().add(new THREE.Vector3(0, 0, 0.15)), color: CY, size: 4.5, rotZ: 2.3, flip: true, life: 0.34, delay: 0.05 });
        fx.burst({ position: tp, count: 78, colors: [ICE, CY, WH], intensity: 2.0, speed: [2.5, 8.5], life: [0.35, 0.9], size: [0.1, 0.34], gravity: -4.2, drag: 1.5, radius: 0.5 });
        fx.burst({ position: tb.clone().add(new THREE.Vector3(0, 0.2, 0)), count: 32, colors: [CY, ICE], intensity: 1.8, speed: [0.8, 2.6], upBias: 0.9, spread: 0.8, life: [0.5, 1.1], size: [0.16, 0.42], gravity: 0.8, drag: 1.6, radius: 1.6 });
        fx.lightFlash({ pos: tp, color: CY, intensity: 52, distance: 12, life: 0.42 });
      });
      addAt(ev, 0.8, () => {
        const tb = ctx.targetPos.clone(); tb.y = 0.05;
        fx.ring({ pos: tb, color: ICE, radius: 1.8, life: 0.6, thickness: 0.05, intensity: 1.3, fill: 0.1 });
      });
    },
  },

  // ── 神武月 · 空间破裂 ──
  rift: {
    impact: 0.95, duration: 1.5,
    build(fx, ctx, ev) {
      const A = ctx.actorPos.clone(), B = ctx.targetPos.clone();
      addAt(ev, 0.04, () => {
        fx.sigil({ pos: A, color: DEEP, radius: 2.8, life: 1.2, intensity: 1.9 });
        fx.sigil({ pos: A, color: CY, radius: 2.3, life: 1.2, intensity: 1.4, spin: -1.1 });
      });
      addAt(ev, 0.35, () => {
        const c = ctx.actorPet.anchorWorld('mouth', V());
        fx.burst({ position: c, count: 30, colors: [CY, VIOLET, WH], intensity: 2.0, speed: [2, 5], dir: [B.x - A.x, 0.1, B.z - A.z], spread: 0.3, life: [0.3, 0.6], size: [0.1, 0.28], gravity: -1, drag: 2 });
        fx.ring({ pos: A, color: CY, radius: 2.2, life: 0.45, thickness: 0.1 });
      });
      addAt(ev, 0.66, () => {
        fx.dim(0.2, { attack: 0.28, hold: 0.35, release: 0.5 });
        const tp = ctx.targetPet.anchorWorld('heart', V());
        fx.ring({ pos: tp, color: CY, radius: 2.7, life: 0.34, thickness: 0.045, billboard: true, fill: 0.06, intensity: 1.8, startScale: 0.95 });
        fx.orb({ pos: tp, from: tp.clone().add(new THREE.Vector3(0.6, 0.5, 0.3)), to: tp, color: CY, ringColor: VIOLET, radius: 0.36, life: 0.3, scaleTo: 0.3, intensity: 2.2 });
        fx.burst({ position: tp, count: 26, colors: [CY, VIOLET], intensity: 2.0, speed: [1.5, 4], dir: tp.clone().sub(B).normalize().toArray(), spread: 0.1, life: [0.22, 0.32], size: [0.1, 0.26], gravity: 0, drag: 1.4, radius: 1.5 });
      });
      addAt(ev, 0.96, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        const tb = ctx.targetPos.clone(); tb.y = 0.05;
        fx.doFlash(0.38, 0xa6e8ff, 4); fx.shake(0.72);
        fx.rift({ pos: tp, color: CY, radius: 3.0, life: 1.0, intensity: 2.6 });
        fx.sigil({ pos: tb, color: CY, radius: 3.2, life: 1.1, intensity: 2.0 });
        fx.ring({ pos: tb, color: ICE, radius: 5.2, life: 0.85, thickness: 0.05, intensity: 2.4, fill: 0.08 });
        fx.ring({ pos: tb, color: CY, radius: 3.5, life: 0.7, thickness: 0.085, delay: 0.06 });
        fx.ring({ pos: tp, color: VIOLET, radius: 3.3, life: 0.45, thickness: 0.07, billboard: true, fill: 0.05, intensity: 1.8 });
        fx.slash({ pos: tp, color: ICE, size: 5.8, rotZ: 0.9, life: 0.34, intensity: 2.3 });
        fx.slash({ pos: tp, color: VIOLET, size: 5.0, rotZ: -1.3, flip: true, life: 0.38, delay: 0.05 });
        fx.burst({ position: tp, count: 110, colors: [CY, ICE, WH, VIOLET], intensity: 2.1, speed: [2, 10.5], life: [0.35, 0.95], size: [0.1, 0.36], gravity: -3.2, drag: 1.4, radius: 0.6 });
        fx.burst({ position: tb.clone().add(new THREE.Vector3(0, 0.2, 0)), count: 44, colors: [CY, VIOLET, WH], intensity: 1.9, speed: [1, 3.2], upBias: 0.9, life: [0.5, 1.25], size: [0.14, 0.4], gravity: 0.6, drag: 1.5, radius: 2.0 });
        fx.lightFlash({ pos: tp, color: CY, intensity: 72, distance: 14, life: 0.5 });
      });
      addAt(ev, 1.18, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        fx.ring({ pos: tp, color: ICE, radius: 4.2, life: 0.55, thickness: 0.05, billboard: true, fill: 0.02, intensity: 1.4 });
        fx.burst({ position: tp, count: 36, colors: [ICE, CY], intensity: 1.8, speed: [0.6, 2.8], life: [0.4, 0.9], size: [0.1, 0.28], gravity: 0.6, drag: 1.6, radius: 1.8 });
      });
    },
  },

  // ── 神武月 · 天狗食月 ──
  eclipse: {
    impact: 1.12, duration: 2.35,
    build(fx, ctx, ev) {
      const A = ctx.actorPos.clone(), B = ctx.targetPos.clone();
      addAt(ev, 0.0, () => fx.dim(0.56, { attack: 0.5, hold: 1.25, release: 0.62 }));
      addAt(ev, 0.04, () => {
        fx.sigil({ pos: A, color: CY, radius: 3.5, life: 2.2, intensity: 1.9 });
        fx.swirlRings({ pos: A, color: CY, color2: ICE, radius: 1.5, height: 2.0, count: 3, duration: 0.95, life: 1.05 });
      });
      addAt(ev, 0.32, () => {
        const orb = ctx.actorPet.anchorWorld('orb', V());
        // 月珠脱体升空，汇向目标上方
        fx.orb({ from: orb, to: new THREE.Vector3(B.x, 7.6, B.z - 0.4), color: CY, ringColor: ICE, radius: 0.62, life: 0.72, trail: true, scaleTo: 2.6, intensity: 2.2 });
      });
      addAt(ev, 0.55, () => {
        const tb = B.clone(); tb.y = 0.05;
        fx.sigil({ pos: tb, color: 0x8fb8ff, radius: 3.3, life: 1.75, intensity: 2.0, spin: -0.9 });
        // 暗月凌空压下
        fx.fallingOrb({ pos: new THREE.Vector3(B.x, 1.7, B.z), color: CY, rim: 0x9fe6ff, radius: 1.12, fromY: 9.8, descent: 0.58, life: 1.55, dark: true, beam: false });
        fx.sprite({ pos: new THREE.Vector3(B.x, 9.0, B.z - 1.0), color: CY, size: 7.5, life: 0.8, tex: 'flare', intensity: 1.6, grow: 0.7, delay: 0.25 });
        fx.burst({ position: new THREE.Vector3(B.x, 1.6, B.z), count: 30, colors: [CY, WH], intensity: 1.8, speed: [0.5, 3], dir: [0, 1, 0], spread: 0.5, life: [0.5, 1.1], size: [0.12, 0.3], gravity: 1.2, drag: 1.3, radius: 2.4 });
      });
      addAt(ev, 0.78, () => {
        const tb = B.clone(); tb.y = 0.05;
        fx.ring({ pos: tb, color: CY, radius: 4.6, life: 0.34, thickness: 0.045, intensity: 1.8, fill: 0.08, startScale: 0.9 });
        fx.slash({ pos: new THREE.Vector3(B.x, 3.4, B.z), color: 0x9fb8ff, size: 6.4, rotZ: -0.5, life: 0.35, intensity: 1.4, sweep: 2.4 });
      });
      addAt(ev, 1.11, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        const tb = B.clone(); tb.y = 0.05;
        fx.doFlash(0.34, 0xb8ecff, 4.2); fx.shake(0.9);
        fx.ring({ pos: tb, color: CY, radius: 5.8, life: 0.95, thickness: 0.055, intensity: 2.5, fill: 0.1 });
        fx.ring({ pos: tb, color: ICE, radius: 4.2, life: 0.8, thickness: 0.09, delay: 0.07 });
        fx.ring({ pos: tb, color: CRIM, radius: 2.8, life: 0.65, thickness: 0.1, delay: 0.13, fill: 0.28 });
        fx.sigil({ pos: tb, color: CY, radius: 3.7, life: 1.35, intensity: 2.2 });
        // 天狗噬月：三道弯月巨刃
        fx.slash({ pos: tp, color: CRIM, size: 6.2, rotZ: -1.05, life: 0.38, intensity: 2.3, sweep: 2.0 });
        fx.slash({ pos: tp, color: CY, size: 5.5, rotZ: 1.35, flip: true, life: 0.42, delay: 0.06, intensity: 2.4 });
        fx.slash({ pos: tp, color: ICE, size: 4.5, rotZ: 2.7, life: 0.44, delay: 0.12, intensity: 2.2 });
        fx.burst({ position: tp, count: 135, colors: [CY, ICE, WH, CRIM, 0x7f9cff], intensity: 2.15, speed: [2, 10.5], life: [0.4, 1.15], size: [0.1, 0.38], gravity: -3, drag: 1.35, radius: 0.65 });
        fx.burst({ position: tb.clone().add(new THREE.Vector3(0, 0.2, 0)), count: 54, colors: [CY, ICE, 0x7f9cff], intensity: 1.9, speed: [1, 3.4], upBias: 0.95, life: [0.6, 1.45], size: [0.15, 0.44], gravity: 0.9, drag: 1.4, radius: 2.4 });
        fx.lightFlash({ pos: tp, color: CY, intensity: 85, distance: 15, life: 0.55 });
      });
      addAt(ev, 1.22, () => {
        // 吸血：月华回流
        const tp = ctx.targetPet.anchorWorld('heart', V());
        const orb = ctx.actorPet.anchorWorld('orb', V());
        fx.drainOrbs({ from: tp, to: orb, color: CY, count: 9, life: 0.62, spread: 1.1 });
      });
      addAt(ev, 1.62, () => {
        const orb = ctx.actorPet.anchorWorld('orb', V());
        fx.ring({ pos: A, color: CY, radius: 2.4, life: 0.65, thickness: 0.08 });
        fx.burst({ position: orb, count: 26, colors: [CY, ICE, WH], intensity: 2.0, speed: [1, 3.4], life: [0.4, 0.9], size: [0.1, 0.3], gravity: 0.5, drag: 1.6, radius: 0.3 });
      });
    },
  },

  // ── 神武月 · 妖之舞 ──
  dance: {
    impact: 0.9, duration: 1.8,
    build(fx, ctx, ev) {
      const A = ctx.actorPos.clone();
      addAt(ev, 0.02, () => {
        fx.sigil({ pos: A, color: CY, radius: 3.4, life: 1.75, intensity: 1.9 });
        fx.swirlRings({ pos: A, color: CY, color2: ICE, radius: 1.5, height: 2.3, count: 4, duration: 1.5, life: 1.72 });
        fx.burst({ position: A.clone().add(new THREE.Vector3(0, 0.3, 0)), count: 42, colors: [CY, ICE, WH], intensity: 1.8, speed: [0.5, 1.8], upBias: 0.8, spread: 0.9, life: [0.8, 1.5], size: [0.14, 0.32], gravity: 0.45, drag: 1.2, radius: 1.9 });
      });
      addAt(ev, 0.34, () => {
        const c = ctx.actorPet.anchorWorld('heart', V());
        fx.slash({ pos: c, color: CY, size: 4.0, rotZ: 2.2, life: 0.38, intensity: 1.8, sweep: 1.2 });
        fx.ring({ pos: A, color: ICE, radius: 2.9, life: 0.55, thickness: 0.06, delay: 0.08 });
        fx.sprite({ pos: ctx.actorPet.anchorWorld('orb', V()), color: CY, size: 2.4, life: 0.8, tex: 'glow', intensity: 1.6, grow: 1.6 });
      });
      addAt(ev, 0.62, () => {
        const c = ctx.actorPet.anchorWorld('heart', V());
        fx.slash({ pos: c, color: ICE, size: 4.4, rotZ: 0.5, flip: true, life: 0.38, intensity: 1.9, sweep: -1.3 });
        fx.burst({ position: c, count: 30, colors: [CY, WH, ICE], intensity: 1.8, speed: [1, 3.4], upBias: 0.2, life: [0.5, 1.1], size: [0.1, 0.28], gravity: -0.4, drag: 1.5, radius: 1.0, orbit: 1.2 });
      });
      addAt(ev, 0.88, () => {
        const c = ctx.actorPet.anchorWorld('heart', V());
        const orb = ctx.actorPet.anchorWorld('orb', V());
        fx.doFlash(0.1, 0xc8f2ff, 5); fx.shake(0.18);
        fx.ring({ pos: A, color: CY, radius: 4.0, life: 0.72, thickness: 0.08, intensity: 2.2 });
        fx.ring({ pos: A, color: ICE, radius: 2.8, life: 0.6, thickness: 0.09, delay: 0.08 });
        fx.ring({ pos: A, color: WH, radius: 1.8, life: 0.5, thickness: 0.1, delay: 0.16, fill: 0.3 });
        fx.sigil({ pos: A, color: CY, radius: 2.9, life: 0.9, intensity: 2.0, spin: 1.1 });
        fx.beam({ from: A.clone().add(new THREE.Vector3(0, 0.1, 0)), to: A.clone().add(new THREE.Vector3(0, 4.6, 0)), color: ICE, radius: 0.5, life: 0.55, intensity: 1.8, grow: 1.5 });
        fx.burst({ position: c, count: 42, colors: [CY, ICE, WH], intensity: 2.0, speed: [1.5, 4.5], upBias: 0.5, life: [0.5, 1.1], size: [0.12, 0.3], gravity: -0.6, drag: 1.5, radius: 0.7 });
        fx.sprite({ pos: orb, color: CY, size: 2.8, life: 0.55, tex: 'flare', intensity: 2.1 });
        fx.lightFlash({ pos: c, color: CY, intensity: 36, distance: 10, life: 0.45 });
      });
      addAt(ev, 1.25, () => {
        fx.ring({ pos: A, color: ICE, radius: 2.2, life: 0.55, thickness: 0.05, intensity: 1.3, fill: 0.08 });
        fx.burst({ position: A.clone().add(new THREE.Vector3(0, 1.6, 0)), count: 24, colors: [CY, WH], intensity: 1.6, speed: [0.6, 2.2], upBias: 0.8, life: [0.5, 1.1], size: [0.12, 0.28], gravity: 0.4, drag: 1.4, radius: 1.5 });
      });
    },
  },

  // ── 战无炎 · 日月无光 ──
  sunmoon: {
    impact: 1.02, duration: 1.55,
    build(fx, ctx, ev) {
      const A = ctx.actorPos.clone(), B = ctx.targetPos.clone();
      addAt(ev, 0.03, () => {
        fx.sigil({ pos: A, color: GOLD, radius: 3.1, life: 1.35, intensity: 1.9 });
        fx.sprite({ pos: ctx.actorPet.anchorWorld('orb', V()), color: GOLD, size: 2.8, life: 0.6, tex: 'flare', intensity: 2.0 });
      });
      addAt(ev, 0.24, () => {
        const orb = ctx.actorPet.anchorWorld('orb', V());
        const mid = new THREE.Vector3().lerpVectors(A, B, 0.45); mid.y = 1.65;
        // 日珠（金）与月轮（青）自两侧并出，于目标处交汇
        fx.orb({ from: orb.clone().add(new THREE.Vector3(-0.9, 0.5, 0.2)), to: mid.clone().add(new THREE.Vector3(-0.35, 1.2, 0)), color: GOLD, ringColor: WH, radius: 0.46, life: 0.76, trail: true, scaleTo: 2.4, intensity: 2.2 });
        fx.orb({ from: orb.clone().add(new THREE.Vector3(0.9, 0.9, -0.1)), to: mid.clone().add(new THREE.Vector3(0.35, 1.6, 0.1)), color: CY, ringColor: ICE, radius: 0.42, life: 0.76, trail: true, scaleTo: 2.2, intensity: 2.2 });
        fx.swirlRings({ pos: mid.clone().setY(0.4), color: GOLD, color2: CY, radius: 2.0, height: 2.4, count: 2, duration: 0.8, life: 0.95 });
      });
      addAt(ev, 0.62, () => {
        const mid = new THREE.Vector3().lerpVectors(A, B, 0.5); mid.y = 2.7;
        fx.orb({ from: mid.clone().add(new THREE.Vector3(-0.35, 1.2, 0)), to: ctx.targetPet.anchorWorld('heart', V()), color: GOLD, ringColor: WH, radius: 0.5, life: 0.42, scaleTo: 2.0, intensity: 2.4, delay: 0.02 });
        fx.orb({ from: mid.clone().add(new THREE.Vector3(0.35, 1.6, 0.1)), to: ctx.targetPet.anchorWorld('heart', V()), color: CY, ringColor: ICE, radius: 0.46, life: 0.42, scaleTo: 1.9, intensity: 2.4, delay: 0.02 });
        fx.beam({ from: mid.clone().add(new THREE.Vector3(-0.35, 1.2, 0)), to: ctx.targetPet.anchorWorld('heart', V()), color: GOLD, radius: 0.22, life: 0.42, intensity: 1.8, delay: 0.04 });
        fx.beam({ from: mid.clone().add(new THREE.Vector3(0.35, 1.6, 0.1)), to: ctx.targetPet.anchorWorld('heart', V()), color: CY, radius: 0.2, life: 0.42, intensity: 1.8, delay: 0.04 });
      });
      addAt(ev, 1.01, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        const tb = B.clone(); tb.y = 0.05;
        fx.doFlash(0.4, 0xfff0c8, 4.2); fx.shake(0.72);
        fx.sprite({ pos: tp, color: GOLD, size: 5.8, life: 0.4, tex: 'flare', intensity: 2.6 });
        fx.sprite({ pos: tp.clone().add(new THREE.Vector3(0, 0, 0.05)), color: CY, size: 5.2, life: 0.45, tex: 'flare', intensity: 2.3, delay: 0.03 });
        fx.ring({ pos: tb, color: GOLD, radius: 5.2, life: 0.85, thickness: 0.055, intensity: 2.4, fill: 0.1 });
        fx.ring({ pos: tb, color: CY, radius: 4.0, life: 0.72, thickness: 0.08, delay: 0.06, intensity: 2.2 });
        fx.ring({ pos: tb, color: WH, radius: 2.6, life: 0.58, thickness: 0.1, delay: 0.12, fill: 0.28 });
        fx.sigil({ pos: tb, color: GOLD, radius: 3.4, life: 1.1, intensity: 2.0 });
        fx.sigil({ pos: tb, color: CY, radius: 2.6, life: 1.1, intensity: 1.8, spin: -1.1 });
        fx.slash({ pos: tp, color: GOLD, size: 5.8, rotZ: -0.45, life: 0.36, intensity: 2.4 });
        fx.slash({ pos: tp, color: CY, size: 5.4, rotZ: 1.1, flip: true, life: 0.4, delay: 0.05, intensity: 2.4 });
        fx.slash({ pos: tp, color: WH, size: 4.4, rotZ: 2.8, life: 0.42, delay: 0.1, intensity: 2.2 });
        fx.burst({ position: tp, count: 115, colors: [GOLD, CY, WH, AMBER, ICE], intensity: 2.15, speed: [2, 9.5], life: [0.38, 1.0], size: [0.1, 0.36], gravity: -3, drag: 1.4, radius: 0.6 });
        fx.burst({ position: tb.clone().add(new THREE.Vector3(0, 0.2, 0)), count: 44, colors: [GOLD, CY, WH], intensity: 1.8, speed: [1, 3], upBias: 0.9, life: [0.5, 1.2], size: [0.14, 0.4], gravity: 0.7, drag: 1.5, radius: 2.2 });
        fx.lightFlash({ pos: tp, color: 0xffc070, intensity: 68, distance: 14, life: 0.5 });
        fx.lightFlash({ pos: tp, color: CY, intensity: 52, distance: 12, life: 0.48, delay: 0.03 });
      });
      addAt(ev, 1.28, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        fx.ring({ pos: tp, color: GOLD, radius: 3.8, life: 0.5, thickness: 0.05, billboard: true, fill: 0.03, intensity: 1.5 });
        fx.burst({ position: tp, count: 34, colors: [GOLD, CY], intensity: 1.7, speed: [0.6, 2.6], life: [0.4, 0.9], size: [0.1, 0.26], gravity: 0.5, drag: 1.6, radius: 1.8 });
      });
    },
  },

  // ── 战无炎 · 无炎乱舞 ──
  flurry: {
    impact: 0.95, duration: 1.85,
    build(fx, ctx, ev) {
      const A = ctx.actorPos.clone(), B = ctx.targetPos.clone();
      addAt(ev, 0.06, () => {
        fx.sigil({ pos: A, color: AMBER, radius: 2.8, life: 1.35, intensity: 1.8 });
        fx.swirlRings({ pos: A, color: CRIM, color2: GOLD, radius: 1.3, height: 1.6, count: 2, duration: 0.7, life: 0.85 });
      });
      const slashSet = [
        [0.17, CRIM, 0.85, 4.8, false], [0.32, AQUA, -0.9, 4.5, true], [0.49, GOLD, 2.2, 5.0, false],
        [0.65, LIME, 0.25, 4.6, true], [0.8, LILAC, -0.35, 4.8, false],
      ];
      for (const [t, col, rz, sz, flip] of slashSet) {
        addAt(ev, t, () => {
          const tp = ctx.targetPet.anchorWorld('heart', V());
          const tb = B.clone(); tb.y = 0.05;
          fx.slash({ pos: tp, color: col, size: sz, rotZ: rz, flip, life: 0.3, intensity: 2.2, sweep: flip ? -1.9 : 1.9 });
          fx.slash({ pos: tp.clone().add(new THREE.Vector3(0, 0, 0.15)), color: WH, size: sz * 0.62, rotZ: rz + 0.5, flip: !flip, life: 0.26, delay: 0.035, intensity: 1.8 });
          fx.ring({ pos: tb, color: col, radius: 2.4 + Math.random() * 0.7, life: 0.38, thickness: 0.11, intensity: 1.8 });
          fx.ring({ pos: tb, color: WH, radius: 1.5, life: 0.3, thickness: 0.12, intensity: 1.5, fill: 0.28 });
          fx.burst({ position: tp, count: 24, colors: [col, GOLD, WH], intensity: 2.1, speed: [2.5, 7], life: [0.3, 0.65], size: [0.1, 0.28], gravity: -2, drag: 1.6, radius: 0.4 });
          fx.lightFlash({ pos: tp, color: col, intensity: 26, distance: 9, life: 0.28 });
          if (t < 0.7) fx.beam({ from: ctx.actorPet.anchorWorld('heart', V()), to: tp, color: col, radius: 0.12, life: 0.2, intensity: 1.8, grow: 0.8 });
        });
      }
      addAt(ev, 0.82, () => {
        const tb = B.clone(); tb.y = 0.05;
        fx.dim(0.16, { attack: 0.2, hold: 0.3, release: 0.45 });
        fx.sigil({ pos: tb, color: CRIM, radius: 3.0, life: 0.85, intensity: 2.0, spin: 1.2 });
        fx.ring({ pos: tb, color: CRIM, radius: 4.2, life: 0.3, thickness: 0.04, intensity: 1.8, fill: 0.06, startScale: 0.9 });
      });
      addAt(ev, 0.94, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        const tb = B.clone(); tb.y = 0.05;
        fx.doFlash(0.32, 0xffe3b8, 4.4); fx.shake(0.72);
        const cols = [CRIM, AQUA, GOLD, LIME, LILAC, WH];
        const rots = [-1.1, 0.6, 2.4, -2.1, 1.5, 0.1];
        for (let i = 0; i < 6; i++) {
          fx.slash({ pos: tp.clone().add(new THREE.Vector3(0, 0, i * 0.02)), color: cols[i], size: 5.6 - i * 0.25, rotZ: rots[i], flip: i % 2 === 1, life: 0.38, delay: i * 0.04, intensity: 2.4, sweep: i % 2 ? -2.2 : 2.2 });
        }
        fx.ring({ pos: tb, color: GOLD, radius: 4.8, life: 0.85, thickness: 0.06, intensity: 2.4, fill: 0.1 });
        fx.ring({ pos: tb, color: CRIM, radius: 3.7, life: 0.72, thickness: 0.085, delay: 0.06 });
        fx.ring({ pos: tb, color: AQUA, radius: 2.6, life: 0.6, thickness: 0.09, delay: 0.12, fill: 0.28 });
        fx.sigil({ pos: tb, color: GOLD, radius: 3.3, life: 1.05, intensity: 2.0 });
        fx.burst({ position: tp, count: 120, colors: cols, intensity: 2.15, speed: [2.5, 10.5], life: [0.35, 0.95], size: [0.1, 0.36], gravity: -2.6, drag: 1.35, radius: 0.6 });
        fx.burst({ position: tb.clone().add(new THREE.Vector3(0, 0.2, 0)), count: 46, colors: [CRIM, GOLD, AQUA, LIME], intensity: 1.9, speed: [1, 3.4], upBias: 0.9, life: [0.5, 1.2], size: [0.14, 0.4], gravity: 0.8, drag: 1.4, radius: 2.2 });
        for (let i = 0; i < 4; i++) {
          const a = i * 1.57 + 0.4;
          const p1 = tp.clone().add(new THREE.Vector3(Math.cos(a) * 3.2, 2.4 - i * 0.6, Math.sin(a) * 1.5));
          const p2 = tp.clone().add(new THREE.Vector3(-Math.cos(a) * 3.2, -1.6 + i * 0.5, -Math.sin(a) * 1.5));
          fx.beam({ from: p1, to: p2, color: cols[i], radius: 0.09, life: 0.3, delay: i * 0.035, intensity: 2.0, grow: 0.7 });
        }
        fx.lightFlash({ pos: tp, color: 0xffb35a, intensity: 62, distance: 13, life: 0.45 });
        fx.lightFlash({ pos: tp, color: AQUA, intensity: 42, distance: 11, life: 0.42, delay: 0.05 });
      });
      addAt(ev, 1.24, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        const tb = B.clone(); tb.y = 0.05;
        fx.slash({ pos: tp, color: WH, size: 6.2, rotZ: 0.75, life: 0.3, intensity: 2.2 });
        fx.slash({ pos: tp, color: CRIM, size: 5.4, rotZ: 2.0, flip: true, life: 0.34, delay: 0.04, intensity: 2.2 });
        fx.ring({ pos: tb, color: WH, radius: 3.0, life: 0.5, thickness: 0.06, intensity: 1.6, fill: 0.06 });
        fx.burst({ position: tp, count: 36, colors: [WH, GOLD, CRIM], intensity: 1.9, speed: [1, 4.5], life: [0.4, 0.85], size: [0.1, 0.28], gravity: -1.6, drag: 1.5, radius: 1.2 });
      });
    },
  },

  // ── 战无炎 · 后羿落日 ──
  sunarrow: {
    impact: 1.15, duration: 2.4,
    build(fx, ctx, ev) {
      const A = ctx.actorPos.clone(), B = ctx.targetPos.clone();
      addAt(ev, 0.0, () => {
        fx.dim(0.42, { attack: 0.42, hold: 1.15, release: 0.7 });
      });
      addAt(ev, 0.04, () => {
        fx.sigil({ pos: A, color: GOLD, radius: 3.5, life: 2.15, intensity: 1.9 });
        fx.swirlRings({ pos: A, color: GOLD, color2: AMBER, radius: 1.45, height: 2.2, count: 3, duration: 0.95, life: 1.1 });
      });
      addAt(ev, 0.3, () => {
        const orb = ctx.actorPet.anchorWorld('orb', V());
        fx.orb({ from: orb, to: new THREE.Vector3(B.x, 9.4, B.z), color: GOLD, ringColor: AMBER, radius: 0.6, life: 0.62, trail: true, scaleTo: 2.6, intensity: 2.3 });
      });
      addAt(ev, 0.48, () => {
        const sky = new THREE.Vector3(B.x, 9.4, B.z);
        fx.sprite({ pos: sky, color: GOLD, size: 8.5, life: 1.0, tex: 'flare', intensity: 2.0, grow: 1.3, delay: 0.15 });
        fx.sprite({ pos: sky, color: AMBER, size: 12, life: 1.0, tex: 'glow', intensity: 1.2, grow: 1.2, delay: 0.15 });
        // 巨阳自天而降
        fx.fallingOrb({ pos: new THREE.Vector3(B.x, 1.5, B.z), color: GOLD, rim: 0xfff0c0, radius: 1.08, fromY: 9.5, descent: 0.66, life: 1.6, delay: 0.02, dark: false, beam: true });
        const tb = B.clone(); tb.y = 0.05;
        fx.sigil({ pos: tb, color: GOLD, radius: 3.5, life: 1.65, intensity: 1.9, delay: 0.2, spin: -0.6 });
        fx.ring({ pos: tb, color: GOLD, radius: 4.5, life: 0.5, thickness: 0.045, intensity: 1.7, delay: 0.35, startScale: 0.9, fill: 0.08 });
      });
      addAt(ev, 1.06, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        // 落日化箭：三束金矢
        for (let i = 0; i < 3; i++) {
          const off = (i - 1) * 1.1;
          fx.beam({ from: new THREE.Vector3(B.x + off * 0.4, 9.0, B.z + off * 0.4), to: tp.clone().add(new THREE.Vector3(off * 0.12, 0, 0)), color: i === 1 ? WH : GOLD, radius: i === 1 ? 0.22 : 0.12, life: 0.28, delay: i * 0.025, intensity: 2.5, grow: 1.4 });
        }
      });
      addAt(ev, 1.14, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        const tb = B.clone(); tb.y = 0.05;
        fx.doFlash(0.44, 0xffe8bb, 4.0); fx.shake(0.95);
        fx.sprite({ pos: tp, color: GOLD, size: 7.0, life: 0.45, tex: 'flare', intensity: 2.8 });
        fx.sprite({ pos: tp.clone().add(new THREE.Vector3(0, 0.1, 0.05)), color: 0xfff4d8, size: 4.4, life: 0.36, tex: 'flare', intensity: 2.4, delay: 0.04 });
        fx.ring({ pos: tb, color: GOLD, radius: 6.0, life: 1.0, thickness: 0.055, intensity: 2.6, fill: 0.1 });
        fx.ring({ pos: tb, color: AMBER, radius: 4.5, life: 0.86, thickness: 0.09, delay: 0.07 });
        fx.ring({ pos: tb, color: WH, radius: 2.9, life: 0.7, thickness: 0.1, delay: 0.14, fill: 0.3 });
        fx.sigil({ pos: tb, color: GOLD, radius: 3.8, life: 1.4, intensity: 2.2 });
        fx.slash({ pos: tp, color: GOLD, size: 6.0, rotZ: -0.75, life: 0.4, intensity: 2.5, sweep: 2.2 });
        fx.slash({ pos: tp, color: AMBER, size: 5.7, rotZ: 1.2, flip: true, life: 0.44, delay: 0.05, intensity: 2.4 });
        fx.slash({ pos: tp, color: WH, size: 4.6, rotZ: 2.5, life: 0.44, delay: 0.1, intensity: 2.3 });
        fx.burst({ position: tp, count: 145, colors: [GOLD, AMBER, CRIM, WH, 0xffe8a8], intensity: 2.2, speed: [2, 11], life: [0.4, 1.15], size: [0.1, 0.38], gravity: -3.0, drag: 1.35, radius: 0.65 });
        fx.burst({ position: tb.clone().add(new THREE.Vector3(0, 0.2, 0)), count: 56, colors: [GOLD, AMBER, WH], intensity: 1.95, speed: [1, 3.6], upBias: 0.95, life: [0.6, 1.45], size: [0.15, 0.44], gravity: 0.9, drag: 1.4, radius: 2.4 });
        fx.beam({ from: tb, to: tb.clone().add(new THREE.Vector3(0, 6.2, 0)), color: GOLD, radius: 0.62, life: 0.5, intensity: 1.7, grow: 1.5 });
        fx.lightFlash({ pos: tp, color: 0xffc060, intensity: 95, distance: 16, life: 0.58 });
        fx.lightFlash({ pos: tp, color: WH, intensity: 42, distance: 12, life: 0.4, delay: 0.03 });
      });
      addAt(ev, 1.26, () => {
        const tp = ctx.targetPet.anchorWorld('heart', V());
        const orb = ctx.actorPet.anchorWorld('orb', V());
        fx.drainOrbs({ from: tp, to: orb, color: GOLD, count: 10, life: 0.62, spread: 1.15 });
      });
      addAt(ev, 1.64, () => {
        fx.ring({ pos: A, color: GOLD, radius: 2.5, life: 0.7, thickness: 0.08, intensity: 2.0 });
        const orb = ctx.actorPet.anchorWorld('orb', V());
        fx.burst({ position: orb, count: 28, colors: [GOLD, AMBER, WH], intensity: 2.0, speed: [1, 3.4], life: [0.4, 0.95], size: [0.1, 0.3], gravity: 0.5, drag: 1.6, radius: 0.3 });
        fx.sprite({ pos: orb, color: GOLD, size: 3.0, life: 0.5, tex: 'flare', intensity: 2.2 });
      });
    },
  },

  // ── 战无炎 · 逐日追风 ──
  tailwind: {
    impact: 0.9, duration: 1.8,
    build(fx, ctx, ev) {
      const A = ctx.actorPos.clone();
      addAt(ev, 0.02, () => {
        fx.sigil({ pos: A, color: 0x9be8b8, radius: 3.4, life: 1.75, intensity: 1.9 });
        fx.swirlRings({ pos: A, color: 0x6fe0b0, color2: GOLD, radius: 1.75, height: 2.4, count: 4, duration: 1.5, life: 1.75 });
        fx.burst({ position: A.clone().add(new THREE.Vector3(0, 0.3, 0)), count: 40, colors: [0x9be8b0, GOLD, WH], intensity: 1.8, speed: [0.6, 2.0], upBias: 0.8, spread: 1.0, life: [0.8, 1.5], size: [0.14, 0.32], gravity: 0.5, drag: 1.2, radius: 1.9 });
      });
      addAt(ev, 0.26, () => {
        fx.ring({ pos: A, color: 0x8be6b0, radius: 2.7, life: 0.58, thickness: 0.085, intensity: 1.9 });
        fx.petals({ pos: A.clone().add(new THREE.Vector3(0, 0.4, 0)), colors: [0x9fe8a0, 0xffe08a, WH], count: 34, radius: 1.8, life: 1.3 });
      });
      addAt(ev, 0.52, () => {
        const c = ctx.actorPet.anchorWorld('heart', V());
        fx.slash({ pos: c, color: 0x8fe8b8, size: 4.2, rotZ: 2.4, life: 0.36, intensity: 1.9, sweep: 1.5 });
        fx.slash({ pos: c, color: GOLD, size: 3.8, rotZ: 0.4, flip: true, life: 0.36, delay: 0.06, intensity: 1.8, sweep: -1.2 });
        fx.burst({ position: c, count: 28, colors: [0x8fe8b0, GOLD, WH], intensity: 1.8, speed: [1, 3.6], upBias: 0.2, life: [0.5, 1.1], size: [0.1, 0.28], gravity: -0.4, drag: 1.5, radius: 1.0, orbit: 1.3 });
      });
      addAt(ev, 0.88, () => {
        const c = ctx.actorPet.anchorWorld('heart', V());
        const orb = ctx.actorPet.anchorWorld('orb', V());
        fx.doFlash(0.12, 0xd8ffd8, 5); fx.shake(0.2);
        fx.ring({ pos: A, color: 0x7fe8b0, radius: 4.1, life: 0.74, thickness: 0.08, intensity: 2.2 });
        fx.ring({ pos: A, color: GOLD, radius: 2.9, life: 0.62, thickness: 0.09, delay: 0.08 });
        fx.ring({ pos: A, color: WH, radius: 1.9, life: 0.52, thickness: 0.1, delay: 0.16, fill: 0.3 });
        fx.sigil({ pos: A, color: GOLD, radius: 3.0, life: 0.9, intensity: 2.0, spin: 1.2 });
        fx.beam({ from: A.clone().add(new THREE.Vector3(0, 0.1, 0)), to: A.clone().add(new THREE.Vector3(0, 4.8, 0)), color: 0xaef0b0, radius: 0.52, life: 0.55, intensity: 1.8, grow: 1.5 });
        fx.burst({ position: c, count: 44, colors: [0x8fe8b0, GOLD, WH], intensity: 2.0, speed: [1.5, 4.6], upBias: 0.5, life: [0.5, 1.1], size: [0.12, 0.3], gravity: -0.6, drag: 1.5, radius: 0.7 });
        fx.sprite({ pos: orb, color: 0xb8f0b0, size: 2.9, life: 0.55, tex: 'flare', intensity: 2.0 });
        fx.lightFlash({ pos: c, color: 0x9fe8b8, intensity: 36, distance: 10, life: 0.45 });
      });
      addAt(ev, 1.28, () => {
        fx.ring({ pos: A, color: 0x8fe8c0, radius: 2.3, life: 0.55, thickness: 0.05, intensity: 1.3, fill: 0.08 });
        fx.petals({ pos: A.clone().add(new THREE.Vector3(0, 1.2, 0)), colors: [0x9fe8a0, GOLD, WH], count: 24, radius: 2.0, life: 1.1, speed: [0.4, 1.6] });
      });
    },
  },
};

/** 把某个技能的 FX 事件排入 FXManager 的调度队列，返回 impact / duration 秒。 */
export function scheduleSkillFx(fx, name, ctx) {
  const def = SKILLS[name];
  if (!def) return null;
  const events = [];
  def.build(fx, ctx, events);
  for (const e of events) fx.schedule(e.t, e.fn);
  return { impact: def.impact, duration: def.duration };
}

export { SKILLS };
