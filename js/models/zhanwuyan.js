// 战无炎（图鉴 111）—— 逐日金狐
// 对照官方立绘逐件程序化建模：金色狐身、奶白胸绒、赤焰额印、蓝金双卷轴、青金肩甲、日珠、
// 七股彩焰巨尾（赤/金/青/碧/橙/紫/白）、踝间青风环。
import * as THREE from '../../vendor/three.module.js';
import { PetBase, quatTrack, posTrack, withRim } from './pet-base.js';
import {
  loftGeometry, addSkinWeights, extrudeShape, leafShape, curvedTube, swirlGeometry, ellipsoid,
  arcTorus, smoothPoints, rad, clamp, TAU,
} from './geometry.js';
import { buildSkinnedLock, gradientColor } from './rig-utils.js';
import { getTextures, glowSprite } from '../engine/textures.js';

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
function tuft(pos, rotDeg, len, width, mat, bend = 0, depth = 0.045, bevel = 0.014) {
  const m = mesh(extrudeShape(leafShape(len, width, bend, 0.74), depth, bevel, 10), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rad(rotDeg[0]), rad(rotDeg[1]), rad(rotDeg[2]));
  return m;
}

const GOLD_A = '#f0a027';
const GOLD_B = '#f6b13a';
const CREAM = '#ffedc9';

export class Zhanwuyan extends PetBase {
  constructor() {
    super({ key: 'zhanwuyan', def: null });
    this.shadowRadius = 1.5;
    this.anchors = {};
    this.windRings = [];
    this._buildMaterials();
    this._buildSkeleton();
    this._buildTorso();
    this._buildLegs();
    this._buildHead();
    this._buildScrolls();
    this._buildArmor();
    this._buildTails();
    this._buildSunOrb();
    this._buildWindRings();
    this.rig.finalize();
    this._buildAnchors();
    this._buildClips();
    this._registerTickers();
  }

