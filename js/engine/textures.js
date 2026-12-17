// 运行时程序化贴图：光斑、星芒、符阵、噪声、石纹、光柱渐变。
import * as THREE from '../../vendor/three.module.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let _cache = null;

export function getTextures() {
  if (_cache) return _cache;
  const T = {};
  // 柔光圆斑
  {
    const c = canvas(256, 256), x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.32)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    T.glow = tex(c);
  }
  // 星芒（横向 + 斜向细芒）
  {
    const c = canvas(512, 512), x = c.getContext('2d');
    x.translate(256, 256);
    const g0 = x.createRadialGradient(0, 0, 0, 0, 0, 250);
    g0.addColorStop(0, 'rgba(255,255,255,1)');
    g0.addColorStop(0.12, 'rgba(255,255,255,0.55)');
    g0.addColorStop(0.4, 'rgba(255,255,255,0.08)');
    g0.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g0; x.beginPath(); x.arc(0, 0, 256, 0, Math.PI * 2); x.fill();
    const ray = (angle, len, width, alpha) => {
      x.save(); x.rotate(angle);
      const g = x.createLinearGradient(-len, 0, len, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.beginPath(); x.moveTo(0, -width); x.lineTo(len, 0); x.lineTo(0, width); x.lineTo(-len, 0); x.closePath(); x.fill();
      x.restore();
    };
    ray(0, 250, 5, 0.95); ray(Math.PI / 2, 220, 4, 0.75);
    ray(Math.PI / 4, 150, 3, 0.5); ray(-Math.PI / 4, 150, 3, 0.5);
    ray(Math.PI / 7, 100, 2, 0.28); ray(-Math.PI / 7, 100, 2, 0.28);
    T.flare = tex(c);
  }
  // 粒子光点
  {
    const c = canvas(64, 64), x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    T.spark = tex(c);
  }
  // 圆环
  {
    const c = canvas(256, 256), x = c.getContext('2d');
    x.translate(128, 128);
    const g = x.createRadialGradient(0, 0, 88, 0, 0, 126);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    g.addColorStop(0.78, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 128, 0, Math.PI * 2); x.fill();
    T.ring = tex(c);
  }
  // 轨道弧光（弯月形刀光）
  {
    const c = canvas(512, 512), x = c.getContext('2d');
    x.translate(256, 256);
    const drawArc = (r, w, a0, a1, color) => {
      x.strokeStyle = color; x.lineCap = 'round';
      // 多遍叠加模拟柔边
      for (let k = 0; k < 12; k++) {
        x.globalAlpha = 0.08 + k * 0.015;
        x.lineWidth = w * (12 - k) / 6;
        x.beginPath(); x.arc(0, 0, r, a0, a1); x.stroke();
      }
      x.globalAlpha = 1;
    };
    drawArc(180, 26, -2.65, 0.55, 'rgba(255,255,255,1)');
    drawArc(138, 10, -2.4, 0.3, 'rgba(255,255,255,0.8)');
    // 拖尾渐隐
    x.globalCompositeOperation = 'destination-out';
    const g = x.createLinearGradient(-256, 0, 256, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.6, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(-256, -256, 512, 512);
    T.slash = tex(c);
  }
  // 符阵（月蚀祭坛 / 技能阵法）
  {
    const S = 1024;
    const c = canvas(S, S), x = c.getContext('2d');
    const cx = S / 2, cy = S / 2;
    const rnd = seeded(105111);
    x.clearRect(0, 0, S, S);
    x.translate(cx, cy);
    x.strokeStyle = '#ffffff'; x.fillStyle = '#ffffff';
    x.shadowColor = '#ffffff'; x.shadowBlur = 8;
    const circle = (r, w, alpha = 1) => { x.globalAlpha = alpha; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke(); };
    circle(470, 7, 0.95); circle(445, 2.5, 0.7); circle(360, 4, 0.85); circle(338, 1.8, 0.55); circle(190, 3, 0.8); circle(120, 2, 0.6);
    // 刻度
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const long = i % 6 === 0;
      x.globalAlpha = long ? 0.9 : 0.45; x.lineWidth = long ? 4 : 2;
      x.beginPath(); x.moveTo(Math.cos(a) * (long ? 438 : 450), Math.sin(a) * (long ? 438 : 450));
      x.lineTo(Math.cos(a) * 468, Math.sin(a) * 468); x.stroke();
    }
    // 大六芒/八芒阵
    x.globalAlpha = 0.75; x.lineWidth = 4;
    for (let k = 0; k < 2; k++) {
      x.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + k * Math.PI / 3 - Math.PI / 2;
        const px = Math.cos(a) * 360, py = Math.sin(a) * 360;
        if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.closePath(); x.stroke();
    }
    // 内圈星形
    x.globalAlpha = 0.6; x.lineWidth = 3;
    x.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 185 : 86;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
    // 符文字形（环形排布）
    x.shadowBlur = 5;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      x.save(); x.rotate(a + Math.PI / 2); x.translate(0, -398);
      x.globalAlpha = 0.85; x.lineWidth = 3.5; x.lineCap = 'square';
      const gw = 22, gh = 28;
      x.beginPath();
      const strokes = 3 + Math.floor(rnd() * 3);
      for (let s = 0; s < strokes; s++) {
        const t = rnd();
        if (t < 0.35) { const y = (rnd() - 0.5) * gh; x.moveTo(-gw * 0.5, y); x.lineTo(gw * 0.5, y); }
        else if (t < 0.65) { const px = (rnd() - 0.5) * gw; x.moveTo(px, -gh * 0.5); x.lineTo(px, gh * 0.5); }
        else if (t < 0.82) { x.moveTo(-gw * 0.45, -gh * 0.45); x.lineTo(0, gh * 0.35); x.lineTo(gw * 0.45, -gh * 0.45); }
        else { x.moveTo(-gw * 0.4, -gh * 0.4); x.lineTo(gw * 0.4, gh * 0.4); x.moveTo(gw * 0.4, -gh * 0.4); x.lineTo(-gw * 0.4, gh * 0.4); }
      }
      x.stroke(); x.restore();
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1; x.shadowBlur = 0;
    T.rune = tex(c);
  }
  // 分形噪声（供 shader 使用，线性空间）
  {
    const S = 256, c = canvas(S, S), x = c.getContext('2d');
    const img = x.createImageData(S, S);
    const rnd = seeded(9173);
    const grid = (n) => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g; };
    const layers = [[4, grid(4)], [8, grid(8)], [16, grid(16)], [32, grid(32)], [64, grid(64)]];
    const smp = (g, n, u, v) => {
      const x0 = Math.floor(u * n), y0 = Math.floor(v * n);
      const fx = u * n - x0, fy = v * n - y0;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const at = (xx, yy) => g[((yy % n + n) % n) * n + ((xx % n + n) % n)];
      const a = at(x0, y0), b = at(x0 + 1, y0), c2 = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      return (a * (1 - sx) + b * sx) * (1 - sy) + (c2 * (1 - sx) + d * sx) * sy;
    };
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
      let val = 0, amp = 0.5, sum = 0;
      for (const [n, g] of layers) { val += smp(g, n, xx / S, y / S) * amp; sum += amp; amp *= 0.55; }
      const k = Math.round((val / sum) * 255);
      const i = (y * S + xx) * 4; img.data[i] = k; img.data[i + 1] = k; img.data[i + 2] = k; img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
    T.noise = t;
  }
  // 石材纹理（颜色 + 粗糙度/凹凸共用一张灰度）
  {
    const S = 512, rnd = seeded(4242);
    const c = canvas(S, S), x = c.getContext('2d');
    x.fillStyle = '#6d7488'; x.fillRect(0, 0, S, S);
    // 云状斑驳
    for (let i = 0; i < 160; i++) {
      const r = 20 + rnd() * 90;
      const g = x.createRadialGradient(rnd() * S, rnd() * S, 0, rnd() * S, rnd() * S, r);
      const v = 70 + Math.floor(rnd() * 70);
      g.addColorStop(0, `rgba(${v},${v + 6},${v + 18},0.10)`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, S, S);
    }
    // 裂纹
    x.strokeStyle = 'rgba(20,24,38,0.35)'; x.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      let px = rnd() * S, py = rnd() * S, a = rnd() * Math.PI * 2;
      x.lineWidth = 0.6 + rnd() * 1.4; x.beginPath(); x.moveTo(px, py);
      const segs = 5 + Math.floor(rnd() * 8);
      for (let s = 0; s < segs; s++) { a += (rnd() - 0.5) * 1.1; const len = 12 + rnd() * 44; px += Math.cos(a) * len; py += Math.sin(a) * len; x.lineTo(px, py); }
      x.stroke();
    }
    for (let i = 0; i < 1400; i++) {
      const v = 120 + Math.floor(rnd() * 90);
      x.fillStyle = `rgba(${v},${v + 4},${v + 14},${0.05 + rnd() * 0.08})`;
      x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    T.stone = tex(c);
    T.stone.wrapS = T.stone.wrapT = THREE.RepeatWrapping;
  }
  // 柔软噪声法线（云/雾/能量）
  {
    const S = 256, c = canvas(S, S), x = c.getContext('2d');
    const img = x.createImageData(S, S);
    const rnd = seeded(888);
    const g1 = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) g1[i] = rnd();
    for (let y = 0; y < S; y++) for (let xx = 0; xx < S; xx++) {
      const i = (y * S + xx) * 4;
      const v = Math.floor(g1[y * S + xx] * 255);
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    // 模糊一遍
    const c2 = canvas(S, S), x2 = c2.getContext('2d');
    x2.filter = 'blur(3px)'; x2.drawImage(c, 0, 0);
    const t = new THREE.CanvasTexture(c2); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
    T.softNoise = t;
  }
  _cache = T;
  return T;
}

/** 给 Sprite 用的发光材质。 */
export function glowSprite(texture, color = 0xffffff, scale = 1, opacity = 1) {
  const mat = new THREE.SpriteMaterial({
    map: texture, color, blending: THREE.AdditiveBlending, depthWrite: false,
    transparent: true, opacity, toneMapped: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(scale);
  s.userData.baseOpacity = opacity;
  return s;
}
