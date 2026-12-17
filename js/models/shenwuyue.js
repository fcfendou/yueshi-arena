// 神武月（图鉴 105）—— 霜月妖狼
// 对照官方立绘逐件程序化建模：白狼躯体、冰云流鬃、卷云尾、朱红飘带、青金鞍甲、月珠、额间朱月印。
import * as THREE from '../../vendor/three.module.js';
import { PetBase, quatTrack, posTrack } from './pet-base.js';
import {
  loftGeometry, addSkinWeights, extrudeShape, leafShape, moonCrescentShape, curvedTube,
  ribbonSections, swirlGeometry, ellipsoid, arcTorus, arcShellGeometry, smoothPoints,
  rad, clamp, TAU, discShape,
} from './geometry.js';
import { buildSkinnedLock } from './rig-utils.js';
import { getTextures, glowSprite } from '../engine/textures.js';

const ICE_A = ['#2e79c9', '#4ea7e3', '#86d6f8', '#cdf3ff', '#f4fdff'];
const ICE_B = ['#3a88d4', '#67bdec', '#a3e1fb', '#e2f8ff', '#ffffff'];
const ICE_C = ['#4a95dc', '#75c4ef', '#b0e7fc', '#eafbff'];
const TAIL_C = ['#3f8dd6', '#5db5ea', '#8fd9f8', '#c6efff', '#f3fdff', '#ffffff'];
const RIBBON_A = ['#f08a2a', '#e2531f', '#c02c18', '#931711'];
const RIBBON_B = ['#f29a35', '#e25a22', '#b82517', '#8a1711'];
const FUR_WHITE = '#eef4fb';
const FUR_MID = '#d9e8f7';

