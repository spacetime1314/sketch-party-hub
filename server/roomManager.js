import crypto from 'node:crypto';
import { db } from './db.js';
import { GAME_CATALOG, BOT_PROFILES } from './games/catalog.js';
import { DrawGameEngine } from './games/drawEngine.js';
import { MonopolyGameEngine } from './games/monopolyEngine.js';
import { UndercoverGameEngine } from './games/undercoverEngine.js';
import { AvalonGameEngine } from './games/avalonEngine.js';
import { WerewolfGameEngine } from './games/werewolfEngine.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(existing) {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

class Room {
  constructor(manager, { code, host, gameType, roomName }) {
    this.manager = manager;
    this.code = code;
    this.gameType = GAME_CATALOG[gameType] ? gameType : 'draw';
    this.name = String(roomName || `${host.nickname}的桌游房`).trim().slice(0, 24);
    this.hostId = host.id;
    this.status = 'waiting'; // waiting | playing
    this.createdAt = Date.now();
    this.players = [
      {
        id: host.id,
        nickname: host.nickname,
        avatar: host.avatar,
        isBot: false,
        ready: true,
        online: true,
      },
    ];
    this.settings = {
      draw: { rounds: 2, drawTime: 75 },
      monopoly: { mapId: 'china', maxRounds: 20 },
      undercover: { undercoverCount: 0, enableBlank: false },
      werewolf: { board: 'classic' },
    };
    this.chat = [
      {
        id: `rc_${Date.now()}`,
        kind: 'system',
        text: `欢迎来到房间 ${code}！你可以分享房间号邀请好友联机，或点击「一键补齐AI」立即体验 5 人+ 桌游。`,
        time: Date.now(),
      },
    ];
    this.engine = null;
    this.lastResult = null;
    this.cleanupTimer = null;
  }

  getCatalog() {
    return GAME_CATALOG[this.gameType];
  }

  getSummary() {
    const cat = this.getCatalog();
    return {
      code: this.code,
      name: this.name,
      gameType: this.gameType,
      gameName: cat.name,
      gameIcon: cat.icon,
      status: this.status,
      playerCount: this.players.length,
      humanCount: this.players.filter((p) => !p.isBot).length,
      maxPlayers: cat.maxPlayers,
      hostName: this.players.find((p) => p.id === this.hostId)?.nickname || '房主',
    };
  }

  sendToPlayer(playerId, payload) {
    this.manager.sendToUser(playerId, payload);
  }

  broadcastGameEvent(event, payload, excludePlayerId = null) {
    for (const p of this.players) {
      if (p.isBot || p.id === excludePlayerId) continue;
      this.sendToPlayer(p.id, { type: 'game_event', event, payload });
    }
  }

  broadcastState() {
    for (const p of this.players) {
      if (p.isBot) continue;
      this.sendToPlayer(p.id, {
        type: 'room_state',
        room: this.serializeFor(p.id),
      });
    }
  }

  serializeFor(playerId) {
    return {
      code: this.code,
      name: this.name,
      gameType: this.gameType,
      hostId: this.hostId,
      status: this.status,
      settings: this.settings,
      players: this.players.map((p) => ({
        id: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        isBot: p.isBot,
        ready: p.ready,
        online: p.online,
      })),
      chat: this.chat.slice(-50),
      lastResult: this.lastResult,
      gameState: this.engine ? this.engine.getStateFor(playerId) : null,
    };
  }

