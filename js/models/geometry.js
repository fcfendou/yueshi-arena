// 程序化建模几何工具：变截面放样、渐变彩带、叶片、月牙、云卷...
// 所有模型均由这些几何函数在运行时用纯 JS 生成，不加载外部模型文件。
import * as THREE from '../../vendor/three.module.js';

export const TAU = Math.PI * 2;
export const rad = (d) => (d * Math.PI) / 180;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function v3(x, y, z) { return new THREE.Vector3(x, y, z); }

/** 把 [x,y,z] 或 Vector3 统一成 Vector3。 */
function toVec(p) { return p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]); }

/**
 * 变截面放样（loft）：沿一串截面中心生成椭圆截面管，可带逐截面顶点色。
 * sections: [{ pos:[x,y,z], rx, ry, color? , ... }]
 */
export function loftGeometry(sections, radial = 16, opts = {}) {
  const { capStart = true, capEnd = true, upRef = new THREE.Vector3(0, 1, 0), useColor = sections.some((s) => s.color != null) } = opts;
  const n = sections.length;
  if (n < 2) throw new Error('loft needs >= 2 sections');
  const pts = sections.map((s) => toVec(s.pos));
  const ringCount = radial + 1;

  const rights = [];
  const ups = [];
  let prevRight = null;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const t = b.clone().sub(a).normalize();
    let right;
    if (!prevRight) {
      right = new THREE.Vector3().crossVectors(upRef, t);
      if (right.lengthSq() < 1e-5) right.crossVectors(new THREE.Vector3(1, 0, 0), t);
    } else {
      right = prevRight.clone().sub(t.clone().multiplyScalar(prevRight.dot(t)));
      if (right.lengthSq() < 1e-5) right.crossVectors(upRef, t);
    }
    right.normalize();
    const up = new THREE.Vector3().crossVectors(t, right).normalize();
    rights.push(right);
    ups.push(up);
    prevRight = right;
  }

  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const tmpColor = new THREE.Color();

  for (let i = 0; i < n; i++) {
    const s = sections[i];
    const rx = s.rx ?? s.r ?? 0.1;
    const ry = s.ry ?? s.r ?? 0.1;
    if (s.color != null) tmpColor.set(s.color);
    else tmpColor.set(0xffffff);
    for (let j = 0; j < ringCount; j++) {
      const a = (j / radial) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const p = pts[i].clone().addScaledVector(rights[i], ca * rx).addScaledVector(ups[i], sa * ry);
      // 可选表面起伏：橘皮/毛流微扰
      if (s.wobble) {
        const w = 1 + Math.sin(a * 3 + i * 1.7) * s.wobble;
        p.lerp(pts[i], 1 - w);
      }
      positions.push(p.x, p.y, p.z);
      if (useColor) colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      uvs.push(j / radial, i / Math.max(1, n - 1));
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * ringCount + j;
      const b = a + 1;
      const c = a + ringCount;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  if (capStart) {
    const ci = positions.length / 3;
    positions.push(pts[0].x, pts[0].y, pts[0].z);
    if (useColor) { const c = sections[0].color != null ? new THREE.Color(sections[0].color) : new THREE.Color(0xffffff); colors.push(c.r, c.g, c.b); }
    uvs.push(0.5, 0);
    for (let j = 0; j < radial; j++) indices.push(ci, j + 1, j);
  }
  if (capEnd) {
    const ci = positions.length / 3;
    const p = pts[n - 1];
    positions.push(p.x, p.y, p.z);
    if (useColor) { const c = sections[n - 1].color != null ? new THREE.Color(sections[n - 1].color) : new THREE.Color(0xffffff); colors.push(c.r, c.g, c.b); }
    uvs.push(0.5, 1);
    const base = (n - 1) * ringCount;
    for (let j = 0; j < radial; j++) indices.push(ci, base + j, base + j + 1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (useColor) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** 为放样几何写入蒙皮权重。weightsBySection[i] = [{ bone:'hips', w:1 }, ...] */
export function addSkinWeights(geometry, ringCount, radial, weightsBySection, boneNames) {
  const ringVerts = radial + 1;
  const totalRings = ringCount;
  const pos = geometry.getAttribute('position');
  const count = pos.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  const capStartVerts = count - totalRings * ringVerts;
  for (let vi = 0; vi < count; vi++) {
    let ring;
    if (vi < totalRings * ringVerts) ring = Math.floor(vi / ringVerts);
    else if (totalRings > 1 && vi === totalRings * ringVerts) ring = 0;
    else if (vi === totalRings * ringVerts + 1) ring = totalRings - 1;
    else ring = totalRings - 1;
    const ws = (weightsBySection[ring] || weightsBySection[Math.min(ring, weightsBySection.length - 1)] || []).slice(0, 4);
    let sum = ws.reduce((a, w) => a + w.w, 0) || 1;
    for (let k = 0; k < 4; k++) {
      const w = ws[k];
      skinIndices[vi * 4 + k] = w ? Math.max(0, boneNames.indexOf(w.bone)) : 0;
      skinWeights[vi * 4 + k] = w ? w.w / sum : 0;
    }
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return geometry;
}

/** 把一串点加密成平滑曲线点列。 */
export function smoothPoints(points, samples = 24, tension = 0.5, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map(toVec), closed, 'catmullrom', tension);
  return curve.getPoints(samples);
}

/** 沿曲线生成彩带放样截面。widthFn(u), thickFn(u), colorFn(u) */
export function ribbonSections(points, count, { widthFn, thickFn, colorFn, liftFn }) {
  const curve = new THREE.CatmullRomCurve3(points.map(toVec), false, 'catmullrom', 0.5);
  const secs = [];
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const p = curve.getPointAt(u);
    if (liftFn) p.add(toVec(liftFn(u)));
    const w = typeof widthFn === 'function' ? widthFn(u) : widthFn;
    const t = typeof thickFn === 'function' ? thickFn(u) : thickFn;
    secs.push({ pos: p, rx: w * 0.5, ry: t * 0.5, color: colorFn ? colorFn(u) : undefined });
  }
  return secs;
}

/** 变半径弯管（金饰卷云、风环等），用放样实现。 */
export function curvedTube(points, radiusFn, samples = 28, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(toVec), false, 'catmullrom', 0.5);
  const secs = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const r = typeof radiusFn === 'function' ? radiusFn(u) : radiusFn;
    secs.push({ pos: curve.getPointAt(u), rx: r, ry: r });
  }
  return loftGeometry(secs, radial, { capStart: true, capEnd: true });
}

/** 2D 轮廓 → 倒角挤出。轮廓坐标在 XY 平面，挤出厚度居中于 Z。 */
export function extrudeShape(shape, depth = 0.06, bevel = 0.015, curveSegments = 18) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 2, curveSegments, steps: 1,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

/** 尖叶/耳朵/毛簇轮廓：底在原点，沿 +Y 到 len，bend 让尖端侧弯。 */
export function leafShape(len, width, bend = 0, sharp = 0.72) {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.42, 0);
  s.bezierCurveTo(-width * 0.95, len * 0.16, -width * 0.62, len * sharp, bend, len);
  s.bezierCurveTo(width * 0.62, len * sharp, width * 0.95, len * 0.16, width * 0.42, 0);
  s.quadraticCurveTo(0, -len * 0.08, -width * 0.42, 0);
  return s;
}

