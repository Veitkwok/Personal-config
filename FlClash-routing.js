// FlClash 精简覆写脚本 —— 2026-12-04 版（Android 专用，适配 593 行编辑器上限）
// 用法：FlClash → 工具 → 进阶配置 → 覆写脚本 → 粘贴全文；顶部「覆写模式」选「脚本」→ 刷新订阅。
// 说明：完整保留 Tier 1/Tier 2/UDP/地区池/自动容灾、AI 全家桶、Teams 会议修复、Hy2 Brutal 参数；
//       仅剔除安卓端用不到的 Tailscale / Apple / iCloud 与桌面进程规则，严格不写 tun:。

const HY2_TUNING = { enable: true, up: "35 Mbps", down: "500 Mbps", hopInterval: 60 };

const domesticDNS = ["https://223.5.5.5/dns-query", "https://doh.pub/dns-query"];
const foreignDNS = ["https://1.1.1.1/dns-query", "https://8.8.8.8/dns-query"];

const dnsConfig = {
  enable: true,
  listen: "127.0.0.1:1053",
  ipv6: false,
  "prefer-h3": false,
  "respect-rules": true,
  "use-system-hosts": false,
  "cache-algorithm": "arc",
  "enhanced-mode": "fake-ip",
  "fake-ip-range": "198.18.0.1/16",
  "fake-ip-filter": [
    "+.lan", "+.local", "+.localhost", "+.home.arpa", "+.rustdesk.com",
    // Microsoft Teams / WebRTC STUN & TURN（防 Fake-IP 破坏会议 ICE 建连）
    "+.teams.microsoft.com", "+.teams.cloud.microsoft", "+.teams.live.com",
    "+.skype.com", "+.lync.com", "+.trouter.io", "+.stun.*", "+.turn.*",
    // Android 网络探测 / QQ 微信 / NTP
    "connectivitycheck.gstatic.com", "connectivitycheck.android.com",
    "localhost.ptlogin2.qq.com", "localhost.sec.qq.com", "localhost.work.weixin.qq.com",
    "+.in-addr.arpa", "+.ip6.arpa", "time.*.com", "time.*.gov", "pool.ntp.org"
  ],
  "default-nameserver": ["223.5.5.5", "119.29.29.29"],
  nameserver: [...foreignDNS],
  "proxy-server-nameserver": [...domesticDNS],
  "direct-nameserver": [...domesticDNS],
  "nameserver-policy": {
    "geosite:private,cn": domesticDNS,
    "+.deepseek.com": domesticDNS,
    "+.teams.microsoft.com": domesticDNS,
    "+.teams.cloud.microsoft": domesticDNS,
    "+.teams.live.com": domesticDNS
  }
};

const snifferConfig = {
  enable: true,
  "force-dns-mapping": true,
  "parse-pure-ip": true,
  "override-destination": false,
  sniff: {
    HTTP: { ports: [80, 8080, 8880] },
    TLS: { ports: [443, 8443] },
    QUIC: { ports: [443, 8443] }
  },
  "skip-domain": ["+.mijia.cloud", "+.teams.microsoft.com", "+.teams.cloud.microsoft"]
};

const LS = "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/";
const XL = "https://fastly.jsdelivr.net/gh/xiaolin-007/clash@main/rule/";
const MC = "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/";
const rp = (behavior, url, name) => ({
  type: "http", format: "yaml", interval: 86400, behavior, url, path: `./ruleset/clash-routing/${name}.yaml`
});

const ruleProviders = {
  reject: rp("domain", LS + "reject.txt", "reject"),
  google: rp("domain", LS + "google.txt", "google"),
  proxy: rp("domain", LS + "proxy.txt", "proxy"),
  direct: rp("domain", LS + "direct.txt", "direct"),
  private: rp("domain", LS + "private.txt", "private"),
  gfw: rp("domain", LS + "gfw.txt", "gfw"),
  telegramcidr: rp("ipcidr", LS + "telegramcidr.txt", "telegramcidr"),
  cncidr: rp("ipcidr", LS + "cncidr.txt", "cncidr"),
  lancidr: rp("ipcidr", LS + "lancidr.txt", "lancidr"),
  applications: rp("classical", LS + "applications.txt", "applications"),
  YouTube: rp("classical", XL + "YouTube.txt", "YouTube"),
  Spotify: rp("classical", XL + "Spotify.txt", "Spotify"),
  BilibiliHMT: rp("classical", XL + "BilibiliHMT.txt", "BilibiliHMT"),
  TikTok: rp("classical", XL + "TikTok.txt", "TikTok"),
  openai: rp("classical", MC + "classical/openai.yaml", "openai"),
  anthropic: rp("domain", MC + "anthropic.yaml", "anthropic"),
  xai: rp("classical", MC + "classical/xai.yaml", "xai"),
  "google-gemini": rp("classical", MC + "classical/google-gemini.yaml", "google-gemini"),
  perplexity: rp("domain", MC + "perplexity.yaml", "perplexity"),
  github: rp("classical", MC + "classical/github.yaml", "github"),
  microsoft: rp("classical", MC + "classical/microsoft.yaml", "microsoft"),
  onedrive: rp("domain", MC + "onedrive.yaml", "onedrive"),
  twitter: rp("domain", MC + "twitter.yaml", "twitter"),
  instagram: rp("domain", MC + "instagram.yaml", "instagram"),
  reddit: rp("domain", MC + "reddit.yaml", "reddit"),
  discord: rp("domain", MC + "discord.yaml", "discord"),
  facebook: rp("domain", MC + "facebook.yaml", "facebook"),
  linkedin: rp("domain", MC + "linkedin.yaml", "linkedin")
};

