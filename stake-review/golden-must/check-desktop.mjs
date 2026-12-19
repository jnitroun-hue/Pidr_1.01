import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '../..');
const { outputFiles } = await build({
  stdin: { contents: `import {createRoot} from 'react-dom/client';
    import SlotPlayer from './src/components/slots/SlotPlayer';
    createRoot(document.querySelector('#game')).render(<SlotPlayer query={location.search}/>);`,
    resolveDir: root, loader: 'tsx' },
  bundle: true, write: false, jsx: 'automatic', outfile: 'desktop.js',
  tsconfig: path.join(root,'tsconfig.json'), external: ['/img/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
});
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage({ viewport: { width:1536, height:864 }, deviceScaleFactor:1.25 });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://local.test') return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType:'text/html', body:
      '<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;font:16px system-ui}</style><link rel="stylesheet" href="/desktop.css"><div id="game"></div><script src="/desktop.js"></script>' });
    const file = outputFiles.find(f => f.path.endsWith(path.basename(url.pathname)));
    if (file) return route.fulfill({ body:Buffer.from(file.contents), contentType:url.pathname.endsWith('.js')?'application/javascript':'text/css' });
    return route.fulfill({path:path.join(root,'public',url.pathname)});
  });
  page.on('pageerror', e => console.error(e.message));
  await page.goto('https://local.test/?game=golden-must&mode=demo&lang=ru', {waitUntil:'domcontentloaded'});
  await page.locator('footer').waitFor();
  for (const [width,height] of [[1536,864],[1920,1080],[1280,720],[1024,600],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(async () => { await Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))); });
    const frame = await page.locator('section [data-skin="golden-must"]').last().boundingBox();
    const footer = await page.locator('footer').boundingBox();
    const offset = frame.x + frame.width/2 - width/2;
    console.log(width,height,'offset',offset,'footer',footer.height);
    if (width === 1536 || width === 390) await page.screenshot({path:path.join(import.meta.dirname,'for-review','desktop-demo-'+width+'.png'),scale:'css'});
    assert(Math.abs(offset)<1 && frame.y+frame.height <= footer.y+1);
    if (width > 980) assert(footer.height <= 130);
  }
  const control = name => page.locator('footer').getByRole('button', { name });
  const price = () => page.locator('[data-slot-price]').innerText();
  const balance = await page.locator('[data-slot-balance]').innerText();
  for (const [width, height] of [[390,844],[1536,864]]) {
    await page.setViewportSize({width,height});
    const initial = await price();
    await control('Больше').click();
    assert.notEqual(await price(), initial);
    await control('Меньше').click();
    assert.equal(await price(), initial);
    await control(/^Анте/).click();
    assert.notEqual(await price(), initial);
    await control(/^Анте/).click();
    assert.equal(await price(), initial);
    const turbo = control(/^Турбо/);
    const speed = await turbo.getAttribute('aria-label');
    await turbo.click();
    assert.notEqual(await turbo.getAttribute('aria-label'), speed);
    assert.equal(await page.locator('[data-slot-balance]').innerText(), balance);
    console.log(width, 'bet, ante and speed OK');
  }
  const max = control('Максимальная ставка');
  await max.click();
  assert.equal(await max.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-slot-balance]').innerText(), balance);
} finally { await browser.close(); }
