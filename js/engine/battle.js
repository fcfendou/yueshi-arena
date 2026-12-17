// 回合制战斗内核：沿用奥拉星官方口径（与官方资料及本地参考实现核对）
//   基础伤害 = ((2×等级/5+2) × 威力 × 攻击/防御)/50 + 2
//   随机浮动 217..255 / 255，暴击 ×2，本系无加成（STAB = 1）
import {
  PET_DB, BATTLE_LEVEL, officialStat, stageMultiplier, clampStage,
  critRateForStage, CRIT_MULTIPLIER, STAT_LABELS,
} from '../data.js';

export function makeRng(seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPetState(key) {
  const def = PET_DB[key];
  const b = def.baseStats;
  const stats = {
    hp: officialStat(b.hp, BATTLE_LEVEL, 31, 0, true),
    attack: officialStat(b.attack),
    defense: officialStat(b.defense),
    specialAttack: officialStat(b.specialAttack),
    specialDefense: officialStat(b.specialDefense),
    speed: officialStat(b.speed),
  };
  return {
    key, def, level: BATTLE_LEVEL, stats,
    maxHp: stats.hp, hp: stats.hp,
    stages: { attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 },
    status: { fear: 0, confuse: 0, paralyze: 0 },
    skills: def.skills.map((s) => ({ ...s, pp: s.maxPp })),
    fainted: false,
  };
}

export class Battle {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.pets = { player: createPetState('zhanwuyan'), enemy: createPetState('shenwuyue') };
    this.turn = 0;
    this.winner = null;
    this.lastOrder = [];
  }

  other(side) { return side === 'player' ? 'enemy' : 'player'; }

  effectiveSpeed(side) {
    const p = this.pets[side];
    let spd = p.stats.speed * stageMultiplier(p.stages.speed);
    if (p.status.paralyze > 0) spd *= 0.5;
    return spd;
  }

  /** 命中 / 暴击 / 浮动顺序与官方实现一致：命中 → 暴击 → 随机浮动。 */
  computeDamage(attacker, defender, skill) {
    if (!skill.alwaysHit) {
      const acc = Math.max(0, Math.min(1, skill.accuracy / 100));
      if (this.rng() >= acc) return { missed: true, damage: 0, crit: false };
    }
    const critStage = clampStage(attacker.critStage || 0) + (skill.critBoost || 0);
    const isCrit = this.rng() < critRateForStage(critStage);
    const roll = 217 + Math.floor(this.rng() * (255 - 217 + 1));
    const isPhysical = skill.category === 'physical';
    const atkStat = isPhysical ? 'attack' : 'specialAttack';
    const defStat = isPhysical ? 'defense' : 'specialDefense';
    const atk = attacker.stats[atkStat] * stageMultiplier(attacker.stages[atkStat]);
    const def = Math.max(1, defender.stats[defStat] * stageMultiplier(defender.stages[defStat]));
    const base = (((2 * attacker.level) / 5 + 2) * skill.power * (atk / def)) / 50 + 2;
    const damage = Math.max(1, Math.floor(base * (isCrit ? CRIT_MULTIPLIER : 1) * (roll / 255)));
    return { missed: false, damage, crit: isCrit, roll, isPhysical };
  }

  aliveSkillIndex(pet, wanted) {
    if (wanted != null && pet.skills[wanted] && pet.skills[wanted].pp > 0) return wanted;
    return pet.skills.findIndex((s) => s.pp > 0);
  }

  /** 敌方 AI / 自动战斗：残血或可斩杀时用吸血大招，否则先强化、再按期望伤害出招。 */
  chooseAIAction(side) {
    const me = this.pets[side];
    const foe = this.pets[this.other(side)];
    const usable = me.skills.map((s, i) => ({ s, i })).filter(({ s }) => s.pp > 0);
    if (!usable.length) return { skillIndex: 0 };
    const attacks = usable.filter(({ s }) => s.category !== 'attribute');
    const buff = usable.find(({ s }) => s.category === 'attribute');
    const hpRatio = me.hp / me.maxHp;
    const foeRatio = foe.hp / foe.maxHp;
    const finisher = attacks.find(({ s }) => s.power >= 250);
    const buffKey = buff && (buff.s.buffs.attack != null ? 'attack' : 'specialAttack');

    const enemyAggro = side === 'enemy' && finisher && finisher.s.pp > 0 && hpRatio > 0.2;
    if (finisher && (enemyAggro || hpRatio < 0.56 || foeRatio < 0.42)) return { skillIndex: finisher.i };
    if (buff && buffKey && me.stages[buffKey] < 1 && hpRatio > 0.55 && !me.status.confuse) {
      if (this.turn === 0 || hpRatio > 0.8 || this.rng() < 0.4) return { skillIndex: buff.i };
    }
    if (!attacks.length) return { skillIndex: usable[0].i };
    const scored = attacks.map(({ s, i }) => {
      const critChance = critRateForStage(clampStage(s.critBoost || 0));
      const critFactor = 1 + critChance;
      const acc = s.alwaysHit ? 1 : s.accuracy / 100;
      let score = s.power * acc * critFactor * (0.92 + this.rng() * 0.16);
      // 大招留给残局：对手血量健康时降低权重，避免开局无脑倾泻 260 威力技能
      if (s.power >= 250 && foeRatio >= 0.5) score *= 0.42;
      return { i, score };
    });
    scored.sort((a, b) => b.score - a.score);
    if (scored.length > 1 && this.rng() < 0.26) return { skillIndex: scored[1].i };
    return { skillIndex: scored[0].i };
  }

  /**
   * 结算一整回合，返回可逐个播放的事件序列。
   * action: { skillIndex }
   */
  resolveTurn(playerAction, enemyAction) {
    const events = [];
    this.turn += 1;
    const chosen = {
      player: this.aliveSkillIndex(this.pets.player, playerAction?.skillIndex),
      enemy: this.aliveSkillIndex(this.pets.enemy, enemyAction?.skillIndex),
    };
    const order = ['player', 'enemy'].map((side) => ({
      side,
      skillIndex: chosen[side],
      skill: this.pets[side].skills[chosen[side]],
    }));
    order.sort((a, b) => {
      if ((b.skill.priority || 0) !== (a.skill.priority || 0)) return (b.skill.priority || 0) - (a.skill.priority || 0);
      const sa = this.effectiveSpeed(a.side);
      const sb = this.effectiveSpeed(b.side);
      if (Math.abs(sa - sb) > 1e-6) return sb - sa;
      return this.rng() < 0.5 ? -1 : 1;
    });
    this.lastOrder = order.map((o) => o.side);
    events.push({ type: 'turnStart', turn: this.turn, order: this.lastOrder });

    for (const move of order) {
      if (this.winner) break;
      const actorSide = move.side;
      const targetSide = this.other(actorSide);
      const actor = this.pets[actorSide];
      const target = this.pets[targetSide];
      if (actor.fainted || target.fainted) continue;
      const skill = actor.skills[move.skillIndex];
      if (!skill || skill.pp <= 0) continue;

      events.push({ type: 'action', side: actorSide, targetSide, skillIndex: move.skillIndex, skill });
      skill.pp -= 1;

      if (actor.status.fear > 0) {
        actor.status.fear -= 1;
        events.push({ type: 'skip', side: actorSide, reason: 'fear', skillName: skill.name });
        continue;
      }
      if (actor.status.paralyze > 0 && this.rng() < 0.25) {
        events.push({ type: 'skip', side: actorSide, reason: 'paralyze', skillName: skill.name });
        continue;
      }
      if (actor.status.confuse > 0) {
        actor.status.confuse -= 1;
        if (this.rng() < 0.5) {
          const selfDmg = Math.max(12, Math.floor(actor.maxHp * (0.055 + this.rng() * 0.045)));
          actor.hp = Math.max(0, actor.hp - selfDmg);
          events.push({ type: 'selfHit', side: actorSide, amount: selfDmg, hpAfter: actor.hp, maxHp: actor.maxHp });
          if (actor.hp <= 0) {
            actor.fainted = true;
            events.push({ type: 'faint', side: actorSide });
            this.winner = targetSide;
            events.push({ type: 'end', winner: targetSide });
            break;
          }
          continue;
        }
        events.push({ type: 'confuseSnap', side: actorSide });
      }

      if (skill.category === 'attribute') {
        const applied = [];
        for (const [stat, delta] of Object.entries(skill.buffs || {})) {
          const before = actor.stages[stat];
          actor.stages[stat] = clampStage(before + delta);
          const actual = actor.stages[stat] - before;
          applied.push({ stat, label: STAT_LABELS[stat], delta: actual, stage: actor.stages[stat] });
        }
        events.push({ type: 'buff', side: actorSide, skill, applied });
        events.push({ type: 'actionEnd', side: actorSide });
        continue;
      }

      const result = this.computeDamage(actor, target, skill);
      if (result.missed) {
        events.push({ type: 'miss', side: actorSide, targetSide, skillName: skill.name });
        events.push({ type: 'actionEnd', side: actorSide });
        continue;
      }

      target.hp = Math.max(0, target.hp - result.damage);
      events.push({
        type: 'damage', side: actorSide, targetSide, amount: result.damage, crit: result.crit,
        hpAfter: target.hp, maxHp: target.maxHp, skillName: skill.name, category: skill.category,
      });

      if (skill.drain && result.damage > 0 && actor.hp > 0) {
        const heal = Math.min(actor.maxHp - actor.hp, Math.floor(result.damage * skill.drain));
        if (heal > 0) {
          actor.hp += heal;
          events.push({ type: 'heal', side: actorSide, amount: heal, hpAfter: actor.hp, maxHp: actor.maxHp, source: 'drain' });
        }
      }

      if (target.hp <= 0) {
        target.fainted = true;
        events.push({ type: 'faint', side: targetSide });
        this.winner = actorSide;
        events.push({ type: 'end', winner: actorSide });
        events.push({ type: 'actionEnd', side: actorSide });
        break;
      }

      if (skill.fearChance && this.rng() < skill.fearChance) {
        target.status.fear = Math.max(target.status.fear, 1);
        events.push({ type: 'status', targetSide, status: 'fear', label: '害怕', applied: true });
      }
      if (skill.confuseChance && this.rng() < skill.confuseChance) {
        target.status.confuse = Math.max(target.status.confuse, 2);
        events.push({ type: 'status', targetSide, status: 'confuse', label: '混乱', applied: true });
      }
      events.push({ type: 'actionEnd', side: actorSide });
    }
    return events;
  }
}

