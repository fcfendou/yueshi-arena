// 月蚀祭坛 · 神武月 VS 战无炎 —— 主控制器
// 纯 JS：Three.js 渲染 + 程序化模型 + 骨架动画 + HDR 后处理 + 回合制战斗 + 电影运镜 + HUD。
import * as THREE from '../vendor/three.module.js';
import { PET_DB, STAT_LABELS } from './data.js';
import { Battle, makeRng, eventToLog } from './engine/battle.js';
import { PostProcessor } from './engine/post.js';
import { Arena } from './arena.js';
import { Shenwuyue } from './models/shenwuyue.js';
import { Zhanwuyan } from './models/zhanwuyan.js';
import { FXManager } from './fx/fx.js';
import { scheduleSkillFx } from './fx/scripts.js';
import { CameraRig } from './engine/camera-rig.js';
import { AudioEngine } from './engine/audio.js';

const $ = (id) => document.getElementById(id);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const PLAYER_POS = V3(1.62, 0, 2.72);
const ENEMY_POS = V3(-1.35, 0, -2.25);
const PARAMS = new URLSearchParams(location.search);

const SKILL_GLYPHS = {
  '八荒拳': '拳', '空间破裂': '裂', '天狗食月': '月', '妖之舞': '舞',
  '日月无光': '光', '无炎乱舞': '乱', '后羿落日': '落', '逐日追风': '风',
};
const CAT_META = {
  physical: { label: '物理', accent: '#ffb65c' },
  special: { label: '特殊', accent: '#8fe0ff' },
  attribute: { label: '变化', accent: '#a5ea9f' },
};
const SKILL_SHOT = {
  bagua: (side) => (side === 'enemy' ? 'enemyStrike' : 'playerWide'),
  rift: (side) => (side === 'enemy' ? 'enemyStrike' : 'playerWide'),
  eclipse: (side) => (side === 'enemy' ? 'enemyUlt' : 'playerUlt'),
  dance: (side) => (side === 'enemy' ? 'enemyCast' : 'playerCast'),
  sunmoon: (side) => (side === 'player' ? 'playerWide' : 'enemyStrike'),
  flurry: (side) => (side === 'player' ? 'playerWide' : 'enemyStrike'),
  sunarrow: (side) => (side === 'player' ? 'playerUlt' : 'enemyUlt'),
  tailwind: (side) => (side === 'player' ? 'playerCast' : 'enemyCast'),
};

// ── 全局状态 ──
let renderer, scene, camera, post, arena, rig, fx, audio, playerPet, enemyPet;
let battle, stats, displayHp = { player: 0, enemy: 0 }, shownHp = { player: 0, enemy: 0 };
let busy = true, canAct = false, autoBattle = false, autoTimer = null, runId = 0, seq = 0;
let introDone = true, simTime = 0, lastFrame = 0, booted = false;
const models = {};
const hpTweenSeq = { player: 0, enemy: 0 };
const cards = [];
const els = {};
let bannerTimer = null;

// ── 小工具 ──
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const gameWaiters = [];
function usleep(ms, token) {
  return new Promise((res) => gameWaiters.push({ t: ms / 1000, check: () => token === runId, res }));
}
function cancelDelays() { seq++; }
function delay(ms) {
  const my = ++seq;
  return new Promise((res) => gameWaiters.push({ t: ms / 1000, check: () => my === seq, res }));
}
function tickWaiters(dt) {
  if (!gameWaiters.length) return;
  for (let i = gameWaiters.length - 1; i >= 0; i--) {
    const w = gameWaiters[i];
    w.t -= dt;
    if (w.t <= 0) {
      gameWaiters.splice(i, 1);
      w.res(w.check());
    }
  }
}
function yawTo(from, to) { return Math.atan2(to.x - from.x, to.z - from.z); }
function sideKey(side) { return side === 'player' ? 'zhanwuyan' : 'shenwuyue'; }
function sideName(side) { return PET_DB[sideKey(side)].name; }
function nativeVibrate(ms) {
  try { if (window.ArenaNative && window.ArenaNative.vibrate) window.ArenaNative.vibrate(ms); } catch (e) { /* 网页版无原生桥接 */ }
}
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// ───────────────────────── 启动 ─────────────────────────
function setLoad(pct, text) {
  const fill = $('load-fill'), t = $('load-text');
  if (fill) fill.style.width = `${pct}%`;
  if (t && text) t.textContent = text;
}
const nextPaint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

