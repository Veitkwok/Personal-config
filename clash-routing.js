// Clash Verge Rev 全局扩展脚本 —— 2026-12-04 版（桌面端：macOS / Windows）
// 贴到「订阅 → 全局扩展脚本」后保存并刷新订阅生效。
//
// 核心升级（相比 1107 版）：
//   1) 彻底废除写死节点名与 HK-TCP/HK-UDP 拆分：改用「Tier 1 精品(搬瓦工 CN2 GIA) /
//      Tier 2 高速流量(HK+西雅图全协议) / UDP 加速(全区 Hy2+TUIC) / 西雅图 / 香港 /
//      自动容灾(fallback)」动态分层池，后续任何新增节点（含 -Veit 后缀）自动精准入组，
//      空组自动跳过永不触发 Mihomo 校验报错。
//   2) 根治 macOS/Windows 浏览器与客户端 Microsoft Teams 无法开会：
//      独立 Teams 规则置于 Mail 之前，覆盖 Teams 2.0 域名 + WebRTC UDP 媒体 IP 段
//      （52.112/14, 52.120/14, 52.122/15, 13.107.64/18）并加入 fake-ip-filter，
//      默认 DIRECT 直连不断流，需代理开会时一键切至「🚀 UDP 加速」。
//   3) AI 组严守 Tier 1（US-Veit / Screens 二选一 + Tier 1 自动容灾），补齐
//      Gemini / Antigravity CLI / Perplexity / Grok(Build/Web/Bot) / Muse /
//      Claude(Anthropic) / Cursor / Copilot 全家桶。
//   4) 大流量提速组（YouTube / Storage / Dev[含 GitHub]）默认走 Tier 2，支持一键切
//      UDP 加速、手动指定西雅图(6TB)或香港，且开启 QUIC 嗅探发挥 Hy2/TUIC 全速；
//      TikTok 并入 Social 组精简界面。
//   5) 结合 RackNerd 全栈调优：自动为 Hysteria2 节点注入保守 Brutal 带宽（500M 下 /
//      35M 上，按本地电信实测 750M/50M 的 ~65% 起步防 QoS）及 60s 端口跳跃间隔；
//      VLESS+Vision 自动保持 udp:false 防止 UDP 黑洞。
//   6) 严格不写 tun:（完整保留 Verge 界面 Mips 栈与 Tailscale/RustDesk/iPhone Mirroring
//      /UU/Docker 自定义排除网段）；不含任何节点密钥或私密信息。

// ===== Hysteria2 Brutal 本地电信宽带起步参数（按需微调，切忌虚标） =====
const HY2_TUNING = {
  enable: true,
  up: "35 Mbps",     // 本地实测上行 50~68 Mbps，取 ~65% 起步避免打满 ACK
  down: "500 Mbps",  // 本地实测下行 750~980 Mbps，取 ~65% 起步防运营商 UDP QoS
  hopInterval: 60    // 端口跳跃间隔（秒），与服务端 20000-30000/udp 配合
};

const domesticNameservers = [
  "https://223.5.5.5/dns-query", // 阿里 DoH
  "https://doh.pub/dns-query"    // 腾讯 DoH
];

const foreignNameservers = [
  "https://1.1.1.1/dns-query",   // Cloudflare
  "https://8.8.8.8/dns-query"    // Google
];

const dnsConfig = {
  "enable": true,
  "listen": "127.0.0.1:1053",
  "ipv6": false,
  "prefer-h3": false,
  "respect-rules": true,
  "use-system-hosts": false,
  "cache-algorithm": "arc",
  "enhanced-mode": "fake-ip",
  "fake-ip-range": "198.18.0.1/16",
  "fake-ip-filter": [
    "+.lan",
    "+.local",
    "+.localhost",
    "+.home.arpa",
    // OrbStack / Docker Desktop 本机域名
    "+.orb.local",
    "+.orb.internal",
    "host.orb.internal",
    "host.docker.internal",
    // Tailscale
    "+.ts.net",
    "+.tailscale.com",
    "+.tailscale.io",
    // 远程桌面
    "+.rustdesk.com",
    // Microsoft Teams / WebRTC STUN & TURN（避免 Fake-IP 破坏 ICE 媒体建连）
    "+.teams.microsoft.com",
    "+.teams.cloud.microsoft",
    "+.teams.live.com",
    "+.skype.com",
    "+.lync.com",
    "+.trouter.io",
    "+.stun.*",
    "+.turn.*",
    // 系统与网络探测 / Apple 推送
    "+.msftconnecttest.com",
    "+.msftncsi.com",
    "captive.apple.com",
    "+.push.apple.com",
    // QQ / 微信 快速登录检测
    "localhost.ptlogin2.qq.com",
    "localhost.sec.qq.com",
    "localhost.work.weixin.qq.com",
    // 反查与时间同步
    "+.in-addr.arpa",
    "+.ip6.arpa",
    "time.*.com",
    "time.*.gov",
    "pool.ntp.org"
  ],
  "default-nameserver": ["223.5.5.5", "119.29.29.29"],
  "nameserver": [...foreignNameservers],
  "proxy-server-nameserver": [...domesticNameservers],
  "direct-nameserver": [...domesticNameservers],
  "nameserver-policy": {
    "+.ts.net": ["100.100.100.100"],
    "geosite:private,cn": domesticNameservers,
    "+.deepseek.com": domesticNameservers,
    "+.teams.microsoft.com": domesticNameservers,
    "+.teams.cloud.microsoft": domesticNameservers,
    "+.teams.live.com": domesticNameservers
  }
};