  addSystemChat(text) {
    this.chat.push({
      id: `rc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      kind: 'system',
      text,
      time: Date.now(),
    });
    if (this.chat.length > 80) this.chat.shift();
  }

  addBot() {
    if (this.status !== 'waiting') throw new Error('游戏进行中无法添加机器人');
    const max = this.getCatalog().maxPlayers;
    if (this.players.length >= max) throw new Error(`当前游戏最多支持 ${max} 人`);

    const usedNames = new Set(this.players.map((p) => p.nickname));
    const profile =
      BOT_PROFILES.find((b) => !usedNames.has(b.nickname)) ||
      BOT_PROFILES[this.players.length % BOT_PROFILES.length];
    const suffix = usedNames.has(profile.nickname) ? `${this.players.length + 1}` : '';
    const bot = {
      id: `bot_${crypto.randomBytes(4).toString('hex')}`,
      nickname: `${profile.nickname}${suffix}`,
      avatar: profile.avatar,
      isBot: true,
      ready: true,
      online: true,
    };
    this.players.push(bot);
    this.addSystemChat(`🤖 AI 玩家「${bot.nickname}」加入了房间。`);
    this.broadcastState();
    this.manager.broadcastLobbyRooms();
  }

  fillBots(targetCount) {
    if (this.status !== 'waiting') throw new Error('游戏进行中无法添加机器人');
    const cat = this.getCatalog();
    const goal = Math.min(cat.maxPlayers, Math.max(cat.minPlayers, targetCount || cat.idealPlayers));
    let added = 0;
    while (this.players.length < goal) {
      const usedNames = new Set(this.players.map((p) => p.nickname));
      const profile =
        BOT_PROFILES.find((b) => !usedNames.has(b.nickname)) ||
        BOT_PROFILES[this.players.length % BOT_PROFILES.length];
      const suffix = usedNames.has(profile.nickname) ? `${this.players.length + 1}` : '';
      this.players.push({
        id: `bot_${crypto.randomBytes(4).toString('hex')}`,
        nickname: `${profile.nickname}${suffix}`,
        avatar: profile.avatar,
        isBot: true,
        ready: true,
        online: true,
      });
      added += 1;
    }
    if (added > 0) {
      this.addSystemChat(`🤖 已一键补齐 ${added} 名 AI 玩家，当前共 ${this.players.length} 人！`);
      this.broadcastState();
      this.manager.broadcastLobbyRooms();
    }
  }

  startGame() {
    if (this.status === 'playing') throw new Error('游戏已经在进行中');
    const cat = this.getCatalog();
    if (this.players.length < cat.minPlayers) {
      throw new Error(`《${cat.name}》至少需要 ${cat.minPlayers} 名玩家才能开局（可点击一键补齐AI）`);
    }
    if (this.players.length > cat.maxPlayers) {
      throw new Error(`《${cat.name}》最多支持 ${cat.maxPlayers} 名玩家，请移除多余玩家`);
    }

    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }

    this.status = 'playing';
    this.lastResult = null;

    const onGameOver = (result) => {
      this.lastResult = { ...result, finishedAt: Date.now() };
      for (const p of this.players) {
        if (p.isBot) continue;
        const won = (result.winnerIds || []).includes(p.id);
        const scoreDelta = result.scores?.[p.id] || 0;
        db.recordMatchResult(p.id, this.gameType, { won, scoreDelta });
        const freshUser = db.sanitizeUser(db.getUserById(p.id));
        if (freshUser) {
          this.sendToPlayer(p.id, { type: 'user_updated', user: freshUser });
        }
      }
      this.broadcastState();
      this.manager.broadcastLobbyRooms();
    };

    switch (this.gameType) {
      case 'draw':
        this.engine = new DrawGameEngine(this, onGameOver);
        break;
      case 'monopoly':
        this.engine = new MonopolyGameEngine(this, onGameOver);
        break;
      case 'undercover':
        this.engine = new UndercoverGameEngine(this, onGameOver);
        break;
      case 'avalon':
        this.engine = new AvalonGameEngine(this, onGameOver);
        break;
      case 'werewolf':
        this.engine = new WerewolfGameEngine(this, onGameOver);
        break;
      default:
        throw new Error('未知的游戏类型');
    }

    this.engine.start();
    this.manager.broadcastLobbyRooms();
  }

  returnToWaiting() {
    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }
    this.status = 'waiting';
    for (const p of this.players) {
      p.ready = p.isBot || p.id === this.hostId;
    }
    this.addSystemChat('已返回房间准备区，可以随时再开一局或切换其他桌游！');
    this.broadcastState();
    this.manager.broadcastLobbyRooms();
  }

  destroy() {
    if (this.cleanupTimer) clearTimeout(this.cleanupTimer);
    if (this.engine) this.engine.destroy();
  }
}

export class RoomManager {
  constructor() {
    this.rooms = new Map(); // code -> Room
    this.userSockets = new Map(); // userId -> Set<ws>
    this.userRoom = new Map(); // userId -> roomCode
  }

  registerSocket(user, ws) {
    if (!this.userSockets.has(user.id)) {
      this.userSockets.set(user.id, new Set());
    }
    this.userSockets.get(user.id).add(ws);

    // Re-attach to existing room if user refreshed page
    const existingCode = this.userRoom.get(user.id);
    if (existingCode && this.rooms.has(existingCode)) {
      const room = this.rooms.get(existingCode);
      const member = room.players.find((p) => p.id === user.id);
      if (member) {
        member.online = true;
        member.nickname = user.nickname;
        member.avatar = user.avatar;
        if (room.cleanupTimer) {
          clearTimeout(room.cleanupTimer);
          room.cleanupTimer = null;
        }
        room.broadcastState();
      }
    }

    this.sendToSocket(ws, {
      type: 'lobby_rooms',
      rooms: this.getPublicRooms(),
    });
  }

  unregisterSocket(userId, ws) {
    const set = this.userSockets.get(userId);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        this.userSockets.delete(userId);
        const code = this.userRoom.get(userId);
        if (code && this.rooms.has(code)) {
          const room = this.rooms.get(code);
          const member = room.players.find((p) => p.id === userId);
          if (member) {
            member.online = false;
            room.broadcastState();
          }
          // Schedule cleanup if no online humans remain
          const anyOnlineHuman = room.players.some((p) => !p.isBot && p.online);
          if (!anyOnlineHuman) {
            room.cleanupTimer = setTimeout(() => {
              const stillEmpty = !room.players.some((p) => !p.isBot && p.online);
              if (stillEmpty) {
                this.deleteRoom(code);
              }
            }, 20000);
          }
        }
      }
    }
  }

  sendToSocket(ws, data) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(data));
    }
  }

  sendToUser(userId, data) {
    const set = this.userSockets.get(userId);
    if (!set) return;
    const raw = JSON.stringify(data);
    for (const ws of set) {
      if (ws.readyState === 1) ws.send(raw);
    }
  }

  broadcastAll(data) {
    const raw = JSON.stringify(data);
    for (const set of this.userSockets.values()) {
      for (const ws of set) {
        if (ws.readyState === 1) ws.send(raw);
      }
    }
  }

  getPublicRooms() {
    return [...this.rooms.values()]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => r.getSummary());
  }

  broadcastLobbyRooms() {
    this.broadcastAll({
      type: 'lobby_rooms',
      rooms: this.getPublicRooms(),
    });
  }

  deleteRoom(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    for (const p of room.players) {
      if (!p.isBot && this.userRoom.get(p.id) === code) {
        this.userRoom.delete(p.id);
      }
    }
    room.destroy();
    this.rooms.delete(code);
    this.broadcastLobbyRooms();
  }

  getRoomForUser(userId) {
    const code = this.userRoom.get(userId);
    return code ? this.rooms.get(code) || null : null;
  }

  handleMessage(user, msg) {
    try {
      switch (msg.type) {
        case 'create_room':
          this.createRoom(user, msg);
          break;
        case 'join_room':
          this.joinRoom(user, msg.code);
          break;
        case 'leave_room':
          this.leaveRoom(user.id);
          break;
        case 'switch_game': {
          const room = this.getRoomForUser(user.id);
          if (!room) return;
          if (room.hostId !== user.id) throw new Error('只有房主可以切换游戏');
          if (room.status !== 'waiting') throw new Error('游戏进行中无法切换游戏');
          if (!GAME_CATALOG[msg.gameType]) throw new Error('不支持的游戏类型');
          room.gameType = msg.gameType;
          const max = room.getCatalog().maxPlayers;
          // Trim excess bots if switching to a smaller-cap game
          while (room.players.length > max) {
            const botIdx = room.players.findLastIndex((p) => p.isBot);
            if (botIdx >= 0) room.players.splice(botIdx, 1);
            else break;
          }
          room.addSystemChat(`房主将本房游戏切换为《${room.getCatalog().name}》！`);
          room.broadcastState();
          this.broadcastLobbyRooms();
          break;
        }
        case 'update_settings': {
          const room = this.getRoomForUser(user.id);
          if (!room || room.hostId !== user.id || room.status !== 'waiting') return;
          if (msg.settings?.draw) {
            room.settings.draw = { ...room.settings.draw, ...msg.settings.draw };
          }
          if (msg.settings?.monopoly) {
            room.settings.monopoly = { ...room.settings.monopoly, ...msg.settings.monopoly };
          }
          if (msg.settings?.undercover) {
            room.settings.undercover = { ...room.settings.undercover, ...msg.settings.undercover };
          }
          if (msg.settings?.werewolf) {
            room.settings.werewolf = { ...room.settings.werewolf, ...msg.settings.werewolf };
          }
          room.broadcastState();
          break;
        }
        case 'toggle_ready': {
          const room = this.getRoomForUser(user.id);
          if (!room || room.status !== 'waiting') return;
          const p = room.players.find((pl) => pl.id === user.id);
          if (p) {
            p.ready = !p.ready;
            room.broadcastState();
          }
          break;
        }
        case 'add_bot': {
          const room = this.getRoomForUser(user.id);
          if (!room) return;
          if (room.hostId !== user.id) throw new Error('只有房主可以添加 AI 玩家');
          room.addBot();
          break;
        }
        case 'fill_bots': {
          const room = this.getRoomForUser(user.id);
          if (!room) return;
          if (room.hostId !== user.id) throw new Error('只有房主可以一键补齐 AI');
          room.fillBots(msg.targetCount);
          break;
        }
        case 'remove_player': {
          const room = this.getRoomForUser(user.id);
          if (!room || room.hostId !== user.id || room.status !== 'waiting') return;
          if (msg.playerId === user.id) return;
          const idx = room.players.findIndex((p) => p.id === msg.playerId);
          if (idx >= 0) {
            const [removed] = room.players.splice(idx, 1);
            if (!removed.isBot) {
              this.userRoom.delete(removed.id);
              this.sendToUser(removed.id, { type: 'left_room', reason: '你已被房主移出房间' });
            }
            room.addSystemChat(`${removed.nickname} 离开了房间。`);
            room.broadcastState();
            this.broadcastLobbyRooms();
          }
          break;
        }
        case 'room_chat': {
          const room = this.getRoomForUser(user.id);
          if (!room) return;
          const text = String(msg.text || '').trim().slice(0, 120);
          if (!text) return;
          room.chat.push({
            id: `rc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            kind: 'chat',
            playerId: user.id,
            nickname: user.nickname,
            avatar: user.avatar,
            text,
            time: Date.now(),
          });
          if (room.chat.length > 80) room.chat.shift();
          room.broadcastState();
          break;
        }
        case 'start_game': {
          const room = this.getRoomForUser(user.id);
          if (!room) return;
          if (room.hostId !== user.id) throw new Error('只有房主可以开始游戏');
          room.startGame();
          break;
        }
        case 'return_waiting': {
          const room = this.getRoomForUser(user.id);
          if (!room) return;
          if (room.hostId !== user.id && room.engine?.phase !== 'finished') {
            throw new Error('游戏尚未结束，只有房主可以提前返回准备区');
          }
          room.returnToWaiting();
          break;
        }
        case 'game_action': {
          const room = this.getRoomForUser(user.id);
          if (!room || !room.engine) return;
          room.engine.handleAction(user.id, msg.action || {});
          break;
        }
        case 'sync_lobby':
          this.sendToUser(user.id, { type: 'lobby_rooms', rooms: this.getPublicRooms() });
          break;
        default:
          break;
      }
    } catch (err) {
      this.sendToUser(user.id, {
        type: 'error',
        message: err.message || '操作失败',
      });
    }
  }

  createRoom(user, { gameType, roomName, autoFillBots }) {
    this.leaveRoom(user.id, true);
    const code = generateRoomCode(this.rooms);
    const room = new Room(this, { code, host: user, gameType, roomName });
    this.rooms.set(code, room);
    this.userRoom.set(user.id, code);
    if (autoFillBots) {
      room.fillBots();
    } else {
      room.broadcastState();
      this.broadcastLobbyRooms();
    }
  }

  joinRoom(user, rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) throw new Error(`找不到房间 ${code}，请核对房间号`);

    const existing = room.players.find((p) => p.id === user.id);
    if (existing) {
      existing.online = true;
      existing.nickname = user.nickname;
      existing.avatar = user.avatar;
      this.userRoom.set(user.id, code);
      room.broadcastState();
      return;
    }

    if (room.status !== 'waiting') {
      throw new Error('该房间游戏已经开始了，请等待本局结束或加入其他房间');
    }

    const max = room.getCatalog().maxPlayers;
    if (room.players.length >= max) {
      // Automatically replace one bot if room is full of bots!
      const botIdx = room.players.findLastIndex((p) => p.isBot);
      if (botIdx >= 0) {
        const [removedBot] = room.players.splice(botIdx, 1);
        room.addSystemChat(`真人玩家加入，AI「${removedBot.nickname}」自动让座。`);
      } else {
        throw new Error('房间已满员');
      }
    }

    this.leaveRoom(user.id, true);
    room.players.push({
      id: user.id,
      nickname: user.nickname,
      avatar: user.avatar,
      isBot: false,
      ready: true,
      online: true,
    });
    this.userRoom.set(user.id, code);
    room.addSystemChat(`🎉 ${user.nickname} 加入了房间！`);
    room.broadcastState();
    this.broadcastLobbyRooms();
  }

  leaveRoom(userId, silent = false) {
    const code = this.userRoom.get(userId);
    if (!code) return;
    this.userRoom.delete(userId);

    const room = this.rooms.get(code);
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === userId);
    if (idx >= 0) {
      const [removed] = room.players.splice(idx, 1);
      room.addSystemChat(`${removed.nickname} 离开了房间。`);

      const remainingHumans = room.players.filter((p) => !p.isBot);
      if (remainingHumans.length === 0) {
        this.deleteRoom(code);
      } else {
        if (room.hostId === userId) {
          room.hostId = remainingHumans[0].id;
          room.addSystemChat(`👑 ${remainingHumans[0].nickname} 成为了新房主。`);
        }
        // If someone leaves mid-game, return remaining players to waiting cleanly if too few players
        if (room.status === 'playing' && room.players.length < room.getCatalog().minPlayers) {
          room.addSystemChat('由于玩家离开人数不足，本局自动结束并返回准备区。');
          room.returnToWaiting();
        } else {
          room.broadcastState();
          this.broadcastLobbyRooms();
        }
      }
    }

    if (!silent) {
      this.sendToUser(userId, { type: 'left_room' });
    }
  }
}
