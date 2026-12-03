import { shuffle, pickRandom } from './catalog.js';
import { UNDERCOVER_PAIRS } from './undercoverWordBank.js';

export class UndercoverGameEngine {
  constructor(room, onGameOver) {
    this.room = room;
    this.onGameOver = onGameOver;
    this.timers = [];
    this.destroyed = false;

    const settings = room.settings.undercover || {};
    this.enableBlank = Boolean(settings.enableBlank);

    const n = room.players.length;
    const defaultUndercovers = n >= 7 ? 2 : 1;
    const undercoverCount = Math.min(
      Math.max(1, Number(settings.undercoverCount) || defaultUndercovers),
      Math.floor((n - 1) / 2)
    );
    const blankCount = this.enableBlank && n >= 6 ? 1 : 0;

    // Choose a random pair and randomly swap which side is civilian vs undercover
    const pair = pickRandom(UNDERCOVER_PAIRS);
    const flip = Math.random() < 0.5;
    this.civilianSide = flip ? pair.a : pair.b;
    this.undercoverSide = flip ? pair.b : pair.a;
    this.category = pair.category;

    // Assign roles
    const ids = shuffle(room.players.map((p) => p.id));
    this.roles = {}; // id -> 'civilian' | 'undercover' | 'blank'
    this.words = {}; // id -> string
    ids.forEach((id, idx) => {
      if (idx < undercoverCount) {
        this.roles[id] = 'undercover';
        this.words[id] = this.undercoverSide.word;
      } else if (idx < undercoverCount + blankCount) {
        this.roles[id] = 'blank';
        this.words[id] = '（白板 · 无词语）';
      } else {
        this.roles[id] = 'civilian';
        this.words[id] = this.civilianSide.word;
      }
    });

    this.aliveIds = new Set(room.players.map((p) => p.id));
    this.eliminated = []; // { playerId, role, round, votes }
    this.round = 1;
    this.phase = 'speaking'; // speaking | voting | vote_result | finished
    this.speakOrder = [];
    this.currentSpeakerIdx = 0;
    this.speeches = []; // { round, playerId, nickname, avatar, text }
    this.votes = {}; // voterId -> targetId
    this.lastVoteResult = null;
    this.usedClues = { civilian: new Set(), undercover: new Set() };
    this.winner = null; // 'civilian' | 'undercover'
    this.phaseEndAt = 0;
    this.systemLog = [
      `游戏开始！共 ${n} 名玩家，其中潜伏着 ${undercoverCount} 名卧底${blankCount ? ` 和 ${blankCount} 名白板` : ''}。`,
    ];
  }