  _buildMaterials() {
    const M = this.M;
    this.X = {
      goldVC: M.furVC.clone(),
      cream: new THREE.MeshPhysicalMaterial({ color: 0xfff1d4, roughness: 0.54, sheen: 1, sheenRoughness: 0.42, sheenColor: 0xfffbec, clearcoat: 0.1 }),
      creamShade: new THREE.MeshPhysicalMaterial({ color: 0xffe2ae, roughness: 0.56, sheen: 1, sheenRoughness: 0.45, sheenColor: 0xfff3d8, clearcoat: 0.08 }),
      markRed: new THREE.MeshPhysicalMaterial({ color: 0xd82618, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15, emissive: 0x6a0c04, emissiveIntensity: 0.8 }),
      eyeliner: new THREE.MeshStandardMaterial({ color: 0x2c160d, roughness: 0.4 }),
      iris: new THREE.MeshPhysicalMaterial({ color: 0x7cf2ff, emissive: 0x23c9ef, emissiveIntensity: 1.9, roughness: 0.08, clearcoat: 1 }),
      orbCore: new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 3.1, 0.82), toneMapped: false }),
      orbShell: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.25, 0.26), transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
      clawGrey: new THREE.MeshPhysicalMaterial({ color: 0xb7c0cf, roughness: 0.26, clearcoat: 0.65, metalness: 0.25, sheen: 0.4, sheenColor: 0xe6f0ff }),
      cloudWhite: new THREE.MeshPhysicalMaterial({ color: 0xf7f1ff, roughness: 0.34, clearcoat: 0.5, sheen: 1, sheenColor: 0xffd9f4, emissive: 0x2a1f40, emissiveIntensity: 0.3 }),
      cloudLilac: new THREE.MeshPhysicalMaterial({ color: 0xd6b5ea, roughness: 0.36, clearcoat: 0.45, sheen: 1, sheenColor: 0xffe6ff, emissive: 0x2c1b3c, emissiveIntensity: 0.25 }),
      windMat: M.wind,
      sunLight: null,
    };
    this.X.goldVC.sheenColor = new THREE.Color(0xffe6b0);
    this.X.goldVC.sheenRoughness = 0.4;
    this.X.goldVC.clearcoat = 0.12;
    withRim(this.X.goldVC, 0xffd27a, 0.3, 2.7);
    withRim(this.X.cream, 0xffd8a2, 0.3, 2.7);
    withRim(this.X.creamShade, 0xffd8a2, 0.26, 2.7);
  }

  // ───────────────────────── 骨架 ─────────────────────────
  _buildSkeleton() {
    const R = this.rig;
    R.addBone('root', null, 0, 0, 0);
    R.addBone('hips', 'root', 0, 1.30, -0.76);
    R.addBone('spine', 'hips', 0, 0.06, 0.60);
    R.addBone('chest', 'spine', 0, 0.04, 0.64);
    R.addBone('neck', 'chest', 0, 0.30, 0.46);
    R.addBone('head', 'neck', 0, 0.15, 0.50);
    R.addBone('jaw', 'head', 0, -0.11, 0.30);
    R.addBone('earL', 'head', 0.16, 0.33, 0.0);
    R.addBone('earR', 'head', -0.16, 0.33, 0.0);
    R.addBone('legFL_upper', 'chest', 0.42, -0.15, 0.34);
    R.addBone('legFL_lower', 'legFL_upper', 0.02, -0.55, 0.08);
    R.addBone('pawFL', 'legFL_lower', 0.0, -0.60, 0.10);
    R.addBone('legFR_upper', 'chest', -0.42, -0.15, 0.24);
    R.addBone('legFR_lower', 'legFR_upper', -0.02, -0.55, -0.02);
    R.addBone('pawFR', 'legFR_lower', 0.0, -0.60, 0.10);
    R.addBone('legHL_upper', 'hips', 0.45, -0.16, -0.10);
    R.addBone('legHL_lower', 'legHL_upper', 0.02, -0.45, -0.30);
    R.addBone('pawHL', 'legHL_lower', 0.0, -0.59, 0.34);
    R.addBone('legHR_upper', 'hips', -0.45, -0.16, 0.0);
    R.addBone('legHR_lower', 'legHR_upper', -0.02, -0.45, -0.26);
    R.addBone('pawHR', 'legHR_lower', 0.0, -0.59, 0.32);
  }

  // ───────────────────────── 躯干（蒙皮，金→奶白渐变） ─────────────────────────
  _buildTorso() {
    const R = this.rig, M = this.M, X = this.X;
    const defs = [
      { pos: [0, 1.24, -1.04], rx: 0.27, ry: 0.27, c: '#e28e1e', w: [['hips', 1]] },
      { pos: [0, 1.30, -0.78], rx: 0.40, ry: 0.38, c: '#eb9824', w: [['hips', 1]] },
      { pos: [0, 1.325, -0.42], rx: 0.385, ry: 0.365, c: '#f0a02a', w: [['hips', 0.72], ['spine', 0.28]] },
      { pos: [0, 1.35, -0.06], rx: 0.39, ry: 0.375, c: '#f2a62f', w: [['hips', 0.22], ['spine', 0.78]] },
      { pos: [0, 1.38, 0.29], rx: 0.44, ry: 0.425, c: '#f6ad35', w: [['spine', 0.45], ['chest', 0.55]] },
      { pos: [0, 1.415, 0.60], rx: 0.50, ry: 0.49, c: '#fab63e', w: [['chest', 1]] },
      { pos: [0, 1.48, 0.86], rx: 0.42, ry: 0.44, c: '#ffc65c', w: [['chest', 0.72], ['neck', 0.28]] },
      { pos: [0, 1.59, 1.06], rx: 0.335, ry: 0.38, c: '#ffd281', w: [['chest', 0.2], ['neck', 0.8]] },
      { pos: [0, 1.70, 1.24], rx: 0.28, ry: 0.315, c: '#ffe1aa', w: [['neck', 1]] },
      { pos: [0, 1.80, 1.38], rx: 0.245, ry: 0.27, c: '#ffe8be', w: [['neck', 0.55], ['head', 0.45]] },
      { pos: [0, 1.855, 1.50], rx: 0.22, ry: 0.23, c: '#ffe2ad', w: [['head', 1]] },
    ];
    const radial = 18;
    const geo = loftGeometry(defs.map((d) => ({ pos: d.pos, rx: d.rx, ry: d.ry, color: d.c })), radial);
    addSkinWeights(geo, defs.length, radial, defs.map((d) => d.w.map(([bone, w]) => ({ bone, w }))), R.boneNames);
    this.torsoMesh = R.addSkinned(geo, X.goldVC);

    // 奶白胸绒与前胸毛簇（挂 chest）
    const chest = new THREE.Group();
    const bib = ellipsoid(0.34, 0.33, 0.2, X.cream, 24, 18);
    bib.position.set(0, 1.36, 0.985);
    const bib2 = ellipsoid(0.28, 0.26, 0.16, X.creamShade, 22, 16);
    bib2.position.set(0, 1.17, 0.96);
    chest.add(bib, bib2);
    for (const [x, y, z, len, wd, rx] of [
      [0.0, 1.25, 1.09, 0.24, 0.21, 142], [0.16, 1.30, 1.05, 0.22, 0.18, 146], [-0.16, 1.30, 1.05, 0.22, 0.18, 146],
      [0.08, 1.16, 1.05, 0.21, 0.17, 156], [-0.08, 1.16, 1.05, 0.21, 0.17, 156], [0.0, 1.43, 1.07, 0.2, 0.18, 128],
      [0.26, 1.42, 0.94, 0.22, 0.16, 148], [-0.26, 1.42, 0.94, 0.22, 0.16, 148],
    ]) {
      const dx = Math.sign(x) * -18;
      chest.add(tuft([x, y, z], [rx, 0, dx], len, wd, wd > 0.14 ? X.cream : X.creamShade, dx * 0.002, 0.05));
    }
    R.attach('chest', chest);

    // 腹部浅色软毛
    const belly = new THREE.Group();
    const b1 = ellipsoid(0.27, 0.16, 0.6, X.creamShade, 22, 14);
    b1.position.set(0, 1.06, 0.08);
    belly.add(b1);
    R.attach('spine', belly);

    // 颈侧与肩部金/奶白披毛
    const ruff = new THREE.Group();
    for (const sx of [-1, 1]) {
      ruff.add(tuft([sx * 0.27, 1.68, 1.04], [158, sx * 24, -sx * 38], 0.30, 0.14, X.cream, sx * 0.03, 0.05));
      ruff.add(tuft([sx * 0.31, 1.56, 0.92], [172, sx * 18, -sx * 48], 0.32, 0.15, M.furAmber, sx * 0.03, 0.05));
      ruff.add(tuft([sx * 0.40, 1.50, 0.72], [166, sx * 10, -sx * 52], 0.34, 0.16, M.furGold, sx * 0.04, 0.055));
      ruff.add(tuft([sx * 0.43, 1.36, 0.62], [184, 0, -sx * 58], 0.28, 0.13, M.furAmber, sx * 0.03, 0.05));
    }
    R.attach('chest', ruff);
  }

  // ───────────────────────── 四肢 ─────────────────────────
  _buildLegs() {
    const R = this.rig, M = this.M, X = this.X;
    const buildLeg = ({ upper, lower, paw, shoulder, elbow, wrist, pawPos, front }) => {
      const sx = Math.sign(shoulder[0]);
      const upperSecs = [
        { pos: [shoulder[0] * 0.94, shoulder[1] + 0.10, shoulder[2] - 0.04], rx: front ? 0.20 : 0.28, ry: front ? 0.24 : 0.325, color: '#f0a127' },
        { pos: shoulder, rx: front ? 0.19 : 0.265, ry: front ? 0.22 : 0.30, color: GOLD_B },
        { pos: [(shoulder[0] + elbow[0]) / 2, (shoulder[1] + elbow[1]) / 2, (shoulder[2] + elbow[2]) / 2 + (front ? 0.02 : 0.05)], rx: front ? 0.165 : 0.23, ry: front ? 0.185 : 0.255, color: '#ffc45c' },
        { pos: [elbow[0], elbow[1] + 0.03, elbow[2]], rx: front ? 0.13 : 0.16, ry: front ? 0.145 : 0.175, color: '#ffd98d' },
      ];
      R.attach(upper, group(mesh(loftGeometry(upperSecs, 14), X.goldVC)));

      const lowerSecs = [
        { pos: [elbow[0], elbow[1] + 0.06, elbow[2]], rx: 0.135, ry: 0.15, color: '#ffdfa2' },
        { pos: [(elbow[0] + wrist[0]) / 2, (elbow[1] + wrist[1]) / 2, (elbow[2] + wrist[2]) / 2 + (front ? 0.02 : -0.01)], rx: 0.115, ry: 0.127, color: '#ffe9bf' },
        { pos: [wrist[0], wrist[1] + 0.07, wrist[2]], rx: 0.10, ry: 0.11, color: '#fff0d2' },
        { pos: [wrist[0], wrist[1] - 0.01, wrist[2] + 0.015], rx: 0.125, ry: 0.132, color: '#ffe6b4' },
      ];
      const lowGroup = group(mesh(loftGeometry(lowerSecs, 14), X.goldVC));
      // 腕部奶白绒簇
      lowGroup.add(tuft([wrist[0] + sx * 0.03, wrist[1] + 0.17, wrist[2] - 0.07], [-156, sx * 10, -sx * 16], 0.23, 0.095, X.cream, sx * 0.04, 0.03));
      lowGroup.add(tuft([wrist[0] - sx * 0.07, wrist[1] + 0.20, wrist[2] - 0.03], [-166, -sx * 12, sx * 18], 0.2, 0.085, X.creamShade, sx * 0.03, 0.03));
      lowGroup.add(tuft([wrist[0] + sx * 0.01, wrist[1] + 0.24, wrist[2] + 0.06], [-116, sx * 8, -sx * 12], 0.18, 0.08, M.furAmber, 0, 0.028));
      const joint = ellipsoid(0.145, 0.155, 0.15, X.creamShade, 14, 10);
      joint.position.set(elbow[0], elbow[1], elbow[2]);
      lowGroup.add(joint);
      R.attach(lower, lowGroup);

      const pawGroup = new THREE.Group();
      const palm = ellipsoid(0.18, 0.125, 0.25, X.cream, 20, 14);
      palm.position.set(pawPos[0], 0.125, pawPos[2]);
      const pad = ellipsoid(0.19, 0.105, 0.235, X.creamShade, 18, 12);
      pad.position.set(pawPos[0], 0.095, pawPos[2] + 0.03);
      pawGroup.add(palm, pad);
      for (const tx of [-0.115, 0, 0.115]) {
        const toe = ellipsoid(0.075, 0.09, 0.122, tx === 0 ? X.cream : X.creamShade, 14, 10);
        toe.position.set(pawPos[0] + tx, 0.105, pawPos[2] + 0.21 - Math.abs(tx) * 0.16);
        pawGroup.add(toe);
        const cg = curvedTube([
          [pawPos[0] + tx, 0.115, pawPos[2] + 0.27],
          [pawPos[0] + tx * 1.05, 0.10, pawPos[2] + 0.35],
          [pawPos[0] + tx * 1.1, 0.055, pawPos[2] + 0.43],
        ], (u) => 0.048 * (1 - u * 0.88) + 0.004, 8, 7);
        pawGroup.add(mesh(cg, X.clawGrey));
      }
      R.attach(paw, pawGroup);
    };

    buildLeg({ upper: 'legFL_upper', lower: 'legFL_lower', paw: 'pawFL', shoulder: [0.42, 1.28, 0.84], elbow: [0.45, 0.77, 0.92], wrist: [0.45, 0.22, 0.97], pawPos: [0.45, 0, 1.0], front: true });
    buildLeg({ upper: 'legFR_upper', lower: 'legFR_lower', paw: 'pawFR', shoulder: [-0.42, 1.28, 0.72], elbow: [-0.45, 0.77, 0.70], wrist: [-0.45, 0.22, 0.78], pawPos: [-0.45, 0, 0.81], front: true });
    buildLeg({ upper: 'legHL_upper', lower: 'legHL_lower', paw: 'pawHL', shoulder: [0.46, 1.26, -0.84], elbow: [0.48, 0.73, -1.14], wrist: [0.48, 0.23, -0.86], pawPos: [0.48, 0, -0.81], front: false });
    buildLeg({ upper: 'legHR_upper', lower: 'legHR_lower', paw: 'pawHR', shoulder: [-0.46, 1.26, -0.72], elbow: [-0.48, 0.73, -1.02], wrist: [-0.48, 0.23, -0.74], pawPos: [-0.48, 0, -0.69], front: false });
  }

  // ───────────────────────── 头部 ─────────────────────────
  _buildHead() {
    const R = this.rig, M = this.M, X = this.X;
    const head = new THREE.Group();

    const skull = ellipsoid(0.285, 0.255, 0.32, M.furGold, 28, 20);
    skull.position.set(0, 1.885, 1.57);
    const brow = ellipsoid(0.225, 0.17, 0.225, M.furAmber, 24, 16);
    brow.position.set(0, 1.975, 1.70);
    head.add(skull, brow);
    for (const sx of [-1, 1]) {
      const cheek = ellipsoid(0.195, 0.16, 0.215, X.cream, 22, 14);
      cheek.position.set(sx * 0.105, 1.83, 1.69);
      const socket = ellipsoid(0.14, 0.125, 0.15, M.furGold, 20, 14);
      socket.position.set(sx * 0.16, 1.93, 1.84);
      head.add(cheek, socket);
    }

    // 吻部：金→奶白
    const bridge = loftGeometry([
      { pos: [0, 1.915, 1.76], rx: 0.185, ry: 0.15, color: '#f6b13a' },
      { pos: [0, 1.885, 1.92], rx: 0.155, ry: 0.128, color: '#ffc866' },
      { pos: [0, 1.85, 2.06], rx: 0.122, ry: 0.104, color: '#ffe0a4' },
      { pos: [0, 1.825, 2.18], rx: 0.096, ry: 0.082, color: '#ffedc9' },
      { pos: [0, 1.812, 2.27], rx: 0.066, ry: 0.055, color: '#fff2da' },
    ], 16);
    head.add(mesh(bridge, X.goldVC));
    const bridgeTop = loftGeometry([
      { pos: [0, 1.995, 1.80], rx: 0.10, ry: 0.055, color: '#f9b842' },
      { pos: [0, 1.962, 1.96], rx: 0.078, ry: 0.045, color: '#ffcf6e' },
      { pos: [0, 1.918, 2.10], rx: 0.054, ry: 0.034, color: '#ffe3a8' },
      { pos: [0, 1.884, 2.20], rx: 0.03, ry: 0.022, color: '#fff0cc' },
    ], 10);
    head.add(mesh(bridgeTop, X.goldVC));
    const nose = ellipsoid(0.072, 0.052, 0.058, M.nose, 18, 12);
    nose.position.set(0, 1.814, 2.305);
    head.add(nose);
    const noseShine = ellipsoid(0.022, 0.013, 0.011, M.eyeWhite, 10, 8);
    noseShine.position.set(-0.02, 1.842, 2.354);
    head.add(noseShine);

    for (const sx of [-1, 1]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.095, 8), M.fang);
      fang.position.set(sx * 0.08, 1.758, 2.14);
      fang.rotation.x = Math.PI - 0.08;
      head.add(fang);
    }
    const palate = ellipsoid(0.098, 0.033, 0.16, M.mouth, 14, 8);
    palate.position.set(0, 1.75, 2.10);
    head.add(palate);

    // 下颌（挂 jaw）
    const jaw = new THREE.Group();
    const jawGeo = loftGeometry([
      { pos: [0, 1.772, 1.74], rx: 0.145, ry: 0.08, color: '#ffe6b6' },
      { pos: [0, 1.736, 1.92], rx: 0.112, ry: 0.06, color: '#ffedc9' },
      { pos: [0, 1.706, 2.08], rx: 0.08, ry: 0.047, color: '#fff2da' },
      { pos: [0, 1.698, 2.21], rx: 0.052, ry: 0.034, color: '#fff2da' },
    ], 14);
    jaw.add(mesh(jawGeo, X.goldVC));
    const tongue = ellipsoid(0.058, 0.02, 0.15, new THREE.MeshStandardMaterial({ color: 0xd36a7a, roughness: 0.45 }), 12, 8);
    tongue.position.set(0, 1.738, 2.02);
    jaw.add(tongue);
    for (const sx of [-1, 1]) {
      const lf = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 7), M.fang);
      lf.position.set(sx * 0.056, 1.754, 2.11);
      jaw.add(lf);
    }
    jaw.add(tuft([0, 1.67, 1.94], [138, 0, 0], 0.19, 0.13, X.cream, 0, 0.048, 0.018));
    R.attach('jaw', jaw);

    // 眼睛：青蓝瞳（微微上挑）
    const makeEye = (sx) => {
      const g = new THREE.Group();
      g.position.set(sx * 0.243, 1.942, 1.917);
      g.rotation.set(rad(-3), sx * rad(39), 0, 'YXZ');
      const slant = new THREE.Group();
      slant.rotation.z = sx * rad(22);
      const rim = ellipsoid(0.12, 0.05, 0.022, X.eyeliner, 22, 12);
      const sclera = ellipsoid(0.102, 0.036, 0.022, M.eyeCyan, 22, 12);
      sclera.position.z = 0.016;
      const iris = ellipsoid(0.035, 0.029, 0.017, X.iris, 18, 12);
      iris.position.set(sx * 0.008, 0, 0.03);
      const pupil = ellipsoid(0.01, 0.026, 0.012, M.pupil, 14, 10);
      pupil.position.set(sx * 0.008, 0, 0.041);
      const glint = ellipsoid(0.015, 0.015, 0.01, M.eyeWhite, 10, 8);
      glint.position.set(sx * -0.016, 0.02, 0.048);
      const lid = ellipsoid(0.121, 0.027, 0.03, X.eyeliner, 18, 10);
      lid.position.set(0, 0.033, 0.006);
      lid.rotation.z = -sx * rad(6);
      const lowerLid = ellipsoid(0.102, 0.009, 0.022, X.eyeliner, 16, 8);
      lowerLid.position.set(0, -0.032, 0.004);
      slant.add(rim, sclera, iris, pupil, glint, lid, lowerLid);
      g.add(slant);
      return g;
    };
    const eyeL = makeEye(1), eyeR = makeEye(-1);
    head.add(eyeL, eyeR);

    // 赤焰额印：卷焰 + 焰滴
    const mark = new THREE.Group();
    const sw = mesh(swirlGeometry(0.058, 0.82, 0.014, 24, 1), X.markRed);
    sw.rotation.z = rad(18);
    const drop = tuft([0.0, -0.02, 0], [0, 0, -24], 0.12, 0.07, X.markRed, 0.03, 0.012, 0.004);
    drop.position.set(0.022, 0.02, 0);
    mark.add(sw, drop);
    mark.position.set(0, 2.095, 1.878);
    mark.rotation.set(rad(-46), 0, 0);
    head.add(mark);

    // 眉骨金毛
    head.add(tuft([0.17, 2.03, 1.855], [146, 14, -40], 0.18, 0.08, M.furAmber, 0.02, 0.03));
    head.add(tuft([-0.17, 2.03, 1.855], [146, -14, 40], 0.18, 0.08, M.furAmber, -0.02, 0.03));

    // 颊毛（奶白狐绒）
    for (const sx of [-1, 1]) {
      head.add(tuft([sx * 0.255, 1.855, 1.66], [-150, sx * 38, sx * 12], 0.34, 0.135, X.cream, sx * 0.05, 0.048));
      head.add(tuft([sx * 0.26, 1.76, 1.70], [-162, sx * 50, sx * 26], 0.32, 0.125, X.creamShade, sx * 0.06, 0.048));
      head.add(tuft([sx * 0.22, 1.69, 1.77], [-170, sx * 26, sx * 36], 0.24, 0.10, M.furAmber, sx * 0.04, 0.04));
    }
    R.attach('head', head);
    this.registerEyes([eyeL, eyeR]);

    // 双耳：金耳廓 + 棕尖 + 奶白内耳，挂 earL / earR
    const buildEar = (sx, boneName) => {
      const ear = new THREE.Group();
      ear.rotation.set(rad(-8), sx * rad(28), -sx * rad(18));
      const outer = mesh(extrudeShape(leafShape(0.5, 0.27, sx * 0.04, 0.76), 0.07, 0.02, 14), M.furGold);
      outer.position.set(0, -0.02, 0);
      const tip = mesh(extrudeShape(leafShape(0.2, 0.13, sx * 0.02, 0.7), 0.074, 0.02, 12), M.furBrown);
      tip.position.set(sx * 0.004, 0.3, 0);
      const inner = mesh(extrudeShape(leafShape(0.35, 0.15, sx * 0.03, 0.74), 0.028, 0.009, 12), X.cream);
      inner.position.set(0, 0.012, 0.048);
      const innerTip = mesh(extrudeShape(leafShape(0.1, 0.075, 0, 0.7), 0.02, 0.006, 10), M.furOrange);
      innerTip.position.set(sx * 0.01, 0.275, 0.05);
      const fluff = tuft([sx * -0.035, 0.0, 0.052], [4, 0, sx * 16], 0.22, 0.11, X.cream, sx * 0.03, 0.032);
      ear.add(outer, tip, inner, innerTip, fluff);
      R.attachLocal(boneName, ear);
    };
    buildEar(1, 'earL');
    buildEar(-1, 'earR');
  }

  // ───────────────────────── 蓝金卷轴 ─────────────────────────
  _makeScroll(a, b, radius, opts = {}) {
    const M = this.M, X = this.X;
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const mid = A.clone().add(B).multiplyScalar(0.5);
    const dir = B.clone().sub(A);
    const L = dir.length();
    dir.normalize();
    const half = L / 2;
    const g = new THREE.Group();
    g.position.copy(mid);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    // 釉蓝卷身
    const body = mesh(new THREE.CylinderGeometry(radius, radius, L - 0.1, 32, 1), M.ceramicBlue);
    g.add(body);
    // 金端盖
    for (const sgn of [-1, 1]) {
      const cap = mesh(new THREE.CylinderGeometry(radius * 1.13, radius * 1.13, 0.11, 28), M.gold);
      cap.position.y = sgn * (half - 0.055);
      const capEnd = mesh(new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 0.16, 28), M.goldDark);
      capEnd.position.y = sgn * (half + 0.02);
      const knob = ellipsoid(radius * 0.42, 0.05, radius * 0.42, M.goldBright, 20, 12);
      knob.rotation.x = Math.PI / 2;
      knob.position.y = sgn * (half + 0.11);
      const rim = mesh(new THREE.TorusGeometry(radius * 1.06, radius * 0.1, 10, 36), M.goldBright);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = sgn * (half - 0.13);
      g.add(cap, capEnd, knob, rim);
    }
    // 中段金箍
    for (const [y, rr] of [[half * 0.34, 0.07], [-half * 0.34, 0.07], [0, 0.035]]) {
      const ring = mesh(new THREE.TorusGeometry(radius * 1.035, radius * rr, 10, 36), y === 0 ? M.goldDark : M.goldBright);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      g.add(ring);
    }
    // 象牙白符带 + 靛蓝符纹（环绕）
    const bandY = half * 0.64;
    for (const sgn of [-1, 1]) {
      const band = mesh(new THREE.CylinderGeometry(radius * 1.012, radius * 1.012, 0.17, 32, 1, true), M.ivory);
      band.position.y = sgn * bandY;
      g.add(band);
      for (let i = 0; i < 11; i++) {
        const th = (i / 11) * TAU;
        const glyph = mesh(new THREE.BoxGeometry(radius * 0.24, 0.06, 0.012), M.lapis, false, false);
        glyph.position.set(Math.cos(th) * radius * 1.02, sgn * bandY, Math.sin(th) * radius * 1.02);
        glyph.rotation.y = -th + Math.PI / 2;
        glyph.rotation.z = (i % 3 === 0 ? 0.6 : 0);
        g.add(glyph);
      }
    }
    // 纵向金丝：两条 + 侧面卷云
    for (const th of [0.5, 3.64]) {
      const pts = [];
      for (let i = 0; i <= 6; i++) {
        const y = -half + 0.2 + (i / 6) * (L - 0.4);
        pts.push([Math.cos(th) * radius * 1.03, y, Math.sin(th) * radius * 1.03]);
      }
      g.add(mesh(curvedTube(pts, 0.017, 20, 6), M.goldBright));
    }
    // 卷云金饰牌
    const plaque = new THREE.Group();
    const sw1 = mesh(swirlGeometry(0.115, 1.25, 0.028, 30, 1), M.goldBright);
    const sw2 = mesh(swirlGeometry(0.07, 1.05, 0.02, 24, -1), M.gold);
    sw2.position.set(0.08, -0.1, 0.01);
    const gem = ellipsoid(0.05, 0.05, 0.035, M.jade, 14, 10);
    gem.position.set(-0.06, 0.08, 0.025);
    plaque.add(sw1, sw2, gem);
    plaque.position.set(0, half * 0.34 - 0.02, radius * 1.03);
    plaque.scale.setScalar(radius / 0.2);
    g.add(plaque);
    // 蓝色宝石点缀
    for (const sgn of [-1, 1]) {
      const gb = ellipsoid(radius * 0.2, radius * 0.26, 0.03, M.lapis, 14, 10);
      gb.position.set(sgn * radius * 0.5, 0, radius * 0.88);
      gb.rotation.y = sgn * 0.5;
      g.add(gb);
    }
    return g;
  }

  _buildScrolls() {
    const R = this.rig, M = this.M;
    // 主卷轴：横斜于背，左下（近腰）→ 右上（近肩）——从背后看是左上到右下的经典构图
    const main = this._makeScroll([-0.5, 1.76, 0.34], [0.5, 2.5, -0.36], 0.205, { main: true });
    R.attach('chest', main);
    this.mainScroll = main;
    // 副卷轴：从主卷轴后方探出
    const sub = this._makeScroll([-0.4, 2.02, -0.46], [-0.15, 2.82, -0.74], 0.125);
    R.attach('chest', sub);
    this.subScroll = sub;
    // 固定卷轴的靛蓝织带 + 金扣
    const strapGroup = new THREE.Group();
    for (const z of [-0.26, 0.28]) {
      const band = mesh(new THREE.TorusGeometry(0.52, 0.045, 12, 64, Math.PI + 0.12), M.lapis);
      band.position.set(0, 1.36, z);
      band.rotation.z = -0.07;
      band.scale.set(1.0, 0.9, 1);
      strapGroup.add(band);
      for (const sx of [-1, 1]) {
        const buckle = ellipsoid(0.08, 0.08, 0.055, this.M.goldBright, 14, 10);
        buckle.position.set(sx * 0.51, 1.33, z);
        strapGroup.add(buckle);
      }
    }
    R.attach('chest', strapGroup);
  }

  // ───────────────────────── 青金肩甲 / 项圈 / 肩侧青风 ─────────────────────────
  _buildArmor() {
    const R = this.rig, M = this.M, X = this.X;

    // 肩甲：金边背板 + 釉蓝叶片 + 青翠内叶 + 金卷云
    const makePlate = (sx, pos, rotDeg, scale = 1) => {
      const g = new THREE.Group();
      const back = mesh(extrudeShape(leafShape(0.66, 0.4, -sx * 0.1, 0.78), 0.055, 0.018, 16), M.goldBright);
      const plate = mesh(extrudeShape(leafShape(0.6, 0.33, -sx * 0.09, 0.78), 0.07, 0.02, 16), M.lapis);
      plate.position.z = 0.028;
      const inner = mesh(extrudeShape(leafShape(0.4, 0.17, -sx * 0.06, 0.76), 0.035, 0.012, 14), M.ceramicBlue);
      inner.position.set(0, 0.07, 0.07);
      const gem = ellipsoid(0.052, 0.062, 0.035, M.jade, 14, 10);
      gem.position.set(0, 0.09, 0.09);
      const sw = mesh(swirlGeometry(0.075, 1.2, 0.022, 26, sx), M.goldBright);
      sw.position.set(-sx * 0.015, 0.32, 0.072);
      g.add(back, plate, inner, gem, sw);
      g.position.set(pos[0], pos[1], pos[2]);
      g.rotation.set(rad(rotDeg[0]), rad(rotDeg[1]), rad(rotDeg[2]));
      g.scale.setScalar(scale);
      R.attach('chest', g);
      return g;
    };
    makePlate(1, [0.43, 1.66, 0.3], [16, 62, -30], 1.0);
    makePlate(-1, [-0.43, 1.66, 0.3], [16, -62, 30], 1.0);
    makePlate(1, [0.44, 1.56, 0.74], [32, 78, -48], 0.66);
    makePlate(-1, [-0.44, 1.56, 0.74], [32, -78, 48], 0.66);

    // 颈前金项圈（正面镜头用）
    const collar = new THREE.Group();
    const arc = mesh(new THREE.TorusGeometry(0.33, 0.042, 12, 56, Math.PI * 1.25), M.gold);
    arc.rotation.z = -Math.PI * 0.125;
    arc.scale.set(1.08, 0.92, 1);
    const gem = ellipsoid(0.065, 0.08, 0.04, M.lapis, 16, 10);
    gem.position.set(0, -0.25, 0.03);
    const gem2 = ellipsoid(0.038, 0.048, 0.028, M.jade, 12, 8);
    gem2.position.set(0, -0.255, 0.06);
    const swL = mesh(swirlGeometry(0.08, 1.1, 0.024, 26, 1), M.goldBright);
    swL.position.set(0.22, -0.18, 0.02);
    swL.rotation.z = rad(40);
    const swR = mesh(swirlGeometry(0.08, 1.1, 0.024, 26, -1), M.goldBright);
    swR.position.set(-0.22, -0.18, 0.02);
    swR.rotation.z = rad(-40);
    collar.add(arc, gem, gem2, swL, swR);
    collar.position.set(0, 1.52, 1.08);
    collar.rotation.x = rad(-12);
    R.attach('chest', collar);

    // 左肩青风绕带（立绘中肩前绿色风流）
    const windSash = new THREE.Group();
    const p1 = [[0.36, 1.72, 0.62], [0.56, 1.84, 0.5], [0.7, 1.8, 0.28], [0.66, 1.68, 0.06], [0.52, 1.62, -0.1]];
    windSash.add(mesh(curvedTube(p1, (u) => 0.085 * Math.sin(Math.PI * clamp(u, 0, 1)) ** 0.5 * (1 - u * 0.35) + 0.005, 26, 10), M.wind));
    windSash.add(mesh(curvedTube(p1.map(([x, y, z]) => [x + 0.04, y + 0.1, z + 0.02]), (u) => 0.035 * Math.sin(Math.PI * u) + 0.003, 24, 8), M.windLight, false, false));
    R.attach('chest', windSash);
  }

  // ───────────────────────── 七股彩焰巨尾（蒙皮链） ─────────────────────────
  _buildTails() {
    const R = this.rig, M = this.M, X = this.X;
    const addTail = (name, points, width, colors, opts = {}) => {
      const { aspect = 0.7, samples = 12, bones = 4, phase = 0, freq = 0.95, kick = 0.085, sway = 0.05, damping = 4.0 } = opts;
      const lock = buildSkinnedLock(R, {
        name, parent: 'hips', points, width, aspect, colors, material: M.flame, radial: 13, samples, bones,
      });
      this.registerChain(lock.bones, {
        sway: { x: sway, y: sway * 1.5, z: sway * 0.5 }, freq, phase, kick, kickY: kick * 0.65, damping,
      });
      return lock;
    };

    // 1. 中央赤焰主尾（最粗，向上后方卷起）
    const t1 = addTail('tailFire', [
      [0.0, 1.45, -1.08], [0.05, 1.66, -1.42], [0.02, 1.95, -1.72], [-0.06, 2.24, -1.86],
      [-0.08, 2.52, -1.78], [-0.02, 2.72, -1.54], [0.06, 2.8, -1.3],
    ], [0.22, 0.36, 0.44, 0.42, 0.32, 0.18, 0.03], ['#b82215', '#dd4a1d', '#f48a26', '#ffc14f', '#ffe68e', '#fff7cf'], { aspect: 0.72, samples: 13, bones: 5, phase: 0.1, freq: 0.9, kick: 0.09, sway: 0.045, damping: 3.8 });
    // 2. 金焰右上
    addTail('tailGold', [
      [-0.14, 1.45, -1.06], [-0.38, 1.66, -1.34], [-0.58, 1.92, -1.54], [-0.68, 2.20, -1.58],
      [-0.68, 2.44, -1.42], [-0.58, 2.62, -1.18],
    ], [0.2, 0.32, 0.38, 0.36, 0.27, 0.035], ['#c97916', '#efab2f', '#ffd15f', '#ffedb0', '#fffae6'], { aspect: 0.68, phase: 0.9, freq: 1.0, kick: 0.085, sway: 0.05 });
    // 3. 青焰左侧
    const t3 = addTail('tailAqua', [
      [0.14, 1.46, -1.06], [0.38, 1.68, -1.30], [0.60, 1.94, -1.46], [0.76, 2.22, -1.46],
      [0.82, 2.48, -1.28], [0.76, 2.68, -1.04],
    ], [0.2, 0.32, 0.38, 0.36, 0.27, 0.035], ['#1768b0', '#2a9bd2', '#5fcfe6', '#aef0ee', '#ecfffb'], { aspect: 0.68, phase: 1.7, freq: 0.95, kick: 0.085, sway: 0.055 });
    // 4. 粉紫云尾（远左，末端卷成云朵）
    const t4 = addTail('tailLilac', [
      [0.18, 1.48, -1.02], [0.48, 1.68, -1.18], [0.78, 1.86, -1.20], [1.00, 2.02, -1.04],
      [1.10, 2.18, -0.80], [1.06, 2.30, -0.56],
    ], [0.18, 0.30, 0.36, 0.34, 0.26, 0.10], ['#625cb4', '#9882d4', '#dda3de', '#f8d5ee', '#fff7fc'], { aspect: 0.7, phase: 2.4, freq: 0.85, kick: 0.07, sway: 0.06, damping: 3.6 });
    // 5. 翠焰中上
    addTail('tailLime', [
      [-0.02, 1.50, -1.04], [-0.06, 1.82, -1.28], [-0.02, 2.14, -1.38], [0.08, 2.42, -1.30],
      [0.16, 2.66, -1.14], [0.18, 2.84, -0.92],
    ], [0.16, 0.25, 0.29, 0.27, 0.19, 0.035], ['#379252', '#76c25a', '#bfe878', '#eefac0', '#ffffef'], { aspect: 0.64, phase: 3.1, freq: 1.05, kick: 0.08, sway: 0.055 });
    // 6. 冰紫白尾（远右，末端卷云）
    const t6 = addTail('tailFrost', [
      [-0.18, 1.48, -1.02], [-0.50, 1.64, -1.18], [-0.82, 1.78, -1.22], [-1.06, 1.94, -1.08],
      [-1.18, 2.14, -0.88], [-1.14, 2.32, -0.66],
    ], [0.18, 0.30, 0.35, 0.33, 0.25, 0.10], ['#4e6cc0', '#8ba4ea', '#d0d6fe', '#efeaff', '#ffffff'], { aspect: 0.7, phase: 3.8, freq: 0.88, kick: 0.07, sway: 0.06, damping: 3.6 });
    // 7. 低处绛红小焰
    addTail('tailCrimson', [
      [0.04, 1.42, -1.04], [0.18, 1.50, -1.38], [0.26, 1.66, -1.68], [0.22, 1.84, -1.86], [0.12, 1.98, -1.92],
    ], [0.16, 0.25, 0.27, 0.2, 0.035], ['#a01a17', '#d0341f', '#ef6a2c', '#ffae5a'], { aspect: 0.66, samples: 10, bones: 4, phase: 4.4, freq: 1.12, kick: 0.07, sway: 0.05 });

    // 云卷尾尖：淡紫/雪白绒云 + 小焰芒（贴着尾尖骨骼）
    const cloudAt = (bone, anchor, off, sx, scale) => {
      const g = new THREE.Group();
      const lobe = ellipsoid(0.21 * scale, 0.15 * scale, 0.17 * scale, X.cloudWhite, 20, 14);
      lobe.position.set(0.02 * sx, 0.02, 0.0);
      const lobe2 = ellipsoid(0.14 * scale, 0.11 * scale, 0.13 * scale, X.cloudLilac, 16, 12);
      lobe2.position.set(0.16 * sx, 0.08 * scale, 0.02);
      const curl = mesh(swirlGeometry(0.16 * scale, 1.35, 0.03 * scale, 34, -sx), X.cloudWhite);
      curl.rotation.set(rad(10), rad(sx * 24), rad(-sx * 30));
      curl.position.set(0.0, 0.04, 0.02);
      g.add(lobe, lobe2, curl);
      g.position.copy(anchor).add(new THREE.Vector3(off[0], off[1], off[2]));
      R.attach(bone, g);
    };

    // 细焰：三股小焰舌填充主尾间的空隙，让尾扇更有层次
    addTail('tailWispA', [
      [0.22, 1.44, -1.05], [0.5, 1.54, -1.32], [0.78, 1.68, -1.42], [0.96, 1.86, -1.3], [1.04, 2.02, -1.08],
    ], [0.12, 0.2, 0.22, 0.16, 0.03], ['#c53d1d', '#ef7a28', '#ffbe55', '#fff1b8'], { aspect: 0.62, samples: 10, bones: 3, phase: 5.1, freq: 1.15, kick: 0.07, sway: 0.055 });
    addTail('tailWispB', [
      [0.08, 1.52, -1.04], [0.2, 1.86, -1.2], [0.28, 2.16, -1.14], [0.3, 2.42, -0.94], [0.26, 2.58, -0.72],
    ], [0.1, 0.16, 0.18, 0.13, 0.03], ['#2a8f6c', '#5fca8a', '#b0ecaa', '#eeffe4'], { aspect: 0.6, samples: 9, bones: 3, phase: 5.7, freq: 1.08, kick: 0.07, sway: 0.05 });
    addTail('tailWispC', [
      [-0.08, 1.5, -1.04], [-0.24, 1.84, -1.16], [-0.36, 2.14, -1.08], [-0.4, 2.4, -0.9], [-0.36, 2.54, -0.7],
    ], [0.09, 0.15, 0.17, 0.12, 0.03], ['#5d46b5', '#9077da', '#c9b0f2', '#f4e9ff'], { aspect: 0.6, samples: 9, bones: 3, phase: 6.2, freq: 1.1, kick: 0.068, sway: 0.052 });
  }

  // ───────────────────────── 日珠 ─────────────────────────
  _buildSunOrb() {
    const R = this.rig, M = this.M, X = this.X;
    const orbGroup = new THREE.Group();
    orbGroup.position.set(-1.08, 1.96, 0.5); // 右肩外上方（背面视角在画面右侧，不被尾扇遮挡）
    this.sunBase = orbGroup.position.clone();

    const core = mesh(new THREE.SphereGeometry(0.15, 32, 24), X.orbCore, false, false);
    const shell = mesh(new THREE.SphereGeometry(0.225, 28, 20), X.orbShell, false, false);
    const ringA = mesh(new THREE.TorusGeometry(0.29, 0.016, 10, 56), M.goldBright, false, false);
    ringA.rotation.x = Math.PI / 2.2;
    const ringB = mesh(new THREE.TorusGeometry(0.25, 0.011, 8, 48), M.gold, false, false);
    ringB.rotation.set(Math.PI / 2, 0, 0.9);
    const glow = glowSprite(getTextures().flare, 0xffc862, 1.25, 0.72);
    const glow2 = glowSprite(getTextures().glow, 0xff9b3a, 1.65, 0.32);
    const light = new THREE.PointLight(0xffc45a, 4.4, 6, 2);
    const rings = new THREE.Group();
    rings.add(ringA, ringB);
    orbGroup.add(glow2, shell, core, rings, glow, light);
    R.attach('chest', orbGroup);
    this.sunGroup = orbGroup;
    this.sunRings = rings;
    this.sunCore = core;
    this.sunGlow = glow;
    this.sunLight = light;
    X.sunLight = light;
  }

  // ───────────────────────── 青风环（踝间风带） ─────────────────────────
  _makeWindRing(radius, tube, arcs = 2, tilt = [0, 0, 0]) {
    const g = new THREE.Group();
    g.rotation.set(rad(tilt[0]), rad(tilt[1]), rad(tilt[2]));
    const M = this.M;
    for (let k = 0; k < arcs; k++) {
      const start = (k / arcs) * TAU + 0.4;
      const span = TAU / arcs * 0.78;
      const pts = [];
      for (let i = 0; i <= 22; i++) {
        const u = i / 22;
        const a = start + span * u;
        pts.push([Math.cos(a) * radius, Math.sin(u * Math.PI * 2 + k) * radius * 0.07, Math.sin(a) * radius]);
      }
      const geo = curvedTube(pts, (u) => tube * Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.55) + 0.002, 26, 8);
      g.add(mesh(geo, k % 2 === 0 ? M.wind : M.windLight, false, false));
    }
    return g;
  }

  _buildWindRings() {
    const R = this.rig;
    const add = (bone, pos, radius, tube, tilt, speed, arcs = 2, parentRotation = [0, 0, 0]) => {
      const g = this._makeWindRing(radius, tube, arcs, [0, 0, 0]);
      g.position.set(pos[0], pos[1], pos[2]);
      g.rotation.set(rad(tilt[0]), rad(tilt[1]), rad(tilt[2]));
      R.attach(bone, g);
      this.windRings.push({ group: g, speed, phase: this.windRings.length * 1.3, baseRot: g.rotation.clone(), baseY: pos[1], bob: 0.025 });
      return g;
    };
    // 左前踝：主青风环 + 上方细环
    add('legFL_lower', [0.45, 0.42, 0.96], 0.27, 0.032, [8, 0, -10], 1.4, 2);
    add('legFL_lower', [0.45, 0.62, 0.95], 0.20, 0.018, [-10, 0, 14], -1.9, 2);
    // 右后踝：大环
    add('legHR_lower', [-0.49, 0.48, -0.98], 0.30, 0.034, [10, 0, 12], -1.3, 2);
    add('legHR_lower', [-0.49, 0.68, -0.98], 0.21, 0.018, [-8, 0, -16], 1.8, 1);
    // 右前踝细环
    add('legFR_lower', [-0.45, 0.4, 0.82], 0.23, 0.022, [6, 0, 9], 1.6, 1);
    // 尾根悬浮大环（青风绕尾）
    add('hips', [0.0, 1.72, -1.16], 0.58, 0.03, [64, 0, 18], 0.8, 2);
  }

  _buildAnchors() {
    const R = this.rig;
    this.anchors.orb = this.sunCore;
    this.anchors.head = R.bones.head;
    this.anchors.chest = R.bones.chest;
    this.anchors.body = R.bones.spine;
    const mouth = new THREE.Object3D();
    mouth.position.set(0, 1.78, 2.24);
    R.attach('head', mouth);
    this.anchors.mouth = mouth;
    const heart = new THREE.Object3D();
    heart.position.set(0, 1.45, 1.0);
    R.attach('chest', heart);
    this.anchors.heart = heart;
    const back = new THREE.Object3D();
    back.position.set(0, 2.2, -0.2);
    R.attach('chest', back);
    this.anchors.back = back;
    const top = new THREE.Object3D();
    top.position.set(0, 2.9, -0.7);
    R.attach('hips', top);
    this.anchors.top = top;
    for (const [key, bone, x, y, z] of [
      ['pawFL', 'pawFL', 0.45, 0.08, 1.16], ['pawFR', 'pawFR', -0.45, 0.08, 0.96],
      ['pawHL', 'pawHL', 0.48, 0.08, -0.74], ['pawHR', 'pawHR', -0.48, 0.08, -0.62],
    ]) {
      const a = new THREE.Object3D(); a.position.set(x, y, z); R.attach(bone, a); this.anchors[key] = a;
    }
  }

  // ───────────────────────── 动作片段 ─────────────────────────
  _buildClips() {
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
      tracks.push(posTrack('root', rootPos && rootPos.length ? rootPos : [[0, 0, 0, 0], [duration, 0, 0, 0]]));
      return { duration, tracks, loop };
    };
    this.clipDefs = {};

    // 待机
    const I = 3.4;
    this.clipDefs.idle = makeDef(I, {
      hips: [[0, 0, 0, 0], [0.85, 0.8, 0, 1.3], [1.7, 0, 0, 0], [2.55, 0.8, 0, -1.3], [I, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.85, -1.2, 0, -0.8], [1.7, -2.0, 0, 0], [2.55, -1.2, 0, 0.8], [I, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.85, -1.0, 0, -0.6], [1.7, -1.5, 0, 0], [2.55, -1.0, 0, 0.6], [I, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.85, 2.4, 3.0, 0], [1.7, -1.4, 0, 0], [2.55, 2.4, -3.0, 0], [I, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.85, -2.0, 4.5, -1.0], [1.7, 1.6, 0, 0], [2.55, -2.0, -4.5, 1.0], [I, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [1.5, -2, 0, 0], [1.9, 0, 0, 0], [I, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.9, 0, 0, 7], [1.2, 0, 0, 0], [2.7, 3, 0, -4], [2.95, 0, 0, 0], [I, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [1.1, 0, 0, -7], [1.4, 0, 0, 0], [2.9, 3, 0, 4], [3.15, 0, 0, 0], [I, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [1.7, 2.2, 0, 0], [I, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [1.7, -1.6, 0, 0], [I, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.85, 0, 0.028, 0], [1.7, 0, 0.006, 0], [2.55, 0, 0.028, 0], [I, 0, 0, 0]], true);

    // 登场
    this.clipDefs.intro = makeDef(1.6, {
      hips: [[0, 12, 0, 0], [0.55, -5, 0, 0], [0.9, -2, 0, 0], [1.6, 0, 0, 0]],
      spine: [[0, 8, 0, 0], [0.55, -6, 0, 0], [1.6, 0, 0, 0]],
      chest: [[0, 6, 0, 0], [0.55, -5, 0, 0], [1.6, 0, 0, 0]],
      neck: [[0, 22, 0, 0], [0.55, -12, 0, 0], [0.95, -3, 0, 0], [1.6, 0, 0, 0]],
      head: [[0, 14, 0, 0], [0.55, -10, 0, 0], [1.6, 0, 0, 0]],
      jaw: [[0, 6, 0, 0], [0.6, -12, 0, 0], [1.0, 0, 0, 0], [1.6, 0, 0, 0]],
      legFL_upper: [[0, 18, 0, 0], [0.55, -6, 0, 0], [1.6, 0, 0, 0]],
      legFL_lower: [[0, -26, 0, 0], [0.55, 8, 0, 0], [1.6, 0, 0, 0]],
      legFR_upper: [[0, 16, 0, 0], [0.55, -5, 0, 0], [1.6, 0, 0, 0]],
      legFR_lower: [[0, -24, 0, 0], [0.55, 7, 0, 0], [1.6, 0, 0, 0]],
      earL: [[0, 12, 0, 0], [0.6, -5, 0, 0], [1.6, 0, 0, 0]],
      earR: [[0, 12, 0, 0], [0.6, -5, 0, 0], [1.6, 0, 0, 0]],
    }, [[0, 0, -0.28, 0.05], [0.55, 0, 0.05, 0], [0.95, 0, 0.1, 0], [1.6, 0, 0, 0]]);

    // 日月无光（立起蓄日 → 前推）
    this.clipDefs.cast = makeDef(1.55, {
      hips: [[0, 0, 0, 0], [0.35, 6, 0, 0], [0.74, -10, 0, 0], [1.02, 6, 0, 0], [1.55, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.35, 5, 0, 0], [0.74, -11, 0, 0], [1.02, 9, 0, 0], [1.55, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.35, 6, 0, 0], [0.74, -13, 0, 0], [1.02, 11, 0, 0], [1.55, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.35, 14, 0, 0], [0.74, -20, 0, 0], [1.02, 20, 0, 0], [1.55, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.35, 11, 0, 0], [0.74, -15, 0, 0], [1.02, 15, 0, 0], [1.55, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.35, 4, 0, 0], [0.74, -26, 0, 0], [1.02, -34, 0, 0], [1.24, -6, 0, 0], [1.55, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.35, 4, 0, 0], [0.74, -16, 0, 0], [1.02, -8, 0, 0], [1.55, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.35, 4, 0, 0], [0.74, -16, 0, 0], [1.02, -8, 0, 0], [1.55, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.35, 8, 0, 0], [0.74, -42, 0, 0], [1.02, 4, 0, 0], [1.55, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.35, 8, 0, 0], [0.74, 44, 0, 0], [1.02, 0, 0, 0], [1.55, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.74, -32, 0, 0], [1.02, 4, 0, 0], [1.55, 0, 0, 0]],
      legFR_lower: [[0, 0, 0, 0], [0.74, 30, 0, 0], [1.02, 0, 0, 0], [1.55, 0, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.74, 14, 0, 0], [1.02, -4, 0, 0], [1.55, 0, 0, 0]],
      legHL_lower: [[0, 0, 0, 0], [0.74, -12, 0, 0], [1.02, 4, 0, 0], [1.55, 0, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.74, 10, 0, 0], [1.55, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.35, 0, -0.14, -0.16], [0.74, 0, 0.2, -0.08], [1.02, 0, 0.03, 0.38], [1.28, 0, 0.02, 0.18], [1.55, 0, 0, 0]]);

    // 无炎乱舞（旋身连斩）
    this.clipDefs.flurry = makeDef(1.85, {
      root: [[0, 0, 0, 0], [0.3, 0, 0, -22], [0.62, 0, 26, 0], [0.95, 0, -24, 0], [1.28, 0, 20, 0], [1.55, 0, -8, 0], [1.85, 0, 0, 0]],
      hips: [[0, 0, 0, 0], [0.3, -4, -12, 10], [0.62, -6, 16, -12], [0.95, -4, -16, 10], [1.28, -6, 14, -10], [1.85, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.3, -6, -16, -8], [0.62, -8, 20, 12], [0.95, -6, -20, -10], [1.28, -8, 18, 10], [1.85, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.3, -5, -12, -6], [0.62, -6, 16, 8], [0.95, -5, -16, -8], [1.28, -6, 14, 8], [1.85, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.3, 8, -16, 4], [0.62, 12, 20, -6], [0.95, 8, -20, 6], [1.28, 12, 18, -4], [1.85, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.3, 10, -18, 8], [0.62, 6, 22, -8], [0.95, 10, -22, 8], [1.28, 6, 18, -6], [1.85, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.26, -22, 0, 0], [0.5, -6, 0, 0], [0.74, -24, 0, 0], [0.98, -6, 0, 0], [1.22, -24, 0, 0], [1.5, -4, 0, 0], [1.85, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.3, -16, 0, 0], [1.28, -16, 0, 0], [1.85, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.3, -16, 0, 0], [1.28, -16, 0, 0], [1.85, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.3, -58, 0, 0], [0.62, -14, 0, 0], [0.95, -56, 0, 0], [1.28, -16, 0, 0], [1.5, -10, 0, 0], [1.85, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.3, 64, 0, 0], [0.62, 16, 0, 0], [0.95, 62, 0, 0], [1.28, 18, 0, 0], [1.5, 10, 0, 0], [1.85, 0, 0, 0]],
      pawFL: [[0, 0, 0, 0], [0.3, 28, 0, 0], [0.62, 4, 0, 0], [0.95, 28, 0, 0], [1.28, 4, 0, 0], [1.85, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.3, -34, 0, 0], [0.62, -8, 0, 0], [0.95, -30, 0, 0], [1.28, -8, 0, 0], [1.85, 0, 0, 0]],
      legFR_lower: [[0, 0, 0, 0], [0.3, 42, 0, 0], [0.62, 10, 0, 0], [0.95, 38, 0, 0], [1.28, 10, 0, 0], [1.85, 0, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.3, 20, 0, 0], [0.62, -4, 0, 0], [0.95, 18, 0, 0], [1.28, -4, 0, 0], [1.85, 0, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.3, 16, 0, 0], [0.62, -6, 0, 0], [0.95, 16, 0, 0], [1.28, -6, 0, 0], [1.85, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.3, 0.04, 0.06, 0.12], [0.62, -0.02, 0.1, 0.62], [0.95, 0.04, 0.12, 0.95], [1.28, -0.02, 0.08, 1.08], [1.55, 0, 0.03, 0.62], [1.85, 0, 0, 0]]);

    // 后羿落日（腾空蓄日 → 俯冲）
    this.clipDefs.ultimate = makeDef(2.4, {
      hips: [[0, 0, 0, 0], [0.4, 10, 0, 0], [0.76, -17, 0, 0], [1.0, -8, 0, 0], [1.16, 8, 0, 0], [1.34, 5, 0, 0], [1.78, -3, 0, 0], [2.4, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.4, 7, 0, 0], [0.76, -13, 0, 0], [1.0, -10, 0, 0], [1.16, 10, 0, 0], [1.34, 8, 0, 0], [1.78, -3, 0, 0], [2.4, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.4, 6, 0, 0], [0.76, -14, 0, 0], [1.0, -10, 0, 0], [1.16, 12, 0, 0], [1.34, 9, 0, 0], [1.78, -3, 0, 0], [2.4, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.4, 14, 0, 0], [0.76, -24, 0, 0], [1.0, -14, 0, 0], [1.16, 26, 0, 0], [1.34, 22, 0, 0], [1.78, -2, 0, 0], [2.4, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.4, 10, 0, 0], [0.76, -17, 0, 0], [1.0, -8, 0, 0], [1.16, 25, 0, 0], [1.34, 18, 0, 0], [1.78, -4, 0, 0], [2.4, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.4, 0, 0, 0], [0.76, -28, 0, 0], [1.0, -38, 0, 0], [1.14, -4, 0, 0], [1.34, 0, 0, 0], [2.4, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.4, 6, 0, 0], [0.76, -22, 0, 0], [1.0, -16, 0, 0], [1.34, 0, 0, 0], [2.4, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.4, 6, 0, 0], [0.76, -22, 0, 0], [1.0, -16, 0, 0], [1.34, 0, 0, 0], [2.4, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.4, 10, 0, 0], [0.76, -68, 0, 0], [1.0, -42, 0, 0], [1.16, 6, 0, 0], [1.44, 4, 0, 0], [1.78, 0, 0, 0], [2.4, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.4, 8, 0, 0], [0.76, 80, 0, 0], [1.0, 38, 0, 0], [1.16, -4, 0, 0], [1.44, 0, 0, 0], [2.4, 0, 0, 0]],
      pawFL: [[0, 0, 0, 0], [0.76, 26, 0, 0], [1.0, 10, 0, 0], [1.16, 0, 0, 0], [2.4, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.4, 10, 0, 0], [0.76, -62, 0, 0], [1.0, -38, 0, 0], [1.16, 6, 0, 0], [1.44, 4, 0, 0], [1.78, 0, 0, 0], [2.4, 0, 0, 0]],
      legFR_lower: [[0, 0, 0, 0], [0.76, 74, 0, 0], [1.0, 36, 0, 0], [1.16, -4, 0, 0], [2.4, 0, 0, 0]],
      pawFR: [[0, 0, 0, 0], [0.76, 22, 0, 0], [1.0, 8, 0, 0], [1.16, 0, 0, 0], [2.4, 0, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.4, -8, 0, 0], [0.76, 52, 0, 0], [1.0, 34, 0, 0], [1.16, -6, 0, 0], [1.44, 0, 0, 0], [2.4, 0, 0, 0]],
      legHL_lower: [[0, 0, 0, 0], [0.76, -68, 0, 0], [1.0, -38, 0, 0], [1.16, 6, 0, 0], [2.4, 0, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.4, -8, 0, 0], [0.76, 48, 0, 0], [1.0, 30, 0, 0], [1.16, -6, 0, 0], [1.44, 0, 0, 0], [2.4, 0, 0, 0]],
      legHR_lower: [[0, 0, 0, 0], [0.76, -62, 0, 0], [1.0, -34, 0, 0], [1.16, 6, 0, 0], [2.4, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.4, 0, -0.3, -0.38], [0.76, 0, 1.18, 0.02], [1.0, 0, 1.4, 0.7], [1.16, 0, 0.16, 1.45], [1.34, 0, 0.0, 1.42], [1.78, 0, 0.06, 0.55], [2.4, 0, 0, 0]]);

    // 逐日追风（轻灵踏步回旋）
    const G = 1.8;
    this.clipDefs.dance = makeDef(G, {
      root: [[0, 0, 0, 0], [0.45, 0, 12, 0], [0.9, 0, 0, 0], [1.35, 0, -12, 0], [G, 0, 0, 0]],
      hips: [[0, 0, 0, 0], [0.45, 0, 10, 6], [0.9, 0, 0, 0], [1.35, 0, -10, -6], [G, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.45, -4, 16, -7], [0.9, -2, 0, 0], [1.35, -4, -16, 7], [G, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.45, -2, 10, -4], [0.9, 0, 0, 0], [1.35, -2, -10, 4], [G, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.45, -8, 14, 0], [0.9, 2, 0, 0], [1.35, -8, -14, 0], [G, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.45, -4, 16, -8], [0.9, 2, 0, 0], [1.35, -4, -16, 8], [G, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.45, -10, 0, 0], [0.9, 0, 0, 0], [1.35, -10, 0, 0], [G, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.45, -58, 0, 0], [0.9, -10, 0, 0], [1.35, -44, 0, 0], [G, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.45, 66, 0, 0], [0.9, 10, 0, 0], [1.35, 52, 0, 0], [G, 0, 0, 0]],
      pawFL: [[0, 0, 0, 0], [0.45, 26, 0, 0], [0.9, 0, 0, 0], [1.35, 20, 0, 0], [G, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.45, -16, 0, 0], [0.9, -44, 0, 0], [1.35, -10, 0, 0], [G, 0, 0, 0]],
      legFR_lower: [[0, 0, 0, 0], [0.45, 12, 0, 0], [0.9, 52, 0, 0], [1.35, 8, 0, 0], [G, 0, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.45, 6, 0, 4], [0.9, 0, 0, 0], [1.35, -4, 0, -4], [G, 0, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.45, -4, 0, -4], [0.9, 0, 0, 0], [1.35, 6, 0, 4], [G, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.45, 0, 0, 8], [0.9, 0, 0, 0], [1.35, 0, 0, -4], [G, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.45, 0, 0, 4], [0.9, 0, 0, 0], [1.35, 0, 0, -8], [G, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.45, 0, 0.1, 0.05], [0.9, 0, 0.02, 0], [1.35, 0, 0.1, -0.05], [G, 0, 0, 0]]);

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

    // 倒地
    this.clipDefs.faint = makeDef(1.7, {
      root: [[0, 0, 0, 0], [0.35, 0, 0, -22], [0.78, 0, 0, -64], [1.15, 0, 0, -82], [1.7, 0, 0, -82]],
      hips: [[0, 0, 0, 0], [0.6, -6, 0, 10], [1.15, -4, 0, 8], [1.7, -4, 0, 8]],
      spine: [[0, 0, 0, 0], [0.5, 6, 0, 4], [1.15, 8, 0, 6], [1.7, 8, 0, 6]],
      chest: [[0, 0, 0, 0], [0.5, 8, 0, 4], [1.15, 10, 0, 5], [1.7, 10, 0, 5]],
      neck: [[0, 0, 0, 0], [0.5, 14, -8, 0], [1.15, 20, -12, 0], [1.7, 20, -12, 0]],
      head: [[0, 0, 0, 0], [0.5, 16, -8, 0], [1.15, 24, -12, 0], [1.7, 24, -12, 0]],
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

    // 胜利：人立而起、双爪凌空、昂首长鸣
    const V = 2.8;
    this.clipDefs.victory = makeDef(V, {
      hips: [[0, 0, 0, 0], [0.6, -18, 0, 0], [1.4, -15, 0, 0], [2.1, -18, 0, 0], [V, 0, 0, 0]],
      spine: [[0, 0, 0, 0], [0.6, -12, 0, 0], [1.4, -9, 0, 0], [2.1, -12, 0, 0], [V, 0, 0, 0]],
      chest: [[0, 0, 0, 0], [0.6, -10, 0, 0], [1.4, -7, 0, 0], [2.1, -10, 0, 0], [V, 0, 0, 0]],
      neck: [[0, 0, 0, 0], [0.6, -12, 6, 0], [1.4, -8, -6, 0], [2.1, -12, 6, 0], [V, 0, 0, 0]],
      head: [[0, 0, 0, 0], [0.6, -10, 8, 0], [1.4, -5, -8, 0], [2.1, -10, 8, 0], [V, 0, 0, 0]],
      jaw: [[0, 0, 0, 0], [0.6, -24, 0, 0], [1.15, -10, 0, 0], [1.5, -22, 0, 0], [2.1, -10, 0, 0], [V, 0, 0, 0]],
      earL: [[0, 0, 0, 0], [0.6, 0, 0, 6], [1.4, 0, 0, 0], [2.1, 0, 0, 6], [V, 0, 0, 0]],
      earR: [[0, 0, 0, 0], [0.6, 0, 0, -6], [1.4, 0, 0, 0], [2.1, 0, 0, -6], [V, 0, 0, 0]],
      legFL_upper: [[0, 0, 0, 0], [0.6, -74, 0, 0], [1.4, -60, 0, 0], [2.1, -74, 0, 0], [V, 0, 0, 0]],
      legFL_lower: [[0, 0, 0, 0], [0.6, 64, 0, 0], [1.4, 50, 0, 0], [2.1, 64, 0, 0], [V, 0, 0, 0]],
      pawFL: [[0, 0, 0, 0], [0.6, 28, 0, 0], [1.4, 18, 0, 0], [2.1, 28, 0, 0], [V, 0, 0, 0]],
      legFR_upper: [[0, 0, 0, 0], [0.6, -66, 0, 0], [1.4, -52, 0, 0], [2.1, -66, 0, 0], [V, 0, 0, 0]],
      legFR_lower: [[0, 0, 0, 0], [0.6, 56, 0, 0], [1.4, 44, 0, 0], [2.1, 56, 0, 0], [V, 0, 0, 0]],
      pawFR: [[0, 0, 0, 0], [0.6, 24, 0, 0], [1.4, 16, 0, 0], [2.1, 24, 0, 0], [V, 0, 0, 0]],
      legHL_upper: [[0, 0, 0, 0], [0.6, 26, 0, 0], [1.4, 20, 0, 0], [2.1, 26, 0, 0], [V, 0, 0, 0]],
      legHL_lower: [[0, 0, 0, 0], [0.6, -22, 0, 0], [2.1, -22, 0, 0], [V, 0, 0, 0]],
      legHR_upper: [[0, 0, 0, 0], [0.6, 22, 0, 0], [1.4, 17, 0, 0], [2.1, 22, 0, 0], [V, 0, 0, 0]],
      legHR_lower: [[0, 0, 0, 0], [0.6, -18, 0, 0], [2.1, -18, 0, 0], [V, 0, 0, 0]],
    }, [[0, 0, 0, 0], [0.6, 0, 0.22, -0.12], [1.4, 0, 0.15, -0.08], [2.1, 0, 0.22, -0.12], [V, 0, 0, 0]], true);

    this.buildClips(this.clipDefs);
  }

  _registerTickers() {
    this.registerTicker((dt, t) => {
      if (this.sunGroup) {
        this.sunGroup.position.set(
          this.sunBase.x + Math.sin(t * 0.8) * 0.04,
          this.sunBase.y + Math.sin(t * 1.7) * 0.07,
          this.sunBase.z + Math.cos(t * 0.9) * 0.04,
        );
        this.sunRings.rotation.y += dt * 0.7;
        this.sunRings.rotation.z = Math.sin(t * 0.9) * 0.2;
        this.sunGlow.material.opacity = 0.62 + Math.sin(t * 5.2) * 0.1;
        this.sunLight.intensity = 3.9 + Math.sin(t * 6.1) * 0.7 + Math.sin(t * 13.3) * 0.3;
      }
      for (const w of this.windRings) {
        w.group.rotation.y = w.baseRot.y + t * w.speed * 0.55 + w.phase;
        w.group.position.y = w.baseY + Math.sin(t * 1.6 + w.phase) * w.bob;
      }
      this.mainScroll.rotation.z = Math.sin(t * 0.6) * 0.008;
      this.mainScroll.position.y = 2.13 + Math.sin(t * 1.1 + 0.4) * 0.012;
      this.subScroll.position.y = 2.42 + Math.sin(t * 1.2 + 1.2) * 0.01;
    });
  }
}

export { Zhanwuyan as ZhanWuYan };
