import { shuffle, pickRandom } from './catalog.js';

const QUEST_CONFIG = {
  5: { sizes: [2, 3, 2, 3, 3], twoFailOn4: false, roles: ['merlin', 'percival', 'loyal', 'morgana', 'assassin'] },
  6: { sizes: [2, 3, 4, 3, 4], twoFailOn4: false, roles: ['merlin', 'percival', 'loyal', 'loyal', 'morgana', 'assassin'] },
  7: { sizes: [2, 3, 3, 4, 4], twoFailOn4: true, roles: ['merlin', 'percival', 'loyal', 'loyal', 'morgana', 'assassin', 'oberon'] },
  8: { sizes: [3, 4, 4, 5, 5], twoFailOn4: true, roles: ['merlin', 'percival', 'loyal', 'loyal', 'loyal', 'morgana', 'assassin', 'minion'] },
  9: { sizes: [3, 4, 4, 5, 5], twoFailOn4: true, roles: ['merlin', 'percival', 'loyal', 'loyal', 'loyal', 'loyal', 'mordred', 'morgana', 'assassin'] },
  10: { sizes: [3, 4, 4, 5, 5], twoFailOn4: true, roles: ['merlin', 'percival', 'loyal', 'loyal', 'loyal', 'loyal', 'mordred', 'morgana', 'assassin', 'oberon'] },
};

export const AVALON_ROLE_META = {
  merlin: { name: '梅林', team: 'good', desc: '蓝方核心：你能看清除莫德雷德外的所有红方坏人，但绝不能暴露自己，否则会被刺客刺杀！' },
  percival: { name: '派西维尔', team: 'good', desc: '蓝方护卫：你能看到梅林和莫甘娜的标记，需要分辨真假梅林并保护真正的梅林。' },
  loyal: { name: '亚瑟忠臣', team: 'good', desc: '蓝方忠臣：没有额外视野，通过观察投票与任务记录揪出伪装的坏人！' },
  morgana: { name: '莫甘娜', team: 'evil', desc: '红方核心：在派西维尔眼中你与梅林拥有同样标记，假扮梅林混淆视听吧！' },
  assassin: { name: '刺客', team: 'evil', desc: '红方王牌：即使蓝方完成三次任务，你仍有最后一次机会指认并刺杀梅林逆转胜局！' },
  mordred: { name: '莫德雷德', team: 'evil', desc: '红方隐匿者：连梅林都无法看穿你的真实身份！' },
  oberon: { name: '奥伯伦', team: 'evil', desc: '孤狼坏人：你不知道红方同伴是谁，红方同伴也不知道你，但梅林能看到你。' },
  minion: { name: '莫德雷德爪牙', team: 'evil', desc: '红方爪牙：与红方同伴互相认识，配合破坏三次任务或帮刺客锁定梅林。' },
};

export class AvalonGameEngine {
  constructor(room, onGameOver) {
    this.room = room;
    this.onGameOver = onGameOver;
    this.timers = [];
    this.destroyed = false;

    const n = Math.min(10, Math.max(5, room.players.length));
    this.config = QUEST_CONFIG[n] || QUEST_CONFIG[6];
    this.playerOrder = room.players.map((p) => p.id);

    const shuffledRoles = shuffle(this.config.roles);
    this.roles = {};
    this.playerOrder.forEach((id, idx) => {
      this.roles[id] = shuffledRoles[idx] || 'loyal';
    });

    this.leaderIndex = Math.floor(Math.random() * this.playerOrder.length);
    this.questIndex = 0; // 0..4
    this.rejectTrack = 0; // 0..4 (5th reject -> evil wins)
    this.questResults = [null, null, null, null, null]; // { status: 'success'|'fail', fails, successes, team }
    this.proposedTeam = [];
    this.teamVotes = {}; // playerId -> 'approve' | 'reject'
    this.questCards = {}; // playerId -> 'success' | 'fail'
    this.lastVoteHistory = null;
    this.lastQuestReveal = null;
    this.assassinatedId = null;
    this.winner = null; // 'good' | 'evil'
    this.winReason = '';

    this.suspicion = {}; // bot memory: playerId -> score
    for (const id of this.playerOrder) this.suspicion[id] = 0;

    this.chatLog = [];
    this.phase = 'propose'; // propose | vote | vote_result | quest | quest_result | assassinate | finished
    this.phaseEndAt = 0;

    this.addLog(`⚔️ 阿瓦隆圆桌开启！共 ${n} 人（蓝方 ${this.countTeam('good')} 人 vs 红方 ${this.countTeam('evil')} 人）。`);
  }