// 开启 HTTP / TLS / QUIC 嗅探：让 YouTube/Google 等 HTTP/3 流量被精准分流到 UDP 加速或 Tier 2
// （VLESS+Vision 节点已自动设 udp:false，走 REALITY 时客户端自动平滑回退 TCP）
const snifferConfig = {
  "enable": true,
  "force-dns-mapping": true,
  "parse-pure-ip": true,
  "override-destination": false,
  "sniff": {
    "HTTP": { "ports": [80, 8080, 8880] },
    "TLS": { "ports": [443, 8443] },
    "QUIC": { "ports": [443, 8443] }
  },
  "skip-domain": [
    "+.push.apple.com",
    "+.mijia.cloud",
    "+.teams.microsoft.com",
    "+.teams.cloud.microsoft"
  ]
};

const ruleProviderCommon = {
  "type": "http",
  "format": "yaml",
  "interval": 86400
};

const ruleProviders = {
  "reject": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/reject.txt",
    "path": "./ruleset/clash-routing/reject.yaml"
  },
  "icloud": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/icloud.txt",
    "path": "./ruleset/clash-routing/icloud.yaml"
  },
  "apple": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/apple.txt",
    "path": "./ruleset/clash-routing/apple.yaml"
  },
  "google": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/google.txt",
    "path": "./ruleset/clash-routing/google.yaml"
  },
  "proxy": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/proxy.txt",
    "path": "./ruleset/clash-routing/proxy.yaml"
  },
  "direct": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/direct.txt",
    "path": "./ruleset/clash-routing/direct.yaml"
  },
  "private": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/private.txt",
    "path": "./ruleset/clash-routing/private.yaml"
  },
  "gfw": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/gfw.txt",
    "path": "./ruleset/clash-routing/gfw.yaml"
  },
  "telegramcidr": {
    ...ruleProviderCommon,
    "behavior": "ipcidr",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/telegramcidr.txt",
    "path": "./ruleset/clash-routing/telegramcidr.yaml"
  },
  "cncidr": {
    ...ruleProviderCommon,
    "behavior": "ipcidr",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/cncidr.txt",
    "path": "./ruleset/clash-routing/cncidr.yaml"
  },
  "lancidr": {
    ...ruleProviderCommon,
    "behavior": "ipcidr",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/lancidr.txt",
    "path": "./ruleset/clash-routing/lancidr.yaml"
  },
  "applications": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/applications.txt",
    "path": "./ruleset/clash-routing/applications.yaml"
  },
  "YouTube": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/xiaolin-007/clash@main/rule/YouTube.txt",
    "path": "./ruleset/clash-routing/YouTube.yaml"
  },
  "Spotify": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/xiaolin-007/clash@main/rule/Spotify.txt",
    "path": "./ruleset/clash-routing/Spotify.yaml"
  },
  "BilibiliHMT": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/xiaolin-007/clash@main/rule/BilibiliHMT.txt",
    "path": "./ruleset/clash-routing/BilibiliHMT.yaml"
  },
  "TikTok": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/xiaolin-007/clash@main/rule/TikTok.txt",
    "path": "./ruleset/clash-routing/TikTok.yaml"
  },
  // AI 规则集（MetaCubeX 官方源）
  "openai": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/classical/openai.yaml",
    "path": "./ruleset/clash-routing/openai.yaml"
  },
  "anthropic": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/anthropic.yaml",
    "path": "./ruleset/clash-routing/anthropic.yaml"
  },
  "xai": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/classical/xai.yaml",
    "path": "./ruleset/clash-routing/xai.yaml"
  },
  "google-gemini": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/classical/google-gemini.yaml",
    "path": "./ruleset/clash-routing/google-gemini.yaml"
  },
  "perplexity": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/perplexity.yaml",
    "path": "./ruleset/clash-routing/perplexity.yaml"
  },
  "github": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/classical/github.yaml",
    "path": "./ruleset/clash-routing/github.yaml"
  },
  "microsoft": {
    ...ruleProviderCommon,
    "behavior": "classical",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/classical/microsoft.yaml",
    "path": "./ruleset/clash-routing/microsoft.yaml"
  },
  "onedrive": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/onedrive.yaml",
    "path": "./ruleset/clash-routing/onedrive.yaml"
  },
  // 社交（domain 版体积轻）
  "twitter": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/twitter.yaml",
    "path": "./ruleset/clash-routing/twitter.yaml"
  },
  "instagram": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/instagram.yaml",
    "path": "./ruleset/clash-routing/instagram.yaml"
  },
  "reddit": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/reddit.yaml",
    "path": "./ruleset/clash-routing/reddit.yaml"
  },
  "discord": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/discord.yaml",
    "path": "./ruleset/clash-routing/discord.yaml"
  },
  "facebook": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/facebook.yaml",
    "path": "./ruleset/clash-routing/facebook.yaml"
  },
  "linkedin": {
    ...ruleProviderCommon,
    "behavior": "domain",
    "url": "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/linkedin.yaml",
    "path": "./ruleset/clash-routing/linkedin.yaml"
  }
};

