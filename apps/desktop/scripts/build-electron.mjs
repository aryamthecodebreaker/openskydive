import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

async function buildEntry(entryFile, outFile) {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: path.join(root, 'dist-electron'),
      emptyOutDir: false,
      sourcemap: true,
      ssr: true,
      lib: {
        entry: path.join(root, 'electron', entryFile),
        formats: ['cjs'],
        fileName: () => outFile,
      },
      rollupOptions: {
        external: ['electron'],
      },
    },
    ssr: {
      noExternal: ['@openskydive/shared', 'ws'],
    },
  });
}

await buildEntry('main.ts', 'main.cjs');
await buildEntry('preload.ts', 'preload.cjs');
console.log('Built Electron dist-electron/main.cjs and dist-electron/preload.cjs');
