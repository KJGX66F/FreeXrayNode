// FreeXrayNode：Node 外壳 + 官方 Xray-core 内核。
// Node 只做三件事：发订阅链接、把 WebSocket 连接转发给本机 Xray、守护 Xray 进程（崩了自动拉起）。
// 真正的节点流量由 Xray-core 处理，稳定快速。
const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { ensureXray, BIN_DIR } = require('./scripts/download-xray');

const UUID = (process.env.u || process.env.UUID || '').trim();
const PORT = parseInt(process.env.PORT || '3000', 10);
const XRAY_PORT = 10000;
const WS_PATH = '/' + UUID;

if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(UUID)) {
  console.error('环境变量 u 必须是合法 UUID，请在平台控制台添加：名字 u，值填你的 UUID');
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
          wsSettings: { path: WS_PATH },
        },
        sniffing: { enabled: true, destOverride: ['http', 'tls'] },
      },
    ],
    outbounds: [{ protocol: 'freedom', tag: 'direct' }],
  };
  const file = path.join(BIN_DIR, 'config.json');
  fs.mkdirSync(BIN_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(config, null, 2));
  return file;
}

let xrayProc = null;
let restartDelay = 1000;
let stableTimer = null;

function startXray(bin, configFile) {
  xrayProc = spawn(bin, ['run', '-c', configFile], {
    cwd: BIN_DIR,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  console.log('[xray] started, pid', xrayProc.pid);
  stableTimer = setTimeout(() => { restartDelay = 1000; }, 60000);
  xrayProc.on('exit', (code, signal) => {
    clearTimeout(stableTimer);
    console.warn(`[xray] exited (code=${code} signal=${signal}), restarting in ${restartDelay}ms`);
    setTimeout(() => startXray(bin, configFile), restartDelay);
    restartDelay = Math.min(restartDelay * 2, 30000);
  });
}

function vlessLink(host) {
  const params = new URLSearchParams({
    encryption: 'none',
    security: 'tls',
    type: 'ws',
    host,
    path: WS_PATH,
  });
  return `vless://${UUID}@${host}:443?${params.toString()}#FreeXrayNode`;
}

const server = http.createServer((req, res) => {
  const host = (req.headers.host || 'localhost').split(':')[0];
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === `/${UUID}/sub`) {
    const body = Buffer.from(vlessLink(host)).toString('base64');
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(body);
  }
  if (url.pathname === `/${UUID}`) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(
      [
        'FreeXrayNode 订阅链接（复制到 v2rayN / v2rayNG 添加订阅）：',
        `https://${host}/${UUID}/sub`,
        '',
        '节点链接（也可直接导入）：',
        vlessLink(host),
      ].join('\n')
    );
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><title>It works</title><p>It works.</p>');
});

// WebSocket 转发：只放行带 UUID 路径的连接，其余直接断开
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== WS_PATH) return socket.destroy();
  const upstream = net.connect(XRAY_PORT, '127.0.0.1', () => {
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

async function main() {
  const bin = await ensureXray();
  const configFile = writeConfig();
  startXray(bin, configFile);
  server.listen(PORT, () => console.log(`[http] listening on ${PORT}`));
}

process.on('SIGTERM', () => {
  if (xrayProc) xrayProc.kill('SIGTERM');
  process.exit(0);
});

main().catch((e) => {
  console.error('启动失败:', e.message);
  process.exit(1);
});