const rules = [
  // ===== 1. 进程与私有网段直连：必须最前（保护 Tailscale / RustDesk / UU 远程） =====
  "PROCESS-NAME,RustDesk,🎯 全局直连",
  "PROCESS-NAME,RustDesk.exe,🎯 全局直连",
  "PROCESS-NAME,UURemote,🎯 全局直连",
  "PROCESS-NAME,Tailscale,🎯 全局直连",
  "PROCESS-NAME,tailscaled,🎯 全局直连",
  "PROCESS-NAME,tailscale.exe,🎯 全局直连",
  "PROCESS-NAME,tailscaled.exe,🎯 全局直连",

  "IP-CIDR,100.64.0.0/10,🎯 全局直连,no-resolve",
  "IP-CIDR6,fd7a:115c:a1e0::/48,🎯 全局直连,no-resolve",
  "DOMAIN-SUFFIX,ts.net,🎯 全局直连",

  // ===== 2. 显式直连：抢在国内/代理名单之前 =====
  "DOMAIN-SUFFIX,deepseek.com,🎯 全局直连",
  "DOMAIN-SUFFIX,sharepoint.cn,🎯 全局直连",

  // ===== 3. 微软 Teams 会议：必须在 Mail / Microsoft / QUIC 拦截之前 =====
  // 统一域名信令 + WebRTC UDP 3478-3481 媒体 IP 段走同一出口（默认 DIRECT，可一键切 UDP 加速）
  "DOMAIN-SUFFIX,teams.microsoft.com,📞 Teams",
  "DOMAIN-SUFFIX,teams.cloud.microsoft,📞 Teams",
  "DOMAIN-SUFFIX,teams.live.com,📞 Teams",
  "DOMAIN-SUFFIX,teams.cdn.office.net,📞 Teams",
  "DOMAIN-SUFFIX,teams.events.data.microsoft.com,📞 Teams",
  "DOMAIN-SUFFIX,trouter.teams.microsoft.com,📞 Teams",
  "DOMAIN-SUFFIX,trouter.io,📞 Teams",
  "DOMAIN-SUFFIX,skype.com,📞 Teams",
  "DOMAIN-SUFFIX,skypeassets.com,📞 Teams",
  "DOMAIN-SUFFIX,skypeforbusiness.com,📞 Teams",
  "DOMAIN-SUFFIX,sfbassets.com,📞 Teams",
  "DOMAIN-SUFFIX,lync.com,📞 Teams",
  "IP-CIDR,52.112.0.0/14,📞 Teams,no-resolve",
  "IP-CIDR,52.120.0.0/14,📞 Teams,no-resolve",
  "IP-CIDR,52.122.0.0/15,📞 Teams,no-resolve",
  "IP-CIDR,13.107.64.0/18,📞 Teams,no-resolve",

  // ===== 4. AI 全家桶：抢在 Google / GitHub / 国内名单之前，严守 Tier 1 =====
  // Gemini 网页版 + Antigravity CLI / Cloud Code
  "RULE-SET,google-gemini,🤖 AI",
  "DOMAIN-SUFFIX,gemini.google.com,🤖 AI",
  "DOMAIN-SUFFIX,aistudio.google.com,🤖 AI",
  "DOMAIN-SUFFIX,generativelanguage.googleapis.com,🤖 AI",
  "DOMAIN-SUFFIX,makersuite.google.com,🤖 AI",
  "DOMAIN-SUFFIX,alkalimakersuite-pa.clients6.google.com,🤖 AI",
  "DOMAIN-SUFFIX,ai.google.dev,🤖 AI",
  "DOMAIN-SUFFIX,deepmind.com,🤖 AI",
  "DOMAIN-SUFFIX,deepmind.google,🤖 AI",
  "DOMAIN-SUFFIX,notebooklm.google.com,🤖 AI",
  "DOMAIN-SUFFIX,notebooklm.google,🤖 AI",
  "DOMAIN-SUFFIX,labs.google,🤖 AI",
  "DOMAIN-SUFFIX,jules.google.com,🤖 AI",
  "DOMAIN-SUFFIX,cloudcode-pa.googleapis.com,🤖 AI",
  "DOMAIN-SUFFIX,daily-cloudcode-pa.sandbox.googleapis.com,🤖 AI",
  "DOMAIN-SUFFIX,antigravity.google,🤖 AI",
  "DOMAIN-SUFFIX,antigravity-unleash.goog,🤖 AI",
  // Grok（Build / 网页版 / Bot / xAI）
  "RULE-SET,xai,🤖 AI",
  "DOMAIN-SUFFIX,x.ai,🤖 AI",
  "DOMAIN-SUFFIX,grok.com,🤖 AI",
  "DOMAIN-SUFFIX,grok.x.ai,🤖 AI",
  "DOMAIN-SUFFIX,build.x.ai,🤖 AI",
  "DOMAIN-SUFFIX,ide.x.ai,🤖 AI",
  "DOMAIN-SUFFIX,console.x.ai,🤖 AI",
  // Perplexity（网页 / Comet / App）
  "RULE-SET,perplexity,🤖 AI",
  "DOMAIN-SUFFIX,perplexity.ai,🤖 AI",
  "DOMAIN-SUFFIX,pplx.ai,🤖 AI",
  "DOMAIN-SUFFIX,perplexity.com,🤖 AI",
  "DOMAIN-KEYWORD,perplexity,🤖 AI",
  "DOMAIN-KEYWORD,pplx,🤖 AI",
  // Muse（iPhone / Android / macOS 端）
  "DOMAIN-SUFFIX,muse.ai,🤖 AI",
  "DOMAIN-SUFFIX,museapp.com,🤖 AI",
  // OpenAI / Claude / Cursor / Copilot / 其他主流 AI
  "RULE-SET,openai,🤖 AI",
  "RULE-SET,anthropic,🤖 AI",
  "DOMAIN-SUFFIX,claude.ai,🤖 AI",
  "DOMAIN-SUFFIX,claude.com,🤖 AI",
  "DOMAIN-SUFFIX,anthropic.com,🤖 AI",
  "DOMAIN-SUFFIX,cursor.sh,🤖 AI",
  "DOMAIN-SUFFIX,cursor.com,🤖 AI",
  "DOMAIN-SUFFIX,githubcopilot.com,🤖 AI",
  "DOMAIN-SUFFIX,copilot.github.com,🤖 AI",
  "DOMAIN-SUFFIX,openrouter.ai,🤖 AI",
  "DOMAIN-SUFFIX,poe.com,🤖 AI",
  "DOMAIN-SUFFIX,mistral.ai,🤖 AI",
  "DOMAIN-SUFFIX,groq.com,🤖 AI",

  // ===== 5. 在国内名单里，但仍必须走代理 =====
  "DOMAIN-SUFFIX,googleapis.cn,🔍 Google",
  "DOMAIN-SUFFIX,gstatic.com,🔍 Google",
  "DOMAIN-SUFFIX,xn--ngstr-lra8j.com,🔍 Google",
  "DOMAIN-SUFFIX,github.io,🛠️ Dev",

  // ===== 6. 局域网 / 私有 / 广告 / 国内直连 =====
  "RULE-SET,applications,🎯 全局直连",
  "RULE-SET,private,🎯 全局直连",
  "RULE-SET,reject,🛑 广告过滤",
  "RULE-SET,lancidr,🎯 全局直连,no-resolve",
  "GEOSITE,CN,🎯 全局直连",
  "RULE-SET,direct,🎯 全局直连",

  // ===== 7. 网盘 Storage（大流量，早于 Google / Microsoft） =====
  "RULE-SET,onedrive,☁️ Storage",
  "DOMAIN-SUFFIX,docs.google.com,☁️ Storage",
  "DOMAIN-SUFFIX,drive.google.com,☁️ Storage",
  "DOMAIN-SUFFIX,drive.usercontent.google.com,☁️ Storage",

  // ===== 8. 开发 Dev（含 GitHub / npm / PyPI / Docker / Bun / Rust） =====
  "DOMAIN-SUFFIX,npmjs.org,🛠️ Dev",
  "DOMAIN-SUFFIX,npmjs.com,🛠️ Dev",
  "DOMAIN-SUFFIX,yarnpkg.com,🛠️ Dev",
  "DOMAIN-SUFFIX,pypi.org,🛠️ Dev",
  "DOMAIN-SUFFIX,pythonhosted.org,🛠️ Dev",
  "DOMAIN-SUFFIX,docker.io,🛠️ Dev",
  "DOMAIN-SUFFIX,docker.com,🛠️ Dev",
  "DOMAIN-SUFFIX,nodejs.org,🛠️ Dev",
  "DOMAIN-SUFFIX,bun.sh,🛠️ Dev",
  "DOMAIN-SUFFIX,bun.com,🛠️ Dev",
  "DOMAIN-SUFFIX,astral.sh,🛠️ Dev",
  "DOMAIN-SUFFIX,crates.io,🛠️ Dev",
  "DOMAIN-SUFFIX,brew.sh,🛠️ Dev",
  "DOMAIN-SUFFIX,ghcr.io,🛠️ Dev",
  "RULE-SET,github,🛠️ Dev",

  // ===== 9. 流媒体 / 通讯 =====
  "RULE-SET,YouTube,📺 YouTube",
  "RULE-SET,Spotify,🎧 Spotify",
  "RULE-SET,BilibiliHMT,📺 哔哩哔哩港澳台",
  "RULE-SET,telegramcidr,✈️ Telegram,no-resolve",

  // ===== 10. 苹果：App Store → iCloud → 其余直连 =====
  "DOMAIN-SUFFIX,apps.apple.com,🛍️ App Store",
  "DOMAIN-SUFFIX,itunes.apple.com,🛍️ App Store",
  "DOMAIN-SUFFIX,mzstatic.com,🛍️ App Store",
  "DOMAIN-SUFFIX,cdn-apple.com,🛍️ App Store",
  "DOMAIN,testflight.apple.com,🛍️ App Store",
  "RULE-SET,icloud,☁️ iCloud",
  "RULE-SET,apple,🎯 全局直连",

  // ===== 11. 邮件 Mail（早于 Google / Microsoft；精确匹配，不再误吞 office.net） =====
  "DOMAIN-SUFFIX,gmail.com,📧 Mail",
  "DOMAIN-SUFFIX,googlemail.com,📧 Mail",
  "DOMAIN,mail.google.com,📧 Mail",
  "DOMAIN,inbox.google.com,📧 Mail",
  "DOMAIN,imap.gmail.com,📧 Mail",
  "DOMAIN,smtp.gmail.com,📧 Mail",
  "DOMAIN,pop.gmail.com,📧 Mail",
  "DOMAIN,smtp-relay.gmail.com,📧 Mail",
  "DOMAIN-SUFFIX,gmailusercontent.com,📧 Mail",
  "DOMAIN,oauthaccountmanager.googleapis.com,📧 Mail",
  "DOMAIN,oauth2.googleapis.com,📧 Mail",
  "DOMAIN,www.googleapis.com,📧 Mail",
  "DOMAIN,account.google.com,📧 Mail",
  "DOMAIN,accounts.google.com,📧 Mail",
  "DOMAIN-SUFFIX,outlook.com,📧 Mail",
  "DOMAIN-SUFFIX,outlook.office.com,📧 Mail",
  "DOMAIN-SUFFIX,outlook.office365.com,📧 Mail",
  "DOMAIN-SUFFIX,hotmail.com,📧 Mail",
  "DOMAIN-SUFFIX,live.com,📧 Mail",
  "DOMAIN-SUFFIX,protection.outlook.com,📧 Mail",
  "DOMAIN-SUFFIX,outlookmobile.com,📧 Mail",

  // ===== 12. 社交 Social（含 TikTok，默认 Tier 1） =====
  "RULE-SET,TikTok,💬 Social",
  "RULE-SET,twitter,💬 Social",
  "RULE-SET,instagram,💬 Social",
  "RULE-SET,reddit,💬 Social",
  "RULE-SET,discord,💬 Social",
  "RULE-SET,facebook,💬 Social",
  "RULE-SET,linkedin,💬 Social",

  // ===== 13. 大名单 =====
  "RULE-SET,google,🔍 Google",
  "RULE-SET,microsoft,Ⓜ️ Microsoft",

  // ===== 14. 兜底代理名单 =====
  "RULE-SET,proxy,🚀 节点选择",
  "RULE-SET,gfw,🚀 节点选择",

  // ===== 15. 国内 IP 兜底 =====
  "RULE-SET,cncidr,🎯 全局直连,no-resolve",
  "GEOIP,CN,🎯 全局直连,no-resolve",

  // ===== 16. 未知流量 UDP 443 兜底（防止不支持 UDP 的 REALITY 静默黑洞） =====
  "AND,((NETWORK,UDP),(DST-PORT,443)),REJECT",

  // ===== 17. 默认兜底：自动容灾 =====
  "MATCH,🐟 漏网之鱼"
];