async function boot() {
  try {
    setLoad(12, '正在推开月蚀之门…');
    await nextPaint();
    initRenderer();

    setLoad(30, '正在铸造星穹古战场…');
    await nextPaint();
    arena = new Arena(scene, renderer, { playerPos: PLAYER_POS, enemyPos: ENEMY_POS });
    arena.setSize(innerWidth, innerHeight);

    setLoad(52, '正在描摹神武月 · 霜月妖狼…');
    await nextPaint();
    enemyPet = new Shenwuyue();
    enemyPet.group.position.copy(ENEMY_POS);
    enemyPet.group.rotation.y = yawTo(ENEMY_POS, PLAYER_POS);
    enemyPet.group.scale.setScalar(1.0);
    scene.add(enemyPet.group);

    setLoad(70, '正在描摹战无炎 · 逐日金狐…');
    await nextPaint();
    playerPet = new Zhanwuyan();
    playerPet.group.position.copy(PLAYER_POS);
    playerPet.group.rotation.y = yawTo(PLAYER_POS, ENEMY_POS);
    playerPet.group.scale.setScalar(0.98);
    scene.add(playerPet.group);
    models.player = playerPet; models.enemy = enemyPet;

    setLoad(84, '正在点亮日珠月华与 HDR 后处理…');
    await nextPaint();
    fx = new FXManager(scene, camera);
    rig = new CameraRig(camera, renderer.domElement);
    fx.onShake = (amt) => rig.shake(amt);
    post = new PostProcessor(renderer);
    post.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
    audio = new AudioEngine();
    cacheEls();
    buildSkillCards();
    wireUI();

    setLoad(96, '正在校准电影镜头…');
    await nextPaint();
    setupBattleState();
    playerPet.play('idle', { fade: 0, force: true });
    enemyPet.play('idle', { fade: 0, force: true });
    rig.setShot('wide', { duration: 0 });
    lastFrame = performance.now();
    requestAnimationFrame(frame);
    await sleep(260);
    $('loading').classList.add('is-done');
    setTimeout(() => { const l = $('loading'); if (l) l.style.display = 'none'; }, 700);
    $('ui').classList.remove('is-hidden');
    booted = true;
    if (PARAMS.get('skipintro') === '1') {
      introDone = false;
      finishIntro();
    } else {
      playIntro();
    }
  } catch (err) {
    console.error('[boot]', err);
    const t = $('load-text');
    const raw = err && err.message ? err.message : String(err);
    if (t) t.textContent = /webgl|context/i.test(raw) ? '当前系统 WebView 不支持 WebGL2：请在应用商店更新「Android System WebView」或 Chrome 后重开' : '初始化失败：' + raw;
  }
}

function initRenderer() {
  const canvas = $('scene');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  const resOverride = parseFloat(PARAMS.get('res') || '0');
  const isApp = PARAMS.get('app') === '1';
  const dpr = resOverride > 0 ? resOverride : Math.min(window.devicePixelRatio || 1, isApp ? 1.2 : 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = true;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 240);
  camera.position.set(0.65, 3.45, 11.4);
  camera.lookAt(0.08, 1.82, 0.35);
  window.addEventListener('resize', onResize);
}
function onResize() {
  if (!renderer) return;
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  if (post) post.setSize(w, h, renderer.getPixelRatio());
  if (arena) arena.setSize(w, h);
}

// ───────────────────────── DOM 缓存与 HUD ─────────────────────────
function cacheEls() {
  els.ui = $('ui');
  els.intro = $('intro-card');
  els.result = $('result-overlay');
  els.banner = $('skill-banner');
  els.bannerCaster = $('banner-caster');
  els.bannerName = $('banner-name');
  els.bannerKind = $('banner-kind');
  els.floatLayer = $('float-layer');
  els.log = $('battle-log');
  els.round = $('round-text');
  els.deckHint = $('deck-hint');
  els.tip = $('skill-tip');
  els.tipName = $('tip-name');
  els.tipMeta = $('tip-meta');
  els.tipDesc = $('tip-desc');
  els.skillCards = $('skill-cards');
  els.btnCamera = $('btn-camera');
  els.btnAuto = $('btn-auto');
  els.btnReset = $('btn-reset');
  els.btnSound = $('btn-sound');
  els.btnHide = $('btn-hide');
  els.btnShowHud = $('btn-show-hud');
  els.roundHint = document.querySelector('.round-hint');
  els.hp = {
    player: { fill: $('player-hp-fill'), lag: $('player-hp-lag'), num: $('player-hp-num'), tags: $('player-tags') },
    enemy: { fill: $('enemy-hp-fill'), lag: $('enemy-hp-lag'), num: $('enemy-hp-num'), tags: $('enemy-tags') },
  };
  els.hp.player.bar = els.hp.player.fill.parentElement;
  els.hp.enemy.bar = els.hp.enemy.fill.parentElement;
}

function buildSkillCards() {
  els.skillCards.innerHTML = '';
  cards.length = 0;
  PET_DB.zhanwuyan.skills.forEach((skill, i) => {
    const cat = CAT_META[skill.category] || CAT_META.special;
    const btn = document.createElement('button');
    btn.className = 'skill-card';
    btn.type = 'button';
    btn.dataset.index = String(i);
    btn.style.setProperty('--accent', cat.accent);
    const powerTxt = skill.power > 0 ? `威力 ${skill.power}` : '变化';
    btn.innerHTML = `
      <span class="keycap">${i + 1}</span>
      <div class="sc-top">
        <div class="sc-seal"><span>${SKILL_GLYPHS[skill.name] || skill.name[0]}</span></div>
        <div class="sc-title"><b>${skill.name}</b><span>上古 · ${cat.label} · ${powerTxt}</span></div>
      </div>
      <div class="sc-bottom"><span class="sc-pp">PP ${skill.pp}/${skill.maxPp}</span><span class="sc-acc">命中 ${skill.accuracy}%</span></div>`;
    btn.addEventListener('mouseenter', () => { showTip(i); audio.hover(); });
    btn.addEventListener('mouseleave', hideTip);
    btn.addEventListener('focus', () => showTip(i));
    btn.addEventListener('blur', hideTip);
    btn.addEventListener('click', () => { audio.unlock(); onSkillClick(i); });
    els.skillCards.appendChild(btn);
    cards.push({ el: btn, pp: btn.querySelector('.sc-pp'), acc: btn.querySelector('.sc-acc') });
  });
}

