// 官方图鉴数据（奥拉星 aola.100bt.com，图鉴 105 神武月 / 111 战无炎）
// 六维、技能名、威力、命中、PP、描述均取自官方资料；战斗公式见 engine/battle.js。

export const PET_DB = {
  shenwuyue: {
    key: 'shenwuyue',
    aolaId: 105,
    name: '神武月',
    title: '霜月妖狼',
    element: '上古',
    elementColor: '#7fdcff',
    accent: '#5ec8ff',
    glow: '#8be6ff',
    side: 'enemy',
    starRating: 9,
    description: '神武月洞察力极强，爪子异常锋利，战斗力极强。',
    baseStats: { hp: 90, attack: 120, defense: 90, specialAttack: 90, specialDefense: 90, speed: 110 },
    recommended: ['天狗食月', '空间破裂', '八荒拳', '妖之舞'],
    skills: [
      {
        id: 16004, name: '八荒拳', element: '上古', category: 'special', power: 180, accuracy: 95, pp: 10, priority: 0,
        description: '给对方单体造成伤害。',
        anim: 'strike', fx: 'bagua', maxPp: 10,
      },
      {
        id: 16005, name: '空间破裂', element: '上古', category: 'special', power: 200, accuracy: 95, pp: 5, priority: 0,
        description: '攻击对方单体，容易暴击。',
        anim: 'cast', fx: 'rift', critBoost: 1, maxPp: 5,
      },
      {
        id: 16202, name: '天狗食月', element: '上古', category: 'physical', power: 260, accuracy: 95, pp: 5, priority: 0,
        description: '攻击对方单体，20%概率令对方害怕，并将伤害值的20%转化来回复自己的体力值。',
        anim: 'ultimate', fx: 'eclipse', fearChance: 0.2, drain: 0.2, maxPp: 5,
      },
      {
        id: 16011, name: '妖之舞', element: '上古', category: 'attribute', power: 0, accuracy: 100, pp: 20, priority: 0,
        description: '提升自己攻击和速度的等级各1级。',
        anim: 'dance', fx: 'dance', buffs: { attack: 1, speed: 1 }, maxPp: 20,
      },
    ],
  },
  zhanwuyan: {
    key: 'zhanwuyan',
    aolaId: 111,
    name: '战无炎',
    title: '逐日金狐',
    element: '上古',
    elementColor: '#ffc653',
    accent: '#ffb23e',
    glow: '#ffd77a',
    side: 'player',
    starRating: 9,
    description: '战无炎是一只战斗力极强，动作迅捷的亚比。',
    baseStats: { hp: 90, attack: 90, defense: 90, specialAttack: 110, specialDefense: 90, speed: 120 },
    recommended: ['后羿落日', '日月无光', '无炎乱舞', '逐日追风'],
    skills: [
      {
        id: 16230, name: '日月无光', element: '上古', category: 'special', power: 200, accuracy: 95, pp: 10, priority: 0,
        description: '攻击对方单体，必定命中，容易暴击。',
        anim: 'cast', fx: 'sunmoon', critBoost: 1, alwaysHit: true, maxPp: 10,
      },
      {
        id: 16231, name: '无炎乱舞', element: '上古', category: 'special', power: 220, accuracy: 95, pp: 10, priority: 0,
        description: '30%概率令对方单体混乱。',
        anim: 'flurry', fx: 'flurry', confuseChance: 0.3, maxPp: 10,
      },
      {
        id: 16232, name: '后羿落日', element: '上古', category: 'special', power: 260, accuracy: 95, pp: 5, priority: 0,
        description: '攻击对方单体，35%概率令对方混乱，将伤害值的20%转化来回复自己的体力值。',
        anim: 'ultimate', fx: 'sunarrow', confuseChance: 0.35, drain: 0.2, maxPp: 5,
      },
      {
        id: 16233, name: '逐日追风', element: '上古', category: 'attribute', power: 0, accuracy: 100, pp: 20, priority: 0,
        description: '提升自己特攻和速度的等级各1级。',
        anim: 'dance', fx: 'tailwind', buffs: { specialAttack: 1, speed: 1 }, maxPp: 20,
      },
    ],
  },
};

// ── 官方能力值公式（Lv.100 / 个体 31 / 努力 0，星界共鸣使体力翻倍） ──
export const BATTLE_LEVEL = 100;
export const BATTLE_IV = 31;
export const ARENA_HP_BLESSING = 2.0; // 月蚀祭坛·星界共鸣：体力 ×2，让史诗对局更有来有回

export function officialStat(base, level = BATTLE_LEVEL, iv = BATTLE_IV, ev = 0, hp = false) {
  const raw = ((base * 2 + 1.3 * iv + Math.floor(ev / 4)) * (level / 100) + 5) * 2;
  return Math.floor(raw) * (hp ? ARENA_HP_BLESSING : 1);
}

export const STAGE_MIN = -6;
export const STAGE_MAX = 6;
const STAT_STAGE_TABLE = [2 / 8, 2 / 7, 2 / 6, 2 / 5, 2 / 4, 2 / 3, 1, 3 / 2, 4 / 2, 5 / 2, 6 / 2, 7 / 2, 8 / 2];
const CRIT_RATE_TABLE = [1 / 96, 1 / 84, 1 / 72, 1 / 60, 1 / 48, 1 / 36, 1 / 24, 1 / 8, 1 / 2, 1];
export const CRIT_MULTIPLIER = 2;

export function clampStage(stage) {
  if (Number.isNaN(stage)) return 0;
  return Math.max(STAGE_MIN, Math.min(STAGE_MAX, Math.trunc(stage)));
}

export function stageMultiplier(stage) {
  return STAT_STAGE_TABLE[clampStage(stage) - STAGE_MIN] ?? 1;
}

export function critRateForStage(stage) {
  if (stage >= 3) return 1;
  return CRIT_RATE_TABLE[Math.max(0, stage - STAGE_MIN)] ?? CRIT_RATE_TABLE[0];
}

export const STAT_LABELS = {
  hp: '体力', attack: '攻击', defense: '防御',
  specialAttack: '特攻', specialDefense: '特防', speed: '速度',
};