  start() {
    this.startSpeakingRound();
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

  startSpeakingRound() {
    this.clearTimers();
    this.phase = 'speaking';
    this.votes = {};
    this.speakOrder = shuffle([...this.aliveIds]);
    this.currentSpeakerIdx = 0;
    this.systemLog.push(`第 ${this.round} 轮发言开始，请依次用一句话描述你的词语！`);
    this.advanceSpeaker();
  }

  getCurrentSpeakerId() {
    return this.speakOrder[this.currentSpeakerIdx] || null;
  }

  advanceSpeaker() {
    this.clearTimers();
    while (
      this.currentSpeakerIdx < this.speakOrder.length &&
      !this.aliveIds.has(this.speakOrder[this.currentSpeakerIdx])
    ) {
      this.currentSpeakerIdx += 1;
    }

    if (this.currentSpeakerIdx >= this.speakOrder.length) {
      this.startVotingPhase();
      return;
    }

    const speakerId = this.getCurrentSpeakerId();
    const speaker = this.getPlayer(speakerId);
    this.phaseEndAt = Date.now() + 45000;
    this.room.broadcastState();

    if (speaker?.isBot) {
      this.schedule(() => {
        this.submitSpeech(speakerId, this.generateBotClue(speakerId));
      }, 1400 + Math.floor(Math.random() * 1400));
    } else {
      this.schedule(() => {
        if (this.phase === 'speaking' && this.getCurrentSpeakerId() === speakerId) {
          this.submitSpeech(speakerId, '这个东西挺常见的，大家应该都熟悉。');
        }
      }, 45000);
    }
  }

  generateBotClue(playerId) {
    const role = this.roles[playerId];
    if (role === 'blank') {
      const generic = [
        '大家说的都很贴切，我也觉得日常经常能见到。',
        '这个词挺生活化的，用起来很方便。',
        '我平时接触得也不少，大家应该不陌生。',
        '听前面几位描述，我觉得它挺受欢迎的。',
      ];
      return pickRandom(generic);
    }
    const side = role === 'civilian' ? this.civilianSide : this.undercoverSide;
    const used = this.usedClues[role];
    const available = side.clues.filter((c) => !used.has(c));
    const chosen = available.length ? pickRandom(available) : pickRandom(side.clues);
    used.add(chosen);
    return chosen;
  }

  submitSpeech(playerId, rawText) {
    if (this.phase !== 'speaking') return;
    if (playerId !== this.getCurrentSpeakerId()) return;

    const player = this.getPlayer(playerId);
    if (!player) return;

    let text = String(rawText || '').trim().slice(0, 60);
    if (!text) return;

    // Prevent human accidentally typing their own exact word
    const myWord = this.words[playerId];
    if (!player.isBot && this.roles[playerId] !== 'blank' && myWord && text.includes(myWord)) {
      this.room.sendToPlayer(playerId, {
        type: 'error',
        message: `描述中不能直接包含你的词语「${myWord}」哦！请换一种说法。`,
      });
      return;
    }

    this.speeches.push({
      id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      round: this.round,
      playerId,
      nickname: player.nickname,
      avatar: player.avatar,
      text,
    });

    this.currentSpeakerIdx += 1;
    this.advanceSpeaker();
  }

  startVotingPhase() {
    this.clearTimers();
    this.phase = 'voting';
    this.votes = {};
    this.phaseEndAt = Date.now() + 30000;
    this.systemLog.push(`第 ${this.round} 轮发言结束，请投票放逐你认为最可疑的卧底！`);
    this.room.broadcastState();

    // Schedule bot votes
    const aliveBots = this.room.players.filter((p) => p.isBot && this.aliveIds.has(p.id));
    aliveBots.forEach((bot, idx) => {
      this.schedule(() => {
        if (this.phase !== 'voting' || this.votes[bot.id]) return;
        const target = this.chooseBotVoteTarget(bot.id);
        this.submitVote(bot.id, target);
      }, 1200 + idx * 550 + Math.floor(Math.random() * 800));
    });

    // Timeout fallback
    this.schedule(() => {
      if (this.phase === 'voting') {
        for (const id of this.aliveIds) {
          if (!this.votes[id]) {
            this.votes[id] = this.chooseBotVoteTarget(id);
          }
        }
        this.resolveVotes();
      }
    }, 30000);
  }

  chooseBotVoteTarget(botId) {
    const candidates = [...this.aliveIds].filter((id) => id !== botId);
    if (!candidates.length) return botId;

    const myRole = this.roles[botId];
    // Undercover avoids voting for fellow undercover; civilians have slight hunch toward undercover/blank
    const weighted = [];
    for (const cid of candidates) {
      const cRole = this.roles[cid];
      let weight = 2;
      if (myRole === 'undercover' && cRole === 'undercover') weight = 0.2;
      if (myRole === 'civilian' && cRole !== 'civilian') weight = 3.2;
      weighted.push({ id: cid, weight });
    }
    const total = weighted.reduce((s, w) => s + w.weight, 0);
    let r = Math.random() * total;
    for (const w of weighted) {
      r -= w.weight;
      if (r <= 0) return w.id;
    }
    return candidates[0];
  }

  submitVote(playerId, targetId) {
    if (this.phase !== 'voting') return;
    if (!this.aliveIds.has(playerId) || !this.aliveIds.has(targetId)) return;
    if (playerId === targetId) return;

    this.votes[playerId] = targetId;
    this.room.broadcastState();

    if (Object.keys(this.votes).length >= this.aliveIds.size) {
      this.resolveVotes();
    }
  }

  resolveVotes() {
    this.clearTimers();
    const tally = {};
    for (const targetId of Object.values(this.votes)) {
      tally[targetId] = (tally[targetId] || 0) + 1;
    }

    let maxVotes = 0;
    for (const c of Object.values(tally)) {
      if (c > maxVotes) maxVotes = c;
    }
    const topTargets = Object.keys(tally).filter((id) => tally[id] === maxVotes);

    let eliminatedId = null;
    let isTie = topTargets.length > 1;
    if (!isTie && topTargets.length === 1) {
      eliminatedId = topTargets[0];
    } else if (isTie) {
      // To keep party pacing crisp, randomly break ties OR announce平安夜 on round 1 tie
      eliminatedId = null;
    }

    this.phase = 'vote_result';
    this.phaseEndAt = Date.now() + 4500;

    if (eliminatedId) {
      this.aliveIds.delete(eliminatedId);
      const elimPlayer = this.getPlayer(eliminatedId);
      const role = this.roles[eliminatedId];
      this.eliminated.push({
        playerId: eliminatedId,
        nickname: elimPlayer?.nickname || '',
        role,
        round: this.round,
        votes: maxVotes,
      });
      this.lastVoteResult = {
        round: this.round,
        tally,
        votes: { ...this.votes },
        eliminatedId,
        eliminatedName: elimPlayer?.nickname,
        eliminatedRole: role,
        isTie: false,
      };
      const roleLabel = role === 'undercover' ? '卧底' : role === 'blank' ? '白板' : '平民';
      this.systemLog.push(
        `第 ${this.round} 轮投票结果：${elimPlayer?.nickname} 以 ${maxVotes} 票出局！其身份是【${roleLabel}】。`
      );
    } else {
      this.lastVoteResult = {
        round: this.round,
        tally,
        votes: { ...this.votes },
        eliminatedId: null,
        isTie: true,
        tiedIds: topTargets,
      };
      this.systemLog.push(`第 ${this.round} 轮出现平票，无人出局！直接进入下一轮描述。`);
    }

    this.room.broadcastState();

    // Check victory conditions
    const aliveUndercovers = [...this.aliveIds].filter((id) => this.roles[id] === 'undercover');
    const aliveBlanks = [...this.aliveIds].filter((id) => this.roles[id] === 'blank');
    const aliveCivilians = [...this.aliveIds].filter((id) => this.roles[id] === 'civilian');
    const aliveSpecials = aliveUndercovers.length + aliveBlanks.length;

    let winner = null;
    if (aliveSpecials === 0) {
      winner = 'civilian';
    } else if (aliveSpecials >= aliveCivilians.length || this.aliveIds.size <= 2) {
      winner = 'undercover';
    }

    if (winner) {
      this.schedule(() => {
        this.finishGame(winner);
      }, 3800);
    } else {
      this.schedule(() => {
        this.round += 1;
        this.startSpeakingRound();
      }, 4500);
    }
  }

  finishGame(winner) {
    this.clearTimers();
    this.phase = 'finished';
    this.winner = winner;

    const winnerIds = this.room.players
      .filter((p) =>
        winner === 'civilian'
          ? this.roles[p.id] === 'civilian'
          : this.roles[p.id] !== 'civilian'
      )
      .map((p) => p.id);

    const scores = {};
    for (const p of this.room.players) {
      scores[p.id] = winnerIds.includes(p.id) ? 120 : 30;
    }

    this.systemLog.push(
      winner === 'civilian'
        ? `🎉 平民阵营大获全胜！平民词「${this.civilianSide.word}」 vs 卧底词「${this.undercoverSide.word}」`
        : `🕵️ 卧底阵营成功潜伏获胜！平民词「${this.civilianSide.word}」 vs 卧底词「${this.undercoverSide.word}」`
    );

    this.room.broadcastState();
    this.onGameOver({
      winnerIds,
      scores,
      summary: winner === 'civilian' ? '平民阵营获胜' : '卧底阵营逆袭获胜',
    });
  }

  handleAction(playerId, action) {
    switch (action.type) {
      case 'speak':
        this.submitSpeech(playerId, action.text);
        break;
      case 'vote':
        this.submitVote(playerId, action.targetId);
        break;
      default:
        break;
    }
  }

  getStateFor(playerId) {
    const finished = this.phase === 'finished';
    const players = this.room.players.map((p) => {
      const alive = this.aliveIds.has(p.id);
      const elim = this.eliminated.find((e) => e.playerId === p.id);
      return {
        id: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        isBot: p.isBot,
        alive,
        hasVoted: Boolean(this.votes[p.id]),
        role: finished || elim ? this.roles[p.id] : null,
        word: finished ? this.words[p.id] : null,
      };
    });

    return {
      gameType: 'undercover',
      phase: this.phase,
      round: this.round,
      category: this.category,
      myWord: this.words[playerId] || '',
      myRole: finished || !this.aliveIds.has(playerId) ? this.roles[playerId] : null,
      isBlank: this.roles[playerId] === 'blank',
      currentSpeakerId: this.phase === 'speaking' ? this.getCurrentSpeakerId() : null,
      speakOrder: this.speakOrder,
      speeches: this.speeches,
      myVote: this.votes[playerId] || null,
      votedCount: Object.keys(this.votes).length,
      aliveCount: this.aliveIds.size,
      lastVoteResult: this.lastVoteResult,
      players,
      phaseEndAt: this.phaseEndAt,
      winner: this.winner,
      revealedWords: finished
        ? { civilian: this.civilianSide.word, undercover: this.undercoverSide.word }
        : null,
      systemLog: this.systemLog.slice(-30),
    };
  }
}
