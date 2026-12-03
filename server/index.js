import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import QRCode from 'qrcode';
import { WebSocketServer } from 'ws';
import { db, AVATAR_OPTIONS } from './db.js';
import { GAME_CATALOG, WEREWOLF_BOARDS, MONOPOLY_MAP_LIST } from './games/catalog.js';
import { WEREWOLF_ROLE_META } from './games/werewolfEngine.js';
import { RoomManager } from './roomManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.json({ limit: '1mb' }));

const roomManager = new RoomManager();

function extractToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const cookieHeader = req.headers.cookie || '';
  for (const part of cookieHeader.split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === 'sp_token' && v) return decodeURIComponent(v);
  }
  return null;
}

function setTokenCookie(res, token) {
  res.setHeader(
    'Set-Cookie',
    `sp_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 14}`
  );
}

function clearTokenCookie(res) {
  res.setHeader('Set-Cookie', 'sp_token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  const user = db.getUserByToken(token);
  if (!user) {
    return res.status(401).json({ error: '登录状态已失效，请重新登录' });
  }
  req.user = user;
  req.token = token;
  next();
}

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const list = [];
  for (const [name, infos] of Object.entries(nets)) {
    for (const info of infos || []) {
      if (info.family === 'IPv4' && !info.internal) {
        const lower = name.toLowerCase();
        const isVirtual =
          lower.includes('vethernet') ||
          lower.includes('vmware') ||
          lower.includes('virtualbox') ||
          lower.includes('docker') ||
          lower.includes('wsl') ||
          lower.includes('hyper-v');
        const isWifi = lower.includes('wlan') || lower.includes('wi-fi') || lower.includes('wifi');
        list.push({
          name,
          address: info.address,
          priority: isWifi ? 0 : isVirtual ? 2 : 1,
        });
      }
    }
  }
  list.sort((a, b) => a.priority - b.priority);
  return list;
}

// --- Public metadata ---
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: Date.now() });
});

app.get('/api/network', (_req, res) => {
  const addrs = getLanAddresses();
  const lanUrls = addrs.map((a) => ({
    name: a.name,
    address: a.address,
    url: `http://${a.address}:${PORT}`,
  }));
  res.json({
    port: PORT,
    primaryLanUrl: lanUrls[0]?.url || null,
    lanUrls,
  });
});

app.get('/api/qrcode', async (req, res) => {
  try {
    const text = String(req.query.text || '').trim();
    if (!text || text.length > 300) {
      return res.status(400).json({ error: '无效的二维码内容' });
    }
    const svg = await QRCode.toString(text, {
      type: 'svg',
      margin: 2,
      width: 240,
      color: { dark: '#1F1B18', light: '#FFFFFF' },
    });
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(svg);
  } catch (err) {
    res.status(500).json({ error: '二维码生成失败' });
  }
});

app.get('/api/meta', (_req, res) => {
  res.json({
    games: Object.values(GAME_CATALOG),
    avatars: AVATAR_OPTIONS,
    werewolfBoards: Object.values(WEREWOLF_BOARDS),
    werewolfRoleMeta: WEREWOLF_ROLE_META,
    monopolyMaps: MONOPOLY_MAP_LIST,
  });
});

// --- Auth Endpoints ---
app.post('/api/auth/register', (req, res) => {
  try {
    const result = db.register(req.body || {});
    setTokenCookie(res, result.token);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const result = db.login(req.body || {});
    setTokenCookie(res, result.token);
    res.json(result);
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

app.post('/api/auth/guest', (req, res) => {
  try {
    const result = db.createGuest(req.body?.nickname);
    setTokenCookie(res, result.token);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/auth/me', (req, res) => {
  const token = extractToken(req);
  const user = db.getUserByToken(token);
  if (!user) {
    return res.status(401).json({ error: '未登录' });
  }
  res.json({ user: db.sanitizeUser(user), token });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractToken(req);
  const user = db.getUserByToken(token);
  if (user) {
    roomManager.leaveRoom(user.id, true);
  }
  db.deleteSession(token);
  clearTokenCookie(res);
  res.json({ ok: true });
});

app.patch('/api/auth/profile', requireAuth, (req, res) => {
  try {
    const updated = db.updateProfile(req.user.id, req.body || {});
    // Update user display inside active room if any
    const room = roomManager.getRoomForUser(req.user.id);
    if (room) {
      const p = room.players.find((pl) => pl.id === req.user.id);
      if (p) {
        p.nickname = updated.nickname;
        p.avatar = updated.avatar;
        room.broadcastState();
      }
    }
    res.json({ user: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/leaderboard', (_req, res) => {
  res.json({ leaderboard: db.getLeaderboard(12) });
});

app.get('/api/rooms', (_req, res) => {
  res.json({ rooms: roomManager.getPublicRooms() });
});

// --- Serve packaged Vite frontend ---
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    const indexPath = path.join(DIST_DIR, 'index.html');
    if (!fs.existsSync(indexPath)) return res.status(503).send('Building frontend...');
    res.sendFile(indexPath, (err) => {
      if (err && !res.headersSent) res.status(404).end();
    });
  });
} else {
  app.get('/', (_req, res) => {
    res.send(
      '<h1>画桌派对后端服务已启动</h1><p>前端尚未打包，请先运行 <code>npm run build</code> 或在开发模式下访问 Vite 端口。</p>'
    );
  });
}

// --- HTTP + WebSocket Server ---
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
  let token = url.searchParams.get('token');
  if (!token) {
    token = extractToken(req);
  }

  const user = db.getUserByToken(token);
  if (!user) {
    ws.send(JSON.stringify({ type: 'auth_error', message: '登录凭证无效，请重新登录' }));
    ws.close(4001, 'Unauthorized');
    return;
  }

  roomManager.registerSocket(user, ws);

  // Heartbeat
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
        return;
      }
      const freshUser = db.getUserById(user.id) || user;
      roomManager.handleMessage(freshUser, msg);
    } catch {
      // Ignore malformed JSON
    }
  });

  ws.on('close', () => {
    roomManager.unregisterSocket(user.id, ws);
  });
});

// Periodic ping to clean dead connections
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 25000);

wss.on('close', () => clearInterval(heartbeat));

server.listen(PORT, '0.0.0.0', () => {
  const addrs = getLanAddresses();
  console.log(`\n🎨 画桌派对 · 多人桌游社 已启动！`);
  console.log(`👉 本机浏览器访问: http://localhost:${PORT}`);
  if (addrs.length > 0) {
    console.log(`📱 同 Wi-Fi 手机/好友访问: http://${addrs[0].address}:${PORT} (${addrs[0].name})`);
    for (const extra of addrs.slice(1)) {
      console.log(`   其他局域网地址: http://${extra.address}:${PORT} (${extra.name})`);
    }
  }
  console.log('');
});