  start() {
    this.startProposePhase();
  }

  countTeam(team) {
    return Object.values(this.roles).filter((r) => AVALON_ROLE_META[r].team === team).length;
  }

  isEvil(id) {
    return AVALON_ROLE_META[this.roles[id]]?.team === 'evil';
  }

  getPlayer(id) {
    return this.room.players.find((p) => p.id === id);
  }

  getLeaderId() {
    return this.playerOrder[this.leaderIndex];
  }

  getRequiredTeamSize() {
    return this.config.sizes[this.questIndex] || 2;
  }

  getFailsRequired() {
    return this.questIndex === 3 && this.config.twoFailOn4 ? 2 : 1;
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

  addLog(text, kind = 'system', player = null) {
    const entry = {
      id: `av_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      kind,
      text,
      playerId: player?.id || null,
      nickname: player?.nickname || null,
      avatar: player?.avatar || null,
      time: Date.now(),
    };
    this.chatLog.push(entry);
    if (this.chatLog.length > 80) this.chatLog.shift();
  }

  getVisionFor(playerId) {
    const role = this.roles[playerId];
    const vision = {}; // targetId -> 'evil' | 'merlin_or_morgana' | 'evil_ally'
    if (role === 'merlin') {
      for (const id of this.playerOrder) {
        if (id !== playerId && this.isEvil(id) && this.roles[id] !== 'mordred') {
          vision[id] = 'evil';
        }
      }
    } else if (role === 'percival') {
      for (const id of this.playerOrder) {
        if (id !== playerId && (this.roles[id] === 'merlin' || this.roles[id] === 'morgana')) {
          vision[id] = 'merlin_or_morgana';
        }
      }
    } else if (this.isEvil(playerId) && role !== 'oberon') {
      for (const id of this.playerOrder) {
        if (id !== playerId && this.isEvil(id) && this.roles[id] !== 'oberon') {
          vision[id] = 'evil_ally';
        }
      }
    }
    return vision;
  }

  startProposePhase() {
    this.clearTimers();
    this.phase = 'propose';
    this.proposedTeam = [];
    this.teamVotes = {};
    this.questCards = {};
    this.phaseEndAt = Date.now() + 45000;

    const leader = this.getPlayer(this.getLeaderId());
    this.addLog(
      `第 ${this.questIndex + 1} 轮任务（需 ${this.getRequiredTeamSize()} 人出征${this.getFailsRequired() === 2 ? '，需2张失败才算失败' : ''}）：请队长 ${leader?.nickname} 挑选队员。`
    );
    this.room.broadcastState();

    if (leader?.isBot) {
      this.schedule(() => {
        const team = this.botChooseTeam(leader.id);
        this.proposeTeam(leader.id, team);
      }, 2000);
    } else {
      this.schedule(() => {
        if (this.phase === 'propose') {
          const team = shuffle(this.playerOrder).slice(0, this.getRequiredTeamSize());
          this.proposeTeam(leader.id, team);
        }
      }, 45000);
    }
  }

  botChooseTeam(botId) {
    const size = this.getRequiredTeamSize();
    const role = this.roles[botId];
    const vision = this.getVisionFor(botId);
    const chosen = new Set([botId]);

    const others = this.playerOrder.filter((id) => id !== botId);
    if (this.isEvil(botId)) {
      // Evil usually puts themselves + cleanest-looking good players (or 1 fellow evil if 2-fail quest)
      const goods = shuffle(others.filter((id) => !vision[id]));
      for (const g of goods) {
        if (chosen.size < size) chosen.add(g);
      }
      for (const o of shuffle(others)) {
        if (chosen.size < size) chosen.add(o);
      }
    } else if (role === 'merlin') {
      // Merlin avoids known evil players
      const safe = shuffle(others.filter((id) => vision[id] !== 'evil'));
      for (const s of safe) {
        if (chosen.size < size) chosen.add(s);
      }
      for (const o of shuffle(others)) {
        if (chosen.size < size) chosen.add(o);
      }
    } else {
      // Good player prefers low suspicion players
      const sorted = [...others].sort(
        (a, b) => (this.suspicion[a] || 0) - (this.suspicion[b] || 0) + (Math.random() - 0.5) * 0.8
      );
      for (const s of sorted) {
        if (chosen.size < size) chosen.add(s);
      }
    }
    return [...chosen].slice(0, size);
  }

  proposeTeam(playerId, teamIds) {
    if (this.phase !== 'propose' || playerId !== this.getLeaderId()) return;
    const unique = [...new Set(teamIds)].filter((id) => this.playerOrder.includes(id));
    if (unique.length !== this.getRequiredTeamSize()) return;

    this.clearTimers();
    this.proposedTeam = unique;
    this.teamVotes = {};
    this.phase = 'vote';
    this.phaseEndAt = Date.now() + 30000;

    const names = unique.map((id) => this.getPlayer(id)?.nickname).join('、');
    this.addLog(`队长 ${this.getPlayer(playerId)?.nickname} 提名出征名单：【${names}】，请全员表决！`);
    this.room.broadcastState();

    // Schedule bot votes + occasional flavor chat
    const bots = this.room.players.filter((p) => p.isBot);
    bots.forEach((bot, idx) => {
      this.schedule(() => {
        if (this.phase !== 'vote' || this.teamVotes[bot.id]) return;
        const approve = this.botDecideVote(bot.id);
        if (idx === 0 && Math.random() < 0.7) {
          this.addLog(
            approve
              ? pickRandom(['这个阵容看着挺靠谱，我投赞成。', '先发车试试看吧，赞成！', '同意队长安排，出发！'])
              : pickRandom(['这个名单我有点怀疑，先反对一手。', '不太放心这个组合，建议换个队长组队。', '感觉里面有卧底，我反对。']),
            'chat',
            bot
          );
        }
        this.submitTeamVote(bot.id, approve ? 'approve' : 'reject');
      }, 1000 + idx * 450 + Math.floor(Math.random() * 500));
    });

    this.schedule(() => {
      if (this.phase === 'vote') {
        for (const id of this.playerOrder) {
          if (!this.teamVotes[id]) this.teamVotes[id] = 'approve';
        }
        this.resolveTeamVote();
      }
    }, 30000);
  }

  botDecideVote(botId) {
    // 5th consecutive vote: Good ALWAYS approves to prevent instant evil win!
    if (this.rejectTrack >= 4 && !this.isEvil(botId)) return true;
    if (botId === this.getLeaderId()) return true;

    const vision = this.getVisionFor(botId);
    const evilOnTeam = this.proposedTeam.filter((id) =>
      this.isEvil(botId) ? id === botId || vision[id] === 'evil_ally' : vision[id] === 'evil'
    ).length;

    if (this.roles[botId] === 'merlin') {
      return evilOnTeam === 0;
    }
    if (this.isEvil(botId)) {
      if (this.questIndex === 0) return Math.random() < 0.75;
      return evilOnTeam >= this.getFailsRequired() ? Math.random() < 0.85 : Math.random() < 0.35;
    }
    // Regular good player
    const avgSus =
      this.proposedTeam.reduce((s, id) => s + (this.suspicion[id] || 0), 0) /
      this.proposedTeam.length;
    if (this.questIndex === 0) return Math.random() < 0.8;
    return avgSus < 0.9 ? Math.random() < 0.78 : Math.random() < 0.25;
  }

  submitTeamVote(playerId, vote) {
    if (this.phase !== 'vote') return;
    if (!this.playerOrder.includes(playerId)) return;
    if (vote !== 'approve' && vote !== 'reject') return;

    this.teamVotes[playerId] = vote;
    this.room.broadcastState();

    if (Object.keys(this.teamVotes).length >= this.playerOrder.length) {
      this.resolveTeamVote();
    }
  }

  resolveTeamVote() {
    this.clearTimers();
    const approves = Object.values(this.teamVotes).filter((v) => v === 'approve').length;
    const rejects = this.playerOrder.length - approves;
    const passed = approves > this.playerOrder.length / 2;

    this.lastVoteHistory = {
      questIndex: this.questIndex,
      leaderId: this.getLeaderId(),
      team: [...this.proposedTeam],
      votes: { ...this.teamVotes },
      approves,
      rejects,
      passed,
    };

    this.phase = 'vote_result';
    this.phaseEndAt = Date.now() + 3600;

    if (passed) {
      this.addLog(`投票通过（${approves} 赞成 / ${rejects} 反对）！出征小队即将执行任务！`);
      this.room.broadcastState();
      this.schedule(() => this.startQuestPhase(), 3600);
    } else {
      this.rejectTrack += 1;
      this.addLog(
        `投票未通过（${approves} 赞成 / ${rejects} 反对），连续流局次数：${this.rejectTrack}/5。`
      );
      this.room.broadcastState();

      if (this.rejectTrack >= 5) {
        this.schedule(() => {
          this.finishGame('evil', '连续 5 次组队表决未通过，王国陷入混乱，红方不战而胜！');
        }, 3200);
      } else {
        this.schedule(() => {
          this.leaderIndex = (this.leaderIndex + 1) % this.playerOrder.length;
          this.startProposePhase();
        }, 3600);
      }
    }
  }

  startQuestPhase() {
    this.clearTimers();
    this.phase = 'quest';
    this.questCards = {};
    this.phaseEndAt = Date.now() + 25000;
    this.addLog(`出征队员正在秘密决定任务走向（好人只能出成功，红方可选择破坏）…`);
    this.room.broadcastState();

    // Bot quest cards
    const teamBots = this.proposedTeam
      .map((id) => this.getPlayer(id))
      .filter((p) => p?.isBot);
    teamBots.forEach((bot, idx) => {
      this.schedule(() => {
        if (this.phase !== 'quest' || this.questCards[bot.id]) return;
        let card = 'success';
        if (this.isEvil(bot.id)) {
          // Strategic evil play: mostly fail, sometimes blend in on Quest 1
          card = this.questIndex === 0 && Math.random() < 0.25 ? 'success' : 'fail';
        }
        this.submitQuestCard(bot.id, card);
      }, 1100 + idx * 500);
    });

    this.schedule(() => {
      if (this.phase === 'quest') {
        for (const id of this.proposedTeam) {
          if (!this.questCards[id]) this.questCards[id] = 'success';
        }
        this.resolveQuest();
      }
    }, 25000);
  }

  submitQuestCard(playerId, card) {
    if (this.phase !== 'quest') return;
    if (!this.proposedTeam.includes(playerId)) return;
    // Good players can ONLY submit success!
    const finalCard = !this.isEvil(playerId) ? 'success' : card === 'fail' ? 'fail' : 'success';
    this.questCards[playerId] = finalCard;
    this.room.broadcastState();

    if (Object.keys(this.questCards).length >= this.proposedTeam.length) {
      this.resolveQuest();
    }
  }

  resolveQuest() {
    this.clearTimers();
    const cards = Object.values(this.questCards);
    const fails = cards.filter((c) => c === 'fail').length;
    const successes = cards.length - fails;
    const failed = fails >= this.getFailsRequired();

    const result = {
      questNumber: this.questIndex + 1,
      status: failed ? 'fail' : 'success',
      fails,
      successes,
      team: [...this.proposedTeam],
    };
    this.questResults[this.questIndex] = result;
    this.lastQuestReveal = result;
    this.phase = 'quest_result';
    this.phaseEndAt = Date.now() + 4500;

    // Update bot suspicion model
    if (failed) {
      for (const id of this.proposedTeam) {
        this.suspicion[id] = (this.suspicion[id] || 0) + 1.4;
      }
    } else {
      for (const id of this.proposedTeam) {
        this.suspicion[id] = Math.max(0, (this.suspicion[id] || 0) - 0.5);
      }
    }

    this.addLog(
      failed
        ? `💥 第 ${this.questIndex + 1} 轮任务失败！（${successes} 张成功，${fails} 张失败）`
        : `🛡️ 第 ${this.questIndex + 1} 轮任务成功！（${successes} 张成功，${fails} 张失败）`
    );
    this.room.broadcastState();

    const goodWins = this.questResults.filter((r) => r?.status === 'success').length;
    const evilWins = this.questResults.filter((r) => r?.status === 'fail').length;

    if (evilWins >= 3) {
      this.schedule(() => {
        this.finishGame('evil', '红方成功破坏了 3 轮任务，黑暗笼罩卡美洛！');
      }, 4200);
    } else if (goodWins >= 3) {
      this.schedule(() => {
        this.startAssassinatePhase();
      }, 4200);
    } else {
      this.schedule(() => {
        this.questIndex += 1;
        this.rejectTrack = 0;
        this.leaderIndex = (this.leaderIndex + 1) % this.playerOrder.length;
        this.startProposePhase();
      }, 4500);
    }
  }

  getAssassinId() {
    return this.playerOrder.find((id) => this.roles[id] === 'assassin') ||
      this.playerOrder.find((id) => this.isEvil(id));
  }

  startAssassinatePhase() {
    this.clearTimers();
    this.phase = 'assassinate';
    this.phaseEndAt = Date.now() + 35000;
    const assassinId = this.getAssassinId();
    const assassin = this.getPlayer(assassinId);
    this.addLog(
      `🗡️ 蓝方已率先完成 3 轮任务！现在进入【刺杀梅林】环节：刺客 ${assassin?.nickname} 请亮出匕首，指认谁是梅林！`
    );
    this.room.broadcastState();

    if (assassin?.isBot) {
      this.schedule(() => {
        const goods = this.playerOrder.filter((id) => !this.isEvil(id));
        // Slight chance bot deduces Merlin, otherwise picks random good
        const merlinId = goods.find((id) => this.roles[id] === 'merlin');
        const target = merlinId && Math.random() < 0.32 ? merlinId : pickRandom(goods);
        this.submitAssassinate(assassinId, target);
      }, 2800);
    } else {
      this.schedule(() => {
        if (this.phase === 'assassinate') {
          const goods = this.playerOrder.filter((id) => !this.isEvil(id));
          this.submitAssassinate(assassinId, pickRandom(goods));
        }
      }, 35000);
    }
  }

  submitAssassinate(playerId, targetId) {
    if (this.phase !== 'assassinate') return;
    if (playerId !== this.getAssassinId()) return;
    if (!this.playerOrder.includes(targetId) || this.isEvil(targetId)) return;

    this.clearTimers();
    this.assassinatedId = targetId;
    const targetName = this.getPlayer(targetId)?.nickname;
    if (this.roles[targetId] === 'merlin') {
      this.finishGame('evil', `🗡️ 刺客精准刺杀了梅林（${targetName}）！红方上演惊天逆转！`);
    } else {
      const merlinId = this.playerOrder.find((id) => this.roles[id] === 'merlin');
      const merlinName = this.getPlayer(merlinId)?.nickname;
      this.finishGame(
        'good',
        `🛡️ 刺客刺杀了 ${targetName}（${AVALON_ROLE_META[this.roles[targetId]].name}），真正的梅林是 ${merlinName}！蓝方守护王国大获全胜！`
      );
    }
  }

  finishGame(winner, reason) {
    this.clearTimers();
    this.phase = 'finished';
    this.winner = winner;
    this.winReason = reason;
    this.addLog(reason);

    const winnerIds = this.playerOrder.filter(
      (id) => AVALON_ROLE_META[this.roles[id]].team === winner
    );
    const scores = {};
    for (const id of this.playerOrder) {
      scores[id] = winnerIds.includes(id) ? 150 : 40;
    }

    this.room.broadcastState();
    this.onGameOver({
      winnerIds,
      scores,
      summary: winner === 'good' ? '蓝方正义阵营获胜' : '红方莫德雷德阵营获胜',
    });
  }

  handleAction(playerId, action) {
    switch (action.type) {
      case 'propose_team':
        this.proposeTeam(playerId, action.teamIds || []);
        break;
      case 'vote_team':
        this.submitTeamVote(playerId, action.vote);
        break;
      case 'quest_card':
        this.submitQuestCard(playerId, action.card);
        break;
      case 'assassinate':
        this.submitAssassinate(playerId, action.targetId);
        break;
      case 'chat': {
        const text = String(action.text || '').trim().slice(0, 80);
        const p = this.getPlayer(playerId);
        if (text && p) {
          this.addLog(text, 'chat', p);
          this.room.broadcastState();
        }
        break;
      }
      default:
        break;
    }
  }

  getStateFor(playerId) {
    const finished = this.phase === 'finished';
    const vision = this.getVisionFor(playerId);
    const myRoleKey = this.roles[playerId];
    const myRoleMeta = AVALON_ROLE_META[myRoleKey];

    const players = this.playerOrder.map((id, idx) => {
      const p = this.getPlayer(id);
      return {
        id,
        seat: idx + 1,
        nickname: p?.nickname || '',
        avatar: p?.avatar,
        isBot: Boolean(p?.isBot),
        isLeader: id === this.getLeaderId(),
        onProposedTeam: this.proposedTeam.includes(id),
        hasVoted: Boolean(this.teamVotes[id]),
        votedChoice:
          this.phase === 'vote_result' || finished
            ? this.teamVotes[id] || null
            : id === playerId
            ? this.teamVotes[id] || null
            : null,
        hasSubmittedQuest: Boolean(this.questCards[id]),
        visionTag: vision[id] || null,
        revealedRole: finished
          ? { key: this.roles[id], ...AVALON_ROLE_META[this.roles[id]] }
          : this.phase === 'assassinate' && id === this.getAssassinId()
          ? { key: 'assassin', ...AVALON_ROLE_META.assassin }
          : null,
      };
    });

    return {
      gameType: 'avalon',
      phase: this.phase,
      questIndex: this.questIndex,
      questSizes: this.config.sizes,
      twoFailOn4: this.config.twoFailOn4,
      requiredTeamSize: this.getRequiredTeamSize(),
      failsRequired: this.getFailsRequired(),
      rejectTrack: this.rejectTrack,
      questResults: this.questResults,
      leaderId: this.getLeaderId(),
      assassinId: this.phase === 'assassinate' || finished ? this.getAssassinId() : null,
      assassinatedId: this.assassinatedId,
      proposedTeam: this.proposedTeam,
      myRole: { key: myRoleKey, ...myRoleMeta },
      myVote: this.teamVotes[playerId] || null,
      myQuestCard: this.questCards[playerId] || null,
      lastVoteHistory: this.lastVoteHistory,
      lastQuestReveal: this.lastQuestReveal,
      players,
      chatLog: this.chatLog.slice(-50),
      phaseEndAt: this.phaseEndAt,
      winner: this.winner,
      winReason: this.winReason,
    };
  }
}
