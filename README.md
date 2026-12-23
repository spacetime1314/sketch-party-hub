# 🎨 PartyHub (`sketch-party-hub`) · 画桌派对

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB.svg)](https://react.dev/)
[![WebSocket](https://img.shields.io/badge/Realtime-WebSocket-orange.svg)](#architecture)

> **A full-stack real-time multiplayer Draw & Guess + social deduction & party board-game platform** built with **React + Vite + Node.js + WebSocket**, featuring persistent accounts, LAN QR-code instant join, zero-setup AI bots for solo/small-group play, and 5 complete tabletop games designed for 5–12 players.
>
> 一款打包成完整网页端的多人实时联机「你画我猜」+ 经典多人桌游平台，支持真实账号注册登录、战绩排行榜、局域网扫码秒进、Docker 一键部署，以及内置智能 AI 陪玩机器人！

- 🌐 **Live Online Demo (在线试玩)**: [ModelScope Studio Live App](https://www.modelscope.cn/studios/time0627/sketch-party-hub?mode=full)

---

## ✨ Games Included · 内置 5 款多人桌游

| Game / 游戏 | Players | Highlights / 核心特性 |
| :--- | :---: | :--- |
| **🎨 Draw & Guess (你画我猜)** | 2–12 (5+ best) | Smooth HTML5 canvas, 14-color palette, flood-fill bucket, undo/clear, PNG export, real-time guessing, and **30+ vector stroke blueprints so AI artists actually draw stroke-by-stroke live**. |
| **🎲 Monopoly / Rich Party (大富翁)** | 2–8 | **3 classic 24-tile board maps** (Classic China Town, World Tour, Dream Island), double dice, property purchase & Lv.0–Lv.3 upgrades, color-set monopoly double rent, Chance/Fate cards, Free Parking jackpot, jail & bankruptcy. |
| **🐺 Werewolf Village (狼人杀)** | 6–12 | **4 mainstream Chinese tournament boards** auto-balanced for 6–12 players: *Seer/Witch/Hunter (预女猎)*, *+Idiot (预女猎白)*, *+Guard (预女猎守, including 同守同救 rule)*, and *Wolf King + Guard (狼王守卫)*. |
| **⚔️ The Resistance: Avalon (阿瓦隆)** | 5–10 | Official 5–10 player mission size matrix & 7+ double-fail round 4 rule; complete role vision for Merlin, Percival, Loyal Servants, Morgana, Assassin, Mordred, Oberon, and Minions, plus endgame Merlin assassination. |
| **🕵️ Who is the Undercover (谁是卧底)** | 5–12 | 20+ curated synonym word pairs, optional Mr. White (白板) mode, secret peek-safe word cards, turn-based speaking with automatic original-word guard, voting exile, and role reveal. |

---

## 🏗️ Architecture · 项目架构

```text
sketch-party-hub/
├── server/
│   ├── index.js                 # HTTP API, auth cookies/tokens, WebSocket hub & keepalive
│   ├── db.js                    # Persistent JSON user, session & leaderboard store
│   ├── roomManager.js           # Room lifecycle, 6-digit invite codes, ready state, AI bots
│   ├── wordBank.js              # Curated Draw & Guess prompts, vector blueprints & Undercover words
│   └── games/
│       ├── drawEngine.js        # Draw & Guess game engine + live AI stroke painter
│       ├── monopolyEngine.js    # 3-map Monopoly engine + AI bidding/building logic
│       ├── werewolfEngine.js    # 4-board Werewolf night/day phase state machine + AI
│       ├── avalonEngine.js      # Avalon team proposal, voting, quests & assassination engine
│       └── undercoverEngine.js  # Undercover speaking & voting elimination engine
├── src/
│   ├── App.jsx                  # Auth shell, room routing, responsive mobile/desktop HUD
│   ├── api.js                   # Fetch + token/iframe-safe auth & WebSocket URL helper
│   ├── fallbackMeta.js          # Cold-start resilient game catalog metadata
│   └── components/
│       ├── AuthView.jsx         # Login, register, demo account & guest quick-start
│       ├── LobbyView.jsx        # Game picker, room creation, live room browser & leaderboard
│       ├── RoomShell.jsx        # Shared waiting room, LAN QR modal, chat & AI bot filler
│       └── games/               # Interactive views for all 5 board games
├── Dockerfile                   # Multi-stage production container image
├── render.yaml                  # Cloud deployment blueprint
└── DEPLOY.md                    # LAN, Docker & cloud deployment guide
```

---

## 🚀 Quick Start · 快速启动

### Local Development / 本地运行

```bash
# 1. Install dependencies
npm install

# 2. Build frontend static bundle
npm run build

# 3. Start unified HTTP + WebSocket server (default port 3000)
npm start
```

Open `http://localhost:3000` in your browser. Devices on the same Wi-Fi network can scan the built-in QR code in the top bar to join immediately.

- Built-in demo account: `demo` / `123456` (you can also register a new account or click **Guest Quick Start**).
- Windows users can double-click `start.bat` to launch directly.

### Docker Deployment / Docker 部署

```bash
docker build -t sketch-party-hub .
docker run -p 3000:3000 sketch-party-hub
```

---

## 🗺️ Roadmap · 后续维护计划

- [ ] Custom word-pack editor & room rule presets
- [ ] Spectator mode & post-game replay highlights
- [ ] Reconnect recovery for unstable mobile networks
- [ ] Internationalized English UI toggle alongside Chinese

---

## 📄 License · 开源协议

Released under the [MIT License](./LICENSE). Contributions, bug reports, and pull requests are welcome!