const rules = [
  // ===== 1. 显式直连 =====
  "DOMAIN-SUFFIX,rustdesk.com,🎯 全局直连",
  "DOMAIN-SUFFIX,deepseek.com,🎯 全局直连",
  "DOMAIN-SUFFIX,sharepoint.cn,🎯 全局直连",

  // ===== 2. Microsoft Teams 会议（必须在 Mail / Microsoft / QUIC 拦截之前） =====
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

  // ===== 3. AI 全家桶（严守 Tier 1） =====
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
  "DOMAIN-SUFFIX,antigravity.google,🤖 AI",
  "DOMAIN-SUFFIX,antigravity-unleash.goog,🤖 AI",
  "RULE-SET,xai,🤖 AI",
  "DOMAIN-SUFFIX,x.ai,🤖 AI",
  "DOMAIN-SUFFIX,grok.com,🤖 AI",
  "DOMAIN-SUFFIX,grok.x.ai,🤖 AI",
  "DOMAIN-SUFFIX,build.x.ai,🤖 AI",
  "DOMAIN-SUFFIX,ide.x.ai,🤖 AI",
  "DOMAIN-SUFFIX,console.x.ai,🤖 AI",
  "RULE-SET,perplexity,🤖 AI",
  "DOMAIN-SUFFIX,perplexity.ai,🤖 AI",
  "DOMAIN-SUFFIX,pplx.ai,🤖 AI",
  "DOMAIN-SUFFIX,perplexity.com,🤖 AI",
  "DOMAIN-KEYWORD,perplexity,🤖 AI",
  "DOMAIN-KEYWORD,pplx,🤖 AI",
  "DOMAIN-SUFFIX,muse.ai,🤖 AI",
  "DOMAIN-SUFFIX,museapp.com,🤖 AI",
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

  // ===== 4. 必须代理的国内命中域名 + 局域网 / 广告 / 国内直连 =====
  "DOMAIN-SUFFIX,googleapis.cn,🔍 Google",
  "DOMAIN-SUFFIX,gstatic.com,🔍 Google",
  "DOMAIN-SUFFIX,xn--ngstr-lra8j.com,🔍 Google",
  "DOMAIN-SUFFIX,github.io,🛠️ Dev",
  "RULE-SET,applications,🎯 全局直连",
  "RULE-SET,private,🎯 全局直连",
  "RULE-SET,reject,🛑 广告过滤",
  "RULE-SET,lancidr,🎯 全局直连,no-resolve",
  "GEOSITE,CN,🎯 全局直连",
  "RULE-SET,direct,🎯 全局直连",

  // ===== 5. 网盘 Storage & 开发 Dev =====
  "RULE-SET,onedrive,☁️ Storage",
  "DOMAIN-SUFFIX,docs.google.com,☁️ Storage",
  "DOMAIN-SUFFIX,drive.google.com,☁️ Storage",
  "DOMAIN-SUFFIX,drive.usercontent.google.com,☁️ Storage",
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
  "DOMAIN-SUFFIX,ghcr.io,🛠️ Dev",
  "RULE-SET,github,🛠️ Dev",

  // ===== 6. 流媒体 / 通讯 =====
  "RULE-SET,YouTube,📺 YouTube",
  "RULE-SET,Spotify,🎧 Spotify",
  "RULE-SET,BilibiliHMT,📺 哔哩哔哩港澳台",
  "RULE-SET,telegramcidr,✈️ Telegram,no-resolve",

  // ===== 7. 邮件 Mail（早于 Google / Microsoft，不含宽泛 office.net） =====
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

  // ===== 8. 社交 Social（含 TikTok） + 大名单 + 兜底 =====
  "RULE-SET,TikTok,💬 Social",
  "RULE-SET,twitter,💬 Social",
  "RULE-SET,instagram,💬 Social",
  "RULE-SET,reddit,💬 Social",
  "RULE-SET,discord,💬 Social",
  "RULE-SET,facebook,💬 Social",
  "RULE-SET,linkedin,💬 Social",
  "RULE-SET,google,🔍 Google",
  "RULE-SET,microsoft,Ⓜ️ Microsoft",
  "RULE-SET,proxy,🚀 节点选择",
  "RULE-SET,gfw,🚀 节点选择",
  "RULE-SET,cncidr,🎯 全局直连,no-resolve",
  "GEOIP,CN,🎯 全局直连,no-resolve",
  "AND,((NETWORK,UDP),(DST-PORT,443)),REJECT",
  "MATCH,🐟 漏网之鱼"
];