function showTip(i) {
  const skill = (battle ? battle.pets.player.skills : PET_DB.zhanwuyan.skills)[i];
  if (!skill) return;
  const cat = CAT_META[skill.category] || CAT_META.special;
  els.tipName.textContent = skill.name;
  els.tipMeta.textContent = `上古 · ${cat.label}${skill.power > 0 ? ' · 威力 ' + skill.power : ''} · 命中 ${skill.accuracy}% · PP ${skill.pp}/${skill.maxPp}`;
  els.tipDesc.textContent = skill.description;
  els.tip.classList.add('show');
  cards.forEach((c, k) => c.el.classList.toggle('is-hover', k === i));
}
function hideTip() {
  if (els.tip) els.tip.classList.remove('show');
  cards.forEach((c) => c.el.classList.remove('is-hover'));
}

function renderTags(side) {
  const p = battle.pets[side];
  const box = els.hp[side].tags;
  const chips = [];
  if (p.status.fear > 0) chips.push('<span class="tag status-fear">害怕</span>');
  if (p.status.confuse > 0) chips.push(`<span class="tag status-confuse">混乱${p.status.confuse > 1 ? ' ' + p.status.confuse : ''}</span>`);
  if (p.status.paralyze > 0) chips.push('<span class="tag status-paralyze">麻痹</span>');
  for (const key of ['attack', 'specialAttack', 'defense', 'specialDefense', 'speed']) {
    const st = p.stages[key];
    if (!st) continue;
    const cls = st > 0 ? (key === 'specialAttack' ? 'buff spa' : 'buff') : 'debuff';
    chips.push(`<span class="tag ${cls}">${STAT_LABELS[key]} ${st > 0 ? '+' : ''}${st}</span>`);
  }
  box.innerHTML = chips.length ? chips.join('') : '<span class="tag empty">状态平稳</span>';
}

function tweenHpNumber(side, to) {
  const my = ++hpTweenSeq[side];
  const from = shownHp[side];
  const max = battle.pets[side].maxHp;
  if (from === to) { els.hp[side].num.textContent = `${to} / ${max}`; return; }
  const start = performance.now(), dur = 460;
  const step = (now) => {
    if (my !== hpTweenSeq[side]) return;
    const u = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - u, 2.2);
    const v = Math.round(from + (to - from) * e);
    shownHp[side] = v;
    els.hp[side].num.textContent = `${v} / ${max}`;
    if (u < 1) requestAnimationFrame(step);
    else { shownHp[side] = to; els.hp[side].num.textContent = `${to} / ${max}`; }
  };
  requestAnimationFrame(step);
}

function setDisplayHp(side, hp) {
  displayHp[side] = Math.max(0, Math.min(battle.pets[side].maxHp, hp));
  const pct = (displayHp[side] / battle.pets[side].maxHp) * 100;
  els.hp[side].fill.style.width = `${pct}%`;
  els.hp[side].lag.style.width = `${pct}%`;
  els.hp[side].bar.classList.toggle('low', pct <= 30);
  tweenHpNumber(side, displayHp[side]);
  renderTags(side);
}

function refreshHud(instant = false) {
  if (!battle) return;
  for (const side of ['player', 'enemy']) {
    const max = battle.pets[side].maxHp;
    const v = displayHp[side];
    const pct = max > 0 ? (v / max) * 100 : 0;
    els.hp[side].fill.style.width = `${pct}%`;
    els.hp[side].lag.style.width = `${pct}%`;
    els.hp[side].bar.classList.toggle('low', pct <= 30);
    if (instant) {
      hpTweenSeq[side]++;
      shownHp[side] = v;
      els.hp[side].num.textContent = `${v} / ${max}`;
    }
    renderTags(side);
  }
  updateCards();
}

function updateCards() {
  if (!battle) return;
  const playerSkills = battle.pets.player.skills;
  cards.forEach((c, i) => {
    const s = playerSkills[i];
    if (!s) return;
    c.pp.textContent = `PP ${s.pp}/${s.maxPp}`;
    c.pp.classList.toggle('low', s.pp <= 1);
    const disabled = !canAct || busy || autoBattle || s.pp <= 0;
    c.el.classList.toggle('is-disabled', disabled);
    c.el.setAttribute('aria-disabled', disabled ? 'true' : 'false');
  });
}

