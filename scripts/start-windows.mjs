import { execFileSync } from 'child_process';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

// Load .env from project root before inspecting env vars
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

process.env.NODE_ENV = 'production';
if (!process.env.PORT) {
  process.env.PORT = '3030';
}

function detectWindowsSystemProxy() {
  if (process.platform !== 'win32') return undefined;
  try {
    const output = execFileSync(
      'reg',
      ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    const enabledMatch = /ProxyEnable\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(output);
    if (!enabledMatch || parseInt(enabledMatch[1], 16) === 0) {
      return undefined;
    }
    const serverMatch = /ProxyServer\s+REG_SZ\s+([^\r\n]+)/i.exec(output);
    if (!serverMatch) return undefined;

    const raw = serverMatch[1].trim();
    // Handle both "127.0.0.1:7890" and "http=127.0.0.1:7890;https=127.0.0.1:7890"
    let hostPort = raw;
    if (raw.includes('=')) {
      const entries = raw.split(';').map((s) => s.trim());
      const httpsEntry = entries.find((e) => /^https=/i.test(e));
      const httpEntry = entries.find((e) => /^http=/i.test(e));
      const chosen = httpsEntry || httpEntry || entries[0];
      hostPort = chosen ? chosen.replace(/^[^=]+=/, '').trim() : '';
    }
    if (!hostPort) return undefined;
    return /^https?:\/\//i.test(hostPort) ? hostPort : `http://${hostPort}`;
  } catch {
    return undefined;
  }
}

const hasExplicitProxy = Boolean(
  process.env.GEMINI_PROXY_URL ||
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy
);

if (!hasExplicitProxy) {
  const winProxy = detectWindowsSystemProxy();
  if (winProxy) {
    process.env.GEMINI_PROXY_URL = winProxy;
    console.log(`Detected Windows system proxy: ${winProxy}`);
  }
}

const builtServer = path.resolve(process.cwd(), 'dist-server', 'server.mjs');
const entryPath = fs.existsSync(builtServer)
  ? builtServer
  : path.resolve(process.cwd(), 'server.ts');

const { startServer } = await import(pathToFileURL(entryPath).href);

const handle = await startServer({
  port: Number(process.env.PORT) || 3030,
  host: '127.0.0.1',
  prod: true,
});

const appUrl = `http://localhost:${handle.port}`;
console.log(`Open in browser: ${appUrl}`);

if (process.platform === 'win32' && process.env.NO_OPEN_BROWSER !== '1') {
  try {
    execFileSync('cmd', ['/c', 'start', '', appUrl], { stdio: 'ignore' });
  } catch {
    // Ignore browser launch errors
  }
}
