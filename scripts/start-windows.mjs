import { execFileSync, spawnSync } from 'child_process';
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';

dotenv.config({ override: false });
process.env.NODE_ENV = 'production';
process.env.EMBEDDED_SERVER = '1';

function detectWindowsProxy() {
  if (
    process.platform !== 'win32' ||
    process.env.GEMINI_PROXY_URL ||
    process.env.HTTPS_PROXY ||
    process.env.HTTP_PROXY
  ) {
    return;
  }

  try {
    const regKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
    const enableOut = execFileSync('reg', ['query', regKey, '/v', 'ProxyEnable'], {
      encoding: 'utf8',
      timeout: 1500,
    });
    if (!/ProxyEnable\s+REG_DWORD\s+0x1\b/i.test(enableOut)) return;

    const serverOut = execFileSync('reg', ['query', regKey, '/v', 'ProxyServer'], {
      encoding: 'utf8',
      timeout: 1500,
    });
    const match = serverOut.match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/i);
    const raw = match?.[1]?.trim();
    if (!raw) return;

    let selected = raw;
    if (raw.includes('=')) {
      const pairs = raw.split(';').map((p) => p.trim());
      const httpsPair = pairs.find((p) => /^https=/i.test(p));
      const httpPair = pairs.find((p) => /^http=/i.test(p));
      selected = (httpsPair || httpPair || '').replace(/^https?=/i, '').trim();
    }
    if (!selected) return;

    const normalized = /^https?:\/\//i.test(selected) ? selected : `http://${selected}`;
    process.env.HTTPS_PROXY = normalized;
    process.env.HTTP_PROXY = normalized;
    console.log(`Detected Windows proxy: ${normalized}`);
  } catch {
    // Ignore registry errors
  }
}

function printLanUrls(port) {
  console.log(`\nLocal URL: http://127.0.0.1:${port}`);
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        console.log(`Android / LAN URL: http://${entry.address}:${port}`);
      }
    }
  }
}

detectWindowsProxy();

if (!fs.existsSync('dist/index.html')) {
  console.log('Building frontend (dist/)...');
  const buildRes = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], {
    stdio: 'inherit',
  });
  if (buildRes.status !== 0) process.exit(buildRes.status ?? 1);
}

if (!fs.existsSync('dist-server/server.mjs')) {
  console.log('Building server bundle (dist-server/server.mjs)...');
  const srvRes = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build:server'], {
    stdio: 'inherit',
  });
  if (srvRes.status !== 0) process.exit(srvRes.status ?? 1);
}

const serverPath = path.resolve('dist-server/server.mjs');
const mod = await import(pathToFileURL(serverPath).href);
const handle = await mod.startServer({
  port: Number(process.env.PORT) || 3030,
  host: '0.0.0.0',
  distDir: path.resolve('dist'),
  prod: true,
  handleSignals: true,
});

printLanUrls(handle.port);
