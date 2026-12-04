# Personal-config — 三端统一智能分流配置（Shadowrocket / Clash Verge Rev / FlClash）

可分发的三端代理**规则与策略组模板**（不含任何节点密码、订阅 Token、MITM 证书或私人 DERP）。  
节点通过自有订阅导入，本仓库统一维护 **DNS / 分层策略池 / 分流规则 / 协议调优**。

| 客户端 | 平台 | 文件 | 远程 Raw URL |
| :--- | :--- | :--- | :--- |
| **Shadowrocket** | iPhone / iPad / macOS | [`vps-routing.conf`](./vps-routing.conf) | `https://raw.githubusercontent.com/Veitkwok/Personal-config/main/vps-routing.conf` |
| **Clash Verge Rev** | macOS / Windows | [`clash-routing.js`](./clash-routing.js) | `https://raw.githubusercontent.com/Veitkwok/Personal-config/main/clash-routing.js` |
| **FlClash** | Android | [`FlClash-routing.js`](./FlClash-routing.js) | `https://raw.githubusercontent.com/Veitkwok/Personal-config/main/FlClash-routing.js` |

> **历史版本回滚点**：旧版 1107 配置已永久保存于 Git Tag [`v2026-11-07`](https://github.com/Veitkwok/Personal-config/tree/v2026-11-07) 与备份分支 [`backup/2026-11-07`](https://github.com/Veitkwok/Personal-config/tree/backup/2026-11-07)。

---

## 1. 核心架构（2026-12-04 版）

### 1.1 动态分层能力池（新增节点自动入组，零写死）
- **`💎 Tier 1 · 精品线路` / `Tier1-CN2` (`fallback`)**：自动收录搬瓦工 LA CN2 GIA（`US-Veit` / `Screens`），平时锁定主节点保持纯净单 IP，故障秒切备节点；严格排除 `Seattle` / `RackNerd` / `HK` / UDP 节点。
- **`⚡ Tier 2 · 高速流量` / `Tier2-Auto` (`url-test`, 50ms)**：自动收录全部 HK + 西雅图（RackNerd）节点（TCP + UDP 全包含）；HK 故障时 0 干预自动切至西雅图，不消耗搬瓦工 1TB 流量。
- **`🚀 UDP 加速` / `UDP-Auto` (`url-test`)**：跨地区自动聚合全部 Hysteria2 / TUIC 节点，专供 4K 视频、大文件与代理开会。
- **`🌲 西雅图节点` / `Seattle-Nodes` & `🇭🇰 香港节点` / `HK-Nodes` (`url-test`)**：供业务组随时手动指定地区。
- **`🛡️ 自动容灾` / `Failsafe` (真 `fallback`)**：`Tier 2 → Tier 1 → DIRECT`，彻底消除单机房故障断网。

### 1.2 业务分工与关键修复
- **🤖 `AI`**：严守 Tier 1（`US-Veit` / `Screens` 二选一 + `Tier 1` 容灾），全覆盖 **Gemini 网页 / Antigravity CLI / Perplexity / Grok（Build/Web/Bot）/ Muse / Claude / OpenAI / Cursor / Copilot**。
- **📺 `YouTube` / ☁️ `Storage` / 🛠️ `Dev`（含 GitHub）**：大流量提速组，默认走 **Tier 2**，支持一键切 **`UDP 加速`** 或手动指定 **西雅图 / 香港**；Clash/FlClash 开启 QUIC 嗅探并自动注入 Hysteria2 保守 Brutal 参数（`500 Mbps` 下 / `35 Mbps` 上，`hop-interval: 60`）。
- **📞 `Teams`**：独立置于 `Mail` 之前，统一收口 Teams 2.0 域名 + WebRTC UDP 3478-3481 媒体 IP 段（`52.112/14`, `52.120/14`, `52.122/15`, `13.107.64/18`），默认 **`DIRECT`**，需代理开会时一键切 **`UDP 加速`**。
- **💬 `Social`**：已合并 TikTok 与 X/Twitter、Instagram、Reddit、Discord、Facebook、LinkedIn，默认走 **Tier 1**。
- **🔒 内置保护**：
  - **Shadowrocket**：统一只保留大写 `PROXY`（兼容 `Apns.module`），100% 保留内置 Tailscale 模块规则（`100.64.0.0/10 → TAILSCALE`，不进 `tun-excluded-routes`）；
  - **Clash Verge Rev / FlClash**：严格不写 `tun:`，完整保留桌面端 TUN 界面与 Tailscale / RustDesk / iPhone Mirroring / UU / Docker 自定义排除网段。

---

## 2. 各客户端安装与更新方法

### 2.1 Shadowrocket（iPhone / iPad）
- **首次安装**：配置 → 右上角 `+` → 粘贴 `https://raw.githubusercontent.com/Veitkwok/Personal-config/main/vps-routing.conf` → 选中并「使用配置」；首页「全局路由」选 **配置**，延迟测试选 **CONNECT**。
- **日常更新**：若之前已通过上方 URL 添加，直接在「配置」页点击该配置右侧 `ⓘ` → **更新** 即可拉取最新版（**不会**清掉已安装的证书/APNs/去广告模块，**不会**影响内置 Tailscale 插件）。
- **推荐本机模块（优先级高于 conf，各自独立安装）**：
  - 证书模块：[LOWERTOP/Shadowrocket-First](https://github.com/LOWERTOP/Shadowrocket-First#%E8%AF%81%E4%B9%A6%E6%A8%A1%E5%9D%97)
  - 苹果 APNs 推送（使用大写 `PROXY`）：[Apns.module](https://github.com/ttyyss2233/Tool/blob/main/shadowrocket/mokuai/Apns.module)
  - YouTube 去广告：`https://yfamilys.com/module/YouTubeAd.sgmodule`

### 2.2 Clash Verge Rev（macOS / Windows）
- 桌面端使用 **「订阅 → 全局扩展脚本（JS）」**（非 Merge 覆写配置）：
  - **手动粘贴**：打开 `clash-routing.js` 全文粘贴覆盖「全局扩展脚本」→ 保存 → 刷新一次订阅即可。
  - **或远程一键更新**：在「订阅」页点击「新建」→ 类型选 **`Script`（远程脚本）**，填入 `https://raw.githubusercontent.com/Veitkwok/Personal-config/main/clash-routing.js`，之后只需点一下远程脚本的刷新图标即可同步更新！

### 2.3 FlClash（Android）
- 打开 FlClash → **工具 → 进阶配置 → 覆写脚本** → 粘贴 `FlClash-routing.js` 全文（或通过远程 URL 导入），顶部「覆写模式」设为 **脚本** → 回到代理页刷新一次订阅。

---

## 3. 快速回滚至 1107 版

如遇任何异常，可立即切回 `v2026-11-07`：
- Shadowrocket 回滚 URL：`https://raw.githubusercontent.com/Veitkwok/Personal-config/v2026-11-07/vps-routing.conf`
- Clash Verge Rev 回滚脚本：`https://raw.githubusercontent.com/Veitkwok/Personal-config/v2026-11-07/clash-routing.js`
- FlClash 回滚脚本：`https://raw.githubusercontent.com/Veitkwok/Personal-config/v2026-11-07/FlClash-routing-1107.js`