/** 火焰/流云锁片轮廓：S 形焰舌。 */
export function flameShape(len, width, bend = 0.25, curl = 0.5) {
  const b = bend * len;
  const s = new THREE.Shape();
  s.moveTo(-width * 0.46, 0);
  s.bezierCurveTo(-width * 0.95, len * 0.24, -width * 0.52 + b * 0.3, len * 0.58, b, len * 0.72);
  s.bezierCurveTo(b + width * 0.5, len * 0.82, b + width * 0.55 * curl, len * 0.92, b + width * 0.85 * curl, len);
  s.bezierCurveTo(b + width * 0.25, len * 0.84, width * 0.75, len * 0.62, width * 0.5 + b * 0.15, len * 0.34);
  s.bezierCurveTo(width * 0.42, len * 0.2, width * 0.34, len * 0.08, width * 0.42, 0);
  s.quadraticCurveTo(0.08 * width, -len * 0.07, -width * 0.46, 0);
  return s;
}

/** 月牙轮廓（用于神武月额印、金饰、月轮）。 */
export function crescentShape(rOuter, rInner, offset = 0, a0 = Math.PI * 0.15, a1 = Math.PI * 1.85) {
  const s = new THREE.Shape();
  const cOutX = 0;
  const cInX = offset;
  // 外弧
  s.absarc(cOutX, 0, rOuter, a0, a1, false);
  // 内弧反切
  const innerR = rInner;
  const aEnd = a1;
  // 找到内圆与外圆在 a1 附近的交点角度，以平滑收尖
  s.absarc(cInX, 0, innerR, aEnd, a0, true);
  return s;
}