function markCardCasting(index, on) {
  cards.forEach((c, i) => c.el.classList.toggle('is-casting', on && i === index));
}

function setRoundText(txt) { els.round.textContent = txt; }

function addLog(text, kind = '', crit = false) {
  const d = document.createElement('div');
  d.className = `log-item ${kind}${crit ? ' crit' : ''}`;
  d.textContent = text;
  els.log.appendChild(d);
  const keep = (window.matchMedia && window.matchMedia('(orientation: landscape) and (max-height: 540px)').matches) ? 3 : 6;
  while (els.log.children.length > keep) els.log.firstChild.remove();
}

function showBanner(side, skill) {
  const cat = CAT_META[skill.category] || CAT_META.special;
  els.banner.classList.remove('player', 'enemy');
  els.banner.classList.add(side);
  els.bannerCaster.textContent = sideName(side);
  els.bannerName.textContent = skill.name;
  els.bannerKind.textContent = `上古 · ${cat.label}${skill.power > 0 ? ' · 威力 ' + skill.power : ''}`;
  els.banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => els.banner.classList.remove('show'), 1650);
}

function floatPos(petModel, side, extraY = 0.8) {
  const base = side === 'player' ? PLAYER_POS : ENEMY_POS;
  const p = petModel.anchorWorld('heart', new THREE.Vector3());
  if (!p) return base.clone().add(new THREE.Vector3(0, 2.3 + extraY, 0));
  p.y += 0.85 + extraY;
  return p;
}

function floatText(worldPos, text, cls = '', opts = {}) {
  const scr = rig.project(worldPos, innerWidth, innerHeight);
  if (!scr.visible) return;
  const el = document.createElement('div');
  el.className = `float-num ${cls}${opts.crit ? ' crit' : ''}`;
  if (opts.crit) {
    const small = document.createElement('small');
    small.textContent = '会心一击';
    el.appendChild(small);
    el.appendChild(document.createTextNode(text));
  } else el.textContent = text;
  el.style.left = `${scr.x}px`;
  el.style.top = `${scr.y}px`;
  el.style.setProperty('--dx', `${opts.dx != null ? opts.dx : Math.round(Math.random() * 70 - 35)}px`);
  els.floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
  while (els.floatLayer.children.length > 14) els.floatLayer.firstChild.remove();
}

// ───────────────────────── 开场演出 ─────────────────────────
async function playIntro() {
  runId++;
  const token = runId;
  introDone = false; busy = true; canAct = false; updateCards();
  document.body.classList.add('cinema');
  els.ui.classList.add('intro-on');
  els.intro.style.removeProperty('display');
  els.intro.classList.remove('is-hidden');
  rig.setShot('wide', { duration: 0 });
  if (!(await delay(80))) return;
  rig.setShot('introA', { duration: 2.3, easing: easeOut });
  if (!(await delay(1350))) return;
  rig.setShot('introEnemy', { duration: 2.0, easing: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t) });
  fx.sigil({ pos: ENEMY_POS.clone(), color: 0x6fdcff, radius: 3.0, life: 2.2, intensity: 1.9 });
  fx.swirlRings({ pos: ENEMY_POS.clone(), color: 0x6fdcff, color2: 0xc4f2ff, radius: 1.5, height: 2.2, count: 3, duration: 1.4, life: 2.0 });
  fx.burst({ position: enemyPet.anchorWorld('heart', V3(0, 0, 0)), count: 26, colors: [0x6fdcff, 0xc4f2ff, 0xffffff], intensity: 1.8, speed: [0.6, 2.2], life: [0.6, 1.4], size: [0.1, 0.28], gravity: 0.3, drag: 1.3, radius: 1.2 });
  if (!(await delay(1550))) return;
  rig.setShot('introPlayer', { duration: 2.0, easing: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t) });
  fx.sigil({ pos: PLAYER_POS.clone(), color: 0xffc45a, radius: 3.0, life: 2.2, intensity: 1.9 });
  fx.swirlRings({ pos: PLAYER_POS.clone(), color: 0xffc45a, color2: 0x8fe8b0, radius: 1.6, height: 2.3, count: 3, duration: 1.4, life: 2.0 });
  fx.burst({ position: playerPet.anchorWorld('heart', V3(0, 0, 0)), count: 26, colors: [0xffc45a, 0xffe7a8, 0x8fe8b0], intensity: 1.8, speed: [0.6, 2.2], life: [0.6, 1.4], size: [0.1, 0.28], gravity: 0.4, drag: 1.3, radius: 1.2 });
  if (!(await delay(1550))) return;
  rig.setShot('battle', { duration: 1.9, easing: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t) });
  els.intro.classList.add('is-hidden');
  if (!(await delay(1450))) return;
  if (token !== runId) return;
  finishIntro();
}

function finishIntro() {
  if (introDone) return;
  introDone = true;
  els.intro.classList.add('is-hidden');
  els.ui.classList.remove('intro-on');
  document.body.classList.remove('cinema');
  setTimeout(() => { if (introDone) els.intro.style.setProperty('display', 'none', 'important'); }, 680);
  rig.setShot('battle', { duration: 0.8, easing: easeOut });
  audio.unlock();
  audio.startAmbient();
  refreshHud();
  startPlayerTurn(runId);
}

