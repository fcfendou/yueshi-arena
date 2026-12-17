// 绑定辅助：把一条曲线建成真正蒙皮的“灵尾 / 鬃毛 / 飘带”，沿长度分布骨骼与权重。
import * as THREE from '../../vendor/three.module.js';
import { loftGeometry, addSkinWeights, smoothPoints, lerp, clamp } from './geometry.js';

function gradientColor(stops, u) {
  if (!stops || !stops.length) return 0xffffff;
  if (stops.length === 1) return stops[0];
  const f = clamp(u, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(f));
  const t = f - i;
  const a = new THREE.Color(stops[i]);
  const b = new THREE.Color(stops[i + 1]);
  return a.lerp(b, t);
}

function interpArray(arr, u) {
  if (typeof arr === 'number') return arr;
  if (arr.length === 1) return arr[0];
  const f = clamp(u, 0, 1) * (arr.length - 1);
  const i = Math.min(arr.length - 2, Math.floor(f));
  return lerp(arr[i], arr[i + 1], f - i);
}

/**
 * 生成一条蒙皮链状部件（尾巴/鬃毛/飘带/流苏）。
 * opts: { name, parent, points, width:[base,mid,tip], aspect?, colors:[...], material, radial?, samples?, bones?, attachIndices?, sway?, freq?, phase?, kick?, kickY?, curls? }
 */
export function buildSkinnedLock(rig, opts) {
  const {
    name, parent = 'root', points, width = [0.1, 0.2, 0.05], aspect = 0.6,
    colors = [0xffffff], material, radial = 10, samples = 10, bones = 4,
    attachIndices = null, flattenTip = true, caps = true,
  } = opts;

  // 骨骼锚点
  const curvePts = points.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(...p)));
  const sampled = smoothPoints(curvePts, samples, 0.5);
  const total = sampled.length; // samples + 1
  const anchors = [];
  for (let k = 0; k < bones; k++) {
    const idx = attachIndices && attachIndices[k] != null
      ? Math.min(total - 1, Math.round(attachIndices[k] * samples))
      : Math.round((k / Math.max(1, bones - 1)) * samples);
    anchors.push(sampled[idx]);
  }
  // 创建骨骼（首骨挂在指定父骨，其余依次串联）
  const boneNames = [];
  for (let k = 0; k < bones; k++) {
    const bn = `${name}_${k + 1}`;
    if (k === 0) {
      const pw = rig.boneWorld[parent];
      const a = anchors[0];
      rig.addBone(bn, parent, a.x - pw.x, a.y - pw.y, a.z - pw.z);
    } else {
      const d = anchors[k].clone().sub(anchors[k - 1]);
      rig.addBone(bn, boneNames[k - 1], d.x, d.y, d.z);
    }
    boneNames.push(bn);
  }

  // 截面
  const sections = [];
  for (let i = 0; i < total; i++) {
    const u = i / (total - 1);
    let w = interpArray(width, u);
    if (flattenTip && u > 0.92) w *= Math.max(0.18, (1 - u) / 0.08);
    const thick = w * aspect;
    sections.push({ pos: sampled[i], rx: w * 0.5, ry: thick * 0.5, color: gradientColor(colors, u) });
  }
  const geo = loftGeometry(sections, radial, { capStart: caps, capEnd: caps });

  // 权重：沿曲线长度在相邻骨骼间线性混合
  const weightsByRing = [];
  for (let i = 0; i < total; i++) {
    const f = (i / (total - 1)) * (bones - 1);
    const b = Math.min(bones - 1, Math.floor(f));
    const t = f - b;
    if (b >= bones - 1) weightsByRing.push([{ bone: boneNames[bones - 1], w: 1 }]);
    else weightsByRing.push([{ bone: boneNames[b], w: 1 - t }, { bone: boneNames[b + 1], w: t }]);
  }
  addSkinWeights(geo, total, radial, weightsByRing, rig.boneNames);
  let mesh;
  try {
    mesh = rig.addSkinned(geo, material);
  } catch (err) {
    console.error('[rig-utils] skinned lock failed', name, err);
    throw err;
  }
  return { mesh, bones: boneNames, anchors, sampled };
}

export { gradientColor, interpArray };
