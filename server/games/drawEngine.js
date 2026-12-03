import { shuffle, pickRandom } from './catalog.js';
import { DRAW_BLUEPRINTS, ALL_DRAW_WORDS, getBlueprint } from './drawWordBank.js';

export class DrawGameEngine {
  constructor(room, onGameOver) {
    this.room = room;
    this.onGameOver = onGameOver;
    this.timers = [];
    this.destroyed = false;

    const settings = room.settings.draw || {};
    this.totalRounds = Math.min(3, Math.max(1, Number(settings.rounds) || 2));
    this.drawSeconds = Math.min(120, Math.max(40, Number(settings.drawTime) || 75));

    this.turnOrder = shuffle(room.players.map((p) => p.id));
    this.round = 1;
    this.turnIndex = 0;
    this.phase = 'choosing'; // choosing | drawing | turn_summary | finished
    this.currentWord = null;
    this.wordChoices = [];
    this.usedWords = new Set();

    this.scores = {};
    for (const p of room.players) this.scores[p.id] = 0;

    this.guessedIds = new Set();
    this.turnScoreDelta = {};
    this.strokes = []; // { type: 'stroke' | 'fill', ... }
    this.chatLog = [];
    this.phaseEndAt = 0;
    this.hintRevealed = false;
    this.hintIndex = 0;
  }

  start() {
    this.startTurn();
  }

  clearTimers() {
    for (const t of this.timers) {
      clearTimeout(t);
      clearInterval(t);
    }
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

  getPainterId() {
    return this.turnOrder[this.turnIndex];
  }

  getPainter() {
    return this.room.players.find((p) => p.id === this.getPainterId());
  }

  addSystemLog(text, kind = 'system') {
    const entry = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      text,
      time: Date.now(),
    };
    this.chatLog.push(entry);
    if (this.chatLog.length > 100) this.chatLog.shift();
    this.room.broadcastGameEvent('draw_chat', entry);
  }

  startTurn() {
    this.clearTimers();
    this.guessedIds = new Set();
    this.turnScoreDelta = {};
    this.strokes = [];
    this.currentWord = null;
    this.hintRevealed = false;

    const painter = this.getPainter();
    if (!painter) {
      this.advanceTurn();
      return;
    }

    this.phase = 'choosing';
    // Bots draw from blueprints so players actually watch them draw real sketches!
    const pool = painter.isBot
      ? DRAW_BLUEPRINTS.filter((w) => !this.usedWords.has(w.word))
      : ALL_DRAW_WORDS.filter((w) => !this.usedWords.has(w.word));

    const fallbackPool = painter.isBot ? DRAW_BLUEPRINTS : ALL_DRAW_WORDS;
    const candidates = shuffle(pool.length >= 3 ? pool : fallbackPool).slice(0, 3);
    this.wordChoices = candidates.map((c) => ({ word: c.word, category: c.category }));

    this.phaseEndAt = Date.now() + 12000;
    this.addSystemLog(`第 ${this.round} 轮 · 轮到 ${painter.nickname} 选词作画！`);
    this.room.broadcastState();

    if (painter.isBot) {
      this.schedule(() => {
        const chosen = pickRandom(this.wordChoices);
        this.selectWord(painter.id, chosen.word);
      }, 1500);
    } else {
      this.schedule(() => {
        if (this.phase === 'choosing') {
          this.selectWord(painter.id, this.wordChoices[0].word);
        }
      }, 12000);
    }
  }

  selectWord(playerId, word) {
    if (this.phase !== 'choosing') return;
    if (playerId !== this.getPainterId()) return;
    const choice = this.wordChoices.find((c) => c.word === word) || this.wordChoices[0];
    if (!choice) return;

    this.clearTimers();
    this.currentWord = choice;
    this.usedWords.add(choice.word);
    this.phase = 'drawing';
    this.phaseEndAt = Date.now() + this.drawSeconds * 1000;
    this.hintIndex = Math.floor(Math.random() * choice.word.length);

    this.addSystemLog(
      `${this.getPainter()?.nickname} 已选好词语（${choice.category} · ${choice.word.length}个字），开始作画！`
    );
    this.room.broadcastState();

    // Reveal 1 character hint halfway through (if word length >= 2)
    if (choice.word.length >= 2) {
      this.schedule(() => {
        if (this.phase === 'drawing') {
          this.hintRevealed = true;
          this.addSystemLog(`提示时间到！词语包含「${choice.word[this.hintIndex]}」字。`, 'hint');
          this.room.broadcastState();
        }
      }, Math.floor(this.drawSeconds * 550));
    }

    // End turn timer
    this.schedule(() => {
      if (this.phase === 'drawing') {
        this.finishTurn();
      }
    }, this.drawSeconds * 1000);

    // If painter is bot, stream strokes!
    const painter = this.getPainter();
    if (painter?.isBot) {
      this.runBotDrawing(choice.word);
    }

    // Schedule bot guessers
    this.scheduleBotGuesses();
  }

