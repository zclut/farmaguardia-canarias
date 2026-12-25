// Al terminar de compilar, escribe sw.js con la lista exacta de archivos que se guardan sin conexión.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

export default function pwa() {
  let base;
  return {
    name: 'pwa',
    hooks: {
      'astro:config:done': ({ config }) => { base = config.base.replace(/\/$/, ''); },
      'astro:build:done': async ({ dir }) => {
        const lee = (d) => readdir(new URL(d, dir)).catch(() => []);
        const datos = (await lee('data/')).filter((f) => f.endsWith('.json'));
        const lista = [...(await lee('_astro/')).filter((f) => /\.(js|css|woff2)$/.test(f)).map((f) => `_astro/${f}`), ...datos.map((f) => `data/${f}`), ...datos.map((f) => `${f.slice(0, -5)}/`), 'icon.svg', ''];
        const h = createHash('sha256');
        for (const f of lista) h.update(f).update(await readFile(new URL(f === '' || f.endsWith('/') ? `${f}index.html` : f, dir)));
        const sw = (await readFile(new URL('sw.template.js', import.meta.url), 'utf8')).replace('"@@VERSION@@"', JSON.stringify(h.digest('hex').slice(0, 12))).replace('"@@BASE@@"', JSON.stringify(base)).replace('"@@LISTA@@"', JSON.stringify(lista));
        await writeFile(new URL('sw.js', dir), sw);
      },
    },
  };
}
