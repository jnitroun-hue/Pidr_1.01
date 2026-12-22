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
  const preview = name => page.screenshot({path:path.join(import.meta.dirname,'for-review','encore-'+name+'.png'),scale:'css'});
  const errors = [];
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    window.beds = new Set();
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer.duration > 20) window.beds.add(this);
      return start.apply(this,args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      window.beds.delete(this);
      return stop.apply(this,args);
    };
  });
  await page.setViewportSize({width:390,height:744});
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('.wav')) await gate;
    if (url.origin !== 'https://local.test') return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType:'text/html', body:
      '<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;font:16px system-ui}</style><link rel="stylesheet" href="/desktop.css"><div id="game"></div><script src="/desktop.js"></script>' });
    const file = outputFiles.find(f => f.path.endsWith(path.basename(url.pathname)));
    if (file) return route.fulfill({ body:Buffer.from(file.contents), contentType:url.pathname.endsWith('.js')?'application/javascript':'text/css' });
    return route.fulfill({path:path.join(root,'public',url.pathname)});
  });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('https://local.test/?game=golden-must&mode=demo&lang=ru', {waitUntil:'domcontentloaded'});
  await page.locator('[data-golden=load] img').evaluate(i=>i.decode());
  await page.waitForTimeout(360);
  await preview('loading');
  release();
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
  await page.waitForFunction(()=>window.beds.size===1);
  await page.getByRole('button',{name:'Звук включён'}).click();
  assert.equal(await page.evaluate(()=>window.beds.size),0);
  await page.getByRole('button',{name:'Звук выключен'}).click();
  await page.waitForFunction(()=>window.beds.size===1);
  console.log('Music started, muted and resumed');
  for(const [width,height] of [[390,744],[360,640],[768,1024],[1536,864],[667,375],[400,300]]) {
    await page.setViewportSize({width,height});
    await control(/Купить/).click();
    const dialog = page.getByRole('dialog');
    await page.waitForTimeout(260);
    if(width===390 || width===1536) await preview('buy-'+width);
    await dialog.getByRole('button',{name:'Выбрать'}).last().click();
    await dialog.getByRole('button',{name:/Подтвердить за/}).waitFor();
    if(width===390) {await page.waitForTimeout(260); await preview('confirm');}
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[data-slot-balance]').innerText(), balance);
    await control('Инфо').click();
    for(let i=0;i<4;i++) {
      await page.waitForTimeout(i===0?270:45);
      if(width===390) await preview('rules-'+i);
      assert(await dialog.evaluate(el => [...el.querySelectorAll('button')].every(b=>{
        const r = b.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight+1 && el.scrollWidth <= el.clientWidth+1;
      })), 'Rules navigation clipped at '+width);
      await dialog.getByRole('button',{name:'Дальше'}).click();
    }
    await dialog.getByRole('button',{name:'Закрыть'}).click();
    console.log(width,'buy, cancel, rules OK');
  }
  assert.deepEqual(errors,[]);
  const max = control('Максимальная ставка');
  await max.click();
  assert.equal(await max.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-slot-balance]').innerText(), balance);
} finally { await browser.close(); }
