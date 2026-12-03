import { shuffle, pickRandom, WEREWOLF_BOARDS } from './catalog.js';

export const WEREWOLF_ROLE_META = {
  wolf: {
    name: '狼人',
    team: 'wolf',
    icon: '🐺',
    desc: '每晚与狼队友商议袭击一名玩家；白天伪装成好人隐藏身份！',
  },
  wolfking: {
    name: '狼王',
    team: 'wolf',
    icon: '👑🐺',
    desc: '狼人阵营领袖：夜间同狼人刀人；若白天被公投放逐（或被猎人枪杀），可开枪带走一名玩家！（被毒死不能发动）',
  },
  seer: {
    name: '预言家',
    team: 'good',
    icon: '🔮',
    desc: '每晚可查验一名存活玩家的阵营（好人/狼人），引领好人找狼！',
  },
  witch: {
    name: '女巫',
    team: 'good',
    icon: '🧪',
    desc: '拥有一瓶解药（可救被狼袭击者）和一瓶毒药（可毒杀任意一人），每晚最多用一瓶。注意：同守同救会奶穿！',
  },
  hunter: {
    name: '猎人',
    team: 'good',
    icon: '🔫',
    desc: '若被狼人袭击或白天公投出局（被女巫毒死除外），可开枪带走一名玩家！',
  },
  guard: {
    name: '守卫',
    team: 'good',
    icon: '🛡️',
    desc: '每晚可守护一名存活玩家抵挡狼刀（不能连续两晚守同一人）。若与女巫解药同时救同一人将触发「同守同救＝奶穿」！',
  },
  idiot: {
    name: '白痴',
    team: 'good',
    icon: '🃏',
    desc: '白天被公投放逐时，自动翻牌亮明「白痴」身份免于出局继续发言，但此后失去白天投票权。',
  },
  villager: {
    name: '村民',
    team: 'good',
    icon: '🌾',
    desc: '没有特殊技能，但你的发言推理和白天投票是村庄胜利的基石！',
  },
};

export function isWolfRole(role) {
  return role === 'wolf' || role === 'wolfking';
}

export function getWerewolfBoardRoles(boardId, rawCount) {
  const n = Math.min(12, Math.max(6, Number(rawCount) || 7));
  const board = WEREWOLF_BOARDS[boardId] ? boardId : 'classic';

  const wolfCount = n >= 12 ? 4 : n >= 9 ? 3 : 2;
  const roles = [];

  // Wolves
  if (board === 'wolfking') {
    roles.push('wolfking');
    for (let i = 1; i < wolfCount; i++) roles.push('wolf');
  } else {
    for (let i = 0; i < wolfCount; i++) roles.push('wolf');
  }

  // Gods per mainstream Chinese board
  roles.push('seer', 'witch');
  if (board === 'classic') {
    if (n >= 7) roles.push('hunter');
  } else if (board === 'baichi') {
    roles.push('idiot');
    if (n >= 8) roles.push('hunter');
  } else if (board === 'guard') {
    roles.push('guard');
    if (n >= 8) roles.push('hunter');
  } else if (board === 'wolfking') {
    roles.push('guard');
    if (n >= 8) roles.push('hunter');
  }

  // Fill remaining slots with Villagers
  while (roles.length < n) {
    roles.push('villager');
  }
  return roles.slice(0, n);
}

export class WerewolfGameEngine {
  constructor(room, onGameOver) {
    this.room = room;
    this.onGameOver = onGameOver;
    this.timers = [];
    this.destroyed = false;

    const settings = room.settings.werewolf || {};
    this.boardId = WEREWOLF_BOARDS[settings.board] ? settings.board : 'classic';
    this.boardMeta = WEREWOLF_BOARDS[this.boardId];

    const n = Math.min(12, Math.max(6, room.players.length));
    const preset = getWerewolfBoardRoles(this.boardId, n);
    const shuffled = shuffle(preset);

    this.playerOrder = room.players.map((p) => p.id);
    this.roles = {};
    this.playerOrder.forEach((id, idx) => {
      this.roles[id] = shuffled[idx] || 'villager';
    });

    this.aliveIds = new Set(this.playerOrder);
    this.revealedIdiotIds = new Set(); // idiots who flipped their card to survive exile (lose vote)
    this.deathCause = {}; // id -> 'wolf' | 'poison' | 'vote' | 'hunter' | 'wolfking' | 'milk_pierce'
    this.day = 1;
    this.phase = 'night_action'; // night_action | night_witch | dawn | revenge_shot | day_discuss | day_vote | vote_result | finished
    this.phaseEndAt = 0;

    // Night state
    this.wolfTargets = {};
    this.wolfVictimId = null;
    this.seerDone = false;
    this.seerChecks = [];
    this.guardDone = false;
    this.guardTargetTonight = null;
    this.lastGuardTargetId = null;
    this.witchAntidote = true;
    this.witchPoison = true;
    this.witchSaved = false;
    this.witchPoisonTargetId = null;
    this.witchDone = false;

    // Revenge shot state (Hunter OR Wolf King!)
    this.pendingShooterId = null;
    this.pendingShooterRole = null; // 'hunter' | 'wolfking'
    this.afterShotPhase = null; // 'day_discuss' | 'next_night'

    // Day state
    this.readyToVoteIds = new Set();
    this.dayVotes = {};
    this.lastAnnouncement = '';
    this.lastVoteSummary = null;
    this.winner = null;
    this.winReason = '';

    this.publicLog = [];
    this.wolfChat = [];

    const roleSummary = this.formatRoleSummary(preset);
    this.addPublicLog(
      `🌙 狼人杀【${this.boardMeta.name}】开局！共 ${n} 人（${roleSummary}），天黑请闭眼…`
    );
  }

