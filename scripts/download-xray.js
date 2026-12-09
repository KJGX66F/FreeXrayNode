// 下载并解压官方 Xray-core 二进制（固定版本，校验 SHA256）。
// 零依赖：只用 Node 内置模块，构建环境和运行环境都能跑。
const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const zlib = require('zlib');

const XRAY_VERSION = 'v26.11.9';
// Enzonic 等平台运行时文件系统只读，内核和配置必须放临时目录
const BIN_DIR = path.join(os.tmpdir(), 'freexraynode-xray');
const BIN = path.join(BIN_DIR, 'xray');

function assetName() {
  if (process.arch === 'arm64') return 'Xray-linux-arm64-v8a.zip';
  return 'Xray-linux-64.zip';
}

function get(url, redirects = 5) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'FreeXrayNode' } }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          if (redirects <= 0) return reject(new Error('too many redirects'));
          return resolve(get(res.headers.location, redirects - 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      })
      .on('error', reject);
  });
}

// 最小 zip 解压：只提取 xray 和 geoip/geosite（如果有），够用即可。
function extractZip(buf, wanted) {
  // 找 End of Central Directory
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('invalid zip');
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error('invalid zip entry');
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.toString('utf8', off + 46, off + 46 + nameLen);
    if (wanted.includes(name)) {
      const lNameLen = buf.readUInt16LE(localOff + 26);
      const lExtraLen = buf.readUInt16LE(localOff + 28);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const comp = buf.subarray(dataStart, dataStart + compSize);
      out[name] = method === 8 ? zlib.inflateRawSync(comp) : Buffer.from(comp);
    }
    off += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function downloadOnce() {
  const asset = assetName();
  const base = `https://github.com/XTLS/Xray-core/releases/download/${XRAY_VERSION}`;
  const zip = await get(`${base}/${asset}`);
  // 校验官方公布的 SHA256（拿不到校验文件时跳过，不阻断部署）
  try {
    const dgst = (await get(`${base}/${asset}.dgst`)).toString('utf8');
    const m = dgst.match(/SHA2-256=\s*([0-9a-fA-F]{64})/);
    if (m) {
      const hash = crypto.createHash('sha256').update(zip).digest('hex');
      if (hash.toLowerCase() !== m[1].toLowerCase()) {
        throw new Error('xray zip sha256 mismatch');
      }
    }
  } catch (e) {
    if (String(e.message).includes('mismatch')) throw e;
    console.warn('[xray] checksum file unavailable, skipping verify:', e.message);
  }
  const files = extractZip(zip, ['xray', 'geoip.dat', 'geosite.dat']);
  if (!files.xray) throw new Error('xray binary not found in zip');
  fs.mkdirSync(BIN_DIR, { recursive: true });
  for (const [name, data] of Object.entries(files)) {
    fs.writeFileSync(path.join(BIN_DIR, name), data);
  }
  fs.chmodSync(BIN, 0o755);
}

async function ensureXray(retries = 3) {
  if (fs.existsSync(BIN)) return BIN;
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    try {
      console.log(`[xray] downloading Xray-core ${XRAY_VERSION} (attempt ${i})...`);
      await downloadOnce();
      console.log('[xray] ready');
      return BIN;
    } catch (e) {
      lastErr = e;
      console.warn('[xray] download failed:', e.message);
      if (i < retries) await new Promise((r) => setTimeout(r, i * 3000));
    }
  }
  throw lastErr;
}

if (require.main === module) {
  // postinstall 调用：失败不阻断安装，运行时 server.js 会再下载
  ensureXray(2).catch((e) => {
    console.warn('[xray] postinstall download skipped:', e.message);
    process.exit(0);
  });
}

module.exports = { ensureXray, XRAY_VERSION, BIN_DIR };