function mesh(geo, mat, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

function group(...items) {
  const g = new THREE.Group();
  for (const it of items) if (it) g.add(it);
  return g;
}

/** 毛簇/冰晶簇：叶片轮廓 + 倒角挤出。rot 用角度制。 */
function tuft(pos, rotDeg, len, width, mat, bend = 0, depth = 0.045, bevel = 0.014) {
  const m = mesh(extrudeShape(leafShape(len, width, bend, 0.74), depth, bevel, 10), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rad(rotDeg[0]), rad(rotDeg[1]), rad(rotDeg[2]));
  return m;
}

export class Shenwuyue extends PetBase {
  constructor() {
    super({ key: 'shenwuyue', def: null });
    this.shadowRadius = 1.45;
    this.anchors = {};
    this._buildMaterials();
    this._buildSkeleton();
    this._buildTorso();
    this._buildLegs();
    this._buildHead();
    this._buildMane();
    this._buildTail();
    this._buildRibbons();
    this._buildArmor();
    this._buildOrb();
    this.rig.finalize();
    this._buildAnchors();
    this._buildClips();
    this._registerTickers();
  }

  _buildMaterials() {
    const M = this.M;
    this.X = {
      markRed: new THREE.MeshPhysicalMaterial({ color: 0xd92b18, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15, emissive: 0x6a0c04, emissiveIntensity: 0.85 }),
      innerEar: new THREE.MeshPhysicalMaterial({ color: 0x5f275e, roughness: 0.52, sheen: 1, sheenRoughness: 0.4, sheenColor: 0xd187cf, clearcoat: 0.12 }),
      eyeliner: new THREE.MeshStandardMaterial({ color: 0x18132a, roughness: 0.38 }),
      orbOrange: new THREE.MeshPhysicalMaterial({ color: 0xff7b1c, emissive: 0xff4b00, emissiveIntensity: 1.15, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, metalness: 0.08 }),
      saddleCloth: M.jadeDark.clone(),
      saddleTrim: M.gold.clone(),
      legDeep: new THREE.MeshPhysicalMaterial({ color: 0x5fbcec, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.2, sheen: 1, sheenColor: 0xcdf3ff, emissive: 0x0a2e4a, emissiveIntensity: 0.35 }),
      cloudGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 1.5, 2.0), transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
      iceCrystal: new THREE.MeshPhysicalMaterial({ color: 0xbfeeff, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x2b90c0, emissiveIntensity: 0.7, metalness: 0.05 }),
    };
    this.X.saddleCloth.side = THREE.DoubleSide;
  }

  // ───────────────────────── 骨架 ─────────────────────────
  _buildSkeleton() {
    const R = this.rig;
    R.addBone('root', null, 0, 0, 0);
    R.addBone('hips', 'root', 0, 1.32, -0.78);
    R.addBone('spine', 'hips', 0, 0.06, 0.62);
    R.addBone('chest', 'spine', 0, 0.04, 0.66);
    R.addBone('neck', 'chest', 0, 0.28, 0.48);
    R.addBone('head', 'neck', 0, 0.14, 0.50);
    R.addBone('jaw', 'head', 0, -0.11, 0.30);
    R.addBone('earL', 'head', 0.17, 0.33, 0.0);
    R.addBone('earR', 'head', -0.17, 0.33, 0.0);
    // 前肢（左 +X 略前探，右 -X 略收）
    R.addBone('legFL_upper', 'chest', 0.44, -0.15, 0.36);
    R.addBone('legFL_lower', 'legFL_upper', 0.02, -0.56, 0.08);
    R.addBone('pawFL', 'legFL_lower', 0.0, -0.61, 0.10);
    R.addBone('legFR_upper', 'chest', -0.44, -0.15, 0.24);
    R.addBone('legFR_lower', 'legFR_upper', -0.02, -0.56, -0.02);
    R.addBone('pawFR', 'legFR_lower', 0.0, -0.61, 0.10);
    // 后肢（反关节）
    R.addBone('legHL_upper', 'hips', 0.46, -0.16, -0.10);
    R.addBone('legHL_lower', 'legHL_upper', 0.02, -0.46, -0.30);
    R.addBone('pawHL', 'legHL_lower', 0.0, -0.60, 0.34);
    R.addBone('legHR_upper', 'hips', -0.46, -0.16, 0.0);
    R.addBone('legHR_lower', 'legHR_upper', -0.02, -0.46, -0.26);
    R.addBone('pawHR', 'legHR_lower', 0.0, -0.60, 0.32);
  }

  // ───────────────────────── 躯干（蒙皮） ─────────────────────────
  _buildTorso() {
    const R = this.rig, M = this.M;
    const defs = [
      { pos: [0, 1.25, -1.06], rx: 0.28, ry: 0.28, w: [['hips', 1]] },
      { pos: [0, 1.31, -0.80], rx: 0.415, ry: 0.39, w: [['hips', 1]] },
      { pos: [0, 1.335, -0.44], rx: 0.395, ry: 0.375, w: [['hips', 0.72], ['spine', 0.28]] },
      { pos: [0, 1.355, -0.08], rx: 0.40, ry: 0.385, w: [['hips', 0.22], ['spine', 0.78]] },
      { pos: [0, 1.385, 0.28], rx: 0.45, ry: 0.435, w: [['spine', 0.45], ['chest', 0.55]] },
      { pos: [0, 1.42, 0.60], rx: 0.515, ry: 0.50, w: [['chest', 1]] },
      { pos: [0, 1.49, 0.86], rx: 0.43, ry: 0.445, w: [['chest', 0.72], ['neck', 0.28]] },
      { pos: [0, 1.60, 1.07], rx: 0.34, ry: 0.385, w: [['chest', 0.2], ['neck', 0.8]] },
      { pos: [0, 1.71, 1.25], rx: 0.285, ry: 0.315, w: [['neck', 1]] },
      { pos: [0, 1.805, 1.40], rx: 0.25, ry: 0.27, w: [['neck', 0.55], ['head', 0.45]] },
      { pos: [0, 1.865, 1.53], rx: 0.225, ry: 0.235, w: [['head', 1]] },
    ];
    const radial = 18;
    const sections = defs.map((d, i) => ({
      pos: d.pos, rx: d.rx, ry: d.ry,
      color: i < 3 ? FUR_MID : FUR_WHITE,
    }));
    const geo = loftGeometry(sections, radial);
    addSkinWeights(geo, defs.length, radial, defs.map((d) => d.w.map(([bone, w]) => ({ bone, w }))), R.boneNames);
    this.torsoMesh = R.addSkinned(geo, M.furVC);
  }

  // ───────────────────────── 四肢 ─────────────────────────
  _buildLegs() {
    const R = this.rig, M = this.M, X = this.X;
    const buildLeg = ({ upper, lower, paw, shoulder, elbow, wrist, pawPos, front }) => {
      const sx = Math.sign(shoulder[0]);
      // 上段：肩/臀 → 肘/膝
      const upperSecs = [
        { pos: [shoulder[0] * 0.94, shoulder[1] + 0.10, shoulder[2] - 0.04], rx: front ? 0.205 : 0.285, ry: front ? 0.245 : 0.33, color: FUR_WHITE },
        { pos: shoulder, rx: front ? 0.195 : 0.27, ry: front ? 0.225 : 0.305, color: FUR_WHITE },
        { pos: [(shoulder[0] + elbow[0]) / 2, (shoulder[1] + elbow[1]) / 2, (shoulder[2] + elbow[2]) / 2 + (front ? 0.02 : 0.05)], rx: front ? 0.17 : 0.235, ry: front ? 0.19 : 0.26, color: '#e4f0fb' },
        { pos: [elbow[0], elbow[1] + 0.03, elbow[2]], rx: front ? 0.135 : 0.165, ry: front ? 0.15 : 0.18, color: '#c4e6f8' },
      ];
      const upGroup = group(mesh(loftGeometry(upperSecs, 14), M.furVC));
      R.attach(upper, upGroup);

      // 下段：肘/膝 → 腕/踝
      const lowerSecs = [
        { pos: [elbow[0], elbow[1] + 0.06, elbow[2]], rx: 0.14, ry: 0.155, color: '#c9e8f9' },
        { pos: [(elbow[0] + wrist[0]) / 2, (elbow[1] + wrist[1]) / 2, (elbow[2] + wrist[2]) / 2 + (front ? 0.02 : -0.01)], rx: 0.118, ry: 0.13, color: '#9bdcf6' },
        { pos: [wrist[0], wrist[1] + 0.07, wrist[2]], rx: 0.102, ry: 0.112, color: '#7fd0f3' },
        { pos: [wrist[0], wrist[1] - 0.01, wrist[2] + 0.015], rx: 0.125, ry: 0.132, color: '#69c3ee' },
      ];
      const lowGroup = group(mesh(loftGeometry(lowerSecs, 14), M.furVC));
      // 腕部冰绒（贴着腿后侧向后下掠起，不遮腿型）
      lowGroup.add(tuft([wrist[0] + sx * 0.03, wrist[1] + 0.16, wrist[2] - 0.07], [-156, sx * 10, -sx * 16], 0.23, 0.095, M.iceSmooth, sx * 0.04, 0.03));
      lowGroup.add(tuft([wrist[0] - sx * 0.07, wrist[1] + 0.19, wrist[2] - 0.03], [-165, -sx * 12, sx * 18], 0.20, 0.085, X.legDeep, sx * 0.03, 0.03));
      const joint = ellipsoid(0.15, 0.16, 0.155, M.iceSmooth);
      joint.position.set(elbow[0], elbow[1], elbow[2]);
      lowGroup.add(joint);
      R.attach(lower, lowGroup);

      // 爪掌与利爪
      const pawGroup = new THREE.Group();
      const palm = ellipsoid(0.185, 0.125, 0.255, M.iceSmooth);
      palm.position.set(pawPos[0], 0.125, pawPos[2]);
      pawGroup.add(palm);
      const pad = ellipsoid(0.195, 0.105, 0.24, X.legDeep);
      pad.position.set(pawPos[0], 0.095, pawPos[2] + 0.03);
      pawGroup.add(pad);
      for (const tx of [-0.115, 0, 0.115]) {
        const toe = ellipsoid(0.075, 0.09, 0.125, tx === 0 ? M.furWhite : M.iceSmooth);
        toe.position.set(pawPos[0] + tx, 0.105, pawPos[2] + 0.21 - Math.abs(tx) * 0.16);
        pawGroup.add(toe);
        const cg = curvedTube([
          [pawPos[0] + tx, 0.115, pawPos[2] + 0.27],
          [pawPos[0] + tx * 1.05, 0.10, pawPos[2] + 0.36],
          [pawPos[0] + tx * 1.1, 0.055, pawPos[2] + 0.445],
        ], (u) => 0.048 * (1 - u * 0.88) + 0.004, 8, 7);
        pawGroup.add(mesh(cg, M.claw));
      }
      R.attach(paw, pawGroup);
    };

    buildLeg({ upper: 'legFL_upper', lower: 'legFL_lower', paw: 'pawFL', shoulder: [0.44, 1.30, 0.86], elbow: [0.47, 0.78, 0.95], wrist: [0.47, 0.22, 1.00], pawPos: [0.47, 0, 1.03], front: true });
    buildLeg({ upper: 'legFR_upper', lower: 'legFR_lower', paw: 'pawFR', shoulder: [-0.44, 1.30, 0.74], elbow: [-0.47, 0.78, 0.72], wrist: [-0.47, 0.22, 0.80], pawPos: [-0.47, 0, 0.83], front: true });
    buildLeg({ upper: 'legHL_upper', lower: 'legHL_lower', paw: 'pawHL', shoulder: [0.47, 1.28, -0.86], elbow: [0.50, 0.74, -1.17], wrist: [0.50, 0.23, -0.88], pawPos: [0.50, 0, -0.83], front: false });
    buildLeg({ upper: 'legHR_upper', lower: 'legHR_lower', paw: 'pawHR', shoulder: [-0.47, 1.28, -0.74], elbow: [-0.50, 0.74, -1.05], wrist: [-0.50, 0.23, -0.76], pawPos: [-0.50, 0, -0.71], front: false });

    // 肩部与臀部披毛
    const shoulderFluff = new THREE.Group();
    shoulderFluff.add(tuft([0.50, 1.50, 0.80], [172, 10, -38], 0.34, 0.16, M.furWhite, -0.03));
    shoulderFluff.add(tuft([0.56, 1.34, 0.72], [190, 0, -52], 0.28, 0.13, M.furShade, -0.02));
    shoulderFluff.add(tuft([-0.50, 1.50, 0.70], [172, -10, 38], 0.34, 0.16, M.furWhite, 0.03));
    shoulderFluff.add(tuft([-0.56, 1.34, 0.62], [190, 0, 52], 0.28, 0.13, M.furShade, 0.02));
    R.attach('chest', shoulderFluff);
    const hipFluff = new THREE.Group();
    hipFluff.add(tuft([0.46, 1.44, -0.82], [186, 0, -46], 0.30, 0.14, M.furShade, -0.02));
    hipFluff.add(tuft([-0.46, 1.44, -0.72], [186, 0, 46], 0.30, 0.14, M.furShade, 0.02));
    R.attach('hips', hipFluff);
  }

  // ───────────────────────── 头部 ─────────────────────────
  _buildHead() {
    const R = this.rig, M = this.M, X = this.X;
    const head = new THREE.Group();

    // 颅骨 / 额顶 / 颊部 / 眼窝隆起
    const skull = ellipsoid(0.295, 0.27, 0.335, M.furWhite, 28, 20);
    skull.position.set(0, 1.885, 1.60);
    const brow = ellipsoid(0.235, 0.18, 0.235, M.furWhite, 24, 16);
    brow.position.set(0, 1.985, 1.74);
    head.add(skull, brow);
    for (const sx of [-1, 1]) {
      const cheek = ellipsoid(0.20, 0.165, 0.22, M.furWhite, 22, 14);
      cheek.position.set(sx * 0.10, 1.835, 1.68);
      const socket = ellipsoid(0.145, 0.13, 0.155, M.furWhite, 20, 14);
      socket.position.set(sx * 0.16, 1.935, 1.86);
      head.add(cheek, socket);
    }

    // 鼻梁 / 吻部
    const bridge = loftGeometry([
      { pos: [0, 1.925, 1.78], rx: 0.195, ry: 0.165 },
      { pos: [0, 1.895, 1.94], rx: 0.162, ry: 0.138 },
      { pos: [0, 1.86, 2.10], rx: 0.128, ry: 0.112 },
      { pos: [0, 1.835, 2.24], rx: 0.102, ry: 0.09 },
      { pos: [0, 1.822, 2.325], rx: 0.07, ry: 0.06 },
    ], 16);
    head.add(mesh(bridge, M.furWhite));
    // 鼻梁高光毛流（白→浅蓝）
    const bridgeTop = loftGeometry([
      { pos: [0, 2.005, 1.82], rx: 0.105, ry: 0.058, color: '#f8fbff' },
      { pos: [0, 1.972, 1.98], rx: 0.082, ry: 0.048, color: FUR_WHITE },
      { pos: [0, 1.928, 2.13], rx: 0.058, ry: 0.036, color: FUR_MID },
      { pos: [0, 1.892, 2.24], rx: 0.034, ry: 0.024, color: '#d3e7f8' },
    ], 10);
    head.add(mesh(bridgeTop, M.furVC));
    // 鼻头与高光
    const nose = ellipsoid(0.078, 0.058, 0.062, M.nose, 18, 12);
    nose.position.set(0, 1.824, 2.36);
    head.add(nose);
    const noseShine = ellipsoid(0.024, 0.014, 0.012, M.eyeWhite, 10, 8);
    noseShine.position.set(-0.022, 1.853, 2.412);
    head.add(noseShine);

    // 上颌獠牙与上颚
    for (const sx of [-1, 1]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.027, 0.115, 8), M.fang);
      fang.position.set(sx * 0.088, 1.765, 2.19);
      fang.rotation.x = Math.PI - 0.08;
      fang.castShadow = true;
      head.add(fang);
    }
    const palate = ellipsoid(0.105, 0.035, 0.17, M.mouth, 14, 8);
    palate.position.set(0, 1.755, 2.15);
    head.add(palate);

    // 下颌（挂到 jaw 骨骼）
    const jaw = new THREE.Group();
    const jawGeo = loftGeometry([
      { pos: [0, 1.775, 1.76], rx: 0.15, ry: 0.085 },
      { pos: [0, 1.738, 1.95], rx: 0.115, ry: 0.064 },
      { pos: [0, 1.708, 2.13], rx: 0.082, ry: 0.05 },
      { pos: [0, 1.70, 2.27], rx: 0.054, ry: 0.036 },
    ], 14);
    jaw.add(mesh(jawGeo, M.furShade));
    const tongue = ellipsoid(0.06, 0.022, 0.16, new THREE.MeshStandardMaterial({ color: 0xc85a6d, roughness: 0.45 }), 12, 8);
    tongue.position.set(0, 1.74, 2.08);
    jaw.add(tongue);
    for (const sx of [-1, 1]) {
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 7), M.fang);
      lf.position.set(sx * 0.062, 1.757, 2.16);
      lf.rotation.x = 0.06;
      jaw.add(lf);
    }
    jaw.add(tuft([0, 1.675, 2.0], [138, 0, 0], 0.17, 0.12, M.furWhite, 0, 0.045, 0.018));
    R.attach('jaw', jaw);

    // 眼睛：暗色眼线 + 琥珀金虹膜 + 竖瞳 + 高光
    const makeEye = (sx) => {
      const g = new THREE.Group();
      g.position.set(sx * 0.248, 1.947, 1.955);
      g.rotation.set(rad(-3), sx * rad(44), 0, 'YXZ');
      const slant = new THREE.Group();
      slant.rotation.z = sx * rad(22);
      const rim = ellipsoid(0.121, 0.054, 0.022, X.eyeliner, 22, 12);
      const sclera = ellipsoid(0.103, 0.04, 0.022, M.eyeGold, 22, 12);
      sclera.position.z = 0.016;
      const iris = ellipsoid(0.039, 0.034, 0.018, new THREE.MeshPhysicalMaterial({ color: 0xffd453, emissive: 0xffad00, emissiveIntensity: 1.8, roughness: 0.08, clearcoat: 1 }), 18, 12);
      iris.position.set(sx * 0.008, 0, 0.03);
      const pupil = ellipsoid(0.011, 0.03, 0.012, M.pupil, 14, 10);
      pupil.position.set(sx * 0.008, 0, 0.042);
      const glint = ellipsoid(0.016, 0.016, 0.01, M.eyeWhite, 10, 8);
      glint.position.set(sx * -0.017, 0.022, 0.049);
      const lid = ellipsoid(0.122, 0.028, 0.03, X.eyeliner, 18, 10);
      lid.position.set(0, 0.036, 0.006);
      lid.rotation.z = -sx * rad(8);
      const lowerLid = ellipsoid(0.105, 0.009, 0.022, X.eyeliner, 16, 8);
      lowerLid.position.set(0, -0.035, 0.004);
      slant.add(rim, sclera, iris, pupil, glint, lid, lowerLid);
      g.add(slant);
      return g;
    };
    const eyeL = makeEye(1), eyeR = makeEye(-1);
    head.add(eyeL, eyeR);

    // 额间朱月印
    const mark = new THREE.Group();
    const crescent = mesh(extrudeShape(moonCrescentShape(0.072, 0.8, 0.32), 0.016, 0.005, 26), X.markRed);
    crescent.rotation.z = rad(22);
    mark.add(crescent);
    const dot = ellipsoid(0.015, 0.02, 0.01, X.markRed, 10, 8);
    dot.position.set(0.028, -0.004, 0);
    dot.rotation.z = rad(-22);
    mark.add(dot);
    mark.position.set(0, 2.108, 1.925);
    mark.rotation.set(rad(-46), 0, 0);
    head.add(mark);

    // 眉骨白毛
    head.add(tuft([0.175, 2.045, 1.885], [148, 14, -42], 0.19, 0.085, M.furWhite, 0.02, 0.03));
    head.add(tuft([-0.175, 2.045, 1.885], [148, -14, 42], 0.19, 0.085, M.furWhite, -0.02, 0.03));

    // 颊毛（向后掠起的白绒 + 冰蓝挑染）
    for (const sx of [-1, 1]) {
      head.add(tuft([sx * 0.265, 1.86, 1.68], [-150, sx * 38, sx * 12], 0.35, 0.14, M.furWhite, sx * 0.05, 0.048));
      head.add(tuft([sx * 0.27, 1.765, 1.72], [-162, sx * 50, sx * 26], 0.33, 0.13, M.furShade, sx * 0.06, 0.048));
      head.add(tuft([sx * 0.235, 1.70, 1.80], [-170, sx * 26, sx * 38], 0.25, 0.105, M.iceSmooth, sx * 0.04, 0.042));
    }
    R.attach('head', head);
    this.registerEyes([eyeL, eyeR]);

    // 双耳（竖立微外张，白耳廓 + 暗紫内耳），挂 earL / earR 骨骼
    const buildEar = (sx, boneName) => {
      const ear = new THREE.Group();
      ear.rotation.set(rad(-9), sx * rad(32), -sx * rad(23));
      const outer = mesh(extrudeShape(leafShape(0.47, 0.255, sx * 0.05, 0.76), 0.07, 0.02, 14), M.furWhite);
      outer.position.set(0, -0.02, 0);
      const inner = mesh(extrudeShape(leafShape(0.28, 0.118, sx * 0.03, 0.74), 0.028, 0.009, 12), X.innerEar);
      inner.position.set(0, 0.012, 0.047);
      const fluff = tuft([sx * -0.035, 0.0, 0.052], [4, 0, sx * 16], 0.22, 0.11, M.furWhite, sx * 0.03, 0.032);
      ear.add(outer, inner, fluff);
      R.attachLocal(boneName, ear);
    };
    buildEar(1, 'earL');
    buildEar(-1, 'earR');
  }

  // ───────────────────────── 冰云流鬃（蒙皮链） ─────────────────────────
  _buildMane() {
    const R = this.rig, M = this.M, X = this.X;
    const addMane = (name, parent, points, width, opts = {}) => {
      const { aspect = 0.56, colors = ICE_A, samples = 11, bones = 4, attachIndices = null, phase = 0, freq = 1.25, kick = 0.04, sway = 0.05 } = opts;
      const lock = buildSkinnedLock(R, {
        name, parent, points, width, aspect, colors, material: M.iceMane, radial: 13, samples, bones, attachIndices,
      });
      this.registerChain(lock.bones, {
        sway: { x: sway, y: sway * 1.45, z: sway * 0.5 }, freq, phase,
        kick: kick, kickY: kick * 0.55, damping: 5.2,
      });
      return lock;
    };

    // 头顶云冠：从额顶向后披泻的三股主云浪
    const crestA = addMane('maneCrestA', 'head',
      [[0.0, 2.18, 1.62], [0.02, 2.40, 1.46], [0.0, 2.56, 1.14], [-0.04, 2.59, 0.78], [0.0, 2.50, 0.46], [0.09, 2.33, 0.22]],
      [0.25, 0.40, 0.46, 0.42, 0.30, 0.035], { aspect: 0.6, colors: ICE_A, phase: 0.2, freq: 1.15, kick: 0.03, sway: 0.04 });
    addMane('maneCrestB', 'head',
      [[0.14, 2.18, 1.52], [0.33, 2.36, 1.32], [0.47, 2.46, 1.01], [0.53, 2.44, 0.65], [0.49, 2.30, 0.36], [0.38, 2.11, 0.18]],
      [0.19, 0.31, 0.37, 0.34, 0.24, 0.03], { aspect: 0.58, colors: ICE_B, phase: 0.8, freq: 1.22, kick: 0.035 });
    addMane('maneCrestC', 'head',
      [[-0.14, 2.18, 1.52], [-0.33, 2.34, 1.31], [-0.48, 2.44, 1.0], [-0.54, 2.42, 0.64], [-0.50, 2.28, 0.36], [-0.39, 2.10, 0.18]],
      [0.19, 0.31, 0.37, 0.34, 0.24, 0.03], { aspect: 0.58, colors: ICE_B, phase: 1.4, freq: 1.2, kick: 0.035 });

    // 两翼大云卷：披在颈肩两侧
    const sideL = addMane('maneSideL', 'neck',
      [[0.25, 2.04, 1.36], [0.49, 2.17, 1.14], [0.68, 2.23, 0.85], [0.77, 2.15, 0.52], [0.73, 1.99, 0.25], [0.60, 1.86, 0.08]],
      [0.20, 0.31, 0.35, 0.33, 0.23, 0.035], { colors: ICE_A, phase: 2.1, freq: 1.3, kick: 0.045 });
    addMane('maneSideR', 'neck',
      [[-0.25, 2.04, 1.36], [-0.49, 2.16, 1.14], [-0.69, 2.22, 0.84], [-0.78, 2.14, 0.52], [-0.74, 1.98, 0.25], [-0.61, 1.85, 0.08]],
      [0.20, 0.31, 0.35, 0.33, 0.23, 0.035], { colors: ICE_A, phase: 2.7, freq: 1.28, kick: 0.045 });
    addMane('maneLowL', 'neck',
      [[0.28, 1.81, 1.23], [0.50, 1.88, 1.02], [0.65, 1.89, 0.75], [0.69, 1.79, 0.49], [0.63, 1.63, 0.31], [0.52, 1.50, 0.21]],
      [0.16, 0.24, 0.28, 0.25, 0.17, 0.03], { colors: ICE_C, phase: 3.2, freq: 1.35, kick: 0.05 });
    addMane('maneLowR', 'neck',
      [[-0.28, 1.81, 1.23], [-0.50, 1.87, 1.02], [-0.65, 1.88, 0.75], [-0.70, 1.78, 0.49], [-0.64, 1.62, 0.31], [-0.53, 1.49, 0.21]],
      [0.16, 0.24, 0.28, 0.25, 0.17, 0.03], { colors: ICE_C, phase: 3.8, freq: 1.33, kick: 0.05 });
    // 背脊垂鬃（衔接鞍甲前缘）
    addMane('maneBack', 'chest',
      [[0.0, 2.06, 1.04], [0.02, 2.12, 0.82], [0.01, 2.04, 0.56], [-0.01, 1.92, 0.32], [0.0, 1.80, 0.12]],
      [0.22, 0.30, 0.28, 0.20, 0.035], { colors: ICE_B, phase: 0.5, freq: 1.18, kick: 0.04 });
    // 额前云刘海
    addMane('maneForelock', 'head',
      [[0.02, 2.24, 1.70], [0.12, 2.35, 1.64], [0.22, 2.40, 1.52], [0.24, 2.36, 1.38]],
      [0.10, 0.15, 0.11, 0.02], { colors: ICE_C, aspect: 0.5, samples: 7, bones: 3, phase: 4.4, freq: 1.5, kick: 0.03, sway: 0.05 });

  }

  // ───────────────────────── 卷云尾（蒙皮链） ─────────────────────────
  _buildTail() {
    const R = this.rig, M = this.M, X = this.X;
    const tail = buildSkinnedLock(R, {
      name: 'tailC', parent: 'hips',
      points: [
        [0, 1.42, -1.08], [0.03, 1.52, -1.42], [0.04, 1.78, -1.68], [0.0, 2.10, -1.70],
        [-0.04, 2.36, -1.52], [-0.04, 2.46, -1.22], [0.02, 2.38, -0.96],
      ],
      width: [0.22, 0.34, 0.40, 0.42, 0.36, 0.26, 0.035], aspect: 0.76,
      colors: ['#5aa9e2', '#7bc9f3', '#a9e3fc', '#d6f5ff', '#f5fdff'], material: M.iceMane, radial: 14, samples: 14, bones: 5,
      attachIndices: [0, 0.18, 0.4, 0.62, 0.84],
    });
    this.registerChain(tail.bones, { sway: { x: 0.035, y: 0.11, z: 0.03 }, freq: 0.95, phase: 0.4, kick: 0.075, kickY: 0.035, damping: 4.0 });
    this.tail = tail;

    // 副尾云：从尾根内侧分出的第二股云浪，增加层次
    const tail2 = buildSkinnedLock(R, {
      name: 'tailD', parent: 'hips',
      points: [[0.08, 1.46, -1.06], [0.28, 1.62, -1.30], [0.41, 1.88, -1.42], [0.39, 2.10, -1.27], [0.27, 2.20, -1.04], [0.16, 2.16, -0.88]],
      width: [0.14, 0.24, 0.28, 0.25, 0.16, 0.03], aspect: 0.72,
      colors: ['#4f9fdf', '#76c8f2', '#a7e2fb', '#d9f6ff', '#ffffff'], material: M.iceMane, radial: 11, samples: 11, bones: 4,
    });
    this.registerChain(tail2.bones, { sway: { x: 0.04, y: 0.1, z: 0.03 }, freq: 1.05, phase: 1.7, kick: 0.06, kickY: 0.03, damping: 4.4 });
    const tail3 = buildSkinnedLock(R, {
      name: 'tailE', parent: 'hips',
      points: [[-0.06, 1.45, -1.06], [-0.24, 1.58, -1.34], [-0.34, 1.80, -1.52], [-0.34, 2.02, -1.46], [-0.26, 2.14, -1.28]],
      width: [0.12, 0.20, 0.22, 0.16, 0.03], aspect: 0.7,
      colors: ['#67b4e8', '#8fd6f7', '#c2edfe', '#effcff'], material: M.iceMane, radial: 10, samples: 9, bones: 3,
    });
    this.registerChain(tail3.bones, { sway: { x: 0.04, y: 0.09, z: 0.03 }, freq: 1.1, phase: 2.6, kick: 0.055, kickY: 0.028, damping: 4.5 });

    // 尾端云卷饰（贴合尾骨，不悬空）
    const swirl = new THREE.Group();
    const s1 = mesh(swirlGeometry(0.15, 1.4, 0.034, 38, -1), X.iceCrystal);
    s1.rotation.set(rad(12), rad(-28), rad(-16));
    const lobe = ellipsoid(0.145, 0.11, 0.13, M.iceSmooth, 20, 14);
    lobe.position.set(0.05, -0.045, 0.02);
    const tipGlow = glowSprite(getTextures().glow, 0x9ae8ff, 1.3, 0.35);
    tipGlow.position.set(0.0, 0.0, 0.05);
    swirl.add(s1, lobe, tipGlow);
    swirl.position.copy(tail.anchors[4]).add(new THREE.Vector3(-0.03, 0.05, 0.02));
    R.attach(tail.bones[4], swirl);
    this.tailSwirl = swirl;
  }

  // ───────────────────────── 朱红飘带（蒙皮链） ─────────────────────────
  _buildRibbons() {
    const R = this.rig, M = this.M;
    const specs = [
      { name: 'ribA', parent: 'chest', pts: [[0.25, 1.80, 0.20], [0.44, 1.94, -0.12], [0.64, 2.10, -0.50], [0.80, 2.30, -0.88], [0.84, 2.46, -1.24], [0.80, 2.56, -1.52]], w: [0.11, 0.17, 0.19, 0.18, 0.15, 0.10], c: RIBBON_A, phase: 0.2 },
      { name: 'ribB', parent: 'chest', pts: [[-0.18, 1.82, 0.12], [-0.40, 1.90, -0.20], [-0.62, 2.00, -0.62], [-0.74, 2.14, -1.00], [-0.74, 2.28, -1.36], [-0.66, 2.38, -1.64]], w: [0.11, 0.17, 0.19, 0.18, 0.15, 0.10], c: RIBBON_B, phase: 1.1 },
      { name: 'ribC', parent: 'spine', pts: [[0.08, 1.74, 0.0], [0.26, 1.60, -0.34], [0.44, 1.50, -0.74], [0.54, 1.42, -1.12], [0.56, 1.34, -1.46], [0.50, 1.28, -1.68]], w: [0.10, 0.16, 0.17, 0.16, 0.13, 0.09], c: RIBBON_A, phase: 2.0 },
      { name: 'ribD', parent: 'spine', pts: [[-0.10, 1.76, 0.02], [-0.30, 1.66, -0.28], [-0.50, 1.56, -0.66], [-0.62, 1.48, -1.04], [-0.66, 1.38, -1.38], [-0.60, 1.26, -1.62]], w: [0.10, 0.16, 0.17, 0.16, 0.13, 0.09], c: RIBBON_B, phase: 2.9 },
      { name: 'ribE', parent: 'chest', pts: [[0.0, 1.88, 0.10], [-0.02, 2.10, -0.22], [-0.06, 2.32, -0.58], [-0.04, 2.50, -0.94], [0.06, 2.62, -1.24], [0.16, 2.68, -1.44]], w: [0.09, 0.15, 0.16, 0.15, 0.12, 0.08], c: ['#f7a03a', '#e86225', '#c42f1a', '#961a12'], phase: 3.6 },
    ];
    this.ribbons = [];
    for (const sp of specs) {
      const lock = buildSkinnedLock(R, {
        name: sp.name, parent: sp.parent, points: sp.pts, width: sp.w, aspect: 0.13,
        colors: sp.c, material: M.ribbonVC, radial: 8, samples: 11, bones: 4,
      });
      this.registerChain(lock.bones, { sway: { x: 0.1, y: 0.15, z: 0.06 }, freq: 1.75, phase: sp.phase, kick: 0.095, kickY: 0.055, damping: 4.6 });
      // 金质带扣 + 尾端金坠
      const rootCap = ellipsoid(0.065, 0.06, 0.075, M.gold, 12, 8);
      rootCap.position.copy(lock.anchors[0]);
      R.attach(sp.parent, rootCap);
      const dir = lock.anchors[3].clone().sub(lock.anchors[2]).normalize();
      const tipBase = lock.anchors[3].clone();
      const aglet = curvedTube([
        tipBase.clone().addScaledVector(dir, -0.02).toArray(),
        tipBase.clone().addScaledVector(dir, 0.10).toArray(),
        tipBase.clone().addScaledVector(dir, 0.18).toArray(),
      ], (u) => 0.052 * (1 - 0.72 * u), 6, 8);
      R.attach(lock.bones[3], mesh(aglet, M.gold));
      const bead = ellipsoid(0.048, 0.048, 0.048, M.goldBright, 10, 8);
      bead.position.copy(tipBase).addScaledVector(dir, 0.02);
      R.attach(lock.bones[3], bead);
      this.ribbons.push(lock);
    }
  }

  // ───────────────────────── 鞍甲 / 束带 ─────────────────────────
  _buildArmor() {
    const R = this.rig, M = this.M, X = this.X;
    const saddle = new THREE.Group();
    const shell = mesh(arcShellGeometry([
      { pos: [0, 1.34, -0.66], rx: 0.46, ry: 0.42 },
      { pos: [0, 1.345, -0.34], rx: 0.50, ry: 0.45 },
      { pos: [0, 1.365, 0.02], rx: 0.54, ry: 0.48 },
      { pos: [0, 1.395, 0.34], rx: 0.555, ry: 0.50 },
    ], -0.52, Math.PI + 0.52, 22), X.saddleCloth);
    saddle.add(shell);

    // 金边：两侧沿边 + 前后弧边
    const a0 = -0.52, a1 = Math.PI + 0.52;
    const zs = [-0.66, -0.34, 0.02, 0.34];
    const rxAt = (z) => 0.46 + (z + 0.66) / 1.0 * 0.095;
    const ryAt = (z) => 0.42 + (z + 0.66) / 1.0 * 0.08;
    const yAt = (z) => 1.34 + (z + 0.66) / 1.0 * 0.055;
    for (const a of [a0, a1]) {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const z = -0.66 + (i / 8) * 1.0;
        const rx = rxAt(z), ry = ryAt(z);
        // 侧边下摆略外翻
        pts.push([Math.cos(a) * rx * 1.015, yAt(z) + Math.sin(a) * ry + 0.01, z]);
      }
      saddle.add(mesh(curvedTube(pts, 0.036, 24, 8), M.gold));
    }
    for (const [z, lift] of [[-0.66, -0.02], [0.34, 0.02]]) {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const a = a0 + (a1 - a0) * (i / 12);
        pts.push([Math.cos(a) * rxAt(z) * 1.01, yAt(z) + Math.sin(a) * ryAt(z) * 1.01 + lift, z]);
      }
      saddle.add(mesh(curvedTube(pts, 0.032, 28, 8), M.gold));
    }
    // 背脊中央金饰带
    const centerPts = [];
    for (let i = 0; i <= 8; i++) {
      const z = -0.62 + (i / 8) * 0.94;
      centerPts.push([0, yAt(z) + ryAt(z) + 0.022, z]);
    }
    saddle.add(mesh(curvedTube(centerPts, 0.038, 26, 8), M.gold));

    // 青玉鳞片
    for (const [z, sc] of [[-0.42, 0.9], [-0.16, 1.05], [0.10, 1.05], [0.3, 0.82]]) {
      const tile = mesh(extrudeShape(leafShape(0.26 * sc, 0.19 * sc, 0, 0.8), 0.035, 0.012, 10), M.jade);
      tile.position.set(0, yAt(z) + ryAt(z) + 0.035, z + 0.12);
      tile.rotation.x = Math.PI / 2 + rad(4);
      tile.rotation.z = Math.PI;
      saddle.add(tile);
    }
    // 金卷云饰
    for (const sx of [-1, 1]) {
      const sw = new THREE.Group();
      const a = mesh(swirlGeometry(0.11, 1.35, 0.024, 32, sx), M.goldBright);
      const b = mesh(swirlGeometry(0.075, 1.1, 0.02, 26, -sx), M.gold);
      b.position.set(sx * 0.02, -0.14, 0.015);
      sw.add(a, b);
      sw.position.set(sx * 0.545, 1.42, -0.14);
      sw.rotation.set(rad(-6), sx * rad(82), rad(-18));
      saddle.add(sw);
    }
    R.attach('spine', saddle);

    // 绕身束带（红漆皮带 + 金扣）
    const straps = new THREE.Group();
    for (const [z, tilt] of [[-0.36, 0], [0.34, 0]]) {
      const belt = arcTorus(0.535, 0.04, Math.PI + 0.14, M.cinnabar, 10, 72);
      belt.position.set(0, 1.37, z);
      belt.rotation.set(0, 0, -0.07);
      belt.scale.set(1.0, 0.89, 1);
      straps.add(belt);
      for (const sx of [-1, 1]) {
        const buckle = ellipsoid(0.085, 0.085, 0.06, M.gold, 14, 10);
        buckle.position.set(sx * 0.515, 1.33, z);
        buckle.rotation.z = sx * 0.25;
        straps.add(buckle);
        const gem = ellipsoid(0.04, 0.04, 0.03, X.markRed, 10, 8);
        gem.position.set(sx * 0.535, 1.33, z);
        straps.add(gem);
      }
    }
    R.attach('spine', straps);

    // 胸前交叠束带（连接月珠）
    const sash1 = loftGeometry(ribbonSections(
      [[0.42, 1.74, 0.70], [0.47, 1.60, 0.84], [0.34, 1.45, 1.03], [0.13, 1.38, 1.18]],
      14, { widthFn: (u) => 0.15 - 0.03 * u, thickFn: 0.035, colorFn: (u) => new THREE.Color('#c0201a').lerp(new THREE.Color('#e85622'), u) }
    ), 10);
    R.attach('chest', mesh(sash1, M.ribbonVC));
    const sash2 = loftGeometry(ribbonSections(
      [[-0.38, 1.77, 0.48], [-0.44, 1.63, 0.78], [-0.27, 1.47, 1.02], [-0.05, 1.39, 1.16]],
      14, { widthFn: (u) => 0.14 - 0.025 * u, thickFn: 0.035, colorFn: (u) => new THREE.Color('#b01f1b').lerp(new THREE.Color('#dd4c20'), u) }
    ), 10);
    R.attach('chest', mesh(sash2, M.ribbonVC));

    // 胸前金云肩饰
    for (const sx of [-1, 1]) {
      const orn = new THREE.Group();
      const sw = mesh(swirlGeometry(0.1, 1.3, 0.026, 32, sx), M.goldBright);
      const gem = ellipsoid(0.045, 0.045, 0.03, M.jade, 12, 8);
      gem.position.set(sx * 0.09, 0.02, 0.025);
      orn.add(sw, gem);
      orn.position.set(sx * 0.42, 1.66, 0.77);
      orn.rotation.set(rad(-12), sx * rad(52), sx * rad(-28));
      R.attach('chest', orn);
    }
  }

  // ───────────────────────── 胸前月珠 + 流苏 ─────────────────────────
  _buildOrb() {
    const R = this.rig, M = this.M, X = this.X;
    const orbGroup = new THREE.Group();

    // 背衬青玉云座
    const basePtsL = [[0.34, 1.30, 1.12], [0.36, 1.55, 1.10], [0.24, 1.68, 1.14], [0.10, 1.64, 1.20]];
    const basePtsR = basePtsL.map(([x, y, z]) => [-x, y, z]);
    orbGroup.add(mesh(curvedTube(basePtsL, (u) => 0.085 * (1 - u * 0.55), 18, 10), M.jadeDark));
    orbGroup.add(mesh(curvedTube(basePtsR, (u) => 0.085 * (1 - u * 0.55), 18, 10), M.jadeDark));

    // 金环 + 月珠
    const ringSys = new THREE.Group();
    ringSys.position.set(0, 1.43, 1.25);
    const ring = mesh(new THREE.TorusGeometry(0.275, 0.058, 14, 56), M.gold);
    ring.scale.y = 1.06;
    const ring2 = mesh(new THREE.TorusGeometry(0.21, 0.022, 10, 48), M.goldBright);
    ring2.position.z = 0.035;
    const orb = mesh(new THREE.SphereGeometry(0.19, 32, 24), X.orbOrange);
    orb.position.z = 0.055;
    orb.castShadow = false;
    // 珠面流纹：两条金丝
    const fil1 = mesh(curvedTube([[-0.15, -0.1, 0.145], [-0.02, -0.17, 0.175], [0.12, -0.08, 0.165], [0.15, 0.08, 0.14]], 0.016, 14, 6), M.goldBright);
    const fil2 = mesh(curvedTube([[-0.12, 0.12, 0.14], [0.0, 0.18, 0.16], [0.12, 0.10, 0.15]], 0.014, 12, 6), M.goldBright);
    ringSys.add(ring, ring2, orb, fil1, fil2);
    orbGroup.add(ringSys);
    this.orbRing = ringSys;

    // 金云双翼
    for (const sx of [-1, 1]) {
      const wing = new THREE.Group();
      const w1 = mesh(swirlGeometry(0.135, 1.3, 0.03, 36, sx), M.goldBright);
      const w2 = mesh(swirlGeometry(0.09, 1.15, 0.024, 28, -sx), M.jade);
      w2.position.set(sx * 0.2, 0.07, -0.02);
      const tip = ellipsoid(0.05, 0.05, 0.045, M.gold, 12, 8);
      tip.position.set(sx * 0.27, 0.14, 0);
      wing.add(w1, w2, tip);
      wing.position.set(sx * 0.36, 1.52, 1.24);
      wing.rotation.set(rad(-4), sx * rad(-16), sx * rad(-18));
      orbGroup.add(wing);
    }
    // 顶部金云钩
    const topHook = new THREE.Group();
    const hk = mesh(swirlGeometry(0.14, 1.2, 0.032, 34, 1), M.gold);
    const hk2 = mesh(swirlGeometry(0.085, 1.05, 0.022, 24, -1), M.goldBright);
    hk2.position.set(0.14, 0.12, 0.01);
    topHook.add(hk, hk2);
    topHook.position.set(0.06, 1.78, 1.24);
    topHook.rotation.set(rad(4), rad(-8), rad(68));
    orbGroup.add(topHook);

    // 珠光 + 点光源
    const glow = glowSprite(getTextures().flare, 0xffa64a, 1.15, 0.68);
    glow.position.set(0, 1.43, 1.42);
    orbGroup.add(glow);
    this.orbGlow = glow;
    const light = new THREE.PointLight(0xff7a30, 4.2, 4.5, 2);
    light.position.set(0, 1.45, 1.55);
    orbGroup.add(light);
    this.orbLight = light;
    this.orbMesh = orb;
    R.attach('chest', orbGroup);

    // 红金流苏（蒙皮 3 骨）
    const tassel = buildSkinnedLock(R, {
      name: 'tassel', parent: 'chest',
      points: [[0.02, 1.20, 1.24], [0.04, 1.04, 1.27], [0.05, 0.86, 1.25], [0.03, 0.68, 1.19]],
      width: [0.075, 0.115, 0.085, 0.025], aspect: 0.45,
      colors: ['#e55a24', '#c92a18', '#981711'], material: M.ribbonVC, radial: 9, samples: 8, bones: 3,
    });
    this.registerChain(tassel.bones, { sway: { x: 0.06, y: 0.12, z: 0.04 }, freq: 1.7, phase: 0.4, kick: 0.06, kickY: 0.05, damping: 4.2 });
    const knot = ellipsoid(0.075, 0.07, 0.07, M.gold, 14, 10);
    knot.position.set(0.02, 1.215, 1.24);
    R.attach('chest', knot);
    const ringCap = mesh(new THREE.TorusGeometry(0.055, 0.02, 8, 24), M.goldBright);
    ringCap.position.set(0.02, 1.152, 1.248);
    ringCap.rotation.x = Math.PI / 2;
    R.attach('chest', ringCap);
  }

  _buildAnchors() {
    const R = this.rig;
    this.anchors.orb = this.orbMesh;
    this.anchors.head = R.bones.head;
    this.anchors.chest = R.bones.chest;
    this.anchors.body = R.bones.spine;
    const mouth = new THREE.Object3D();
    mouth.position.set(0, 1.79, 2.30);
    R.attach('head', mouth);
    this.anchors.mouth = mouth;
    const heart = new THREE.Object3D();
    heart.position.set(0, 1.45, 1.15);
    R.attach('chest', heart);
    this.anchors.heart = heart;
    const top = new THREE.Object3D();
    top.position.set(0, 2.85, 0.9);
    R.attach('head', top);
    this.anchors.top = top;
    const tailTip = new THREE.Object3D();
    tailTip.position.copy(this.tail.anchors[4]);
    R.attach(this.tail.bones[4], tailTip);
    this.anchors.tail = tailTip;
    for (const [key, bone, x, y, z] of [
      ['pawFL', 'pawFL', 0.47, 0.08, 1.2], ['pawFR', 'pawFR', -0.47, 0.08, 1.0],
      ['pawHL', 'pawHL', 0.5, 0.08, -0.76], ['pawHR', 'pawHR', -0.5, 0.08, -0.64],
    ]) {
      const a = new THREE.Object3D(); a.position.set(x, y, z); R.attach(bone, a); this.anchors[key] = a;
    }
  }

  // ───────────────────────── 动作片段 ─────────────────────────
  _buildClips() {
    const D = Math.PI / 180;
    const bones = [
      'root', 'hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'earL', 'earR',
      'legFL_upper', 'legFL_lower', 'pawFL', 'legFR_upper', 'legFR_lower', 'pawFR',
      'legHL_upper', 'legHL_lower', 'pawHL', 'legHR_upper', 'legHR_lower', 'pawHR',
    ];
    const makeDef = (duration, poses, rootPos, loop = false) => {
      const tracks = [];
      for (const b of bones) {
        const keys = poses[b] && poses[b].length ? poses[b] : [[0, 0, 0, 0], [duration, 0, 0, 0]];
        tracks.push(quatTrack(b, keys));
      }
      const rk = rootPos && rootPos.length ? rootPos : [[0, 0, 0, 0], [duration, 0, 0, 0]];
      tracks.push(posTrack('root', rk));
      return { duration, tracks, loop };
    };
    this.clipDefs = {};

    // 待机：呼吸、巡视、重心轻移
    const I = 3.6;
    this.clipDefs.idle = makeDef(I, {
      hips: [[0, 0, 0, 0], [0.9, 0.7, 0, 1.5], [1.8, 0, 0, 0], [2.7, 0.7, 0, -1.5], [I, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.9, -1.2, 0, -0.8], [1.8, -2.2, 0, 0], [2.7, -1.2, 0, 0.8], [I, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.9, -1.0, 0, -0.6], [1.8, -1.6, 0, 0], [2.7, -1.0, 0, 0.6], [I, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.9, 2.4, 2.8, 0], [1.8, -1.4, 0, 0], [2.7, 2.4, -2.8, 0], [I, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.9, -2.0, 4.2, -1.0], [1.8, 1.6, 0, 0], [2.7, -2.0, -4.2, 1.0], [I, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [1.6, -2, 0, 0], [2.0, 0, 0, 0], [I, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.95, 0, 0, 7], [1.25, 0, 0, 0], [2.75, 3, 0, -4], [3.0, 0, 0, 0], [I, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [1.15, 0, 0, -7], [1.45, 0, 0, 0], [2.95, 3, 0, 4], [3.2, 0, 0, 0], [I, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [1.8, 2.2, 0, 0], [I, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [1.8, -1.6, 0, 0], [I, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.9, 0, 0.028, 0], [1.8, 0, 0.006, 0], [2.7, 0, 0.028, 0], [I, 0, 0, 0]], true);

    // 登场
    this.clipDefs.intro = makeDef(1.6, {
      root: [[0, 0, 0, 0], [0.6, 0, 0, 0], [1.6, 0, 0, 0]],
      hips: [[0, 12, 0, 0], [0.55, -5, 0, 0], [0.9, -2, 0, 0], [1.6, 0, 0, 0]],
      spine: [[0, 8, 0, 0], [0.55, -6, 0, 0], [1.6, 0, 0, 0]],
      chest: [[0, 6, 0, 0], [0.55, -5, 0, 0], [1.6, 0, 0, 0]],
      neck: [[0, 22, 0, 0], [0.55, -12, 0, 0], [0.95, -3, 0, 0], [1.6, 0, 0, 0]],
      head: [[0, 14, 0, 0], [0.55, -10, 0, 0], [1.6, 0, 0, 0]],
      jaw: [[0, 6, 0, 0], [0.6, -10, 0, 0], [1.0, 0, 0, 0], [1.6, 0, 0, 0]],
      legFL_upper: [[0, 18, 0, 0], [0.55, -6, 0, 0], [1.6, 0, 0, 0]],
      legFL_lower: [[0, -26, 0, 0], [0.55, 8, 0, 0], [1.6, 0, 0, 0]],
      legFR_upper: [[0, 16, 0, 0], [0.55, -5, 0, 0], [1.6, 0, 0, 0]],
      legFR_lower: [[0, -24, 0, 0], [0.55, 7, 0, 0], [1.6, 0, 0, 0]],
      earL: [[0, 12, 0, 0], [0.6, -5, 0, 0], [1.6, 0, 0, 0]],
      earR: [[0, 12, 0, 0], [0.6, -5, 0, 0], [1.6, 0, 0, 0]],
    }, [[0, 0, -0.28, 0.05], [0.55, 0, 0.05, 0], [0.95, 0, 0.1, 0], [1.6, 0, 0, 0]]);

    // 八荒拳（近身突进）
    this.clipDefs.strike = makeDef(1.2, {
      hips: [[0, 0, 0, 0], [0.22, 7, 0, 0], [0.45, -9, 0, 0], [0.62, -7, 0, 0], [0.9, 3, 0, 0], [1.2, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.22, 6, 0, 0], [0.45, -12, 0, 0], [0.62, -9, 0, 0], [0.9, 4, 0, 0], [1.2, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.22, 5, 0, -3], [0.45, -10, 4, -5], [0.62, -7, 4, -2], [0.9, 3, 0, 0], [1.2, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.22, 12, 0, 0], [0.45, 16, -4, 0], [0.62, 20, -4, 0], [0.9, -4, 0, 0], [1.2, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.22, 11, 0, 0], [0.45, 8, 0, 0], [0.62, 12, 0, 0], [0.9, -6, 0, 0], [1.2, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.22, 0, 0, 0], [0.42, -24, 0, 0], [0.66, -16, 0, 0], [0.9, 0, 0, 0], [1.2, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.22, -14, 0, 0], [0.45, -24, 0, 0], [0.7, -12, 0, 0], [1.2, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.22, -14, 0, 0], [0.45, -24, 0, 0], [0.7, -12, 0, 0], [1.2, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.22, 10, 0, 0], [0.45, -78, 0, 0], [0.62, -72, 0, 0], [0.9, -10, 0, 0], [1.2, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.22, 6, 0, 0], [0.45, 56, 0, 0], [0.62, 48, 0, 0], [0.9, 6, 0, 0], [1.2, 0, 0, 0]],
      pawFL: [[0, 0, 0, 0], [0.45, 22, 0, 0], [0.62, 10, 0, 0], [1.2, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.22, 8, 0, 0], [0.45, -46, 0, 0], [0.62, -38, 0, 0], [0.9, 4, 0, 0], [1.2, 0, 0, 0]],
      legFR_lower: [[0, 0, 0, 0], [0.45, 38, 0, 0], [0.62, 30, 0, 0], [1.2, 0, 0, 0]],
      pawFR: [[0, 0, 0, 0], [0.45, 12, 0, 0], [0.62, 6, 0, 0], [1.2, 0, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.22, -8, 0, 0], [0.45, 34, 0, 0], [0.62, 28, 0, 0], [0.9, -4, 0, 0], [1.2, 0, 0, 0]],
      legHL_lower: [[0, 0, 0, 0], [0.45, -26, 0, 0], [0.62, -20, 0, 0], [1.2, 0, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.22, -6, 0, 0], [0.45, 30, 0, 0], [0.62, 25, 0, 0], [0.9, -3, 0, 0], [1.2, 0, 0, 0]],
      legHR_lower: [[0, 0, 0, 0], [0.45, -22, 0, 0], [0.62, -18, 0, 0], [1.2, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.22, 0, 0.06, -0.24], [0.45, 0.02, 0.2, 1.28], [0.62, 0.02, 0.14, 1.34], [0.9, 0, 0.04, 0.55], [1.2, 0, 0, 0]]);

    // 空间破裂（蓄力后仰 → 前压下砸）
    this.clipDefs.cast = makeDef(1.5, {
      hips: [[0, 0, 0, 0], [0.35, 5, 0, 0], [0.72, -7, 0, 0], [1.0, 4, 0, 0], [1.5, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.35, 4, 0, 0], [0.72, -10, 0, 0], [1.0, 7, 0, 0], [1.5, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.35, 5, 0, 0], [0.72, -12, 0, 0], [1.0, 9, 0, 0], [1.5, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.35, 14, 0, 0], [0.72, -20, 0, 0], [1.0, 17, 0, 0], [1.5, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.35, 11, 0, 0], [0.72, -14, 0, 0], [1.0, 13, 0, 0], [1.5, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.35, 4, 0, 0], [0.72, -26, 0, 0], [1.0, -32, 0, 0], [1.22, -6, 0, 0], [1.5, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.35, 4, 0, 0], [0.72, -16, 0, 0], [1.0, -8, 0, 0], [1.5, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.35, 4, 0, 0], [0.72, -16, 0, 0], [1.0, -8, 0, 0], [1.5, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.35, -8, 0, 0], [0.72, -40, 0, 0], [1.0, -6, 0, 0], [1.5, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.35, 10, 0, 0], [0.72, 30, 0, 0], [1.0, 4, 0, 0], [1.5, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.72, -28, 0, 0], [1.0, -4, 0, 0], [1.5, 0, 0, 0]],
      legFR_lower: [[0, 0, 0, 0], [0.72, 20, 0, 0], [1.0, 4, 0, 0], [1.5, 0, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.35, 6, 0, 0], [0.72, 16, 0, 0], [1.0, -4, 0, 0], [1.5, 0, 0, 0]],
      legHL_lower: [[0, 0, 0, 0], [0.72, -12, 0, 0], [1.0, 4, 0, 0], [1.5, 0, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.72, 12, 0, 0], [1.5, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.35, 0, -0.14, -0.12], [0.72, 0, 0.18, -0.06], [1.0, 0, 0.03, 0.32], [1.25, 0, 0.02, 0.16], [1.5, 0, 0, 0]]);

    // 天狗食月（蓄势 → 腾空 → 噬咬）
    this.clipDefs.ultimate = makeDef(2.35, {
      hips: [[0, 0, 0, 0], [0.4, 10, 0, 0], [0.74, -16, 0, 0], [0.98, -6, 0, 0], [1.12, 8, 0, 0], [1.3, 5, 0, 0], [1.72, -3, 0, 0], [2.35, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.4, 7, 0, 0], [0.74, -12, 0, 0], [0.98, -10, 0, 0], [1.12, 10, 0, 0], [1.3, 8, 0, 0], [1.72, -3, 0, 0], [2.35, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.4, 6, 0, 0], [0.74, -13, 0, 0], [0.98, -10, 0, 0], [1.12, 12, 0, 0], [1.3, 9, 0, 0], [1.72, -3, 0, 0], [2.35, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.4, 14, 0, 0], [0.74, -22, 0, 0], [0.98, -14, 0, 0], [1.12, 24, 0, 0], [1.3, 21, 0, 0], [1.72, -2, 0, 0], [2.35, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.4, 10, 0, 0], [0.74, -16, 0, 0], [0.98, -8, 0, 0], [1.12, 24, 0, 0], [1.3, 18, 0, 0], [1.72, -4, 0, 0], [2.35, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.4, 0, 0, 0], [0.74, -28, 0, 0], [0.98, -36, 0, 0], [1.1, -4, 0, 0], [1.3, 0, 0, 0], [2.35, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.4, 6, 0, 0], [0.74, -22, 0, 0], [1.0, -16, 0, 0], [1.3, 0, 0, 0], [2.35, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.4, 6, 0, 0], [0.74, -22, 0, 0], [1.0, -16, 0, 0], [1.3, 0, 0, 0], [2.35, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.4, 10, 0, 0], [0.74, -68, 0, 0], [0.98, -46, 0, 0], [1.12, 6, 0, 0], [1.4, 4, 0, 0], [1.72, 0, 0, 0], [2.35, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.4, 8, 0, 0], [0.74, 78, 0, 0], [0.98, 42, 0, 0], [1.12, -4, 0, 0], [1.4, 0, 0, 0], [2.35, 0, 0, 0]],
      pawFL: [[0, 0, 0, 0], [0.74, 26, 0, 0], [0.98, 10, 0, 0], [1.12, 0, 0, 0], [2.35, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.4, 10, 0, 0], [0.74, -62, 0, 0], [0.98, -40, 0, 0], [1.12, 6, 0, 0], [1.4, 4, 0, 0], [1.72, 0, 0, 0], [2.35, 0, 0, 0]],
      legFR_lower: [[0, 0, 0, 0], [0.74, 72, 0, 0], [0.98, 38, 0, 0], [1.12, -4, 0, 0], [2.35, 0, 0, 0]],
      pawFR: [[0, 0, 0, 0], [0.74, 22, 0, 0], [0.98, 8, 0, 0], [1.12, 0, 0, 0], [2.35, 0, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.4, -8, 0, 0], [0.74, 52, 0, 0], [0.98, 34, 0, 0], [1.12, -6, 0, 0], [1.4, 0, 0, 0], [2.35, 0, 0, 0]],
      legHL_lower: [[0, 0, 0, 0], [0.74, -68, 0, 0], [0.98, -38, 0, 0], [1.12, 6, 0, 0], [2.35, 0, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.4, -8, 0, 0], [0.74, 48, 0, 0], [0.98, 30, 0, 0], [1.12, -6, 0, 0], [1.4, 0, 0, 0], [2.35, 0, 0, 0]],
      legHR_lower: [[0, 0, 0, 0], [0.74, -62, 0, 0], [0.98, -34, 0, 0], [1.12, 6, 0, 0], [2.35, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.4, 0, -0.3, -0.36], [0.74, 0, 1.05, 0.15], [0.98, 0, 1.24, 1.02], [1.12, 0, 0.14, 1.42], [1.3, 0, 0.0, 1.4], [1.72, 0, 0.05, 0.55], [2.35, 0, 0, 0]]);

    // 妖之舞（游身摆舞，抬爪）
    const G = 1.8;
    this.clipDefs.dance = makeDef(G, {
      hips: [[0, 0, 0, 0], [0.45, 0, 9, 5], [0.9, 0, 0, 0], [1.35, 0, -9, -5], [G, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.45, -4, 15, -6], [0.9, -2, 0, 0], [1.35, -4, -15, 6], [G, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.45, -2, 10, -4], [0.9, 0, 0, 0], [1.35, -2, -10, 4], [G, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.45, -8, 14, 0], [0.9, 2, 0, 0], [1.35, -8, -14, 0], [G, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.45, -4, 16, -8], [0.9, 2, 0, 0], [1.35, -4, -16, 8], [G, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.45, -10, 0, 0], [0.9, 0, 0, 0], [1.35, -10, 0, 0], [G, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.45, -56, 0, 0], [0.9, -10, 0, 0], [1.35, -46, 0, 0], [G, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.45, 64, 0, 0], [0.9, 10, 0, 0], [1.35, 52, 0, 0], [G, 0, 0, 0]],
      pawFL: [[0, 0, 0, 0], [0.45, 26, 0, 0], [0.9, 0, 0, 0], [1.35, 20, 0, 0], [G, 0, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.45, 6, 0, 4], [0.9, 0, 0, 0], [1.35, -4, 0, -4], [G, 0, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.45, -4, 0, -4], [0.9, 0, 0, 0], [1.35, 6, 0, 4], [G, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.45, 0, 0, 8], [0.9, 0, 0, 0], [1.35, 0, 0, -4], [G, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.45, 0, 0, 4], [0.9, 0, 0, 0], [1.35, 0, 0, -8], [G, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.45, 0, 0.09, 0], [0.9, 0, 0.02, 0], [1.35, 0, 0.09, 0], [G, 0, 0, 0]]);

    // 受击
    this.clipDefs.hit = makeDef(0.7, {
      hips: [[0, 0, 0, 0], [0.1, -4, 0, 3], [0.26, 6, 0, 6], [0.45, 3, 0, 2], [0.7, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.12, -6, 0, 5], [0.28, 8, 0, 8], [0.48, 4, 0, 3], [0.7, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.12, -5, 0, 4], [0.28, 9, 0, 6], [0.48, 4, 0, 2], [0.7, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.12, 10, 7, 4], [0.28, 14, -4, 6], [0.48, 5, 0, 2], [0.7, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.12, 15, 10, 6], [0.3, 11, -6, 4], [0.5, 4, 0, 0], [0.7, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.12, -20, 0, 0], [0.3, -8, 0, 0], [0.55, 0, 0, 0], [0.7, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.12, -18, 0, 8], [0.4, -6, 0, 0], [0.7, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.12, -18, 0, -8], [0.4, -6, 0, 0], [0.7, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.15, -16, 0, 0], [0.35, 4, 0, 0], [0.7, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.15, 18, 0, 0], [0.4, 0, 0, 0], [0.7, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.15, -12, 0, 0], [0.35, 4, 0, 0], [0.7, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.1, 0, 0.05, -0.14], [0.24, 0, 0.03, -0.42], [0.46, 0, 0.01, -0.18], [0.7, 0, 0, 0]]);

    // 倒地（骨架连根翻倒）
    this.clipDefs.faint = makeDef(1.7, {
      root: [[0, 0, 0, 0], [0.35, 0, 0, 22], [0.78, 0, 0, 64], [1.15, 0, 0, 82], [1.7, 0, 0, 82]],
      hips: [[0, 0, 0, 0], [0.6, -6, 0, -10], [1.15, -4, 0, -8], [1.7, -4, 0, -8]],
      spine: [[0, 0, 0, 0], [0.5, 6, 0, -4], [1.15, 8, 0, -6], [1.7, 8, 0, -6]],
      chest: [[0, 0, 0, 0], [0.5, 8, 0, -4], [1.15, 10, 0, -5], [1.7, 10, 0, -5]],
      neck: [[0, 0, 0, 0], [0.5, 14, 8, 0], [1.15, 20, 12, 0], [1.7, 20, 12, 0]],
      head: [[0, 0, 0, 0], [0.5, 16, 8, 0], [1.15, 24, 12, 0], [1.7, 24, 12, 0]],
      jaw: [[0, 0, 0, 0], [0.4, -16, 0, 0], [1.15, -8, 0, 0], [1.7, -8, 0, 0]],
      earL: [[0, 0, 0, 0], [0.5, 0, 0, -24], [1.2, 0, 0, -34], [1.7, 0, 0, -34]],
      earR: [[0, 0, 0, 0], [0.5, 0, 0, 24], [1.2, 0, 0, 34], [1.7, 0, 0, 34]],
      legFL_upper: [[0, 0, 0, 0], [0.5, -30, 0, 0], [1.15, -22, 0, 0], [1.7, -22, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.5, 42, 0, 0], [1.15, 34, 0, 0], [1.7, 34, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.5, -24, 0, 0], [1.15, -16, 0, 0], [1.7, -16, 0, 0]],
      legFR_lower: [[0, 0, 0, 0], [0.5, 34, 0, 0], [1.15, 26, 0, 0], [1.7, 26, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.5, 28, 0, 0], [1.15, 20, 0, 0], [1.7, 20, 0, 0]],
      legHL_lower: [[0, 0, 0, 0], [0.5, -38, 0, 0], [1.15, -28, 0, 0], [1.7, -28, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.5, 24, 0, 0], [1.15, 16, 0, 0], [1.7, 16, 0, 0]],
      legHR_lower: [[0, 0, 0, 0], [0.5, -34, 0, 0], [1.15, -24, 0, 0], [1.7, -24, 0, 0]],
    }, [[0, 0, 0, 0], [0.35, 0, 0.06, -0.12], [0.78, 0, 0.05, -0.34], [1.15, 0, 0.02, -0.38], [1.7, 0, 0.02, -0.38]]);

    // 胜利：昂首抬爪
    const V = 2.8;
    this.clipDefs.victory = makeDef(V, {
      hips: [[0, 0, 0, 0], [0.7, -8, 0, 0], [1.4, -5, 0, 0], [2.1, -8, 0, 0], [V, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.7, -6, 0, 0], [1.4, -3, 0, 0], [2.1, -6, 0, 0], [V, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.7, -8, 0, 0], [1.4, -5, 0, 0], [2.1, -8, 0, 0], [V, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.7, -14, 5, 0], [1.4, -8, -5, 0], [2.1, -14, 5, 0], [V, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.7, -10, 7, 0], [1.4, -4, -7, 0], [2.1, -10, 7, 0], [V, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.7, -16, 0, 0], [1.4, -6, 0, 0], [2.1, -16, 0, 0], [V, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.7, 0, 0, 5], [1.4, 0, 0, 0], [2.1, 0, 0, 5], [V, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.7, 0, 0, -5], [1.4, 0, 0, 0], [2.1, 0, 0, -5], [V, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.7, -54, 0, 0], [1.4, -40, 0, 0], [2.1, -54, 0, 0], [V, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.7, 58, 0, 0], [1.4, 46, 0, 0], [2.1, 58, 0, 0], [V, 0, 0, 0]],
      pawFL: [[0, 0, 0, 0], [0.7, 26, 0, 0], [1.4, 18, 0, 0], [2.1, 26, 0, 0], [V, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.7, 0, 0.1, 0], [1.4, 0, 0.04, 0], [2.1, 0, 0.1, 0], [V, 0, 0, 0]], true);

    this.buildClips(this.clipDefs);
  }

  _registerTickers() {
    const X = this.X;
    this.registerTicker((dt, t) => {
      if (this.orbRing) {
        this.orbRing.rotation.z = Math.sin(t * 0.7) * 0.12;
        this.orbRing.rotation.y = Math.sin(t * 0.45) * 0.1;
      }
      if (this.orbLight) this.orbLight.intensity = 4.0 + Math.sin(t * 5.3) * 0.8 + Math.sin(t * 11.7) * 0.4;
      if (this.orbGlow) this.orbGlow.material.opacity = 0.58 + Math.sin(t * 3.8) * 0.09;
      if (this.tailSwirl) this.tailSwirl.rotation.y = Math.sin(t * 0.8) * 0.18;
      this.orbMesh.material.emissiveIntensity = 1.1 + Math.sin(t * 4.2) * 0.18;
    });
  }
}

// alias，便于其它模块按英文名导入
export { Shenwuyue as ShenWuYue };
