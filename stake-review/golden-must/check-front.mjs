import assert from 'node:assert/strict';
import path from 'node:path';
import { createReadStream, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createZstdDecompress } from 'node:zlib';
import { chromium } from 'playwright-core';

const review = path.join(import.meta.dirname, 'for-review');
const front = path.join(review, 'front');
const modes = ['base', 'ante', 'feature', 'super'];
const balance = { currency: 'USD', amount: 1000000000 };
const prefix = '/files/team/golden-must/1/';
const origin = 'https://front.test';
const rgs = 'https://rgs.test';
const restrictedSocialTerms = /\b(bet|bets|betting|bought|buy|cash|credit|currency|deposit|fund|gamble|money|paid|pay|pays|payer|purchase|rebet|stake|wager|withdraw)\b/i;

async function sample(mode, id) {
  const file = createReadStream(path.join(review, 'math', `books_${mode}.jsonl.zst`));
  const decompressed = file.pipe(createZstdDecompress());
  try {
    for await (const line of createInterface({ input: decompressed, crlfDelay: Infinity })) {
      const book = JSON.parse(line);
      if (book.id === id) return book;
    }
    throw new Error('Missing sample');
  } finally { file.destroy(); decompressed.destroy(); }
}

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  for (const scenario of ['base', 'ante', 'feature', 'super', 'resume', 'replay', 'loss', 'recover', 'lost-play', 'social', 'social-gc', 'max']) {
    const mode = modes.includes(scenario) ? scenario : scenario === 'replay' || scenario === 'resume' ? 'ante' : 'base';
    const eventId = scenario === 'max' ? 24643 : mode === 'feature' || mode === 'super' || scenario === 'loss' ? 0 : 2;
    const book = await sample(mode, eventId);
    const social = scenario.startsWith('social');
    const currency = scenario === 'social-gc' ? 'XGC' : social ? 'XSC' : 'USD';
    const currentBalance = { ...balance, currency };
    const base = 0.25;
    const cost = base * ({ base: 1, ante: 1.5, feature: 100, super: 500 })[mode];
    if (scenario === 'resume') currentBalance.amount -= cost * 1e6;
    const payout = book.payoutMultiplier / 100 * base;
    const round = { amount: base * 1e6, mode, state: book.events, active: payout > 0,
      payoutMultiplier: book.payoutMultiplier / 100, payout: Math.round(payout * 1e6) };
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const calls = [], errors = [];
    const samples = new Set();
    page.on('request',req=>{
      const file = new URL(req.url()).pathname;
      if(file.endsWith('.wav')) {
        if(!file.startsWith(prefix+'sfx/must/encore/')) errors.push('Old audio '+file);
        samples.add(path.basename(file));
      }
    });
    let closeFailed = false;
    let playFailed = false;
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => {
      if (msg.type() !== 'error') return;
      if (scenario === 'recover' && msg.text().includes('503')) return;
      if (scenario === 'lost-play' && msg.text().includes('ERR_FAILED')) return;
      errors.push(msg.text());
    });
    await page.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin === origin && url.pathname.startsWith(prefix)) {
        const file = path.join(front, url.pathname.slice(prefix.length) || 'index.html');
        try { return await route.fulfill({ path: file }); } catch { errors.push('Missing ' + url.pathname); }
      } else if (url.origin === rgs) {
        calls.push(url.pathname);
        const config = { betLevels: [250000], defaultBetLevel: 250000,
          minBet: 250000, maxBet: 1000000, stepBet: 250000,
          jurisdiction: { disabledTurbo: true, disabledSpacebar: true, disabledAutoplay: social,
            disabledBuyFeature: scenario === 'loss', displayRTP: social, displayNetPosition: social, displaySessionTimer: social },
          gameModes: modes.map(mode => ({ mode, costMultiplier: mode === 'super' ? 500 : mode === 'feature' ? 100 : mode === 'ante' ? 1.5 : 1, maxBet: 1 })) };
        if (url.pathname === '/wallet/authenticate') return route.fulfill({ json: { balance: currentBalance, config, round: scenario === 'resume' || closeFailed || playFailed ? round : undefined } });
        if (url.pathname === '/wallet/play') {
          currentBalance.amount -= cost * 1e6;
          assert.deepEqual(req.postDataJSON(), { sessionID: 'test', amount: 250000, mode });
          if (scenario === 'lost-play' && !playFailed) {
            playFailed = true;
            return route.abort('failed');
          }
          return route.fulfill({ json: { balance: currentBalance, round } });
        }
        if (url.pathname === '/wallet/end-round') {
          if (scenario === 'recover' && !closeFailed) {
            closeFailed = true;
            return route.fulfill({ status: 503, json: { message: 'Temporary interruption' } });
          }
          currentBalance.amount += round.payout;
          return route.fulfill({ json: { balance: currentBalance } });
        }
        if (url.pathname === '/bet/replay/studio-uuid/1/ANTE/2') return route.fulfill({ json: { state: book.events, costMultiplier: 1.5, payoutMultiplier: round.payoutMultiplier } });
      } else errors.push('Unexpected request ' + req.url());
      await route.fulfill({ status: 404, body: '' });
    });
    // Test animation sequencing without waiting real-time for each of the free spins.
    await page.addInitScript(() => {
      const timeout = window.setTimeout.bind(window);
      window.setTimeout = (cb, ms, ...args) => timeout(cb, Math.min(ms, 35), ...args);
    });
    const replay = scenario === 'replay';
    const query = replay ? 'replay=true&mode=ANTE&game=studio-uuid&version=1&event=2&amount=250000' : 'sessionID=test';
    await page.goto(origin + prefix + 'index.html?rgs_url=rgs.test&' + query + (social ? '&lang=ru&social=true' : '&lang=en'));
    const spin = page.getByRole('button', { name: replay ? /^Play /i : /^spin /i });
    if (scenario !== 'resume') {
      await spin.waitFor({ timeout: 8000 }).catch(e => { throw Error(errors.join(', ') || e.message); });
      if (scenario === 'base') {
        const names = readdirSync(path.join(front,'sfx/must/encore')).filter(n=>n.endsWith('.wav'));
        assert.equal(names.length,20);
        const durations = await page.evaluate(async files => {
          const ctx = new AudioContext();
          const out = {};
          try {
            for (const name of files) {
              const res = await fetch('./sfx/must/encore/'+name);
              const clip = await ctx.decodeAudioData(await res.arrayBuffer());
              if (clip.numberOfChannels !== 2 || !clip.getChannelData(0).some(v=>Math.abs(v)>.05)) throw Error(name);
              out[name] = clip.duration;
            }
          } finally { await ctx.close(); }
          return out;
        },names);
        assert.equal(durations['bed.wav'],64);
        assert(Math.abs(durations['bonus.wav']-26.6667)<.001);
        console.log('20 stereo clips decoded');
        for (const [width, height] of [[360,800],[390,844],[412,915],[768,1024],[1920,1080],[667,375],[400,300]]) {
          const viewport = { width, height };
          await page.setViewportSize(viewport);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          if (process.env.GOLDEN_MUST_PREVIEW) await page.screenshot({ path: process.env.GOLDEN_MUST_PREVIEW.replace('.png', `-${width}x${height}.png`) });
          assert(await page.locator('footer button:visible').evaluateAll(buttons => buttons.length > 0 && buttons.every(b => {
            const r = b.getBoundingClientRect();
            return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
          })), 'Controls clipped at ' + width);
          const unusable = await page.locator('footer button:visible').evaluateAll(buttons => buttons.filter(b => {
            const r = b.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            if (!b.contains(hit) || b.scrollWidth > b.clientWidth + 1) return true;
            if (b.innerText !== 'MAX') return false;
            const range = document.createRange();
            range.selectNodeContents(b);
            return range.getClientRects().length > 1;
          }).map(b => b.ariaLabel || b.innerText));
          assert.deepEqual(unusable, [], 'Covered or overflowing buttons at ' + width + ': ' + unusable);
          const frame = await page.locator('section [data-skin="golden-must"]').last().boundingBox();
          const header = await page.locator('header').boundingBox();
          const footer = await page.locator('footer').boundingBox();
          assert(frame && header && footer);
          if (height > 500) assert(Math.abs(frame.x + frame.width / 2 - width / 2) <= 1, 'Off-centre board at ' + width);
          if (width < height) {
            const offset = await page.locator('section [data-skin="golden-must"]').last().evaluate(board => {
              const stage = board.closest('[data-engine-game]');
              const game = stage.dataset.engineGame;
              delete stage.dataset.engineGame;
              try {
                const rect = board.getBoundingClientRect();
                return rect.left + rect.width / 2 - innerWidth / 2;
              } finally { stage.dataset.engineGame = game; }
            });
            assert(Math.abs(offset) <= 1, 'Off-centre without Studio CSS at ' + width + ': ' + offset);
          }
          assert(frame.x >= 0 && frame.x + frame.width <= viewport.width + 1);
          assert(frame.y >= header.y + header.height - 1);
          assert(frame.y + frame.height <= viewport.height + 1);
          const overlapsFooter = frame.x < footer.x + footer.width && frame.x + frame.width > footer.x
            && frame.y < footer.y + footer.height && frame.y + frame.height > footer.y;
          assert(!overlapsFooter, 'Board is hidden by the controls at ' + viewport.width);
          console.log(width, height, 'layout OK');
        }
        await page.setViewportSize({ width: 390, height: 844 });
      }
      assert.equal(await page.getByRole('button', { name: /^(English|Русский)$/ }).count(), 0);
      if (social) {
        assert.equal(await page.getByRole('button', { name: /^Auto/i }).count(), 0);
        assert.match(await page.locator('header').innerText(), /RTP.*96\.51%/);
        assert.match(await page.locator('header').innerText(), /Net/i);
        assert(await page.getByRole('button', { name: /^Feature/ }).isVisible());
        assert.equal(await page.getByRole('button', { name: /^Buy/ }).count(), 0);
        await page.getByRole('button', { name: 'Info', exact: true }).click();
        for (let index = 0; index < 4; index++) {
          const text = await page.getByRole('dialog', { name: 'Rules' }).innerText();
          assert(!restrictedSocialTerms.test(text), text);
          await page.getByRole('button', { name: 'Next', exact: true }).click();
        }
        await page.getByRole('button', { name: 'Close', exact: true }).click();
      }
      if (!replay) {
        if (scenario === 'loss') assert.equal(await page.getByRole('button', { name: /^Buy/ }).count(), 0);
        assert.match(await page.locator('[data-slot-price]').innerText(), /0\.25/);
        assert(await page.getByRole('button', { name: /Turbo/ }).isDisabled());
        await page.keyboard.press('Space');
      }
      if (mode === 'ante' && !replay) await page.getByRole('button', { name: /Ante/ }).click();
      if (mode === 'feature' || mode === 'super') {
        await page.getByRole('button', { name: /^Buy/ }).click();
        const select = page.getByRole('button', { name: /Activate/ }).nth(mode === 'super' ? 1 : 0);
        await select.click();
        await page.getByRole('button',{name:'Back',exact:true}).click();
        await select.click();
        assert(!calls.includes('/wallet/play'));
        await page.getByRole('button',{name:/^Confirm for /}).click();
      } else await spin.click();
    }
    const recovery = scenario === 'recover' || scenario === 'lost-play';
    if (recovery) await page.getByRole('button', { name: 'Reload' }).click();
    const expectedCalls = replay ? ['/bet/replay/studio-uuid/1/ANTE/2'] : [
      '/wallet/authenticate',
      ...(scenario === 'resume' ? [] : ['/wallet/play']),
      ...(round.active && scenario !== 'lost-play' ? ['/wallet/end-round'] : []),
      ...(recovery ? ['/wallet/authenticate', '/wallet/end-round'] : []),
    ];
    const until = Date.now() + 18000;
    while (Date.now() < until) {
      const modal = page.locator('button').filter({ hasText: /Click anywhere to continue|To the curtain|^Reveal$|To the spins|^Collect$/i });
      if (await modal.first().isVisible()) {
        if (scenario === 'super' && await page.locator('[data-golden=wheel][data-state=ready]').isVisible()) {
          await page.screenshot({path:path.join(review,'encore-intro.png')});
        }
        if (await page.locator('[data-golden=result]').isVisible() && ['max','feature','super'].includes(scenario)) {
          await page.screenshot({path:path.join(review,'encore-'+scenario+'.png')});
        }
        await modal.first().click({ force: true });
      }
      if (calls.length >= expectedCalls.length && await page.getByRole('button', { name: replay ? /^Play Again/ : /^spin /i }).isEnabled({ timeout: 200 }).catch(() => false)) break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    if (scenario === 'max') assert(samples.has('maximum.wav'));
    if (scenario === 'super') assert(samples.has('curtain.wav'));
    if (scenario === 'feature') {
      for (const clip of ['bed','trigger','bonus','wheel','reveal','spin','land'])
        assert(samples.has(clip+'.wav'), 'Missing runtime cue '+clip+' in '+[...samples]);
      console.log('Runtime audio', [...samples].join(' '));
    }
    assert.deepEqual(errors, [], scenario);
    assert.deepEqual(calls, expectedCalls, scenario + ': ' + (await page.locator('body').innerText()).slice(-450));
    const expectedAmount = payout.toFixed(2);
    const expectedWin = !payout ? '—' : social ? expectedAmount + (currency === 'XGC' ? ' GC' : ' SC') : '$' + expectedAmount;
    assert.equal(await page.locator('[data-slot-win]').innerText(), expectedWin, scenario);
    if (!replay) {
      const amount = (1000 - cost + payout).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6, useGrouping: false });
      assert.equal(await page.locator('[data-slot-balance]').innerText(), social ? amount + (currency === 'XGC' ? ' GC' : ' SC') : '$' + amount, scenario);
    }
    if (replay) {
      await page.getByRole('button', { name: /^Play Again/ }).click();
      await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(button => !button.disabled && button.innerText.includes('Play Again')));
      assert.deepEqual(calls, expectedCalls);
    }
    await page.close();
    console.log(scenario, 'OK');
  }
} finally { await browser.close(); }
