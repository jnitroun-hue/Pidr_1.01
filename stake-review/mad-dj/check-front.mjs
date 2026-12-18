import assert from 'node:assert/strict';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { createZstdDecompress } from 'node:zlib';
import { chromium } from 'playwright-core';

const review = path.join(import.meta.dirname, 'for-review');
const front = path.join(review, 'front');
const modes = ['base', 'ante', 'feature', 'super'];
const balance = { currency: 'USD', amount: 1000000000 };
const prefix = '/files/team/mad-dj/1/';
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
  for (const scenario of process.env.MAD_DJ_SCENARIO ? [process.env.MAD_DJ_SCENARIO] : ['base', 'ante', 'feature', 'super', 'resume', 'replay', 'loss', 'recover', 'lost-play', 'social', 'social-gc', 'natural', 'max']) {
    const mode = scenario === 'max' ? 'feature' : modes.includes(scenario) ? scenario : scenario === 'replay' || scenario === 'resume' ? 'ante' : 'base';
    const eventId = scenario === 'max' ? 14667 : scenario === 'natural' ? 1113 : mode === 'feature' || mode === 'super' || scenario === 'loss' ? 0 : 1;
    const book = await sample(mode, eventId);
    const social = scenario.startsWith('social');
    const currency = scenario === 'social-gc' ? 'XGC' : social ? 'XSC' : 'USD';
    const currentBalance = { ...balance, currency };
    const base = 0.25;
    const payout = book.payoutMultiplier / 100 * base;
    const round = { amount: base * 1e6, mode, state: book.events, active: payout > 0,
      payoutMultiplier: book.payoutMultiplier / 100, payout: Math.round(payout * 1e6) };
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: process.env.MAD_DJ_REALTIME ? 'no-preference' : 'reduce' });
    const calls = [], errors = [];
    let closeFailed = false;
    let playFailed = false;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin === origin && url.pathname.startsWith(prefix)) {
        const file = path.join(front, url.pathname.slice(prefix.length) || 'index.html');
        try { return await route.fulfill({ path: file }); } catch { errors.push('Missing ' + url.pathname); }
      } else if (url.origin === rgs) {
        calls.push(url.pathname);
        const config = { betLevels: [250000], defaultBetLevel: 250000,
          minBet: 250000, maxBet: 1000000, stepBet: 250000,
          jurisdiction: { disabledTurbo: true, disabledSpacebar: true },
          gameModes: modes.map(mode => ({ mode, costMultiplier: mode === 'super' ? 500 : mode === 'feature' ? 100 : mode === 'ante' ? 1.5 : 1, maxBet: 1 })) };
        if (url.pathname === '/wallet/authenticate') return route.fulfill({ json: { balance: currentBalance, config, round: scenario === 'resume' || closeFailed || playFailed ? round : undefined } });
        if (url.pathname === '/wallet/play') {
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
          return route.fulfill({ json: { balance: currentBalance } });
        }
        if (url.pathname === '/bet/replay/studio-uuid/1/ANTE/1') return route.fulfill({ json: { state: book.events, costMultiplier: 1.5, payoutMultiplier: round.payoutMultiplier } });
      } else errors.push('Unexpected request ' + req.url());
      await route.fulfill({ status: 404, body: '' });
    });
    // Test animation sequencing without waiting real-time for each of the free spins.
    if (!process.env.MAD_DJ_REALTIME) await page.addInitScript(() => {
      const timeout = window.setTimeout.bind(window);
      window.setTimeout = (cb, ms, ...args) => timeout(cb, Math.min(ms, 35), ...args);
    });
    const replay = scenario === 'replay';
    const query = replay ? 'replay=true&mode=ANTE&game=studio-uuid&version=1&event=1&amount=250000' : 'sessionID=test';
    await page.goto(origin + prefix + 'index.html?rgs_url=rgs.test&' + query + (social ? '&lang=ru&social=true' : '&lang=en'));
    if (scenario === 'base') {
      const clips = await page.evaluate(async () => {
        const ctx = new AudioContext();
        try {
          return await Promise.all(['bed', 'spin', 'land', 'hit', 'win', 'nice', 'mega', 'epic', 'epicMusic', 'wheel', 'curtain'].map(async name => {
            const response = await fetch('./sfx/dj/v2/' + name + '.wav');
            const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
            return { name, channels: buffer.numberOfChannels, duration: buffer.duration };
          }));
        } finally { await ctx.close(); }
      });
      assert(clips.every(clip => clip.channels === 2 && clip.duration > .1));
      console.log('11 stereo audio clips decode OK');
    }
    const spin = page.getByRole('button', { name: replay ? /^Play /i : /^drop /i });
    if (scenario !== 'resume') {
      await spin.waitFor({ timeout: 8000 }).catch(e => { throw Error(errors.join(', ') || e.message); });
      if (scenario === 'base' && process.env.MAD_DJ_PREVIEW) {
        await page.screenshot({ path: process.env.MAD_DJ_PREVIEW });
        for (const viewport of [{ width: 1280, height: 720 }, { width: 667, height: 375 }, { width: 400, height: 300 }]) {
          await page.setViewportSize(viewport);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          await page.screenshot({ path: process.env.MAD_DJ_PREVIEW.replace('.png', `-${viewport.width}x${viewport.height}.png`) });
          const frame = await page.locator('section [data-skin="mad-dj"]').last().boundingBox();
          const header = await page.locator('header').boundingBox();
          const footer = await page.locator('footer').boundingBox();
          assert(frame && header && footer);
          assert(frame.x >= 0 && frame.x + frame.width <= viewport.width + 1);
          assert(frame.y >= header.y + header.height - 1);
          assert(frame.y + frame.height <= viewport.height + 1);
          const overlapsFooter = frame.x < footer.x + footer.width && frame.x + frame.width > footer.x
            && frame.y < footer.y + footer.height && frame.y + frame.height > footer.y;
          assert(!overlapsFooter, 'Board is hidden by the controls at ' + viewport.width);
        }
        await page.setViewportSize({ width: 390, height: 844 });
      }
      assert.equal(await page.getByRole('button', { name: /^(English|Русский)$/ }).count(), 0);
      if (social) {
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
        assert(await page.getByRole('button', { name: /Turbo/ }).isDisabled());
        await page.keyboard.press('Space');
      }
      if (mode === 'ante' && !replay) await page.getByRole('button', { name: /Ante/ }).click();
      if (mode === 'feature' || mode === 'super') {
        await page.getByRole('button', { name: /^Buy/ }).click();
        await page.getByRole('button', { name: /Activate/ }).nth(mode === 'super' ? 1 : 0).click();
      } else await spin.click();
    }
    const recovery = scenario === 'recover' || scenario === 'lost-play';
    if (recovery) await page.getByRole('button', { name: 'Reload' }).click();
    const expectedCalls = replay ? ['/bet/replay/studio-uuid/1/ANTE/1'] : [
      '/wallet/authenticate',
      ...(scenario === 'resume' ? [] : ['/wallet/play']),
      ...(round.active && scenario !== 'lost-play' ? ['/wallet/end-round'] : []),
      ...(recovery ? ['/wallet/authenticate', '/wallet/end-round'] : []),
    ];
    const until = Date.now() + 45000;
    while (Date.now() < until) {
      const modal = page.locator('button').filter({ hasText: /Click anywhere to continue|To the curtain|^Throw$|To the spins|^Start|^Spin$|^Collect$/i });
      if (await modal.first().isVisible()) await modal.first().click({ force: true });
      if (calls.length >= expectedCalls.length && await page.getByRole('button', { name: replay ? /^Play Again/ : /^drop /i }).isEnabled({ timeout: 200 }).catch(() => false)) break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.deepEqual(errors, [], scenario);
    assert.deepEqual(calls, expectedCalls, scenario + ': ' + (await page.locator('body').innerText()).slice(-450));
    const expectedAmount = payout.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6, useGrouping: false });
    const expectedWin = !payout ? '—' : social ? expectedAmount + (currency === 'XGC' ? ' GC' : ' SC') : '$' + expectedAmount;
    assert.equal(await page.locator('[data-slot-win]').innerText(), expectedWin, scenario);
    if (replay) {
      await page.getByRole('button', { name: /^Play Again/ }).click();
      await page.waitForFunction(() => Array.from(document.querySelectorAll('button')).some(button => !button.disabled && button.innerText.includes('Play Again')));
      assert.deepEqual(calls, expectedCalls);
    }
    await page.close();
    console.log(scenario, 'OK');
  }
} finally { await browser.close(); }