function skipIntro() {
  if (introDone || !booted) return;
  delay(1); // 让尚未触发的 intro 延时全部失效
  finishIntro();
}

// ───────────────────────── 战斗状态 ─────────────────────────
function setupBattleState() {
  battle = new Battle(makeRng());
  stats = { crits: 0, maxHit: 0, dealt: 0, taken: 0, turns: 0 };
  displayHp = { player: battle.pets.player.maxHp, enemy: battle.pets.enemy.maxHp };
  shownHp = { player: displayHp.player, enemy: displayHp.enemy };
  els.log.innerHTML = '';
  els.floatLayer.innerHTML = '';
  els.banner.classList.remove('show');
  els.result.classList.add('is-hidden');
  els.result.classList.remove('lose');
  hideTip();
  clearTimeout(autoTimer);
  if (playerPet) playerPet.resetToIdle();
  if (enemyPet) enemyPet.resetToIdle();
  setRoundText('第 1 回合');
  refreshHud(true);
}

function startPlayerTurn(token) {
  if (token !== runId) return;
  if (battle.winner) return;
  busy = false; canAct = true;
  setRoundText(`第 ${battle.turn + 1} 回合`);
  if (rig.mode === 'free') els.deckHint.textContent = '自由视角 · 拖拽旋转 / 滚轮缩放';
  else els.deckHint.textContent = autoBattle ? '自动战斗中…' : '为战无炎选择本回合技能';
  refreshHud();
  if (autoBattle) scheduleAuto();
}

function scheduleAuto() {
  clearTimeout(autoTimer);
  if (!autoBattle || !canAct || busy) return;
  const my = runId, myTurn = battle.turn;
  autoTimer = setTimeout(() => {
    if (my !== runId || !autoBattle || !canAct || busy || battle.turn !== myTurn) return;
    const act = battle.chooseAIAction('player');
    executeTurn(act.skillIndex, my);
  }, 680);
}

function toggleAuto(force) {
  autoBattle = force != null ? force : !autoBattle;
  els.btnAuto.classList.toggle('is-active', autoBattle);
  els.btnAuto.querySelector('span').textContent = autoBattle ? '自动战斗中' : '自动战斗';
  clearTimeout(autoTimer);
  if (!autoBattle) {
    if (canAct && !busy) els.deckHint.textContent = rig.mode === 'free' ? '自由视角 · 拖拽旋转 / 滚轮缩放' : '为战无炎选择本回合技能';
  } else {
    audio.unlock();
    if (canAct && !busy) {
      els.deckHint.textContent = '自动战斗中…';
      scheduleAuto();
    }
  }
  updateCards();
}

function onSkillClick(i, fromAuto = false) {
  if (!booted || !battle) return;
  if (autoBattle && !fromAuto) return;
  if (!canAct || busy) return;
  const skill = battle.pets.player.skills[i];
  if (!skill || skill.pp <= 0) return;
  audio.ui();
  executeTurn(i, runId);
}

async function executeTurn(playerIndex, token) {
  if (token !== runId) return;
  canAct = false; busy = true;
  clearTimeout(autoTimer);
  hideTip();
  els.deckHint.textContent = '战无炎正在行动…';
  updateCards();
  const enemyAction = battle.chooseAIAction('enemy');
  const events = battle.resolveTurn({ skillIndex: playerIndex }, enemyAction);
  stats.turns = battle.turn;
  const turnEv = events.find((e) => e.type === 'turnStart');
  if (turnEv) {
    addLog(`第 ${turnEv.turn} 回合`, 'turn');
    setRoundText(`第 ${turnEv.turn} 回合`);
  }
  const groups = [];
  let cur = null;
  for (const ev of events) {
    if (ev.type === 'turnStart') continue;
    if (ev.type === 'action') { cur = { action: ev, results: [] }; groups.push(cur); }
    else if (cur) cur.results.push(ev);
  }
  if (!(await usleep(260, token))) return;
  for (const g of groups) {
    if (token !== runId) return;
    await runActionGroup(g, token);
    if (token !== runId) return;
    await usleep(120, token);
  }
  if (token !== runId) return;
  if (battle.winner) { await playEnding(token); return; }
  startPlayerTurn(token);
}

function pickShot(skill, side) {
  const fn = SKILL_SHOT[skill.fx];
  return fn ? fn(side) : (side === 'player' ? 'playerCast' : 'enemyCast');
}

