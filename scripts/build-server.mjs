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
  external: ['vite'],
  banner: {
    js: 'import { createRequire as __createRequire } from "module"; const require = __createRequire(import.meta.url);',
  },
});

console.log('Built standalone dist-server/server.mjs');
