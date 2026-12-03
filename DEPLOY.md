# 🚀 画桌派对 · 联机与部署指南

本项目已经打包为一个完整的单端口 Node.js 网页应用，支持两种零门槛联机方式：

---

## 方式一：同 Wi-Fi 聚会零配置联机（最推荐线下开黑）

1. 双击项目里的 `start.bat`（或在终端运行 `npm start`）。
2. 黑框窗口会自动打印出**本机地址**与**同 Wi-Fi 局域网地址**，例如：
   - 本机：`http://localhost:3000`
   - 手机/好友：`http://10.34.17.179:3000`
3. 在电脑浏览器里创建房间后，点击房间号旁边的 **「📱 手机扫码进房」**（或顶栏右上角 **「扫码联机」**）。
4. 同一 Wi-Fi 下的好友用手机相机或微信扫描二维码，点「游客快速体验」或登录账号后，**会自动直接进入你的房间**！

### 手机打不开局域网链接怎么办？
- **原因 1（最常见）：Windows 防火墙拦截了 3000 端口**
  - 以管理员身份打开 PowerShell，运行下面一行命令放行 3000 端口即可：
    ```powershell
    New-NetFirewallRule -DisplayName "SketchPartyHub-3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
    ```
- **原因 2：校园网 / 公共 Wi-Fi 开启了 AP 隔离**
  - 让任意一台手机开个人热点，电脑和其他人的手机连入同一个热点即可畅玩（局域网几乎不消耗移动流量）。

---

## 方式二：上传到 GitHub 私有仓库（不开源）+ 一键免费部署公网

想让外地好友通过手机流量随时访问，又不想公开源代码，可按以下 3 步操作：

### 第 1 步：创建 GitHub 私有仓库
1. 登录 [GitHub](https://github.com)，点击右上角 `+` → `New repository`。
2. 仓库名填如 `sketch-party-hub`，权限务必选择 **Private（私有）**——这样你的代码完全保密、不对外开源。
3. 上传本项目代码（项目已内置 `.gitignore`，会自动排除 `node_modules/`、`data/` 与 `dist/`，保护你的本地用户数据不泄露）：
   - 如果电脑装了 Git 或 GitHub Desktop，直接 `git init` → `git add .` → `git commit -m "init"` → `git push`。
   - 或者在 GitHub 网页点 `uploading an existing file`，把除了 `node_modules`、`data`、`dist` 以外的文件拖进去提交即可。

### 第 2 步：一键部署到云平台（推荐 Render 或 Zeabur）
- **Render（已内置 `render.yaml`）**：
  1. 用 GitHub 账号登录 [Render](https://render.com)。
  2. 点击 `New +` → `Blueprint`（或 `Web Service`），选择你的私有仓库 `sketch-party-hub`。
  3. Build Command：`npm install && npm run build`，Start Command：`npm start`。
  4. 点击 Deploy，等待 1-2 分钟就会获得一个永久 HTTPS 公网链接（如 `https://sketch-party-hub.onrender.com`），发给任何地方的朋友都能用手机/电脑直接联机！
- **Docker / Zeabur / Railway / 自有云服务器**：
  - 项目已内置标准 [Dockerfile](./Dockerfile)，支持任意容器平台一键构建运行；如需要持久保存云端注册账号，可挂载数据卷并设置环境变量 `DATA_DIR=/data`。

### 第 3 步：随时修改更新
以后你在本地修改代码、新增玩法或调整词库后，只需要把改动推送到你的 GitHub 私有仓库，云平台会在 1 分钟内自动重新构建并更新线上网址。