async function runActionGroup(group, token) {
  const { action, results } = group;
  const side = action.side, targetSide = action.targetSide, skill = action.skill;
  const actor = models[side], target = models[targetSide];
  const actorBase = side === 'player' ? PLAYER_POS : ENEMY_POS;
  const targetBase = targetSide === 'player' ? PLAYER_POS : ENEMY_POS;
  addLog(`${sideName(side)} 使用了「${skill.name}」`, 'action');
  showBanner(side, skill);
  updateCards();

  const skip = results.find((r) => r.type === 'skip');
  if (skip) {
    const label = skip.reason === 'fear' ? '害怕' : '麻痹';
    floatText(floatPos(actor, side), `${label} · 无法行动`, 'note red');
    addLog(`${sideName(side)} 因${label}无法行动`, 'status');
    audio.status();
    const my = runId;
    actor.play('hit', { fade: 0.08 });
    setTimeout(() => { if (my === runId && actor.currentName === 'hit') actor.play('idle', { fade: 0.25 }); }, 640);
    if (!(await usleep(780, token))) return;
    return;
  }

  const selfHit = results.some((r) => r.type === 'selfHit');
  if (selfHit) {
    await applyResults(group, actor, target, side, targetSide, token);
    if (!(await usleep(650, token))) return;
    return;
  }

  rig.setShot(pickShot(skill, side), { duration: 0.78, easing: easeOut });
  document.body.classList.add('cinema');
  arena.setSigilActive(side, 1.0);
  const animName = actor.actions[skill.anim] ? skill.anim : 'cast';
  const animPromise = actor.play(animName, { fade: 0.1 });
  if (side === 'player') markCardCasting(action.skillIndex, true);
  audio.cast(animName === 'ultimate' ? 'ultimate' : 'normal');

  const fxInfo = scheduleSkillFx(fx, skill.fx, {
    fx, actorPos: actorBase.clone(), targetPos: targetBase.clone(),
    actorPet: actor, targetPet: target, side, targetSide,
  });
  const impactAt = fxInfo ? fxInfo.impact : 0.55;
  const clipDur = actor.clips[animName] ? actor.clips[animName].duration : 1.2;
  const total = Math.max(fxInfo ? fxInfo.duration : 1.2, clipDur);

  if (!(await usleep(impactAt * 1000, token))) return;
  await applyResults(group, actor, target, side, targetSide, token);
  if (token !== runId) return;
  const remain = Math.max(0, total - impactAt) * 1000 + 100;
  if (!(await usleep(remain, token))) return;

  if (side === 'player') markCardCasting(action.skillIndex, false);
  arena.setSigilActive(side, 0.15);
  document.body.classList.remove('cinema');
  const actorFainted = results.some((r) => r.type === 'faint' && r.side === side);
  if (!actorFainted && token === runId) actor.play('idle', { fade: 0.3 });
  if (token !== runId) return;
  if (!battle.winner) rig.setShot('battle', { duration: 0.95 });
}

async function applyResults(group, actor, target, side, targetSide, token) {
  for (const ev of group.results) {
    if (token !== runId) return;
    switch (ev.type) {
      case 'damage': {
        setDisplayHp(ev.targetSide, ev.hpAfter);
        const pet = models[ev.targetSide];
        floatText(floatPos(pet, ev.targetSide), `-${ev.amount}`, ev.targetSide === 'player' ? 'player-hit' : 'enemy-hit', { crit: ev.crit });
        addLog(`${sideName(ev.targetSide)} 受到 ${ev.amount} 点伤害${ev.crit ? '（暴击）' : ''}`, 'damage', ev.crit);
        if (ev.crit) stats.crits++;
        stats.maxHit = Math.max(stats.maxHit, ev.amount);
        if (ev.side === 'player') stats.dealt += ev.amount; else stats.taken += ev.amount;
        if (ev.hpAfter > 0) {
          pet.play('hit', { fade: 0.06 });
          const my = runId;
          setTimeout(() => {
            if (my === runId && pet.currentName === 'hit') {
              const pendingEnd = battle.winner && (battle.winner === (ev.targetSide === 'player' ? 'enemy' : 'player'));
              if (!pendingEnd) pet.play('idle', { fade: 0.25 });
            }
          }, 760);
        }
        audio.hit(ev.crit);
        nativeVibrate(ev.crit ? 30 : 12);
        if (!(await usleep(ev.crit ? 150 : 95, token))) return;
        break;
      }
      case 'heal': {
        const pet = models[ev.side];
        setDisplayHp(ev.side, ev.hpAfter);
        floatText(floatPos(pet, ev.side, 0.45), `+${ev.amount}`, 'heal');
        addLog(`${sideName(ev.side)} 回复了 ${ev.amount} 点体力`, 'heal');
        audio.heal();
        if (!(await usleep(130, token))) return;
        break;
      }
      case 'miss': {
        const pet = models[ev.targetSide];
        floatText(floatPos(pet, ev.targetSide), '闪避', 'miss');
        addLog(`「${ev.skillName}」没有命中…`, 'miss');
        audio.miss();
        if (!(await usleep(220, token))) return;
        break;
      }
      case 'buff': {
        const pet = models[ev.side];
        const txt = ev.applied.length
          ? ev.applied.filter((a) => a.delta !== 0).map((a) => `${a.label} ${a.delta > 0 ? '+' : ''}${a.delta}`).join('  ') || '能力已至极限'
          : '能力已至极限';
        floatText(floatPos(pet, ev.side, 0.55), txt, 'note gold');
        addLog(`${sideName(ev.side)}：${txt}`, 'buff');
        audio.buff();
        renderTags(ev.side);
        if (!(await usleep(160, token))) return;
        break;
      }
      case 'status': {
        const pet = models[ev.targetSide];
        floatText(floatPos(pet, ev.targetSide), `${ev.label}！`, 'note red');
        addLog(`${sideName(ev.targetSide)} 陷入了${ev.label}状态`, 'status');
        audio.status();
        renderTags(ev.targetSide);
        if (!(await usleep(120, token))) return;
        break;
      }
      case 'confuseSnap': {
        floatText(floatPos(models[ev.side], ev.side, 0.4), '神志清明', 'note');
        if (!(await usleep(80, token))) return;
        break;
      }
      case 'selfHit': {
        const pet = models[ev.side];
        setDisplayHp(ev.side, ev.hpAfter);
        floatText(floatPos(pet, ev.side), `-${ev.amount}`, ev.side === 'player' ? 'player-hit' : 'enemy-hit');
        addLog(`${sideName(ev.side)} 在混乱中攻击了自己（${ev.amount}）`, 'damage');
        pet.play('hit', { fade: 0.06 });
        const my = runId;
        if (ev.hpAfter > 0) setTimeout(() => { if (my === runId && pet.currentName === 'hit') pet.play('idle', { fade: 0.25 }); }, 760);
        audio.hit(false);
        nativeVibrate(18);
        if (!(await usleep(150, token))) return;
        break;
      }
      case 'faint': {
        const pet = models[ev.side];
        addLog(`${sideName(ev.side)} 倒下了`, 'faint');
        pet.play('faint', { fade: 0.12 });
        audio.faint();
        nativeVibrate(45);
        rig.shake(0.28);
        if (!(await usleep(520, token))) return;
        break;
      }
      case 'end': {
        addLog(`${sideName(ev.winner)} 获得了胜利`, 'end');
        break;
      }
      default: break;
    }
    refreshHud();
  }
}

