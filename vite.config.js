import { defineConfig } from 'vite';
import { mkdirSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const CARTELLA = resolve(import.meta.dirname, 'public/foto');
const ID = 'virtual:foto';

// Elenca le immagini in public/foto: vengono pubblicate insieme al sito,
// quindi si vedono da qualsiasi dispositivo.
function fotoPubblicate() {
  return {
    name: 'foto-pubblicate',
    resolveId: (id) => (id === ID ? '\0' + ID : null),
    load(id) {
      if (id !== '\0' + ID) return null;
      mkdirSync(CARTELLA, { recursive: true });
      const file = readdirSync(CARTELLA)
        .filter((f) => /\.(jpe?g|png|webp|avif|gif)$/i.test(f))
        .sort((a, b) => a.localeCompare(b, 'it', { numeric: true }));
      return `export default ${JSON.stringify(file)}`;
    },
    configureServer(server) {
      server.watcher.add(CARTELLA);
      const aggiorna = (f) => {
        if (!f.startsWith(CARTELLA)) return;
        const m = server.moduleGraph.getModuleById('\0' + ID);
        if (m) server.moduleGraph.invalidateModule(m);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', aggiorna);
      server.watcher.on('unlink', aggiorna);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [fotoPubblicate()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
