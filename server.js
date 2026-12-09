// FreeXrayNode：Node 外壳 + 官方 Xray-core 内核。
// Node 只做三件事：发订阅链接、把 WebSocket 连接转发给本机 Xray、守护 Xray 进程（崩了自动拉起）。
// 真正的节点流量由 Xray-core 处理，稳定快速。
const http = require('http');
const net = require('net');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ensureXray, getBinDir } = require('./scripts/download-xray');
const { HOME_PAGE } = require('./home');

const UUID = (process.env.UUID || process.env.U || process.env.u || '').trim();
const PORT = parseInt(process.env.PORT || '3000', 10);
const XRAY_PORT = 10000;
const WS_PATH = '/' + UUID;
const EARLY_DATA = 2048;

if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(UUID)) {
  console.error('环境变量 UUID 必须是合法 UUID，请在平台控制台添加：名字 UUID，值填你的 UUID');
  process.exit(1);
}

function writeConfig() {
  const config = {
    log: { loglevel: 'warning' },
    inbounds: [
      {
        listen: '127.0.0.1',
        port: XRAY_PORT,
        protocol: 'vless',
        settings: {
          clients: [{ id: UUID }],
          decryption: 'none',
        },
        streamSettings: {
          network: 'ws',
          // early data：握手时带上首包，少一个来回，连接更快
          wsSettings: { path: WS_PATH, maxEarlyData: EARLY_DATA, earlyDataHeaderName: 'Sec-WebSocket-Protocol' },
        },
        sniffing: { enabled: true, destOverride: ['http', 'tls'] },
      },
    ],
    outbounds: [{ protocol: 'freedom', tag: 'direct' }],
  };
  // 配置文件写临时目录：内核目录在只读产物里时也写得进去
  const file = path.join(os.tmpdir(), 'freexraynode-config.json');
  fs.writeFileSync(file, JSON.stringify(config, null, 2));
  return file;
}

let xrayProc = null;
let restartDelay = 1000;
let stableTimer = null;

