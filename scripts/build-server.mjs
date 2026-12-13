import { build } from 'esbuild';
import fs from 'fs';

fs.mkdirSync('dist-server', { recursive: true });

await build({
  entryPoints: ['server.ts'],
  outfile: 'dist-server/server.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  external: ['express', 'ws', 'dotenv', '@google/genai', 'vite'],
});

console.log('Built dist-server/server.mjs');
