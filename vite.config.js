import { defineConfig } from 'vite';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const CARTELLA = resolve(import.meta.dirname, 'foto');
const PERSONALE = resolve(import.meta.dirname, 'personale.js');
const LATO = 2048;

function elencoFoto() {
  mkdirSync(CARTELLA, { recursive: true });
  const tutti = readdirSync(CARTELLA)
    .filter((f) => !f.startsWith('.'))
    .sort((a, b) => a.localeCompare(b, 'it', { numeric: true }));
  const valida = (f) => /\.(jpe?g|png|webp|avif|gif|tiff?)$/i.test(f);
  const scartati = tutti.filter((f) => !valida(f));
  if (scartati.length) console.warn(`\n⚠ File ignorati in foto/ (convertili in JPG): ${scartati.join(', ')}\n`);
  return tutti.filter(valida).map((nome, i) => ({ nome, file: `foto/${i + 1}.jpg` }));
}

// Raddrizza e riduce la foto. sharp non copia i metadati, quindi spariscono
// anche la posizione GPS e la data di scatto.
const prepara = (nome) => sharp(resolve(CARTELLA, nome)).rotate()
  .resize({ width: LATO, height: LATO, fit: 'inside', withoutEnlargement: true })
  .flatten({ background: '#fff' }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();

async function nomeGalleria() {
  if (existsSync(PERSONALE)) {
    const { default: p } = await import(`${pathToFileURL(PERSONALE)}?t=${Date.now()}`);
    if (p.nome) return p.nome;
  }
  return (await import('./src/config.base.js')).BASE.nome;
}

const manifesto = (nome) => JSON.stringify({
  name: nome, short_name: nome, lang: 'it', start_url: './', display: 'standalone',
  background_color: '#1d1a16', theme_color: '#1d1a16',
  icons: [192, 512].map((l) => ({ src: `./icona-${l}.png`, sizes: `${l}x${l}`, type: 'image/png' })),
});

function contenuti() {
  let sviluppo = false;
  return {
    name: 'contenuti-galleria',
    configResolved(c) { sviluppo = c.command === 'serve'; },
    resolveId: (id) => (id === 'virtual:foto' || id === 'virtual:personale' ? `\0${id}` : null),
    load(id) {
      if (id === '\0virtual:foto') return `export default ${JSON.stringify(elencoFoto())}`;
      if (id === '\0virtual:personale') {
        return existsSync(PERSONALE) ? `export { default } from ${JSON.stringify(PERSONALE)}` : 'export default {}';
      }
      return null;
    },
    async transformIndexHtml(html) {
      const nome = (await nomeGalleria()).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
      const tags = [{ tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: await nomeGalleria() }, injectTo: 'head' }];
      // Una galleria personale non deve comparire nei motori di ricerca.
      if (existsSync(PERSONALE)) tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow, noimageindex' }, injectTo: 'head' });
      return { html: html.replace(/<title>.*<\/title>/, () => `<title>${nome}</title>`), tags };
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifesto(await nomeGalleria()) });
      const foto = elencoFoto();
      for (const f of foto) this.emitFile({ type: 'asset', fileName: f.file, source: await prepara(f.nome) });
      console.log(`\nGalleria "${await nomeGalleria()}": ${foto.length} foto incluse.`);
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, avanti) => {
        const via = req.url.split('?')[0];
        try {
          if (via === '/manifest.webmanifest') {
            res.setHeader('Content-Type', 'application/manifest+json');
            return res.end(manifesto(await nomeGalleria()));
          }
          const f = via.startsWith('/foto/') && elencoFoto().find((x) => `/${x.file}` === via);
          if (!f) return avanti();
          res.setHeader('Content-Type', 'image/jpeg');
          res.setHeader('Cache-Control', 'no-store');
          return res.end(await prepara(f.nome));
        } catch (e) { return avanti(e); }
      });
      server.watcher.add([CARTELLA, PERSONALE]);
      server.watcher.on('all', (evento, f) => {
        if (!sviluppo || !(f.startsWith(CARTELLA) || f === PERSONALE)) return;
        for (const id of ['\0virtual:foto', '\0virtual:personale']) {
          const m = server.moduleGraph.getModuleById(id);
          if (m) server.moduleGraph.invalidateModule(m);
        }
        server.ws.send({ type: 'full-reload' });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [contenuti()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