function startXray(bin, configFile) {
  xrayProc = spawn(bin, ['run', '-c', configFile], {
    cwd: getBinDir(),
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  console.log('[xray] started, pid', xrayProc.pid);
  stableTimer = setTimeout(() => { restartDelay = 1000; }, 60000);
  let restarting = false;
  const scheduleRestart = (why) => {
    if (restarting) return;
    restarting = true;
    clearTimeout(stableTimer);
    console.warn(`[xray] ${why}, restarting in ${restartDelay}ms`);
    setTimeout(() => startXray(bin, configFile), restartDelay);
    restartDelay = Math.min(restartDelay * 2, 30000);
  };
  // spawn 失败（如目录 noexec）只触发 error 不触发 exit，必须单独处理，否则外壳崩溃
  xrayProc.on('error', (e) => scheduleRestart(`spawn failed: ${e.message}`));
  xrayProc.on('exit', (code, signal) => scheduleRestart(`exited (code=${code} signal=${signal})`));
}

// ---------- 订阅：优选多节点 ----------
// 平台域名前面是 Cloudflare，订阅里放多个 CF 入口 IP，客户端自动测速选最快的，
// 一个入口抖了还有备选，稳定性比单节点好得多。
// 可用环境变量 YX 自定义，格式：IP:端口,IP:端口（端口可省，默认 443）
const DEFAULT_YX = [
  '104.16.123.96:443', '104.17.209.21:443', '104.18.32.7:443', '104.19.45.10:443',
  '104.20.18.5:443', '104.21.64.1:443', '104.24.112.9:443', '104.25.80.3:443',
  '104.26.10.8:443', '104.27.200.4:443', '172.64.155.209:443', '172.66.40.12:443',
  '162.159.38.1:443', '162.159.44.1:443', '198.41.208.1:443', '104.16.80.1:8443',
  '104.17.100.1:8443', '104.18.200.1:8443', '104.19.120.1:2053', '104.20.90.1:2053',
  '104.21.30.1:2053', '104.24.60.1:2083', '104.25.140.1:2083', '104.26.50.1:2083',
  '104.27.90.1:2087', '172.64.80.1:2087', '172.66.120.1:2087', '162.159.60.1:2096',
  '162.159.80.1:2096', '198.41.220.1:2096', '104.16.200.1:2053', '104.18.90.1:2087',
  '104.19.200.1:8443', '104.21.150.1:2083', '172.64.200.1:2053', '172.66.200.1:2096',
  // 优选域名：第三方维护，解析到优选 CF 入口，省得自己挑 IP
  'cf.090227.xyz:443', 'cf.877774.xyz:443', 'cf.515188.xyz:443', 'cf.345673.xyz:443',
  'cdn.2020111.xyz:443', 'www.visa.com.sg:443', 'www.shopify.com:443', 'www.udemy.com:443',
  'cloudflare.seeck.cn:443', 'ctcc.cloudflare.seeck.cn:443', 'cmcc.cloudflare.seeck.cn:443',
  'cucc.cloudflare.seeck.cn:443', 'shopify.com:443', 'nexusmods.com:443', 'store.ubi.com:443',
  'hk443.018881.xyz:443', 'jp443.018881.xyz:443',
];

function buildNodes(host) {
  const nodes = [{ name: 'FreeXrayNode-直连', server: host, port: 443 }];
  const list = (process.env.YX || '').trim()
    ? process.env.YX.split(',').map((s) => s.trim()).filter(Boolean)
    : DEFAULT_YX;
  list.forEach((item, i) => {
    const m = item.match(/^(.+?)(?::(\d+))?$/);
    if (!m) return;
    nodes.push({ name: `FreeXrayNode-优选${i + 1}`, server: m[1], port: Number(m[2] || 443) });
  });
  return nodes;
}

function vlessLink(node, host) {
  const params = new URLSearchParams({
    encryption: 'none',
    security: 'tls',
    sni: host,
    fp: 'chrome',
    type: 'ws',
    host,
    path: `${WS_PATH}?ed=${EARLY_DATA}`,
  });
  const server = net.isIPv6(node.server) ? `[${node.server}]` : node.server;
  return `vless://${UUID}@${server}:${node.port}?${params.toString()}#${encodeURIComponent(node.name)}`;
}

function clashConfig(nodes, host) {
  const j = JSON.stringify;
  const proxies = nodes.map((n) => `  - ${j({
    name: n.name, type: 'vless', server: n.server, port: n.port, uuid: UUID, udp: true,
    tls: true, servername: host, 'client-fingerprint': 'chrome', network: 'ws',
    'ws-opts': { path: WS_PATH, headers: { Host: host }, 'max-early-data': EARLY_DATA, 'early-data-header-name': 'Sec-WebSocket-Protocol' },
  })}`).join('\n');
  const names = nodes.map((n) => j(n.name)).join(', ');
  return `mixed-port: 7890
allow-lan: false
mode: rule
log-level: info
ipv6: false
dns:
  enable: true
  ipv6: false
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  default-nameserver: [223.5.5.5, 119.29.29.29]
  nameserver: ['https://223.5.5.5/dns-query', 'https://doh.pub/dns-query']
proxies:
${proxies}
proxy-groups:
  - {name: 节点选择, type: select, proxies: [自动选择, ${names}]}
  - {name: 自动选择, type: url-test, url: 'https://www.gstatic.com/generate_204', interval: 300, tolerance: 50, proxies: [${names}]}
rules:
  - GEOIP,LAN,DIRECT,no-resolve
  - GEOSITE,cn,DIRECT
  - GEOIP,CN,DIRECT
  - MATCH,节点选择
`;
}

function singboxConfig(nodes, host) {
  const outbounds = nodes.map((n) => ({
    type: 'vless', tag: n.name, server: n.server, server_port: n.port, uuid: UUID,
    tls: { enabled: true, server_name: host, utls: { enabled: true, fingerprint: 'chrome' } },
    transport: { type: 'ws', path: WS_PATH, headers: { Host: host }, max_early_data: EARLY_DATA, early_data_header_name: 'Sec-WebSocket-Protocol' },
  }));
  const tags = nodes.map((n) => n.name);
  return JSON.stringify({
    log: { level: 'warn' },
    dns: {
      servers: [
        { type: 'https', tag: 'remote', server: '1.1.1.1', detour: '节点选择' },
        { type: 'https', tag: 'local', server: '223.5.5.5' },
      ],
      rules: [{ rule_set: 'geosite-cn', server: 'local' }],
      final: 'remote',
      strategy: 'ipv4_only',
    },
    inbounds: [
      { type: 'tun', tag: 'tun-in', address: ['172.19.0.1/30'], auto_route: true, strict_route: true },
      { type: 'mixed', tag: 'mixed-in', listen: '127.0.0.1', listen_port: 2080 },
    ],
    outbounds: [
      { type: 'selector', tag: '节点选择', outbounds: ['自动选择', ...tags] },
      { type: 'urltest', tag: '自动选择', outbounds: tags, url: 'https://www.gstatic.com/generate_204', interval: '5m', tolerance: 50 },
      ...outbounds,
      { type: 'direct', tag: 'direct' },
    ],
    route: {
      rule_set: [
        { tag: 'geosite-cn', type: 'remote', format: 'binary', url: 'https://raw.githubusercontent.com/SagerNet/sing-geosite/rule-set/geosite-cn.srs', download_detour: '节点选择' },
        { tag: 'geoip-cn', type: 'remote', format: 'binary', url: 'https://raw.githubusercontent.com/SagerNet/sing-geoip/rule-set/geoip-cn.srs', download_detour: '节点选择' },
      ],
      rules: [
        { action: 'sniff' },
        { protocol: 'dns', action: 'hijack-dns' },
        { ip_is_private: true, outbound: 'direct' },
        { rule_set: ['geosite-cn', 'geoip-cn'], outbound: 'direct' },
      ],
      final: '节点选择',
      auto_detect_interface: true,
      default_domain_resolver: 'local',
    },
  }, null, 2);
}

const server = http.createServer((req, res) => {
  const host = (req.headers.host || 'localhost').split(':')[0];
  const url = new URL(req.url, 'http://localhost');
  // 健康检查/保活接口：给 UptimeRobot 等外部监控定时访问，防止免费档休眠
  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  if (url.pathname === `/${UUID}/sub`) {
    const nodes = buildNodes(host);
    const target = (url.searchParams.get('target') || '').toLowerCase();
    const headers = { 'cache-control': 'no-store', 'profile-update-interval': '6' };
    let body;
    if (['clash', 'clashmeta', 'mihomo', 'stash'].includes(target)) {
      headers['Content-Type'] = 'text/yaml; charset=utf-8';
      body = clashConfig(nodes, host);
    } else if (['singbox', 'sing-box'].includes(target)) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
      body = singboxConfig(nodes, host);
    } else {
      headers['Content-Type'] = 'text/plain; charset=utf-8';
      body = Buffer.from(nodes.map((n) => vlessLink(n, host)).join('\n')).toString('base64');
    }
    res.writeHead(200, headers);
    return res.end(body);
  }
  if (url.pathname === `/${UUID}`) {
    const base = `https://${host}/${UUID}/sub`;
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end([
      'FreeXrayNode 订阅链接（复制到 v2rayN / v2rayNG 添加订阅）：',
      base,
      '',
      'Clash / mihomo 订阅：',
      `${base}?target=clash`,
      '',
      'sing-box 订阅：',
      `${base}?target=singbox`,
      '',
      `订阅里共 ${buildNodes(host).length} 个节点（直连 + Cloudflare 优选入口），客户端自动测速选最快的。`,
    ].join('\n'));
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HOME_PAGE);
});

// WebSocket 转发：只放行带 UUID 路径的连接，其余直接断开
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== WS_PATH) return socket.destroy();
  socket.setNoDelay(true);
  const upstream = net.connect(XRAY_PORT, '127.0.0.1', () => {
    upstream.setNoDelay(true);
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    }
    upstream.write(lines.join('\r\n') + '\r\n\r\n');
    if (head && head.length) upstream.write(head);
    socket.pipe(upstream);
    upstream.pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});

async function bootXray() {
  // 内核下载失败不退出进程：外壳先活着（订阅页可访问、平台健康检查能过），
  // 后台每 30 秒重试，下载成功后自动拉起 Xray。
  for (;;) {
    try {
      const bin = await ensureXray();
      startXray(bin, writeConfig());
      return;
    } catch (e) {
      console.error('[xray] boot failed, retry in 30s:', e.message);
      await new Promise((r) => setTimeout(r, 30000));
    }
  }
}

function main() {
  // 先监听端口再下载内核：首次部署下载约 35MB 期间平台健康检查不会判失败。
  server.listen(PORT, () => console.log(`[http] listening on ${PORT}`));
  bootXray();
}

process.on('SIGTERM', () => {
  if (xrayProc) xrayProc.kill('SIGTERM');
  process.exit(0);
});

main();