async function playEnding(token) {
  canAct = false; busy = true; updateCards();
  clearTimeout(autoTimer);
  const winner = battle.winner;
  const loser = winner === 'player' ? 'enemy' : 'player';
  const winModel = models[winner];
  document.body.classList.remove('cinema');
  els.deckHint.textContent = winner === 'player' ? '胜负已分' : '胜败乃兵家常事';
  rig.setShot(winner === 'player' ? 'victory' : 'defeat', { duration: 1.5 });
  arena.setSigilActive(winner, 1.0);
  arena.setSigilActive(loser, 0.04);
  if (!(await usleep(560, token))) return;
  if (token !== runId) return;
  winModel.play('victory', { fade: 0.3 });
  const base = winner === 'player' ? PLAYER_POS.clone() : ENEMY_POS.clone();
  const col = winner === 'player' ? [0xffc45a, 0xffe7a8, 0xff8a3a, 0xffffff] : [0x6fdcff, 0xc4f2ff, 0x8c7bff, 0xffffff];
  fx.petals({ pos: base.clone().add(new THREE.Vector3(0, 2.2, 0)), colors: col, count: 76, radius: 2.8, life: 2.1, speed: [1.6, 4.6], up: 2.6 });
  fx.sigil({ pos: base, color: winner === 'player' ? 0xffc45a : 0x6fdcff, radius: 3.7, life: 2.5, intensity: 2.2 });
  fx.swirlRings({ pos: base, color: col[0], color2: col[1], radius: 1.9, height: 2.9, count: 3, duration: 1.9, life: 2.2 });
  fx.sprite({ pos: base.clone().add(new THREE.Vector3(0, 2.6, 0)), color: col[0], size: 7.5, life: 1.5, tex: 'flare', intensity: 1.4, grow: 1.4 });
  fx.doFlash(0.14, winner === 'player' ? 0xffe7b0 : 0xb8ecff, 3.5);
  if (winner === 'player') audio.victory(); else audio.defeat();
  if (!(await usleep(1300, token))) return;
  if (token !== runId) return;
  showResult(winner);
}

function showResult(winner) {
  const win = winner === 'player';
  els.result.classList.remove('is-hidden');
  els.result.classList.toggle('lose', !win);
  $('result-kicker').textContent = win ? '星界共鸣 · 终章' : '星界共鸣 · 惜败';
  $('result-title').textContent = win ? '胜利' : '败北';
  $('result-winner').textContent = win ? '战无炎 · 逐日金狐' : '神武月 · 霜月妖狼';
  const pHp = battle.pets.player.hp;
  $('result-stats').innerHTML = `
    <div class="rs"><b>${battle.turn}</b><span>回合数</span></div>
    <div class="rs"><b>${pHp}</b><span>战无炎余力</span></div>
    <div class="rs"><b>${stats.crits}</b><span>会心一击</span></div>
    <div class="rs"><b>${stats.maxHit}</b><span>最高单伤</span></div>`;
}