  runBotDrawing(word) {
    const bp = getBlueprint(word);
    if (!bp) return;

    let delay = 700;
    for (const s of bp.strokes) {
      const strokeId = `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const chunkSize = 4;
      const pts = s.points;

      this.schedule(() => {
        if (this.phase !== 'drawing') return;
        const entry = {
          id: strokeId,
          type: 'stroke',
          color: s.color,
          width: s.width,
          points: pts.slice(0, Math.min(chunkSize, pts.length)),
        };
        this.strokes.push(entry);
        this.room.broadcastGameEvent('draw_stroke_start', entry);
      }, delay);

      let offset = chunkSize;
      while (offset < pts.length) {
        const slice = pts.slice(offset, offset + chunkSize);
        delay += 110;
        this.schedule(() => {
          if (this.phase !== 'drawing') return;
          const target = this.strokes.find((st) => st.id === strokeId);
          if (target) target.points.push(...slice);
          this.room.broadcastGameEvent('draw_stroke_points', { id: strokeId, points: slice });
        }, delay);
        offset += chunkSize;
      }
      delay += 380;
    }
  }

  scheduleBotGuesses() {
    const bots = this.room.players.filter((p) => p.isBot && p.id !== this.getPainterId());
    if (!bots.length) return;

    const painter = this.getPainter();
    const sameCat = ALL_DRAW_WORDS.filter(
      (w) => w.category === this.currentWord.category && w.word !== this.currentWord.word
    );
    const otherWords = ALL_DRAW_WORDS.filter((w) => w.word !== this.currentWord.word);

    bots.forEach((bot, idx) => {
      // First wrong guess
      const wrongDelay = 6500 + idx * 3200 + Math.floor(Math.random() * 5000);
      this.schedule(() => {
        if (this.phase !== 'drawing' || this.guessedIds.has(bot.id)) return;
        if (!painter?.isBot && this.strokes.length < 1) return;
        const guessWord =
          sameCat.length && Math.random() < 0.7
            ? pickRandom(sameCat).word
            : pickRandom(otherWords).word;
        this.handleGuess(bot.id, guessWord);
      }, wrongDelay);

      // Possible second guess (right or close)
      const secondDelay = 16000 + idx * 4500 + Math.floor(Math.random() * 14000);
      this.schedule(() => {
        if (this.phase !== 'drawing' || this.guessedIds.has(bot.id)) return;
        // Require real painter to have drawn at least 2 strokes before bots solve it
        if (!painter?.isBot && this.strokes.length < 2) return;
        const solveChance = painter?.isBot ? 0.65 : 0.78;
        if (Math.random() < solveChance) {
          this.handleGuess(bot.id, this.currentWord.word);
        } else {
          const guessWord = pickRandom(sameCat.length ? sameCat : otherWords).word;
          this.handleGuess(bot.id, guessWord);
        }
      }, secondDelay);
    });
  }

  handleAction(playerId, action) {
    switch (action.type) {
      case 'select_word':
        this.selectWord(playerId, action.word);
        break;
      case 'stroke_start':
        if (this.phase !== 'drawing' || playerId !== this.getPainterId()) return;
        {
          const entry = {
            id: action.id || `s_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            type: 'stroke',
            color: String(action.color || '#1F2937'),
            width: Math.min(40, Math.max(2, Number(action.width) || 6)),
            points: Array.isArray(action.points) ? action.points.slice(0, 32) : [],
          };
          this.strokes.push(entry);
          this.room.broadcastGameEvent('draw_stroke_start', entry, playerId);
        }
        break;
      case 'stroke_points':
        if (this.phase !== 'drawing' || playerId !== this.getPainterId()) return;
        {
          const target = this.strokes.find((s) => s.id === action.id);
          if (target && Array.isArray(action.points)) {
            target.points.push(...action.points);
            this.room.broadcastGameEvent(
              'draw_stroke_points',
              { id: action.id, points: action.points },
              playerId
            );
          }
        }
        break;
      case 'fill':
        if (this.phase !== 'drawing' || playerId !== this.getPainterId()) return;
        {
          const entry = {
            id: `f_${Date.now()}`,
            type: 'fill',
            color: String(action.color || '#FFFFFF'),
            x: Number(action.x),
            y: Number(action.y),
          };
          this.strokes.push(entry);
          this.room.broadcastGameEvent('draw_fill', entry, playerId);
        }
        break;
      case 'undo':
        if (this.phase !== 'drawing' || playerId !== this.getPainterId()) return;
        if (this.strokes.length > 0) {
          this.strokes.pop();
          this.room.broadcastGameEvent('draw_sync_canvas', { strokes: this.strokes });
        }
        break;
      case 'clear':
        if (this.phase !== 'drawing' || playerId !== this.getPainterId()) return;
        this.strokes = [];
        this.room.broadcastGameEvent('draw_sync_canvas', { strokes: [] });
        break;
      case 'guess':
        this.handleGuess(playerId, action.text);
        break;
      case 'skip_turn':
        if (this.phase === 'drawing' && playerId === this.getPainterId()) {
          this.addSystemLog(`${this.getPainter()?.nickname} 结束了本轮作画。`);
          this.finishTurn();
        }
        break;
      default:
        break;
    }
  }

  handleGuess(playerId, rawText) {
    const text = String(rawText || '').trim().slice(0, 40);
    if (!text) return;
    const player = this.room.players.find((p) => p.id === playerId);
    if (!player) return;

    const painterId = this.getPainterId();

    // During non-drawing phases, just broadcast normal chat
    if (this.phase !== 'drawing' || !this.currentWord) {
      const msg = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'chat',
        playerId,
        nickname: player.nickname,
        avatar: player.avatar,
        text,
        time: Date.now(),
      };
      this.chatLog.push(msg);
      this.room.broadcastGameEvent('draw_chat', msg);
      return;
    }

    const answer = this.currentWord.word;
    const normalizedText = text.replace(/\s+/g, '').toLowerCase();
    const normalizedAns = answer.replace(/\s+/g, '').toLowerCase();

    // Prevent painter or already-guessed players from leaking answer
    if (playerId === painterId || this.guessedIds.has(playerId)) {
      if (normalizedText.includes(normalizedAns)) {
        this.room.sendToPlayer(playerId, {
          type: 'game_event',
          event: 'draw_chat',
          payload: {
            id: `m_${Date.now()}`,
            kind: 'hint',
            text: '不能在聊天中剧透答案哦！',
            time: Date.now(),
          },
        });
        return;
      }
      const msg = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'chat',
        playerId,
        nickname: player.nickname,
        avatar: player.avatar,
        text,
        solved: true,
        time: Date.now(),
      };
      this.chatLog.push(msg);
      this.room.broadcastGameEvent('draw_chat', msg);
      return;
    }

    // Exact match!
    if (normalizedText === normalizedAns) {
      this.guessedIds.add(playerId);
      const order = this.guessedIds.size;
      const remainRatio = Math.max(0, (this.phaseEndAt - Date.now()) / (this.drawSeconds * 1000));
      const guessPoints = Math.round(50 + remainRatio * 50 + (order === 1 ? 20 : 0));
      const painterBonus = 25;

      this.scores[playerId] = (this.scores[playerId] || 0) + guessPoints;
      this.scores[painterId] = (this.scores[painterId] || 0) + painterBonus;
      this.turnScoreDelta[playerId] = (this.turnScoreDelta[playerId] || 0) + guessPoints;
      this.turnScoreDelta[painterId] = (this.turnScoreDelta[painterId] || 0) + painterBonus;

      const msg = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'correct',
        playerId,
        nickname: player.nickname,
        text: `🎉 ${player.nickname} 猜中了答案！（+${guessPoints} 分）`,
        time: Date.now(),
      };
      this.chatLog.push(msg);
      this.room.broadcastGameEvent('draw_chat', msg);
      this.room.broadcastState();

      // Check if everyone guessed
      const totalGuessers = this.room.players.filter((p) => p.id !== painterId).length;
      if (this.guessedIds.size >= totalGuessers) {
        this.addSystemLog('所有玩家都猜中啦！本回合提前结算！', 'correct');
        this.finishTurn();
      }
      return;
    }

    // Close match check (shares at least one character with answer)
    const shared = [...normalizedAns].some((ch) => normalizedText.includes(ch));
    const msg = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'chat',
      playerId,
      nickname: player.nickname,
      avatar: player.avatar,
      text,
      time: Date.now(),
    };
    this.chatLog.push(msg);
    this.room.broadcastGameEvent('draw_chat', msg);

    if (shared && answer.length >= 2) {
      this.room.sendToPlayer(playerId, {
        type: 'game_event',
        event: 'draw_chat',
        payload: {
          id: `m_${Date.now()}_close`,
          kind: 'hint',
          text: `💡 你的猜测「${text}」非常接近答案了！`,
          time: Date.now(),
        },
      });
    }
  }

  finishTurn() {
    this.clearTimers();
    if (this.phase === 'turn_summary' || this.phase === 'finished') return;
    this.phase = 'turn_summary';
    this.phaseEndAt = Date.now() + 4500;
    this.addSystemLog(`本轮答案揭晓：「${this.currentWord?.word}」`, 'reveal');
    this.room.broadcastState();

    this.schedule(() => {
      this.advanceTurn();
    }, 4500);
  }

  advanceTurn() {
    this.turnIndex += 1;
    if (this.turnIndex >= this.turnOrder.length) {
      this.turnIndex = 0;
      this.round += 1;
    }

    if (this.round > this.totalRounds) {
      this.phase = 'finished';
      this.clearTimers();
      const ranking = this.room.players
        .map((p) => ({
          id: p.id,
          nickname: p.nickname,
          avatar: p.avatar,
          isBot: p.isBot,
          score: this.scores[p.id] || 0,
        }))
        .sort((a, b) => b.score - a.score);
      const topScore = ranking[0]?.score || 0;
      const winnerIds = ranking.filter((r) => r.score === topScore && topScore > 0).map((r) => r.id);
      this.room.broadcastState();
      this.onGameOver({
        winnerIds,
        scores: this.scores,
        summary: `获胜者：${ranking[0]?.nickname || '无'}（${topScore} 分）`,
      });
      return;
    }

    this.startTurn();
  }

  getWordHintFor(playerId) {
    if (!this.currentWord) return '';
    if (
      playerId === this.getPainterId() ||
      this.guessedIds.has(playerId) ||
      this.phase === 'turn_summary' ||
      this.phase === 'finished'
    ) {
      return this.currentWord.word;
    }
    return [...this.currentWord.word]
      .map((ch, idx) => (this.hintRevealed && idx === this.hintIndex ? ch : '_'))
      .join(' ');
  }

  getStateFor(playerId) {
    const painterId = this.getPainterId();
    const ranking = this.room.players
      .map((p) => ({
        id: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        isBot: p.isBot,
        score: this.scores[p.id] || 0,
        delta: this.turnScoreDelta[p.id] || 0,
        guessed: this.guessedIds.has(p.id),
        isPainter: p.id === painterId,
      }))
      .sort((a, b) => b.score - a.score);

    return {
      gameType: 'draw',
      phase: this.phase,
      round: this.round,
      totalRounds: this.totalRounds,
      turnIndex: this.turnIndex,
      totalTurnsInRound: this.turnOrder.length,
      painterId,
      phaseEndAt: this.phaseEndAt,
      wordHint: this.getWordHintFor(playerId),
      wordCategory: this.currentWord?.category || '',
      wordLength: this.currentWord?.word.length || 0,
      wordChoices: playerId === painterId && this.phase === 'choosing' ? this.wordChoices : [],
      revealedWord:
        this.phase === 'turn_summary' || this.phase === 'finished' ? this.currentWord?.word : null,
      strokes: this.strokes,
      chatLog: this.chatLog.slice(-60),
      ranking,
      hasGuessed: this.guessedIds.has(playerId),
    };
  }
}
