/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Écrit sw.js avec la liste exacte des fichiers du build, pour que tout marche hors ligne. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const built = Object.values(bundle), extra = readdirSync('public');
        const hash = createHash('sha256');
        for (const f of built) hash.update(f.fileName).update(f.type === 'chunk' ? f.code : f.source);
        for (const f of extra) hash.update(readFileSync(`public/${f}`));
        const files = ['./', ...new Set([...built.map((f) => f.fileName), ...extra])].filter((f) => f !== 'index.html' && !f.endsWith('.map'));
        const source = readFileSync('src/sw.js', 'utf8').replace('__FILES__', JSON.stringify(files)).replace('__VERSION__', hash.digest('hex').slice(0, 12));
        this.emitFile({ type: 'asset', fileName: 'sw.js', source });
      },
    },
  };
}

export default defineConfig({ base: './', plugins: [offline()], build: { chunkSizeWarningLimit: 900 },
  // Lue comme dans l'app : Node seul n'accepte pas sa façon d'importer aes-js.
  test: { server: { deps: { inline: ['smartcube-web-bluetooth'] } } } });