function foilLow(foe) {
  return foe.hp / foe.maxHp < 0.4;
}

/** 便于在界面与调试中读取的简短战斗日志。 */
export function eventToLog(ev, battle) {
  const nameOf = (side) => battle.pets[side].def.name;
  switch (ev.type) {
    case 'turnStart': return { kind: 'turn', text: `第 ${ev.turn} 回合` };
    case 'action': return { kind: 'action', text: `${nameOf(ev.side)} 使用了「${ev.skill.name}」` };
    case 'damage': return { kind: 'damage', text: `${nameOf(ev.targetSide)} 受到 ${ev.amount} 点伤害${ev.crit ? '（暴击！）' : ''}`, crit: ev.crit };
    case 'heal': return { kind: 'heal', text: `${nameOf(ev.side)} 回复了 ${ev.amount} 点体力` };
    case 'miss': return { kind: 'miss', text: `「${ev.skillName}」没有命中…` };
    case 'buff': return { kind: 'buff', text: `${nameOf(ev.side)}：${ev.applied.map((a) => `${a.label}${a.delta >= 0 ? '+' : ''}${a.delta}`).join('、') || '能力已至极限'}` };
    case 'status': return { kind: 'status', text: `${nameOf(ev.targetSide)} 陷入了${ev.label}状态` };
    case 'skip': return { kind: 'status', text: `${nameOf(ev.side)} 因${ev.reason === 'fear' ? '害怕' : '麻痹'}无法行动` };
    case 'selfHit': return { kind: 'damage', text: `${nameOf(ev.side)} 在混乱中攻击了自己（${ev.amount}）` };
    case 'confuseSnap': return { kind: 'status', text: `${nameOf(ev.side)} 从混乱中清醒过来` };
    case 'faint': return { kind: 'faint', text: `${nameOf(ev.side)} 倒下了` };
    case 'end': return { kind: 'end', text: `${nameOf(ev.winner)} 获得了胜利` };
    default: return null;
  }
}