function restart() {
  if (!booted) return;
  runId++;
  cancelDelays();
  clearTimeout(autoTimer);
  document.body.classList.remove('cinema');
  els.intro.classList.add('is-hidden');
  introDone = true;
  rig.setMode('cine');
  rig.setShot('battle', { duration: 0.85 });
  updateCameraButton();
  toggleAuto(false);
  fx.clear();
  arena.setSigilActive('player', 0.15);
  arena.setSigilActive('enemy', 0.15);
  setupBattleState();
  startPlayerTurn(runId);
}

function updateCameraButton() {
  const free = rig.mode === 'free';
  els.btnCamera.querySelector('span').textContent = free ? '自由视角' : '电影运镜';
  els.btnCamera.classList.toggle('is-active', !free);
  if (els.roundHint) els.roundHint.textContent = free ? '拖拽旋转视角 · 滚轮缩放 · C 返回电影运镜' : '1-4 选择技能 · C 视角 · 空格 自动 · H 隐藏界面';
  if (booted && canAct && !busy) els.deckHint.textContent = free ? '自由视角 · 拖拽旋转 / 滚轮缩放' : (autoBattle ? '自动战斗中…' : '为战无炎选择本回合技能');
}

function toggleCamera() {
  if (!rig) return;
  rig.setMode(rig.mode === 'cine' ? 'free' : 'cine');
  updateCameraButton();
  audio.ui();
}

function toggleHud(force) {
  const hidden = force != null ? force : !els.ui.classList.contains('hud-hidden');
  els.ui.classList.toggle('hud-hidden', hidden);
  els.btnShowHud.classList.toggle('is-hidden', !hidden);
}

function toggleSound() {
  audio.unlock();
  audio.setMuted(!audio.muted);
  els.btnSound.classList.toggle('muted', audio.muted);
  els.btnSound.textContent = audio.muted ? '✕' : '♪';
}

// ── 事件绑定 ──
function wireUI() {
  els.btnCamera.classList.add('is-active');
  els.btnCamera.addEventListener('click', toggleCamera);
  els.btnAuto.addEventListener('click', () => { audio.unlock(); toggleAuto(); });
  els.btnReset.addEventListener('click', () => { audio.ui(); restart(); });
  els.btnSound.addEventListener('click', toggleSound);
  els.btnHide.addEventListener('click', () => toggleHud(true));
  els.btnShowHud.addEventListener('click', () => toggleHud(false));
  $('btn-skip-intro').addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); skipIntro(); });
  els.intro.addEventListener('click', () => { audio.unlock(); skipIntro(); });
  $('btn-again').addEventListener('click', () => { audio.ui(); restart(); });
  $('btn-watch').addEventListener('click', () => {
    audio.ui();
    els.result.classList.add('is-hidden');
    rig.setMode('free');
    updateCameraButton();
    els.deckHint.textContent = '自由观赏中 · 点击「再战」重新开始';
    busy = false; canAct = false; updateCards();
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
      const i = Number(e.key) - 1;
      if (introDone) { audio.unlock(); onSkillClick(i); }
    } else if (e.code === 'Space') {
      e.preventDefault(); audio.unlock();
      if (introDone) toggleAuto();
    } else if (e.key === 'c' || e.key === 'C') {
      if (introDone) toggleCamera();
    } else if (e.key === 'r' || e.key === 'R') {
      if (introDone) restart();
    } else if (e.key === 'h' || e.key === 'H') {
      if (introDone) toggleHud();
    } else if (e.key === 'm' || e.key === 'M') {
      toggleSound();
    } else if (e.key === 'Escape') {
      if (!introDone) skipIntro();
    }
  });
  window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
}

// ───────────────────────── 主循环 ─────────────────────────
function frame(now) {
  requestAnimationFrame(frame);
  if (!booted) { lastFrame = now; return; }
  let dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (!(dt > 0)) dt = 1 / 60;
  dt = Math.min(dt, window.__dbgMaxDt != null ? window.__dbgMaxDt : 0.1);
  simTime += dt;

  tickWaiters(dt);
  playerPet.update(dt, simTime);
  enemyPet.update(dt, simTime);
  arena.update(dt, simTime);
  fx.update(dt, simTime);
  rig.update(dt, simTime);

  // 后处理参数：技能压暗 / 闪白 / 震屏色差
  const u = post.uniforms;
  const dim = fx.getDim();
  u.uExposure.value = (window.__dbgExposure != null ? window.__dbgExposure : 0.96) * (1 - dim * 0.55);
  u.uDesaturate.value = dim * 0.6;
  u.uFlash.value = Math.min(1.15, fx.flash);
  u.uFlashColor.value.copy(fx.flashColor);
  u.uAberration.value = Math.min(0.85, fx.flash * 0.42 + rig.shakeAmt * 0.5);
  u.uBloom.value = window.__dbgBloom != null ? window.__dbgBloom : 0.48;

  arena.renderReflection(renderer, camera);
  post.render(scene, camera, simTime);
}

window.__arena = { get state() { return { battle, stats, busy, canAct, autoBattle, introDone, rig, fx, arena, post, playerPet, enemyPet, renderer, camera }; } };

boot();