const groupBase = {
  interval: 300, timeout: 3000, url: "https://cp.cloudflare.com/generate_204",
  "expected-status": 204, lazy: true, "max-failed-times": 3, hidden: false
};
const IC = "https://fastly.jsdelivr.net/gh/clash-verge-rev/clash-verge-rev.github.io@main/docs/assets/icons/";
const XL_IC = "https://fastly.jsdelivr.net/gh/xiaolin-007/clash@main/icon/";
const mk = (name, type, proxies, icon, extra = {}) => ({ ...groupBase, name, type, proxies, icon, ...extra });

const infoRe = /(官网|套餐|流量|异常|剩余|到期|过期|订阅|重置|traffic|expire|subscription|reset|official|website)/i;
const isSeattle = (n) => /(Seattle|RackNerd|\bRN\b|西雅图)/i.test(n);
const isHK = (n) => /(🇭🇰|\bHK\b|HK-|Hong[\s-]?Kong|香港)/i.test(n);
const isUdp = (p) => {
  const t = String(p.type || "").toLowerCase();
  return t === "hysteria2" || t === "hysteria" || t === "tuic" || /(Hy2|Hysteria|TUIC)/i.test(p.name || "");
};
const isTier1 = (p) => {
  const n = String(p.name || "");
  if (isSeattle(n) || isHK(n) || isUdp(p)) return false;
  return /(Screens|BWG|GIA|\bUS\b|US-Veit|洛杉矶|美国)/i.test(n);
};
const dedupe = (a) => [...new Set(a.filter(Boolean))];

