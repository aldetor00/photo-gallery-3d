import { defineConfig } from 'vite';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { BASE } from './src/config.base.js';

const FOLDER = resolve(import.meta.dirname, 'photos');
const PERSONAL = resolve(import.meta.dirname, 'personal.js');
const MAX_SIDE = 2048;

function listPhotos() {
  mkdirSync(FOLDER, { recursive: true });
  const all = readdirSync(FOLDER)
    .filter((f) => !f.startsWith('.'))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const supported = (f) => /\.(jpe?g|png|webp|avif|gif|tiff?)$/i.test(f);
  const skipped = all.filter((f) => !supported(f));
  if (skipped.length) console.warn(`\n⚠ Files skipped in photos/ (convert them to JPG): ${skipped.join(', ')}\n`);
  return all.filter(supported).map((name, i) => ({ name, file: `photos/${i + 1}.jpg` }));
}

// Straightens and shrinks a photo. sharp doesn't copy metadata, so the GPS
// position and the date it was taken are removed too.
const prepare = (name) => sharp(resolve(FOLDER, name)).rotate()
  .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
  .flatten({ background: '#fff' }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();

async function settings() {
  if (!existsSync(PERSONAL)) return BASE;
  const { default: personal } = await import(`${pathToFileURL(PERSONAL)}?t=${Date.now()}`);
  return { ...BASE, ...personal };
}

const manifest = ({ name, language }) => JSON.stringify({
  name, short_name: name, lang: language, start_url: './', display: 'standalone',
  background_color: '#1d1a16', theme_color: '#1d1a16',
  icons: [192, 512].map((s) => ({ src: `./icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })),
});

function galleryContent() {
  return {
    name: 'gallery-content',
    resolveId: (id) => (id === 'virtual:photos' || id === 'virtual:personal' ? `\0${id}` : null),
    load(id) {
      if (id === '\0virtual:photos') return `export default ${JSON.stringify(listPhotos())}`;
      if (id === '\0virtual:personal') {
        return existsSync(PERSONAL) ? `export { default } from ${JSON.stringify(PERSONAL)}` : 'export default {}';
      }
      return null;
    },
    async transformIndexHtml(html) {
      const { name, language } = await settings();
      const title = name.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
      const tags = [{ tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: name }, injectTo: 'head' }];
      // A personal gallery should not show up in search engines.
      if (existsSync(PERSONAL)) tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow, noimageindex' }, injectTo: 'head' });
      return {
        html: html.replace(/<title>.*<\/title>/, () => `<title>${title}</title>`).replace('<html lang="en">', `<html lang="${language}">`),
        tags,
      };
    },
    async generateBundle() {
      const current = await settings();
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest(current) });
      const photos = listPhotos();
      for (const p of photos) this.emitFile({ type: 'asset', fileName: p.file, source: await prepare(p.name) });
      console.log(`\nGallery "${current.name}": ${photos.length} photo${photos.length === 1 ? "" : "s"} included.`);
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0];
        try {
          if (path === '/manifest.webmanifest') {
            res.setHeader('Content-Type', 'application/manifest+json');
            return res.end(manifest(await settings()));
          }
          const photo = path.startsWith('/photos/') && listPhotos().find((p) => `/${p.file}` === path);
          if (!photo) return next();
          res.setHeader('Content-Type', 'image/jpeg');
          res.setHeader('Cache-Control', 'no-store');
          return res.end(await prepare(photo.name));
        } catch (e) { return next(e); }
      });
      server.watcher.add([FOLDER, PERSONAL]);
      server.watcher.on('all', (event, file) => {
        if (!file.startsWith(FOLDER) && file !== PERSONAL) return;
        for (const id of ['\0virtual:photos', '\0virtual:personal']) {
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
  plugins: [galleryContent()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