  start() {
    this.startNightAction();
  }

  formatRoleSummary(roleList) {
    const counts = {};
    for (const r of roleList) counts[r] = (counts[r] || 0) + 1;
    return Object.entries(counts)
      .map(([r, c]) => `${WEREWOLF_ROLE_META[r].name}${c > 1 ? `×${c}` : ''}`)
      .join('、');
  }

  clearTimers() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }

  destroy() {
    this.destroyed = true;
    this.clearTimers();
  }

  schedule(fn, ms) {
    const id = setTimeout(() => {
      if (!this.destroyed) fn();
    }, ms);
    this.timers.push(id);
    return id;
  }

  getPlayer(id) {
    return this.room.players.find((p) => p.id === id);
  }

  getAliveWolves() {
    return [...this.aliveIds].filter((id) => isWolfRole(this.roles[id]));
  }

  getAliveByRole(role) {
    return [...this.aliveIds].filter((id) => this.roles[id] === role);
  }

  getEligibleVoters() {
    return [...this.aliveIds].filter((id) => !this.revealedIdiotIds.has(id));
  }

  addPublicLog(text, kind = 'system', player = null) {
    this.publicLog.push({
      id: `ww_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      kind,
      text,
      playerId: player?.id || null,
      nickname: player?.nickname || null,
      avatar: player?.avatar || null,
      day: this.day,
      time: Date.now(),
    });
    if (this.publicLog.length > 90) this.publicLog.shift();
  }

  addWolfChat(player, text) {
    this.wolfChat.push({
      id: `wc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      playerId: player.id,
      nickname: player.nickname,
      avatar: player.avatar,
      text,
      time: Date.now(),
    });
    if (this.wolfChat.length > 40) this.wolfChat.shift();
  }

  startNightAction() {
    this.clearTimers();
    this.phase = 'night_action';
    this.wolfTargets = {};
    this.wolfVictimId = null;
    this.seerDone = this.getAliveByRole('seer').length === 0;
    this.guardDone = this.getAliveByRole('guard').length === 0;
    this.guardTargetTonight = null;
    this.witchSaved = false;
    this.witchPoisonTargetId = null;
    this.witchDone = false;
    this.phaseEndAt = Date.now() + 28000;

    const hasGuard = this.getAliveByRole('guard').length > 0;
    this.addPublicLog(
      `🌙 第 ${this.day} 夜降临：狼人请睁眼袭击目标，预言家请查验身份${hasGuard ? '，守卫请选择守护目标' : ''}…`
    );
    this.room.broadcastState();

    // Bot wolves pick coordinated non-wolf target
    const aliveWolves = this.getAliveWolves();
    const nonWolves = [...this.aliveIds].filter((id) => !isWolfRole(this.roles[id]));
    const sharedBotTarget = nonWolves.length ? pickRandom(nonWolves) : null;

    aliveWolves.forEach((wid, idx) => {
      const p = this.getPlayer(wid);
      if (p?.isBot && sharedBotTarget) {
        this.schedule(() => {
          if (this.phase !== 'night_action' || this.wolfTargets[wid]) return;
          this.submitWolfKill(wid, sharedBotTarget);
        }, 1500 + idx * 450);
      }
    });

    // Bot seer inspects unchecked player
    const seerId = this.getAliveByRole('seer')[0];
    if (seerId && this.getPlayer(seerId)?.isBot) {
      this.schedule(() => {
        if (this.phase !== 'night_action' || this.seerDone) return;
        const checkedSet = new Set(this.seerChecks.map((c) => c.targetId));
        const pool = [...this.aliveIds].filter((id) => id !== seerId && !checkedSet.has(id));
        const target = pool.length ? pickRandom(pool) : [...this.aliveIds].find((id) => id !== seerId);
        if (target) this.submitSeerCheck(seerId, target);
      }, 1800);
    }

    // Bot guard protects a valid target (cannot repeat lastGuardTargetId)
    const guardId = this.getAliveByRole('guard')[0];
    if (guardId && this.getPlayer(guardId)?.isBot) {
      this.schedule(() => {
        if (this.phase !== 'night_action' || this.guardDone) return;
        const pool = [...this.aliveIds].filter((id) => id !== this.lastGuardTargetId);
        // Prefer guarding self night 1 or a random good-looking target
        const target =
          this.day === 1 && pool.includes(guardId) && Math.random() < 0.55
            ? guardId
            : pool.length
            ? pickRandom(pool)
            : null;
        this.submitGuardProtect(guardId, target);
      }, 1700);
    }

    // Timeout fallback
    this.schedule(() => {
      if (this.phase === 'night_action') {
        for (const wid of aliveWolves) {
          if (!this.wolfTargets[wid] && nonWolves.length) {
            this.wolfTargets[wid] = pickRandom(nonWolves);
          }
        }
        this.seerDone = true;
        this.guardDone = true;
        this.finishNightAction();
      }
    }, 28000);
  }

  submitWolfKill(playerId, targetId) {
    if (this.phase !== 'night_action') return;
    if (!isWolfRole(this.roles[playerId]) || !this.aliveIds.has(playerId)) return;
    if (!this.aliveIds.has(targetId) || isWolfRole(this.roles[targetId])) return;

    this.wolfTargets[playerId] = targetId;
    this.room.broadcastState();
    this.checkNightActionComplete();
  }

  submitSeerCheck(playerId, targetId) {
    if (this.phase !== 'night_action') return;
    if (this.roles[playerId] !== 'seer' || !this.aliveIds.has(playerId)) return;
    if (this.seerDone || !this.aliveIds.has(targetId) || targetId === playerId) return;

    const target = this.getPlayer(targetId);
    this.seerChecks.push({
      night: this.day,
      targetId,
      targetName: target?.nickname || '',
      isWolf: isWolfRole(this.roles[targetId]),
    });
    this.seerDone = true;
    this.room.broadcastState();
    this.checkNightActionComplete();
  }

  submitGuardProtect(playerId, targetId) {
    if (this.phase !== 'night_action') return;
    if (this.roles[playerId] !== 'guard' || !this.aliveIds.has(playerId)) return;
    if (this.guardDone) return;

    if (targetId) {
      if (!this.aliveIds.has(targetId)) return;
      if (targetId === this.lastGuardTargetId) {
        this.room.sendToPlayer(playerId, {
          type: 'error',
          message: '守卫不能连续两晚守护同一名玩家，请另选目标或空守！',
        });
        return;
      }
      this.guardTargetTonight = targetId;
    } else {
      this.guardTargetTonight = null;
    }

    this.guardDone = true;
    this.room.broadcastState();
    this.checkNightActionComplete();
  }

  checkNightActionComplete() {
    const aliveWolves = this.getAliveWolves();
    const allWolvesPicked = aliveWolves.every((wid) => Boolean(this.wolfTargets[wid]));
    if (allWolvesPicked && this.seerDone && this.guardDone) {
      this.finishNightAction();
    }
  }

  finishNightAction() {
    this.clearTimers();
    const counts = {};
    for (const tid of Object.values(this.wolfTargets)) {
      counts[tid] = (counts[tid] || 0) + 1;
    }
    let bestTarget = null;
    let bestCount = -1;
    for (const [tid, c] of Object.entries(counts)) {
      if (c > bestCount) {
        bestCount = c;
        bestTarget = tid;
      }
    }
    this.wolfVictimId = bestTarget;

    const witchId = this.getAliveByRole('witch')[0];
    const witchHasPotion = this.witchAntidote || this.witchPoison;

    this.phase = 'night_witch';
    this.phaseEndAt = Date.now() + 22000;
    this.room.broadcastState();

    if (!witchId || !witchHasPotion) {
      this.schedule(() => this.resolveNight(), 1500);
      return;
    }

    const witchPlayer = this.getPlayer(witchId);
    if (witchPlayer?.isBot) {
      this.schedule(() => {
        if (this.phase !== 'night_witch') return;
        if (this.witchAntidote && this.wolfVictimId && (this.day === 1 || Math.random() < 0.6)) {
          this.submitWitchAction(witchId, 'save', null);
        } else if (this.witchPoison && this.day >= 2 && Math.random() < 0.45) {
          const candidates = [...this.aliveIds].filter((id) => id !== witchId);
          const knownWolf = this.seerChecks.find((c) => c.isWolf && this.aliveIds.has(c.targetId));
          const target = knownWolf ? knownWolf.targetId : pickRandom(candidates);
          this.submitWitchAction(witchId, 'poison', target);
        } else {
          this.submitWitchAction(witchId, 'skip', null);
        }
      }, 1700);
    } else {
      this.schedule(() => {
        if (this.phase === 'night_witch') {
          this.resolveNight();
        }
      }, 22000);
    }
  }

  submitWitchAction(playerId, decision, targetId) {
    if (this.phase !== 'night_witch') return;
    if (this.roles[playerId] !== 'witch' || !this.aliveIds.has(playerId)) return;
    if (this.witchDone) return;

    if (decision === 'save' && this.witchAntidote && this.wolfVictimId) {
      if (this.wolfVictimId === playerId && this.day > 1) {
        this.room.sendToPlayer(playerId, {
          type: 'error',
          message: '第 2 夜起女巫不能使用解药自救哦！',
        });
        return;
      }
      this.witchSaved = true;
      this.witchAntidote = false;
    } else if (
      decision === 'poison' &&
      this.witchPoison &&
      this.aliveIds.has(targetId) &&
      targetId !== playerId
    ) {
      this.witchPoisonTargetId = targetId;
      this.witchPoison = false;
    }
    this.witchDone = true;
    this.resolveNight();
  }

  resolveNight() {
    this.clearTimers();
    this.lastGuardTargetId = this.guardTargetTonight;

    const deadTonight = [];
    if (this.wolfVictimId && this.aliveIds.has(this.wolfVictimId)) {
      const guarded = this.guardTargetTonight === this.wolfVictimId;
      const saved = this.witchSaved;

      // Chinese mainstream rule: 同守同救 = 奶穿 (dies!)
      if (guarded && saved) {
        this.aliveIds.delete(this.wolfVictimId);
        this.deathCause[this.wolfVictimId] = 'milk_pierce';
        deadTonight.push(this.wolfVictimId);
      } else if (!guarded && !saved) {
        this.aliveIds.delete(this.wolfVictimId);
        this.deathCause[this.wolfVictimId] = 'wolf';
        deadTonight.push(this.wolfVictimId);
      }
    }

    if (this.witchPoisonTargetId && this.aliveIds.has(this.witchPoisonTargetId)) {
      this.aliveIds.delete(this.witchPoisonTargetId);
      this.deathCause[this.witchPoisonTargetId] = 'poison';
      if (!deadTonight.includes(this.witchPoisonTargetId)) {
        deadTonight.push(this.witchPoisonTargetId);
      }
    }

    this.phase = 'dawn';
    this.phaseEndAt = Date.now() + 3600;

    if (deadTonight.length === 0) {
      this.lastAnnouncement = `☀️ 天亮了！昨晚是一个平安夜，无人出局！`;
    } else {
      const names = deadTonight.map((id) => this.getPlayer(id)?.nickname).join('、');
      this.lastAnnouncement = `☀️ 天亮了！昨晚 ${names} 不幸倒牌出局。`;
    }
    this.addPublicLog(this.lastAnnouncement, 'dawn');
    this.room.broadcastState();

    // Hunter triggers if killed by wolf or milk_pierce (NOT poison!)
    const deadHunter = deadTonight.find(
      (id) =>
        this.roles[id] === 'hunter' &&
        (this.deathCause[id] === 'wolf' || this.deathCause[id] === 'milk_pierce')
    );

    if (this.checkVictory()) return;

    this.schedule(() => {
      if (deadHunter) {
        this.startRevengeShot(deadHunter, 'hunter', 'day_discuss');
      } else {
        this.startDayDiscuss();
      }
    }, 3400);
  }

  startRevengeShot(shooterId, shooterRole, nextPhase) {
    this.clearTimers();
    this.phase = 'revenge_shot';
    this.pendingShooterId = shooterId;
    this.pendingShooterRole = shooterRole;
    this.afterShotPhase = nextPhase;
    this.phaseEndAt = Date.now() + 20000;

    const shooter = this.getPlayer(shooterId);
    const label = shooterRole === 'wolfking' ? '👑🐺 狼王' : '🔫 猎人';
    this.addPublicLog(
      `${label} ${shooter?.nickname} 发动临终开枪技能！请选择一名存活玩家带走（或弃权）。`,
      'hunter'
    );
    this.room.broadcastState();

    if (shooter?.isBot) {
      this.schedule(() => {
        if (this.phase !== 'revenge_shot') return;
        const targets = [...this.aliveIds];
        let target = null;
        if (shooterRole === 'wolfking') {
          const goods = targets.filter((id) => !isWolfRole(this.roles[id]));
          target = goods.length ? pickRandom(goods) : targets[0] || null;
        } else {
          target = targets.length ? pickRandom(targets) : null;
        }
        this.submitRevengeShot(shooterId, target);
      }, 2200);
    } else {
      this.schedule(() => {
        if (this.phase === 'revenge_shot') {
          this.submitRevengeShot(shooterId, null);
        }
      }, 20000);
    }
  }

  submitRevengeShot(playerId, targetId) {
    if (this.phase !== 'revenge_shot' || playerId !== this.pendingShooterId) return;
    this.clearTimers();

    const shooter = this.getPlayer(playerId);
    const shooterRole = this.pendingShooterRole;
    const label = shooterRole === 'wolfking' ? '👑🐺 狼王' : '🔫 猎人';
    let chainedShooter = null;

    if (targetId && this.aliveIds.has(targetId)) {
      this.aliveIds.delete(targetId);
      this.deathCause[targetId] = shooterRole;
      this.addPublicLog(
        `💥 ${label} ${shooter?.nickname} 开枪带走了 ${this.getPlayer(targetId)?.nickname}！`,
        'hunter'
      );
      if (this.roles[targetId] === 'hunter' || this.roles[targetId] === 'wolfking') {
        chainedShooter = { id: targetId, role: this.roles[targetId] };
      }
    } else {
      this.addPublicLog(`${label} ${shooter?.nickname} 选择了压枪不开火。`, 'hunter');
    }

    this.pendingShooterId = null;
    this.pendingShooterRole = null;
    this.room.broadcastState();

    if (this.checkVictory()) return;

    this.schedule(() => {
      if (chainedShooter) {
        this.startRevengeShot(chainedShooter.id, chainedShooter.role, this.afterShotPhase);
      } else if (this.afterShotPhase === 'next_night') {
        this.day += 1;
        this.startNightAction();
      } else {
        this.startDayDiscuss();
      }
    }, 2600);
  }

  startDayDiscuss() {
    this.clearTimers();
    this.phase = 'day_discuss';
    this.readyToVoteIds = new Set();
    this.phaseEndAt = Date.now() + 45000;

    this.addPublicLog(`💬 第 ${this.day} 天自由发言阶段开始！存活玩家可畅所欲言，聊完可点击「进入投票」。`);
    this.room.broadcastState();

    const aliveBots = this.room.players.filter((p) => p.isBot && this.aliveIds.has(p.id));
    const speakers = shuffle(aliveBots).slice(0, Math.min(4, aliveBots.length));
    speakers.forEach((bot, idx) => {
      this.schedule(() => {
        if (this.phase !== 'day_discuss') return;
        const msg = this.generateBotDaySpeech(bot);
        this.addPublicLog(msg, 'chat', bot);
        this.room.broadcastState();
      }, 1500 + idx * 2300);
    });

    const aliveHumans = this.room.players.filter((p) => !p.isBot && this.aliveIds.has(p.id));
    if (aliveHumans.length === 0) {
      this.schedule(() => {
        if (this.phase === 'day_discuss') this.startDayVote();
      }, 9500);
    } else {
      this.schedule(() => {
        if (this.phase === 'day_discuss') this.startDayVote();
      }, 45000);
    }
  }

  generateBotDaySpeech(bot) {
    const role = this.roles[bot.id];
    const others = [...this.aliveIds].filter((id) => id !== bot.id);
    const randomOther = this.getPlayer(pickRandom(others))?.nickname || '大家';

    if (role === 'seer') {
      const wolfCheck = this.seerChecks.find((c) => c.isWolf && this.aliveIds.has(c.targetId));
      if (wolfCheck) {
        return `我起跳预言家！昨晚查验了 ${wolfCheck.targetName}，是一张查杀狼人牌，今天全票出他！`;
      }
      const goodCheck = this.seerChecks.find((c) => !c.isWolf && this.aliveIds.has(c.targetId));
      if (goodCheck) {
        return `我是预言家，${goodCheck.targetName} 是我验过的金水好人，大家可以把焦点放其他人身上。`;
      }
    }
    if (role === 'guard') {
      return `我是好人身份，这局是${this.boardMeta.name}板子，大家注意防奶穿，我觉得 ${randomOther} 发言有点虚。`;
    }
    if (role === 'idiot') {
      return this.revealedIdiotIds.has(bot.id)
        ? `我已经是明牌白痴了，没有投票权，请大家务必仔细甄别真假预言家，重点看 ${randomOther}！`
        : `我是好人，先听一圈发言站边，感觉 ${randomOther} 聊得不太自然。`;
    }
    if (role === 'witch') {
      return this.witchSaved
        ? `昨晚我判断局势开了药，好人一定要统一票型，别给狼人冲票机会！`
        : `先观察一圈发言，感觉 ${randomOther} 的状态有点紧张，等下重点看看票型。`;
    }
    if (isWolfRole(role)) {
      const goodOthers = others.filter((id) => !isWolfRole(this.roles[id]));
      const frame = this.getPlayer(pickRandom(goodOthers.length ? goodOthers : others))?.nickname;
      return pickRandom([
        `我是闭眼好人，我觉得 ${frame} 发言非常划水，大概率是狼坑位置。`,
        `场上信息还不多，不过 ${frame} 刚刚的逻辑漏洞挺大，我今天倾向于出他。`,
        `好人别被带节奏了，我觉得 ${frame} 站错边了，建议全票放逐。`,
      ]);
    }
    return pickRandom([
      `我是纯好人平民，建议大家重点听一下谁在强行带节奏，我先怀疑 ${randomOther}。`,
      `目前局势还不明朗，如果有真预言家可以出来报一下查验信息！`,
      `我觉得 ${randomOther} 有点嫌疑，等会看大家投票再盘狼坑。`,
      `好人要团结，狼人肯定藏在划水的人里面！`,
    ]);
  }

  startDayVote() {
    this.clearTimers();
    this.phase = 'day_vote';
    this.dayVotes = {};
    this.phaseEndAt = Date.now() + 28000;
    this.addPublicLog(`🗳️ 第 ${this.day} 天公投放逐开始！拥有投票权的玩家请选择要放逐的对象（或弃票）。`);
    this.room.broadcastState();

    const eligible = this.getEligibleVoters();
    const aliveBots = this.room.players.filter((p) => p.isBot && eligible.includes(p.id));
    const revealedWolf = this.seerChecks.find((c) => c.isWolf && this.aliveIds.has(c.targetId));

    aliveBots.forEach((bot, idx) => {
      this.schedule(() => {
        if (this.phase !== 'day_vote' || this.dayVotes[bot.id]) return;
        const candidates = [...this.aliveIds].filter(
          (id) => id !== bot.id && !this.revealedIdiotIds.has(id)
        );
        const pool = candidates.length
          ? candidates
          : [...this.aliveIds].filter((id) => id !== bot.id);
        let target = pickRandom(pool);
        if (isWolfRole(this.roles[bot.id])) {
          const goods = pool.filter((id) => !isWolfRole(this.roles[id]));
          if (goods.length) target = pickRandom(goods);
        } else if (revealedWolf && revealedWolf.targetId !== bot.id && Math.random() < 0.72) {
          target = revealedWolf.targetId;
        }
        this.submitDayVote(bot.id, target);
      }, 950 + idx * 420);
    });

    this.schedule(() => {
      if (this.phase === 'day_vote') {
        for (const id of this.getEligibleVoters()) {
          if (!this.dayVotes[id]) this.dayVotes[id] = 'abstain';
        }
        this.resolveDayVote();
      }
    }, 28000);
  }

  submitDayVote(playerId, targetId) {
    if (this.phase !== 'day_vote') return;
    if (!this.aliveIds.has(playerId) || this.revealedIdiotIds.has(playerId)) return;
    if (targetId !== 'abstain' && (!this.aliveIds.has(targetId) || targetId === playerId)) return;

    this.dayVotes[playerId] = targetId;
    this.room.broadcastState();

    if (Object.keys(this.dayVotes).length >= this.getEligibleVoters().length) {
      this.resolveDayVote();
    }
  }

  resolveDayVote() {
    this.clearTimers();
    const tally = {};
    for (const target of Object.values(this.dayVotes)) {
      if (target !== 'abstain') {
        tally[target] = (tally[target] || 0) + 1;
      }
    }

    let maxVotes = 0;
    for (const c of Object.values(tally)) {
      if (c > maxVotes) maxVotes = c;
    }
    const top = Object.keys(tally).filter((id) => tally[id] === maxVotes);
    let exiledId = maxVotes > 0 && top.length === 1 ? top[0] : null;
    let idiotFlippedId = null;

    this.phase = 'vote_result';
    this.phaseEndAt = Date.now() + 4200;

    if (exiledId) {
      const p = this.getPlayer(exiledId);
      // Mainstream Chinese Idiot (白痴) rule: flip card to survive first day exile!
      if (this.roles[exiledId] === 'idiot' && !this.revealedIdiotIds.has(exiledId)) {
        this.revealedIdiotIds.add(exiledId);
        idiotFlippedId = exiledId;
        exiledId = null;
        this.lastVoteSummary = {
          day: this.day,
          tally,
          votes: { ...this.dayVotes },
          exiledId: null,
          idiotFlippedId,
          idiotName: p?.nickname,
          isTie: false,
        };
        this.addPublicLog(
          `🃏 反转！${p?.nickname} 票数最高，但翻牌亮明【白痴】身份免疫放逐！此后失去投票权，仍可继续发言。`,
          'exile'
        );
      } else {
        this.aliveIds.delete(exiledId);
        this.deathCause[exiledId] = 'vote';
        this.lastVoteSummary = {
          day: this.day,
          tally,
          votes: { ...this.dayVotes },
          exiledId,
          exiledName: p?.nickname,
          isTie: false,
        };
        this.addPublicLog(`⚖️ 公投结果：${p?.nickname} 以 ${maxVotes} 票被放逐出村！`, 'exile');
      }
    } else {
      this.lastVoteSummary = {
        day: this.day,
        tally,
        votes: { ...this.dayVotes },
        exiledId: null,
        isTie: true,
      };
      this.addPublicLog(`⚖️ 公投出现平票或全员弃票，今天无人被放逐。`, 'exile');
    }

    this.room.broadcastState();
    if (this.checkVictory()) return;

    this.schedule(() => {
      if (exiledId && (this.roles[exiledId] === 'hunter' || this.roles[exiledId] === 'wolfking')) {
        this.startRevengeShot(exiledId, this.roles[exiledId], 'next_night');
      } else {
        this.day += 1;
        this.startNightAction();
      }
    }, 4000);
  }

  checkVictory() {
    const aliveWolves = this.getAliveWolves();
    const aliveGood = [...this.aliveIds].filter((id) => !isWolfRole(this.roles[id]));

    if (aliveWolves.length === 0) {
      this.finishGame('good', '🎉 所有狼人已被彻底清除！村庄迎来黎明，好人阵营获胜！');
      return true;
    }
    if (aliveWolves.length >= aliveGood.length) {
      this.finishGame('wolf', '🐺 存活狼人人数已追平或超过好人，黑夜彻底降临，狼人阵营获胜！');
      return true;
    }
    return false;
  }

  finishGame(winner, reason) {
    this.clearTimers();
    this.phase = 'finished';
    this.winner = winner;
    this.winReason = reason;
    this.addPublicLog(reason, 'finish');

    const winnerIds = this.playerOrder.filter(
      (id) => WEREWOLF_ROLE_META[this.roles[id]].team === winner
    );
    const scores = {};
    for (const id of this.playerOrder) {
      scores[id] = winnerIds.includes(id) ? 160 : 45;
    }

    this.room.broadcastState();
    this.onGameOver({
      winnerIds,
      scores,
      summary: winner === 'good' ? '好人阵营获胜' : '狼人阵营获胜',
    });
  }

  handleAction(playerId, action) {
    switch (action.type) {
      case 'wolf_kill':
        this.submitWolfKill(playerId, action.targetId);
        break;
      case 'wolf_chat': {
        const p = this.getPlayer(playerId);
        const text = String(action.text || '').trim().slice(0, 80);
        if (p && text && isWolfRole(this.roles[playerId]) && this.aliveIds.has(playerId)) {
          this.addWolfChat(p, text);
          this.room.broadcastState();
        }
        break;
      }
      case 'seer_check':
        this.submitSeerCheck(playerId, action.targetId);
        break;
      case 'guard_protect':
        this.submitGuardProtect(playerId, action.targetId || null);
        break;
      case 'witch_action':
        this.submitWitchAction(playerId, action.decision, action.targetId);
        break;
      case 'revenge_shot':
      case 'hunter_shot':
        this.submitRevengeShot(playerId, action.targetId || null);
        break;
      case 'day_chat': {
        const p = this.getPlayer(playerId);
        const text = String(action.text || '').trim().slice(0, 100);
        if (
          p &&
          text &&
          this.aliveIds.has(playerId) &&
          (this.phase === 'day_discuss' || this.phase === 'day_vote')
        ) {
          this.addPublicLog(text, 'chat', p);
          this.room.broadcastState();
        }
        break;
      }
      case 'ready_vote': {
        if (this.phase === 'day_discuss' && this.aliveIds.has(playerId)) {
          this.readyToVoteIds.add(playerId);
          const aliveHumans = this.room.players.filter(
            (p) => !p.isBot && this.aliveIds.has(p.id)
          );
          if (aliveHumans.every((h) => this.readyToVoteIds.has(h.id))) {
            this.startDayVote();
          } else {
            this.room.broadcastState();
          }
        }
        break;
      }
      case 'day_vote':
        this.submitDayVote(playerId, action.targetId);
        break;
      default:
        break;
    }
  }

  getStateFor(playerId) {
    const finished = this.phase === 'finished';
    const myRoleKey = this.roles[playerId];
    const myRoleMeta = WEREWOLF_ROLE_META[myRoleKey];
    const isWolf = isWolfRole(myRoleKey);
    const isSeer = myRoleKey === 'seer';
    const isWitch = myRoleKey === 'witch';
    const isGuard = myRoleKey === 'guard';
    const isAlive = this.aliveIds.has(playerId);

    const players = this.playerOrder.map((id, idx) => {
      const p = this.getPlayer(id);
      const alive = this.aliveIds.has(id);
      const isFlippedIdiot = this.revealedIdiotIds.has(id);
      return {
        id,
        seat: idx + 1,
        nickname: p?.nickname || '',
        avatar: p?.avatar,
        isBot: Boolean(p?.isBot),
        alive,
        isFlippedIdiot,
        deathCause: !alive ? this.deathCause[id] || null : null,
        isFellowWolf: isWolf && isWolfRole(this.roles[id]),
        fellowWolfRole: isWolf && isWolfRole(this.roles[id]) ? this.roles[id] : null,
        hasVoted: Boolean(this.dayVotes[id]),
        wolfTargetId: isWolf && this.phase === 'night_action' ? this.wolfTargets[id] || null : null,
        revealedRole: finished
          ? { key: this.roles[id], ...WEREWOLF_ROLE_META[this.roles[id]] }
          : isFlippedIdiot
          ? { key: 'idiot', ...WEREWOLF_ROLE_META.idiot }
          : null,
      };
    });

    const isNight = this.phase === 'night_action' || this.phase === 'night_witch';
    const aliveHumans = this.room.players.filter((p) => !p.isBot && this.aliveIds.has(p.id));

    return {
      gameType: 'werewolf',
      boardId: this.boardId,
      boardName: this.boardMeta.name,
      phase: this.phase,
      isNight,
      day: this.day,
      isAlive,
      canVoteToday: isAlive && !this.revealedIdiotIds.has(playerId),
      myRole: { key: myRoleKey, ...myRoleMeta },
      myWolfTarget: isWolf ? this.wolfTargets[playerId] || null : null,
      wolfChat: isWolf ? this.wolfChat : [],
      seerChecks: isSeer ? this.seerChecks : [],
      seerDone: isSeer ? this.seerDone : false,
      guardState: isGuard
        ? {
            guardDone: this.guardDone,
            lastGuardTargetId: this.lastGuardTargetId,
            lastGuardTargetName: this.lastGuardTargetId
              ? this.getPlayer(this.lastGuardTargetId)?.nickname
              : null,
            guardTargetTonight: this.guardTargetTonight,
          }
        : null,
      witchState: isWitch
        ? {
            antidoteLeft: this.witchAntidote,
            poisonLeft: this.witchPoison,
            attackedId:
              this.phase === 'night_witch' && this.witchAntidote ? this.wolfVictimId : null,
            attackedName:
              this.phase === 'night_witch' && this.witchAntidote && this.wolfVictimId
                ? this.getPlayer(this.wolfVictimId)?.nickname
                : null,
            canSaveSelf: this.day === 1,
          }
        : null,
      pendingShooterId: this.pendingShooterId,
      pendingShooterRole: this.pendingShooterRole,
      myVote: this.dayVotes[playerId] || null,
      readyToVote: this.readyToVoteIds.has(playerId),
      readyToVoteCount: this.readyToVoteIds.size,
      aliveHumanCount: aliveHumans.length,
      lastAnnouncement: this.lastAnnouncement,
      lastVoteSummary: this.lastVoteSummary,
      players,
      publicLog: this.publicLog.slice(-60),
      phaseEndAt: this.phaseEndAt,
      winner: this.winner,
      winReason: this.winReason,
    };
  }
}
