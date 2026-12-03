import { pickRandom } from './catalog.js';
import { MONOPOLY_MAPS, CHANCE_CARDS, FATE_CARDS } from './monopolyMaps.js';

const TOKEN_COLORS = [
  '#FF6B4A',
  '#2563EB',
  '#059669',
  '#7C3AED',
  '#D97706',
  '#EC4899',
  '#0891B2',
  '#475569',
];

const START_CASH = 15000;
const PASS_GO_SALARY = 2000;
const LAND_GO_BONUS = 2500;
const BAIL_COST = 500;

export class MonopolyGameEngine {
  constructor(room, onGameOver) {
    this.room = room;
    this.onGameOver = onGameOver;
    this.timers = [];
    this.destroyed = false;

    const settings = room.settings.monopoly || {};
    this.mapId = MONOPOLY_MAPS[settings.mapId] ? settings.mapId : 'china';
    this.map = MONOPOLY_MAPS[this.mapId];
    const configuredRounds = Number(settings.maxRounds);
    this.maxRounds = [0, 15, 25, 40].includes(configuredRounds) ? configuredRounds : 20;

    this.players = room.players.map((p, idx) => ({
      id: p.id,
      nickname: p.nickname,
      avatar: p.avatar,
      isBot: p.isBot,
      tokenColor: TOKEN_COLORS[idx % TOKEN_COLORS.length],
      cash: START_CASH,
      pos: 0,
      inJail: false,
      jailTurns: 0,
      jailCards: 0,
      bankrupt: false,
    }));

    this.ownership = {}; // tileIndex -> { ownerId, level: 0..3 }
    this.pot = 1000; // Free Parking Jackpot
    this.round = 1;
    this.turnIdx = 0;
    this.consecutiveDoubles = 0;
    this.pendingExtraTurn = false;

    this.phase = 'waiting_roll'; // waiting_roll | awaiting_decision | finished
    this.lastDice = null; // { d1, d2, sum, isDouble, playerId }
    this.pendingDecision = null; // { kind: 'buy' | 'upgrade', tileIndex, price }
    this.lastCard = null; // { deck: 'chance'|'fate', title, desc, playerName }
    this.lastEventBanner = '';
    this.phaseEndAt = 0;
    this.winnerId = null;

    this.log = [
      {
        id: `mp_${Date.now()}`,
        kind: 'system',
        text: `🎲 《大富翁 · ${this.map.name}》开局！每人持有 ¥${START_CASH.toLocaleString()}，免费停车初始奖池 ¥${this.pot.toLocaleString()}！`,
        time: Date.now(),
      },
    ];
  }

  start() {
    this.beginTurn();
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
    return this.players.find((p) => p.id === id);
  }

  getCurrentPlayer() {
    return this.players[this.turnIdx];
  }

