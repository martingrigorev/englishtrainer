import { build } from 'esbuild';
import fs from 'fs';

fs.mkdirSync('dist-electron', { recursive: true });
fs.mkdirSync('build', { recursive: true });
for (const name of ['icon.ico', 'icon.png']) {
  const src = `electron/icons/${name}`;
  const dst = `build/${name}`;
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dst);
  }
}

function encodeKeyHex(rawKey) {
  if (!rawKey) return '';
  const mask = [0x4b, 0x19, 0x73, 0x5a, 0x2f, 0x6c, 0x3d, 0x41];
  const bytes = Buffer.from(rawKey, 'utf8');
  return Array.from(bytes, (b, i) => (b ^ mask[i % mask.length]).toString(16).padStart(2, '0')).join('');
}

const bakedKeyHex = encodeKeyHex((process.env.GEMINI_API_KEY || '').trim());

await Promise.all([
  build({
    entryPoints: ['electron/main.ts'],
    outfile: 'dist-electron/main.cjs',
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    external: ['electron', 'dotenv'],
    define: {
      __BAKED_GEMINI_KEY_HEX__: JSON.stringify(bakedKeyHex),
    },
  }),
  build({
    entryPoints: ['server.ts'],
    outfile: 'dist-electron/server.mjs',
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    external: ['express', 'ws', 'dotenv', '@google/genai', 'vite'],
  }),
]);

console.log('Built dist-electron/main.cjs and dist-electron/server.mjs');
