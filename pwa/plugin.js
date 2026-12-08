// Vite plugin that makes Henry an installable phone app (PWA) with offline play.
// - Adds the manifest, app icons, iOS meta and src/pwa.js to index.html (no need to edit index.html or main.js).
// - On `npm run build`, writes dist/sw.js with the list of every built file to cache.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

const listFiles = dir => readdirSync(dir).flatMap(name => {
  const p = join(dir, name);
  return statSync(p).isDirectory() ? listFiles(p) : [p];
});

export default function henryPwa() {
  let publicDir;
  return {
    name: 'henry-pwa',
    configResolved(config) { publicDir = config.publicDir; },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return {
          // The empty favicon would win over the app icon, so swap it out.
          html: html.replace(/\s*<link rel="icon" href="data:," \/>/, ''),
          tags: [
            { tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' }, injectTo: 'head' },
            { tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/icons/favicon-32.png' }, injectTo: 'head' },
            { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' }, injectTo: 'head' },
            { tag: 'meta', attrs: { name: 'apple-mobile-web-app-title', content: 'Henry' }, injectTo: 'head' },
            { tag: 'script', attrs: { type: 'module', src: '/src/pwa.js' }, injectTo: 'body' },
          ],
        };
      },
    },
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter(f => !f.endsWith('.map'));
      const pub = listFiles(publicDir).map(p => relative(publicDir, p).split(sep).join('/'))
        .filter(f => !f.startsWith('.') && !f.endsWith('.txt'))
        // PixelLab tries, old placeholders and unused art stay online but are not downloaded up front.
        .filter(f => !/^assets\/(generated|placeholder|bg)\/|^assets\/icons\/detailed\//.test(f));
      const files = [...new Set([...built, ...pub])].sort();
      const urls = files.map(f => '/' + f).concat('/');
      // Version = hash of this template, the file list and the built code, so any change installs a fresh cache.
      const template = readFileSync(new URL('./sw.template.js', import.meta.url), 'utf8');
      const h = createHash('sha256').update(template).update(files.join('\n'));
      for (const f of built) { const o = bundle[f]; h.update(o.type === 'chunk' ? o.code : o.source); }
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace('__VERSION__', h.digest('hex').slice(0, 10)).replace('__PRECACHE__', JSON.stringify(urls, null, 2)),
      });
    },
  };
}