  addLog(text, kind = 'system', player = null) {
    this.log.push({
      id: `mp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      text,
      playerId: player?.id || null,
      nickname: player?.nickname || null,
      time: Date.now(),
    });
    if (this.log.length > 90) this.log.shift();
  }

  hasColorMonopoly(ownerId, group) {
    const groupTiles = this.map.tiles.filter((t) => t.type === 'property' && t.group === group);
    return (
      groupTiles.length > 0 &&
      groupTiles.every((t) => this.ownership[t.index]?.ownerId === ownerId)
    );
  }

  calculateRent(tileIndex) {
    const tile = this.map.tiles[tileIndex];
    const own = this.ownership[tileIndex];
    if (!tile || tile.type !== 'property' || !own) return 0;
    const base = tile.rents[own.level] || tile.rents[0];
    const monopoly = this.hasColorMonopoly(own.ownerId, tile.group);
    return monopoly ? base * 2 : base;
  }

  calculateNetWorth(player) {
    if (player.bankrupt) return 0;
    let total = player.cash;
    for (const [idxStr, own] of Object.entries(this.ownership)) {
      if (own.ownerId === player.id) {
        const tile = this.map.tiles[Number(idxStr)];
        if (tile) {
          total += tile.price + own.level * tile.buildCost;
        }
      }
    }
    return total;
  }

  beginTurn() {
    this.clearTimers();
    if (this.checkGameEnd()) return;

    // Skip bankrupt players
    let guard = 0;
    while (this.players[this.turnIdx]?.bankrupt && guard < this.players.length) {
      this.turnIdx = (this.turnIdx + 1) % this.players.length;
      if (this.turnIdx === 0) this.round += 1;
      guard += 1;
    }

    if (this.checkGameEnd()) return;

    const cur = this.getCurrentPlayer();
    this.phase = 'waiting_roll';
    this.pendingDecision = null;
    this.phaseEndAt = Date.now() + 35000;
    this.room.broadcastState();

    if (cur.isBot) {
      this.schedule(() => {
        if (this.phase !== 'waiting_roll' || this.getCurrentPlayer()?.id !== cur.id) return;
        if (cur.inJail) {
          if (cur.jailCards > 0) {
            this.handleUseJailCard(cur.id);
            return;
          }
          if (cur.cash >= 4000) {
            this.handlePayBail(cur.id);
            return;
          }
        }
        this.handleRoll(cur.id);
      }, 1150);
    } else {
      this.schedule(() => {
        if (this.phase === 'waiting_roll' && this.getCurrentPlayer()?.id === cur.id) {
          this.handleRoll(cur.id);
        }
      }, 35000);
    }
  }

  handlePayBail(playerId) {
    const p = this.getCurrentPlayer();
    if (this.phase !== 'waiting_roll' || !p || p.id !== playerId || !p.inJail) return;
    if (p.cash < BAIL_COST) {
      this.room.sendToPlayer(playerId, { type: 'error', message: '现金不足 ¥500，无法保释！' });
      return;
    }
    p.cash -= BAIL_COST;
    this.pot += BAIL_COST;
    p.inJail = false;
    p.jailTurns = 0;
    this.lastEventBanner = `🔑 ${p.nickname} 缴纳 ¥${BAIL_COST} 保释金重获自由！`;
    this.addLog(this.lastEventBanner, 'event');
    this.handleRoll(playerId);
  }

  handleUseJailCard(playerId) {
    const p = this.getCurrentPlayer();
    if (this.phase !== 'waiting_roll' || !p || p.id !== playerId || !p.inJail) return;
    if (p.jailCards <= 0) return;
    p.jailCards -= 1;
    p.inJail = false;
    p.jailTurns = 0;
    this.lastEventBanner = `🎫 ${p.nickname} 使用「保释免罪卡」立刻走出监狱！`;
    this.addLog(this.lastEventBanner, 'event');
    this.handleRoll(playerId);
  }

  handleRoll(playerId) {
    const p = this.getCurrentPlayer();
    if (this.phase !== 'waiting_roll' || !p || p.id !== playerId) return;

    this.clearTimers();
    this.lastCard = null;

    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    const sum = d1 + d2;
    const isDouble = d1 === d2;
    this.lastDice = { d1, d2, sum, isDouble, playerId: p.id };

    // Jail check
    if (p.inJail) {
      if (isDouble) {
        p.inJail = false;
        p.jailTurns = 0;
        this.pendingExtraTurn = false;
        this.lastEventBanner = `🎉 ${p.nickname} 掷出对子 ${d1}+${d2} 成功越狱，前进 ${sum} 步！`;
        this.addLog(this.lastEventBanner, 'event');
        this.movePlayer(p, sum, true);
        return;
      }
      p.jailTurns += 1;
      if (p.jailTurns >= 2) {
        p.inJail = false;
        p.jailTurns = 0;
        this.chargePlayer(p, BAIL_COST, null, '强制保释出狱');
        if (!p.bankrupt) {
          this.lastEventBanner = `🏛️ ${p.nickname} 刑满缴费出狱，按点数 ${sum} 前进！`;
          this.addLog(this.lastEventBanner, 'event');
          this.movePlayer(p, sum, true);
        } else {
          this.finishCurrentTurn();
        }
        return;
      }
      this.lastEventBanner = `🏛️ ${p.nickname} 掷出 ${d1}+${d2}（非对子），留在监狱反思（${p.jailTurns}/2）`;
      this.addLog(this.lastEventBanner, 'system');
      this.pendingExtraTurn = false;
      this.room.broadcastState();
      this.schedule(() => this.finishCurrentTurn(), 1300);
      return;
    }

    // Normal doubles check
    if (isDouble) {
      this.consecutiveDoubles += 1;
      if (this.consecutiveDoubles >= 3) {
        this.sendToJail(p, '连续掷出 3 次对子，涉嫌超速飙车被送进监狱！');
        this.finishCurrentTurn();
        return;
      }
      this.pendingExtraTurn = true;
    } else {
      this.consecutiveDoubles = 0;
      this.pendingExtraTurn = false;
    }

    this.movePlayer(p, sum, true);
  }

  sendToJail(player, reason) {
    player.pos = 6; // Jail tile index
    player.inJail = true;
    player.jailTurns = 0;
    this.consecutiveDoubles = 0;
    this.pendingExtraTurn = false;
    this.lastEventBanner = `🚔 ${player.nickname}：${reason}`;
    this.addLog(this.lastEventBanner, 'danger');
  }

  movePlayer(player, steps, allowPassGo = true) {
    const total = this.map.tiles.length;
    const oldPos = player.pos;
    const nextPos = ((oldPos + steps) % total + total) % total;

    if (allowPassGo && steps > 0 && oldPos + steps >= total) {
      const bonus = nextPos === 0 ? LAND_GO_BONUS : PASS_GO_SALARY;
      player.cash += bonus;
      this.addLog(
        `💰 ${player.nickname} ${nextPos === 0 ? '精准落脚起点' : '经过起点'}，领取 ¥${bonus.toLocaleString()} 薪水！`,
        'gain'
      );
    }

    player.pos = nextPos;
    this.resolveLanding(player);
  }

  resolveLanding(player) {
    const tile = this.map.tiles[player.pos];
    if (!tile) {
      this.finishCurrentTurn();
      return;
    }

    if (tile.type === 'go') {
      this.lastEventBanner = `🏁 ${player.nickname} 抵达【${tile.name}】，财源滚滚！`;
      this.room.broadcastState();
      this.schedule(() => this.finishCurrentTurn(), 1100);
      return;
    }

    if (tile.type === 'jail') {
      this.lastEventBanner = `🏛️ ${player.nickname} 路过监狱探监，喝杯茶继续出发！`;
      this.addLog(this.lastEventBanner, 'system');
      this.room.broadcastState();
      this.schedule(() => this.finishCurrentTurn(), 1000);
      return;
    }

    if (tile.type === 'goto_jail') {
      this.sendToJail(player, '踩中警署关卡，直接被送进监狱！');
      this.room.broadcastState();
      this.schedule(() => this.finishCurrentTurn(), 1300);
      return;
    }

    if (tile.type === 'tax') {
      this.pot += tile.amount;
      this.chargePlayer(player, tile.amount, null, `缴纳【${tile.name}】`);
      this.lastEventBanner = `💸 ${player.nickname} 踩中【${tile.name}】，缴税 ¥${tile.amount.toLocaleString()}（奖金池增至 ¥${this.pot.toLocaleString()}）`;
      this.room.broadcastState();
      this.schedule(() => this.finishCurrentTurn(), 1300);
      return;
    }

    if (tile.type === 'parking') {
      const prize = this.pot;
      player.cash += prize;
      this.pot = 500; // reset base pot
      this.lastEventBanner = `🅿️ 大奖爆棚！${player.nickname} 踩中免费停车，独吞 ¥${prize.toLocaleString()} 奖金池！`;
      this.addLog(this.lastEventBanner, 'gain');
      this.room.broadcastState();
      this.schedule(() => this.finishCurrentTurn(), 1500);
      return;
    }

    if (tile.type === 'chance' || tile.type === 'fate') {
      const deck = tile.type === 'chance' ? CHANCE_CARDS : FATE_CARDS;
      const card = pickRandom(deck);
      this.applyCard(player, tile.type, card);
      return;
    }

    if (tile.type === 'property') {
      const own = this.ownership[tile.index];
      // Unowned property
      if (!own) {
        if (player.cash >= tile.price) {
          this.phase = 'awaiting_decision';
          this.pendingDecision = {
            kind: 'buy',
            tileIndex: tile.index,
            tileName: tile.name,
            price: tile.price,
            color: tile.color,
          };
          this.lastEventBanner = `🏠 ${player.nickname} 来到无主地产【${tile.name}】（售价 ¥${tile.price.toLocaleString()}）`;
          this.phaseEndAt = Date.now() + 25000;
          this.room.broadcastState();
          this.scheduleDecisionFallback(player);
          return;
        }
        this.lastEventBanner = `${player.nickname} 路过【${tile.name}】，但手头现金不足购买。`;
        this.addLog(this.lastEventBanner, 'system');
        this.room.broadcastState();
        this.schedule(() => this.finishCurrentTurn(), 1100);
        return;
      }

      // Own property -> offer upgrade!
      if (own.ownerId === player.id) {
        if (own.level < 3 && player.cash >= tile.buildCost) {
          this.phase = 'awaiting_decision';
          this.pendingDecision = {
            kind: 'upgrade',
            tileIndex: tile.index,
            tileName: tile.name,
            price: tile.buildCost,
            nextLevel: own.level + 1,
            color: tile.color,
          };
          this.lastEventBanner = `🏗️ ${player.nickname} 回到自家【${tile.name}】，可花费 ¥${tile.buildCost.toLocaleString()} 升级建筑！`;
          this.phaseEndAt = Date.now() + 25000;
          this.room.broadcastState();
          this.scheduleDecisionFallback(player);
          return;
        }
        this.lastEventBanner = `🏡 ${player.nickname} 回到自家【${tile.name}】巡视一圈，心情舒畅！`;
        this.room.broadcastState();
        this.schedule(() => this.finishCurrentTurn(), 1000);
        return;
      }

      // Someone else's property -> PAY RENT!
      const owner = this.getPlayer(own.ownerId);
      if (owner && !owner.bankrupt) {
        const rent = this.calculateRent(tile.index);
        const monopoly = this.hasColorMonopoly(owner.id, tile.group);
        this.chargePlayer(
          player,
          rent,
          owner,
          `踩中 ${owner.nickname} 的【${tile.name}】${monopoly ? '（同色垄断×2！）' : ''}`
        );
        this.lastEventBanner = `💰 ${player.nickname} 向 ${owner.nickname} 支付【${tile.name}】租金 ¥${rent.toLocaleString()}${monopoly ? '（垄断翻倍！）' : ''}`;
      }
      this.room.broadcastState();
      this.schedule(() => this.finishCurrentTurn(), 1450);
    }
  }

  applyCard(player, deckType, card) {
    this.lastCard = {
      deck: deckType,
      title: card.title,
      desc: card.desc,
      playerName: player.nickname,
    };
    this.lastEventBanner = `${deckType === 'chance' ? '✨ 机会卡' : '🎴 命运卡'} · ${player.nickname} 抽到【${card.title}】`;
    this.addLog(`${this.lastEventBanner}：${card.desc}`, 'card');

    switch (card.effect) {
      case 'gain':
        player.cash += card.amount;
        break;
      case 'pay_pot':
        this.pot += card.amount;
        this.chargePlayer(player, card.amount, null, card.title);
        break;
      case 'goto_go':
        player.pos = 0;
        player.cash += PASS_GO_SALARY;
        break;
      case 'goto_jail':
        this.sendToJail(player, card.title);
        break;
      case 'jail_card':
        player.jailCards += 1;
        break;
      case 'collect_all': {
        let collected = 0;
        for (const other of this.players) {
          if (other.id !== player.id && !other.bankrupt) {
            const pay = Math.min(other.cash, card.amount);
            other.cash -= pay;
            collected += pay;
          }
        }
        player.cash += collected;
        break;
      }
      case 'pay_all': {
        const others = this.players.filter((o) => o.id !== player.id && !o.bankrupt);
        const totalPay = others.length * card.amount;
        this.chargePlayer(player, totalPay, null, card.title);
        for (const o of others) o.cash += card.amount;
        break;
      }
      case 'per_property': {
        const count = Object.values(this.ownership).filter((o) => o.ownerId === player.id).length;
        const gain = Math.max(card.min || 0, count * card.amount);
        player.cash += gain;
        break;
      }
      case 'house_repair': {
        const houses = Object.values(this.ownership)
          .filter((o) => o.ownerId === player.id)
          .reduce((s, o) => s + o.level, 0);
        if (houses > 0) {
          const cost = houses * card.amount;
          this.pot += cost;
          this.chargePlayer(player, cost, null, `${card.title}（${houses}栋建筑）`);
        }
        break;
      }
      case 'free_upgrade': {
        const mine = Object.entries(this.ownership).filter(
          ([, o]) => o.ownerId === player.id && o.level < 3
        );
        if (mine.length > 0) {
          const [idxStr, own] = pickRandom(mine);
          own.level += 1;
          const tName = this.map.tiles[Number(idxStr)]?.name;
          this.addLog(`🏗️ ${player.nickname} 的【${tName}】免费升至 Lv.${own.level}！`, 'gain');
        } else {
          player.cash += card.fallback || 800;
        }
        break;
      }
      case 'move_back':
        this.room.broadcastState();
        this.schedule(() => {
          this.movePlayer(player, -card.steps, false);
        }, 1200);
        return;
      default:
        break;
    }

    this.room.broadcastState();
    this.schedule(() => this.finishCurrentTurn(), 1650);
  }

  scheduleDecisionFallback(player) {
    if (player.isBot) {
      this.schedule(() => {
        if (this.phase !== 'awaiting_decision' || !this.pendingDecision) return;
        const dec = this.pendingDecision;
        const tile = this.map.tiles[dec.tileIndex];
        let shouldAccept = false;

        if (dec.kind === 'buy') {
          // Check if buying completes a color set
          const siblingOwned = this.map.tiles.some(
            (t) =>
              t.type === 'property' &&
              t.group === tile.group &&
              t.index !== tile.index &&
              this.ownership[t.index]?.ownerId === player.id
          );
          const minReserve = siblingOwned ? 400 : 1600;
          shouldAccept = player.cash - dec.price >= minReserve;
        } else if (dec.kind === 'upgrade') {
          shouldAccept = player.cash - dec.price >= 2400;
        }

        this.handleDecision(player.id, shouldAccept ? 'accept' : 'skip');
      }, 1050);
    } else {
      this.schedule(() => {
        if (this.phase === 'awaiting_decision' && this.getCurrentPlayer()?.id === player.id) {
          this.handleDecision(player.id, 'skip');
        }
      }, 25000);
    }
  }

  handleDecision(playerId, choice) {
    const p = this.getCurrentPlayer();
    if (this.phase !== 'awaiting_decision' || !p || p.id !== playerId || !this.pendingDecision) {
      return;
    }
    this.clearTimers();

    const dec = this.pendingDecision;
    const tile = this.map.tiles[dec.tileIndex];

    if (choice === 'accept') {
      if (dec.kind === 'buy' && !this.ownership[dec.tileIndex] && p.cash >= dec.price) {
        p.cash -= dec.price;
        this.ownership[dec.tileIndex] = { ownerId: p.id, level: 0 };
        const mono = this.hasColorMonopoly(p.id, tile.group);
        this.lastEventBanner = `🎉 ${p.nickname} 以 ¥${dec.price.toLocaleString()} 买下【${tile.name}】${mono ? '，达成同色街区垄断（租金×2）！' : '！'}`;
        this.addLog(this.lastEventBanner, 'gain');
      } else if (
        dec.kind === 'upgrade' &&
        this.ownership[dec.tileIndex]?.ownerId === p.id &&
        this.ownership[dec.tileIndex].level < 3 &&
        p.cash >= dec.price
      ) {
        p.cash -= dec.price;
        this.ownership[dec.tileIndex].level += 1;
        const lv = this.ownership[dec.tileIndex].level;
        const lvName = lv === 1 ? '温馨小屋' : lv === 2 ? '豪华别墅' : '五星地标酒店';
        this.lastEventBanner = `🏗️ ${p.nickname} 在【${tile.name}】建成「${lvName}」（Lv.${lv}）！`;
        this.addLog(this.lastEventBanner, 'gain');
      }
    } else {
      this.addLog(`${p.nickname} 放弃了【${tile.name}】的交易机会。`, 'system');
    }

    this.pendingDecision = null;
    this.room.broadcastState();
    this.schedule(() => this.finishCurrentTurn(), 900);
  }

  chargePlayer(player, amount, creditor = null, reason = '') {
    player.cash -= amount;
    if (creditor) {
      creditor.cash += amount;
    }

    // Auto-sell lowest properties at 60% if cash dips negative
    while (player.cash < 0) {
      const ownedEntries = Object.entries(this.ownership)
        .filter(([, o]) => o.ownerId === player.id)
        .map(([idxStr, o]) => {
          const tile = this.map.tiles[Number(idxStr)];
          const value = Math.round((tile.price + o.level * tile.buildCost) * 0.6);
          return { idx: Number(idxStr), name: tile.name, value };
        })
        .sort((a, b) => a.value - b.value);

      if (ownedEntries.length === 0) break;
      const sold = ownedEntries[0];
      delete this.ownership[sold.idx];
      player.cash += sold.value;
      this.addLog(
        `🏦 ${player.nickname} 现金周转紧张，自动变卖【${sold.name}】筹集 ¥${sold.value.toLocaleString()}！`,
        'danger'
      );
    }

    if (player.cash < 0) {
      if (creditor) {
        // Adjust overpayment if debtor couldn't fully cover
        creditor.cash = Math.max(0, creditor.cash + player.cash);
      }
      player.cash = 0;
      player.bankrupt = true;
      for (const [idxStr, o] of Object.entries(this.ownership)) {
        if (o.ownerId === player.id) delete this.ownership[Number(idxStr)];
      }
      this.addLog(`💥 ${player.nickname} 因${reason}无力偿还，宣告破产出局！`, 'danger');
    } else {
      this.addLog(
        `💸 ${player.nickname} ${reason}支出 ¥${amount.toLocaleString()}`,
        'system'
      );
    }
  }

  finishCurrentTurn() {
    this.clearTimers();
    if (this.checkGameEnd()) return;

    const cur = this.getCurrentPlayer();
    if (this.pendingExtraTurn && cur && !cur.bankrupt && !cur.inJail) {
      this.pendingExtraTurn = false;
      this.addLog(`🎲 ${cur.nickname} 刚刚掷出对子，获得额外一次掷骰机会！`, 'event');
      this.beginTurn();
      return;
    }

    this.consecutiveDoubles = 0;
    this.pendingExtraTurn = false;

    const prevIdx = this.turnIdx;
    this.turnIdx = (this.turnIdx + 1) % this.players.length;
    if (this.turnIdx <= prevIdx) {
      this.round += 1;
    }

    this.beginTurn();
  }

  checkGameEnd() {
    const alive = this.players.filter((p) => !p.bankrupt);
    const hitRoundCap = this.maxRounds > 0 && this.round > this.maxRounds;

    if (alive.length <= 1 || hitRoundCap) {
      this.clearTimers();
      this.phase = 'finished';
      const ranking = this.getRanking();
      const top = ranking[0];
      this.winnerId = top?.id || null;
      const reason =
        alive.length <= 1
          ? `🏆 仅剩 ${top?.nickname} 屹立不倒，成为终极商业大亨！`
          : `🏁 ${this.maxRounds} 回合结算完成！${top?.nickname} 以 ¥${top?.netWorth.toLocaleString()} 总资产登顶首富！`;
      this.lastEventBanner = reason;
      this.addLog(reason, 'gain');

      const scores = {};
      ranking.forEach((r, idx) => {
        scores[r.id] = idx === 0 ? 180 : idx === 1 ? 110 : idx === 2 ? 70 : 40;
      });

      this.room.broadcastState();
      this.onGameOver({
        winnerIds: this.winnerId ? [this.winnerId] : [],
        scores,
        summary: `大富翁首富：${top?.nickname || '无'}（总资产 ¥${(top?.netWorth || 0).toLocaleString()}）`,
      });
      return true;
    }
    return false;
  }

  getRanking() {
    return this.players
      .map((p) => ({
        id: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        isBot: p.isBot,
        tokenColor: p.tokenColor,
        cash: p.cash,
        bankrupt: p.bankrupt,
        propertyCount: Object.values(this.ownership).filter((o) => o.ownerId === p.id).length,
        netWorth: this.calculateNetWorth(p),
      }))
      .sort((a, b) => Number(a.bankrupt) - Number(b.bankrupt) || b.netWorth - a.netWorth);
  }

  handleAction(playerId, action) {
    switch (action.type) {
      case 'roll':
        this.handleRoll(playerId);
        break;
      case 'pay_bail':
        this.handlePayBail(playerId);
        break;
      case 'use_jail_card':
        this.handleUseJailCard(playerId);
        break;
      case 'decision':
        this.handleDecision(playerId, action.choice);
        break;
      case 'chat': {
        const p = this.getPlayer(playerId);
        const text = String(action.text || '').trim().slice(0, 80);
        if (p && text) {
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
    const cur = this.getCurrentPlayer();
    const tiles = this.map.tiles.map((t) => {
      const own = this.ownership[t.index];
      const owner = own ? this.getPlayer(own.ownerId) : null;
      const monopoly = own ? this.hasColorMonopoly(own.ownerId, t.group) : false;
      return {
        ...t,
        ownerId: own?.ownerId || null,
        ownerName: owner?.nickname || null,
        ownerColor: owner?.tokenColor || null,
        level: own?.level || 0,
        monopoly,
        currentRent: own ? this.calculateRent(t.index) : t.rents?.[0] || 0,
      };
    });

    return {
      gameType: 'monopoly',
      mapId: this.map.id,
      mapName: this.map.name,
      mapIcon: this.map.icon,
      mapSubtitle: this.map.subtitle,
      mapThemeBg: this.map.themeBg,
      phase: this.phase,
      round: Math.min(this.round, this.maxRounds || this.round),
      maxRounds: this.maxRounds,
      pot: this.pot,
      currentPlayerId: cur?.id || null,
      isMyTurn: cur?.id === playerId,
      lastDice: this.lastDice,
      pendingDecision: this.pendingDecision,
      lastCard: this.lastCard,
      lastEventBanner: this.lastEventBanner,
      phaseEndAt: this.phaseEndAt,
      winnerId: this.winnerId,
      tiles,
      players: this.players.map((p) => ({
        ...p,
        netWorth: this.calculateNetWorth(p),
        propertyCount: Object.values(this.ownership).filter((o) => o.ownerId === p.id).length,
      })),
      ranking: this.getRanking(),
      log: this.log.slice(-60),
    };
  }
}
