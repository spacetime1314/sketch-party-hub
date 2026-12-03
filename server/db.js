import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

export const AVATAR_OPTIONS = [
  { emoji: '🦊', bg: '#FFE8D6' },
  { emoji: '🐼', bg: '#E5E7EB' },
  { emoji: '🐱', bg: '#FEF3C7' },
  { emoji: '🐶', bg: '#FDE68A' },
  { emoji: '🦁', bg: '#FED7AA' },
  { emoji: '🐸', bg: '#D1FAE5' },
  { emoji: '🦄', bg: '#F3E8FF' },
  { emoji: '🐙', bg: '#FCE7F3' },
  { emoji: '🦉', bg: '#E0E7FF' },
  { emoji: '🐧', bg: '#DBEAFE' },
  { emoji: '🐻', bg: '#F5E6D3' },
  { emoji: '🐰', bg: '#FFE4E6' },
];

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}

class Store {
  constructor() {
    this.data = {
      users: {},
      sessions: {},
    };
    this.load();
    this.ensureDemoUser();
  }

  load() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw);
        this.data = {
          users: parsed.users || {},
          sessions: parsed.sessions || {},
        };
      }
    } catch (err) {
      console.error('Failed to load store.json, starting fresh:', err.message);
    }
  }

  save() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmp, STORE_PATH);
    } catch (err) {
      console.error('Failed to save store.json:', err.message);
    }
  }

  ensureDemoUser() {
    const existing = this.findByUsername('demo');
    if (!existing) {
      const id = 'user_demo_001';
      this.data.users[id] = {
        id,
        username: 'demo',
        nickname: '派对主理人',
        passwordHash: hashPassword('123456'),
        avatar: AVATAR_OPTIONS[0],
        isGuest: false,
        createdAt: Date.now(),
        stats: {
          gamesPlayed: 8,
          wins: 5,
          totalScore: 1280,
          byGame: {
            draw: { played: 3, wins: 2 },
            monopoly: { played: 2, wins: 1 },
            undercover: { played: 2, wins: 1 },
            avalon: { played: 2, wins: 1 },
            werewolf: { played: 1, wins: 1 },
          },
        },
      };
      this.save();
    }
  }

  findByUsername(username) {
    const normalized = String(username || '').trim().toLowerCase();
    return Object.values(this.data.users).find(
      (u) => u.username.toLowerCase() === normalized
    );
  }

  getUserById(id) {
    return this.data.users[id] || null;
  }

  sanitizeUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      avatar: user.avatar,
      isGuest: Boolean(user.isGuest),
      createdAt: user.createdAt,
      stats: user.stats,
    };
  }

  createSession(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    this.data.sessions[token] = {
      userId,
      createdAt: Date.now(),
      expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
    };
    this.save();
    return token;
  }

  getUserByToken(token) {
    if (!token) return null;
    const session = this.data.sessions[token];
    if (!session) return null;
    if (session.expiresAt < Date.now()) {
      delete this.data.sessions[token];
      this.save();
      return null;
    }
    return this.getUserById(session.userId);
  }

  deleteSession(token) {
    if (token && this.data.sessions[token]) {
      delete this.data.sessions[token];
      this.save();
    }
  }

  register({ username, password, nickname, avatar }) {
    const cleanUser = String(username || '').trim();
    const cleanNick = String(nickname || cleanUser).trim();
    const cleanPass = String(password || '');

    if (!/^[a-zA-Z0-9_\-\u4e00-\u9fa5]{2,20}$/.test(cleanUser)) {
      throw new Error('用户名需为 2-20 位字母、数字、中文或下划线');
    }
    if (cleanPass.length < 4) {
      throw new Error('密码长度至少需要 4 位');
    }
    if (cleanNick.length < 1 || cleanNick.length > 16) {
      throw new Error('昵称长度需在 1-16 个字符之间');
    }
    if (this.findByUsername(cleanUser)) {
      throw new Error('该用户名已被注册，请换一个或直接登录');
    }

    const id = `user_${crypto.randomBytes(6).toString('hex')}`;
    const chosenAvatar =
      avatar && avatar.emoji && avatar.bg
        ? avatar
        : AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)];

    const user = {
      id,
      username: cleanUser,
      nickname: cleanNick,
      passwordHash: hashPassword(cleanPass),
      avatar: chosenAvatar,
      isGuest: false,
      createdAt: Date.now(),
      stats: {
        gamesPlayed: 0,
        wins: 0,
        totalScore: 0,
        byGame: {
          draw: { played: 0, wins: 0 },
          monopoly: { played: 0, wins: 0 },
          undercover: { played: 0, wins: 0 },
          avalon: { played: 0, wins: 0 },
          werewolf: { played: 0, wins: 0 },
        },
      },
    };
    this.data.users[id] = user;
    const token = this.createSession(id);
    return { user: this.sanitizeUser(user), token };
  }

  login({ username, password }) {
    const user = this.findByUsername(username);
    if (!user || user.isGuest || !verifyPassword(String(password || ''), user.passwordHash)) {
      throw new Error('用户名或密码错误');
    }
    const token = this.createSession(user.id);
    return { user: this.sanitizeUser(user), token };
  }

  createGuest(nickname) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const id = `guest_${crypto.randomBytes(6).toString('hex')}`;
    const cleanNick = String(nickname || '').trim() || `派对游客${rand}`;
    const avatar = AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)];
    const user = {
      id,
      username: `guest_${rand}`,
      nickname: cleanNick.slice(0, 16),
      passwordHash: '',
      avatar,
      isGuest: true,
      createdAt: Date.now(),
      stats: {
        gamesPlayed: 0,
        wins: 0,
        totalScore: 0,
        byGame: {
          draw: { played: 0, wins: 0 },
          monopoly: { played: 0, wins: 0 },
          undercover: { played: 0, wins: 0 },
          avalon: { played: 0, wins: 0 },
          werewolf: { played: 0, wins: 0 },
        },
      },
    };
    this.data.users[id] = user;
    const token = this.createSession(id);
    return { user: this.sanitizeUser(user), token };
  }

  updateProfile(userId, { nickname, avatar }) {
    const user = this.data.users[userId];
    if (!user) throw new Error('用户不存在');
    if (nickname !== undefined) {
      const clean = String(nickname).trim();
      if (clean.length < 1 || clean.length > 16) {
        throw new Error('昵称长度需在 1-16 个字符之间');
      }
      user.nickname = clean;
    }
    if (avatar && avatar.emoji && avatar.bg) {
      user.avatar = { emoji: avatar.emoji, bg: avatar.bg };
    }
    this.save();
    return this.sanitizeUser(user);
  }

  recordMatchResult(userId, gameType, { won = false, scoreDelta = 0 } = {}) {
    const user = this.data.users[userId];
    if (!user) return;
    user.stats.gamesPlayed += 1;
    if (won) user.stats.wins += 1;
    user.stats.totalScore += Math.max(0, Math.round(scoreDelta));
    if (!user.stats.byGame[gameType]) {
      user.stats.byGame[gameType] = { played: 0, wins: 0 };
    }
    user.stats.byGame[gameType].played += 1;
    if (won) user.stats.byGame[gameType].wins += 1;
    this.save();
  }

  getLeaderboard(limit = 10) {
    return Object.values(this.data.users)
      .filter((u) => !u.isGuest || u.stats.gamesPlayed > 0)
      .sort((a, b) => b.stats.totalScore - a.stats.totalScore || b.stats.wins - a.stats.wins)
      .slice(0, limit)
      .map((u) => this.sanitizeUser(u));
  }
}

export const db = new Store();