const groupBaseOption = {
  "interval": 300,
  "timeout": 3000,
  "url": "https://cp.cloudflare.com/generate_204",
  "expected-status": 204,
  "lazy": true,
  "max-failed-times": 3,
  "hidden": false
};

const iconBase = "https://fastly.jsdelivr.net/gh/clash-verge-rev/clash-verge-rev.github.io@main/docs/assets/icons";

// 信息/提示类伪节点过滤（吸收 Perfect-Rules 优点）
const infoNodeRegex = /(官网|套餐|流量|异常|剩余|到期|过期|订阅|重置|traffic|expire|subscription|reset|official|website)/i;

// 地区与协议识别规则（严格区分 US-Veit/Screens 与 US-Seattle[-Veit]）
const isSeattleNode = (name) => /(Seattle|RackNerd|\bRN\b|西雅图)/i.test(name);
const isHKNode = (name) => /(🇭🇰|\bHK\b|HK-|Hong[\s-]?Kong|香港)/i.test(name);
const isUdpProtocolNode = (proxy) => {
  const t = String(proxy.type || "").toLowerCase();
  return t === "hysteria2" || t === "hysteria" || t === "tuic" || /(Hy2|Hysteria|TUIC)/i.test(proxy.name || "");
};
// Tier 1：搬瓦工 LA CN2 GIA（US-Veit / Screens / BWG / GIA / 纯 US），严禁混入 Seattle / HK / UDP 节点
const isTier1Node = (proxy) => {
  const name = String(proxy.name || "");
  if (isSeattleNode(name) || isHKNode(name) || isUdpProtocolNode(proxy)) return false;
  return /(Screens|BWG|GIA|\bUS\b|US-Veit|洛杉矶|美国)/i.test(name);
};