/** 更可靠的月牙：由外圆与偏心内圆解析求交生成。 */
export function moonCrescentShape(r, k = 0.78, dx = 0.34) {
  // 外圆 x^2+y^2=r^2，内圆 (x-dx*r)^2+y^2=(k*r)^2
  const d = dx * r;
  const ri = k * r;
  const x = (d * d + r * r - ri * ri) / (2 * d);
  const y = Math.sqrt(Math.max(0, r * r - x * x));
  const aOut = Math.atan2(y, x);
  const aIn = Math.atan2(y, x - d);
  const s = new THREE.Shape();
  s.absarc(0, 0, r, aOut, TAU - aOut, false);
  s.absarc(d, 0, ri, -aIn, aIn + 0, true); // 内弧从上交点回到下交点
  // 修正：内圆从 +aIn 到 -aIn 顺时针
  return s;
}

export function discShape(r) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, TAU, false);
  return s;
}

export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** 常用球体（可非均匀缩放）。 */
export function ellipsoid(rx, ry, rz, material, ws = 24, hs = 16) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, ws, hs), material);
  m.scale.set(rx, ry, rz);
  return m;
}

export function place(obj, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  obj.position.set(pos[0], pos[1], pos[2]);
  obj.rotation.set(rot[0], rot[1], rot[2]);
  if (typeof scale === 'number') obj.scale.setScalar(scale);
  else obj.scale.set(scale[0], scale[1], scale[2]);
  return obj;
}

/** 在两个点之间放一段圆管/圆柱。 */
export function cylinderBetween(a, b, r1, r2, material, radial = 12) {
  const va = toVec(a), vb = toVec(b);
  const len = va.distanceTo(vb);
  const g = new THREE.CylinderGeometry(r2, r1, len, radial, 1, false);
  const m = new THREE.Mesh(g, material);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}

/** 圆环/弧环（金饰、风环）。 */
export function arcTorus(radius, tube, arc = TAU, material, radial = 10, tubular = 48) {
  return new THREE.Mesh(new THREE.TorusGeometry(radius, tube, radial, tubular, arc), material);
}

/** 黄金卷云纹：对数螺线管。 */
export function swirlGeometry(radius, turns = 1.4, tube = 0.025, samples = 36, dir = 1) {
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const a = u * TAU * turns * dir;
    const r = radius * (0.12 + 0.88 * u);
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  return curvedTube(pts, (u) => tube * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08))), samples, 7);
}

/**
 * 弧形壳面（鞍垫/披甲）：沿 Z 轴排列的截面，只生成角度 a0..a1 的上半部分。
 * sections: [{ pos:[x,y,z], rx, ry }]，角度从 +X 起、向 +Y 方向增加。
 */
export function arcShellGeometry(sections, a0 = -0.35, a1 = Math.PI + 0.35, steps = 18) {
  const n = sections.length;
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i < n; i++) {
    const s = sections[i];
    const p = s.pos;
    for (let j = 0; j <= steps; j++) {
      const a = a0 + (a1 - a0) * (j / steps);
      positions.push(p[0] + Math.cos(a) * s.rx, p[1] + Math.sin(a) * s.ry, p[2]);
      uvs.push(j / steps, i / Math.max(1, n - 1));
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < steps; j++) {
      const a = i * (steps + 1) + j;
      const b = a + 1;
      const c = a + steps + 1;
      const d = c + 1;
      // 外法线朝外：与 loft 侧壁一致的绕序
      indices.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** 合并一组同材质 Mesh 的几何（简单追加，不依赖 examples 工具）。 */
export function mergeSimple(geos) {
  const positions = [], normals = [], uvs = [], colors = [];
  let hasColor = false;
  for (const g of geos) {
    const gg = g.index ? g.toNonIndexed() : g;
    positions.push(...gg.getAttribute('position').array);
    if (gg.getAttribute('normal')) normals.push(...gg.getAttribute('normal').array);
    if (gg.getAttribute('uv')) uvs.push(...gg.getAttribute('uv').array);
    if (gg.getAttribute('color')) { hasColor = true; colors.push(...gg.getAttribute('color').array); }
    else { const n = gg.getAttribute('position').count; for (let i = 0; i < n; i++) colors.push(1, 1, 1); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (normals.length) out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (uvs.length) out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (hasColor) out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (!normals.length) out.computeVertexNormals();
  return out;
}
