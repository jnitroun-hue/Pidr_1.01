import { build } from 'esbuild';
import { copyFile, cp, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slotPreloadUrls } from '../../src/lib/slots/art.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const review = path.join(here, 'for-review');
const front = path.join(review, 'front');
const assets = path.join(root, 'public');
await mkdir(front, { recursive: true });

// Engine serves each version below its own directory. Keep asset URLs within that version.
await build({
  entryPoints: [path.join(here, 'main.tsx')],
  outfile: path.join(front, 'game.js'),
  bundle: true,
  minify: true,
  jsx: 'automatic',
  tsconfig: path.join(root, 'tsconfig.json'),
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [{
    name: 'engine-assets',
    setup(builder) {
      builder.onLoad({ filter: /\.(tsx?|module\.css)$/ }, async ({ path: file }) => {
        const source = await readFile(file, 'utf8');
        const contents = source.replace(/(["'`])\/(img\/slots|sfx\/must)(?=[/'"`])/g, '$1./$2');
        const loader = file.endsWith('.css') ? 'local-css' : file.endsWith('.tsx') ? 'tsx' : 'ts';
        return { contents, loader, resolveDir: path.dirname(file) };
      });
      builder.onResolve({ filter: /^(\.\/|\/)(img|sfx)\// }, args => ({ path: args.path, external: true }));
    },
  }],
});

const files = slotPreloadUrls('golden-must').map(url => url.split('?')[0]);
files.push('/img/slots/curtain-gold.jpg', '/img/slots/win-plaque.jpg');
for (const name of new Set(files)) {
  const dest = path.join(front, name);
  await mkdir(path.dirname(dest), { recursive: true });
  await copyFile(path.join(assets, name), dest);
}
for (const dir of ['img/slots/mult', 'img/slots/ui', 'sfx/must/encore']) {
  await cp(path.join(assets, dir), path.join(front, dir), {
    recursive: true,
    filter: file => !path.basename(file).startsWith('dj-'),
  });
}
await copyFile(path.join(here, 'index.html'), path.join(front, 'index.html'));
await import('./prepare-media.mjs');
console.log('Golden Must front and cover ready in', review);