function dedupe(arr) {
  return [...new Set(arr.filter(Boolean))];
}

function main(config) {
  const rawProxies = Array.isArray(config?.proxies) ? config.proxies : [];
  const proxyProviderCount =
    typeof config?.["proxy-providers"] === "object" ? Object.keys(config["proxy-providers"]).length : 0;
  if (rawProxies.length === 0 && proxyProviderCount === 0) {
    throw new Error("配置文件中未找到任何代理");
  }

  // 1. 按协议自动优化节点底层参数（JS 覆写脚本核心优势）
  rawProxies.forEach((proxy) => {
    const type = String(proxy.type || "").toLowerCase();
    if (type === "hysteria2" || type === "hysteria") {
      proxy.udp = true;
      if (HY2_TUNING.enable) {
        if (!proxy.up) proxy.up = HY2_TUNING.up;
        if (!proxy.down) proxy.down = HY2_TUNING.down;
        if (proxy.ports && (!proxy["hop-interval"] || Number(proxy["hop-interval"]) < 30)) {
          proxy["hop-interval"] = HY2_TUNING.hopInterval;
        }
      }
    } else if (type === "tuic") {
      proxy.udp = true;
    } else if (type === "vless" && proxy.flow) {
      // VLESS + xtls-rprx-vision 只走 TCP；写 udp:true 会导致 UDP 静默黑洞
      proxy.udp = false;
      proxy.xudp = false;
    }
  });

  // 2. 动态分类全部有效节点（永不写死，新增节点自动入组）
  const validProxies = rawProxies.filter((p) => p && p.name && !infoNodeRegex.test(p.name));
  const allNames = validProxies.map((p) => p.name);

  // Tier 1：US-Veit 排首位，Screens 次之，供 fallback 主备与 AI 二选一
  const tier1Names = validProxies
    .filter(isTier1Node)
    .map((p) => p.name)
    .sort((a, b) => {
      const aVeit = /US-Veit|^US$/i.test(a) ? 0 : /Screens/i.test(a) ? 1 : 2;
      const bVeit = /US-Veit|^US$/i.test(b) ? 0 : /Screens/i.test(b) ? 1 : 2;
      return aVeit - bVeit;
    });

  // Tier 2：除 Tier 1 外全部有效节点（HK + Seattle + 未来新增二线节点，TCP/UDP 全包含）
  const tier1Set = new Set(tier1Names);
  const tier2Names = allNames.filter((n) => !tier1Set.has(n));

  const udpNames = validProxies.filter(isUdpProtocolNode).map((p) => p.name);
  const seattleNames = validProxies.filter((p) => isSeattleNode(p.name)).map((p) => p.name);
  const hkNames = validProxies.filter((p) => isHKNode(p.name)).map((p) => p.name);

  // 3. 动态组装底层能力池（空池自动省略，绝不引发 Mihomo 校验报错）
  const poolGroups = [];
  const exists = new Set(["DIRECT", "REJECT", ...allNames]);

  const addGroup = (g) => {
    const cleanProxies = dedupe((g.proxies || []).filter((x) => exists.has(x)));
    if (cleanProxies.length === 0) return false;
    g.proxies = cleanProxies;
    poolGroups.push(g);
    exists.add(g.name);
    return true;
  };

  // Tier 1 用 fallback：平时死锁 US-Veit 保持纯净单 IP，主节点故障秒切 Screens
  if (tier1Names.length > 0) {
    addGroup({
      ...groupBaseOption,
      "name": "💎 Tier 1 · 精品线路",
      "type": "fallback",
      "proxies": tier1Names,
      "icon": iconBase + "/flags/us.svg"
    });
  }

  // Tier 2 用 url-test：在 HK + Seattle 中自动挑活着的最低延迟节点（HK 故障时 0 干预切西雅图）
  if (tier2Names.length > 0) {
    addGroup({
      ...groupBaseOption,
      "name": "⚡ Tier 2 · 高速流量",
      "type": "url-test",
      "tolerance": 50,
      "proxies": tier2Names,
      "icon": iconBase + "/speed.svg"
    });
  }

  // UDP 加速池：全地区 Hy2 + TUIC 自动聚合
  if (udpNames.length > 0) {
    addGroup({
      ...groupBaseOption,
      "name": "🚀 UDP 加速",
      "type": "url-test",
      "tolerance": 50,
      "proxies": udpNames,
      "icon": iconBase + "/speed.svg"
    });
  }

  // 地区手动池：满足在业务组内随时手动指定西雅图或香港的需求
  if (seattleNames.length > 0) {
    addGroup({
      ...groupBaseOption,
      "name": "🌲 西雅图节点",
      "type": "url-test",
      "tolerance": 50,
      "proxies": seattleNames,
      "icon": iconBase + "/flags/us.svg"
    });
  }

  if (hkNames.length > 0) {
    addGroup({
      ...groupBaseOption,
      "name": "🇭🇰 香港节点",
      "type": "url-test",
      "tolerance": 50,
      "proxies": hkNames,
      "icon": iconBase + "/flags/hk.svg"
    });
  }

  // 全部单节点直选池
  addGroup({
    ...groupBaseOption,
    "name": "🌐 全部节点",
    "type": "select",
    "proxies": allNames,
    "icon": iconBase + "/adjust.svg"
  });

  // 自动容灾（真 fallback）：优先 Tier 2 省搬瓦工流量，Tier 2 全挂自动接管至 Tier 1
  addGroup({
    ...groupBaseOption,
    "name": "🛡️ 自动容灾",
    "type": "fallback",
    "proxies": ["⚡ Tier 2 · 高速流量", "💎 Tier 1 · 精品线路", "🌐 全部节点", "DIRECT"],
    "icon": iconBase + "/ambulance.svg"
  });

  // 4. 业务分流组（严格过滤仅引用存在的组/节点）
  const filterExisting = (list) => dedupe(list.filter((x) => exists.has(x)));

  const tier1DefaultOptions = filterExisting([
    "💎 Tier 1 · 精品线路",
    "⚡ Tier 2 · 高速流量",
    "🌲 西雅图节点",
    "🇭🇰 香港节点",
    "🌐 全部节点"
  ]);

  const speedDefaultOptions = filterExisting([
    "⚡ Tier 2 · 高速流量",
    "🚀 UDP 加速",
    "🌲 西雅图节点",
    "🇭🇰 香港节点",
    "💎 Tier 1 · 精品线路",
    "🌐 全部节点",
    "DIRECT"
  ]);

  const mainSelectOptions = filterExisting([
    "🛡️ 自动容灾",
    "⚡ Tier 2 · 高速流量",
    "💎 Tier 1 · 精品线路",
    "🚀 UDP 加速",
    "🌲 西雅图节点",
    "🇭🇰 香港节点",
    "🌐 全部节点",
    "DIRECT"
  ]);

  // AI 组：严守 Tier 1（US-Veit / Screens 直接二选一 + Tier 1 自动容灾）
  const aiOptions = tier1Names.length > 0
    ? filterExisting([...tier1Names, "💎 Tier 1 · 精品线路"])
    : mainSelectOptions;

  const businessGroups = [
    {
      ...groupBaseOption,
      "name": "🚀 节点选择",
      "type": "select",
      "proxies": mainSelectOptions,
      "icon": iconBase + "/adjust.svg"
    },
    {
      ...groupBaseOption,
      "name": "🤖 AI",
      "type": "select",
      "proxies": aiOptions,
      "icon": iconBase + "/chatgpt.svg"
    },
    {
      ...groupBaseOption,
      "name": "📺 YouTube",
      "type": "select",
      "proxies": speedDefaultOptions,
      "icon": iconBase + "/youtube.svg"
    },
    {
      ...groupBaseOption,
      "name": "☁️ Storage",
      "type": "select",
      "proxies": speedDefaultOptions,
      "icon": iconBase + "/onedrive.svg"
    },
    {
      ...groupBaseOption,
      "name": "🛠️ Dev",
      "type": "select",
      "proxies": speedDefaultOptions,
      "icon": iconBase + "/github.svg"
    },
    {
      ...groupBaseOption,
      "name": "🔍 Google",
      "type": "select",
      "proxies": tier1DefaultOptions,
      "icon": iconBase + "/google.svg"
    },
    {
      ...groupBaseOption,
      "name": "📧 Mail",
      "type": "select",
      "proxies": tier1DefaultOptions,
      "icon": iconBase + "/link.svg"
    },
    {
      ...groupBaseOption,
      "name": "💬 Social",
      "type": "select",
      "proxies": tier1DefaultOptions,
      "icon": iconBase + "/twitter.svg"
    },
    {
      ...groupBaseOption,
      "name": "📞 Teams",
      "type": "select",
      "proxies": filterExisting(["DIRECT", "🚀 UDP 加速", "⚡ Tier 2 · 高速流量", "💎 Tier 1 · 精品线路", "🌐 全部节点"]),
      "icon": iconBase + "/microsoft.svg"
    },
    {
      ...groupBaseOption,
      "name": "Ⓜ️ Microsoft",
      "type": "select",
      "proxies": filterExisting(["DIRECT", "⚡ Tier 2 · 高速流量", "🚀 UDP 加速", "💎 Tier 1 · 精品线路", "🌐 全部节点"]),
      "icon": iconBase + "/microsoft.svg"
    },
    {
      ...groupBaseOption,
      "name": "✈️ Telegram",
      "type": "select",
      "proxies": filterExisting(["⚡ Tier 2 · 高速流量", "🇭🇰 香港节点", "🌲 西雅图节点", "🚀 UDP 加速", "💎 Tier 1 · 精品线路", "🌐 全部节点"]),
      "icon": iconBase + "/telegram.svg"
    },
    {
      ...groupBaseOption,
      "name": "🛍️ App Store",
      "type": "select",
      "proxies": filterExisting(["⚡ Tier 2 · 高速流量", "🇭🇰 香港节点", "🌲 西雅图节点", "💎 Tier 1 · 精品线路", "DIRECT"]),
      "icon": iconBase + "/apple.svg"
    },
    {
      ...groupBaseOption,
      "name": "☁️ iCloud",
      "type": "select",
      "proxies": filterExisting(["DIRECT", "💎 Tier 1 · 精品线路", "⚡ Tier 2 · 高速流量", "🇭🇰 香港节点"]),
      "icon": iconBase + "/apple.svg"
    },
    {
      ...groupBaseOption,
      "name": "🎧 Spotify",
      "type": "select",
      "proxies": filterExisting(["💎 Tier 1 · 精品线路", "⚡ Tier 2 · 高速流量", "🌲 西雅图节点", "🇭🇰 香港节点", "DIRECT"]),
      "icon": "https://fastly.jsdelivr.net/gh/xiaolin-007/clash@main/icon/spotify.svg"
    },
    {
      ...groupBaseOption,
      "name": "📺 哔哩哔哩港澳台",
      "type": "select",
      "proxies": filterExisting(["🇭🇰 香港节点", "⚡ Tier 2 · 高速流量", "DIRECT"]),
      "icon": "https://fastly.jsdelivr.net/gh/xiaolin-007/clash@main/icon/bilibili.svg"
    },
    {
      ...groupBaseOption,
      "name": "🛑 广告过滤",
      "type": "select",
      "proxies": ["REJECT", "DIRECT"],
      "icon": iconBase + "/bug.svg"
    },
    {
      ...groupBaseOption,
      "name": "🎯 全局直连",
      "type": "select",
      "proxies": ["DIRECT", "🚀 节点选择"],
      "icon": iconBase + "/link.svg"
    },
    {
      ...groupBaseOption,
      "name": "🐟 漏网之鱼",
      "type": "select",
      "proxies": mainSelectOptions,
      "icon": iconBase + "/fish.svg"
    }
  ];

  // 5. 写入最终配置（严格不动 config["tun"]，完全交由 Verge 界面托管）
  config["ipv6"] = false;
  config["unified-delay"] = true;
  config["tcp-concurrent"] = true;
  config["find-process-mode"] = "always";
  config["dns"] = dnsConfig;
  config["sniffer"] = snifferConfig;
  config["rule-providers"] = ruleProviders;
  config["rules"] = rules;
  config["proxy-groups"] = [...businessGroups, ...poolGroups];

  return config;
}
