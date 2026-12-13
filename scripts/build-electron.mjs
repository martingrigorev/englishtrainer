import { build } from 'esbuild';
import fs from 'fs';

fs.mkdirSync('dist-electron', { recursive: true });

await Promise.all([
  build({
    entryPoints: ['electron/main.ts'],
    outfile: 'dist-electron/main.cjs',
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    external: ['electron'],
  }),
  build({
    entryPoints: ['server.ts'],
    outfile: 'dist-electron/server.mjs',
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    external: ['vite'],
    banner: {
      js: 'import { createRequire as __createRequire } from "module"; const require = __createRequire(import.meta.url);',
    },
  }),
]);

console.log('Built dist-electron/main.cjs and dist-electron/server.mjs');