function main(config) {
  const raw = Array.isArray(config?.proxies) ? config.proxies : [];
  const hasProviders = typeof config?.["proxy-providers"] === "object" && Object.keys(config["proxy-providers"]).length > 0;
  if (raw.length === 0 && !hasProviders) throw new Error("配置文件中未找到任何代理");

  raw.forEach((p) => {
    const t = String(p.type || "").toLowerCase();
    if (t === "hysteria2" || t === "hysteria") {
      p.udp = true;
      if (HY2_TUNING.enable) {
        if (!p.up) p.up = HY2_TUNING.up;
        if (!p.down) p.down = HY2_TUNING.down;
        if (p.ports && (!p["hop-interval"] || Number(p["hop-interval"]) < 30)) p["hop-interval"] = HY2_TUNING.hopInterval;
      }
    } else if (t === "tuic") {
      p.udp = true;
    } else if (t === "vless" && p.flow) {
      p.udp = false;
      p.xudp = false;
    }
  });

  const valid = raw.filter((p) => p && p.name && !infoRe.test(p.name));
  const all = valid.map((p) => p.name);
  const rankT1 = (s) => (/US-Veit|^US$/i.test(s) ? 0 : /Screens/i.test(s) ? 1 : 2);
  const tier1 = valid.filter(isTier1).map((p) => p.name).sort((a, b) => rankT1(a) - rankT1(b));
  const tier1Set = new Set(tier1);
  const tier2 = all.filter((n) => !tier1Set.has(n));
  const udp = valid.filter(isUdp).map((p) => p.name);
  const seattle = valid.filter((p) => isSeattle(p.name)).map((p) => p.name);
  const hk = valid.filter((p) => isHK(p.name)).map((p) => p.name);

  const pools = [];
  const exists = new Set(["DIRECT", "REJECT", ...all]);
  const addPool = (g) => {
    const list = dedupe((g.proxies || []).filter((x) => exists.has(x)));
    if (!list.length) return;
    g.proxies = list;
    pools.push(g);
    exists.add(g.name);
  };

  if (tier1.length) addPool(mk("💎 Tier 1 · 精品线路", "fallback", tier1, IC + "flags/us.svg"));
  if (tier2.length) addPool(mk("⚡ Tier 2 · 高速流量", "url-test", tier2, IC + "speed.svg", { tolerance: 50 }));
  if (udp.length) addPool(mk("🚀 UDP 加速", "url-test", udp, IC + "speed.svg", { tolerance: 50 }));
  if (seattle.length) addPool(mk("🌲 西雅图节点", "url-test", seattle, IC + "flags/us.svg", { tolerance: 50 }));
  if (hk.length) addPool(mk("🇭🇰 香港节点", "url-test", hk, IC + "flags/hk.svg", { tolerance: 50 }));
  addPool(mk("🌐 全部节点", "select", all, IC + "adjust.svg"));
  addPool(mk("🛡️ 自动容灾", "fallback", ["⚡ Tier 2 · 高速流量", "💎 Tier 1 · 精品线路", "🌐 全部节点", "DIRECT"], IC + "ambulance.svg"));

  const pick = (arr) => dedupe(arr.filter((x) => exists.has(x)));
  const t1Opts = pick(["💎 Tier 1 · 精品线路", "⚡ Tier 2 · 高速流量", "🌲 西雅图节点", "🇭🇰 香港节点", "🌐 全部节点"]);
  const spdOpts = pick(["⚡ Tier 2 · 高速流量", "🚀 UDP 加速", "🌲 西雅图节点", "🇭🇰 香港节点", "💎 Tier 1 · 精品线路", "🌐 全部节点", "DIRECT"]);
  const mainOpts = pick(["🛡️ 自动容灾", "⚡ Tier 2 · 高速流量", "💎 Tier 1 · 精品线路", "🚀 UDP 加速", "🌲 西雅图节点", "🇭🇰 香港节点", "🌐 全部节点", "DIRECT"]);
  const aiOpts = tier1.length ? pick([...tier1, "💎 Tier 1 · 精品线路"]) : mainOpts;

  const business = [
    mk("🚀 节点选择", "select", mainOpts, IC + "adjust.svg"),
    mk("🤖 AI", "select", aiOpts, IC + "chatgpt.svg"),
    mk("📺 YouTube", "select", spdOpts, IC + "youtube.svg"),
    mk("☁️ Storage", "select", spdOpts, IC + "onedrive.svg"),
    mk("🛠️ Dev", "select", spdOpts, IC + "github.svg"),
    mk("🔍 Google", "select", t1Opts, IC + "google.svg"),
    mk("📧 Mail", "select", t1Opts, IC + "link.svg"),
    mk("💬 Social", "select", t1Opts, IC + "twitter.svg"),
    mk("📞 Teams", "select", pick(["DIRECT", "🚀 UDP 加速", "⚡ Tier 2 · 高速流量", "💎 Tier 1 · 精品线路", "🌐 全部节点"]), IC + "microsoft.svg"),
    mk("Ⓜ️ Microsoft", "select", pick(["DIRECT", "⚡ Tier 2 · 高速流量", "🚀 UDP 加速", "💎 Tier 1 · 精品线路", "🌐 全部节点"]), IC + "microsoft.svg"),
    mk("✈️ Telegram", "select", pick(["⚡ Tier 2 · 高速流量", "🇭🇰 香港节点", "🌲 西雅图节点", "🚀 UDP 加速", "💎 Tier 1 · 精品线路", "🌐 全部节点"]), IC + "telegram.svg"),
    mk("🎧 Spotify", "select", pick(["💎 Tier 1 · 精品线路", "⚡ Tier 2 · 高速流量", "🌲 西雅图节点", "🇭🇰 香港节点", "DIRECT"]), XL_IC + "spotify.svg"),
    mk("📺 哔哩哔哩港澳台", "select", pick(["🇭🇰 香港节点", "⚡ Tier 2 · 高速流量", "DIRECT"]), XL_IC + "bilibili.svg"),
    mk("🛑 广告过滤", "select", ["REJECT", "DIRECT"], IC + "bug.svg"),
    mk("🎯 全局直连", "select", ["DIRECT", "🚀 节点选择"], IC + "link.svg"),
    mk("🐟 漏网之鱼", "select", mainOpts, IC + "fish.svg")
  ];

  config["ipv6"] = false;
  config["unified-delay"] = true;
  config["tcp-concurrent"] = true;
  config["find-process-mode"] = "off";
  config["dns"] = dnsConfig;
  config["sniffer"] = snifferConfig;
  config["rule-providers"] = ruleProviders;
  config["rules"] = rules;
  config["proxy-groups"] = [...business, ...pools];
  return config;
}
