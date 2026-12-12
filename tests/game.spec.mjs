import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openGame, game, courseSignature, settle } from './helpers.mjs';

const tap = (page, id) => page.evaluate(id => document.getElementById(id).dispatchEvent(new PointerEvent('pointerup', { bubbles: true })), id);

test('loads, starts and plays a run to game over without errors', async ({ page }) => {
  const errors = await openGame(page);
  await tap(page, 'startMsg');
  const result = await game(page, () => {
    const g = window.__game; g.resume();
    for (let i = 0; i < 400 && g.state === 'play'; i++) { if (!g.P.hop) g.hop(0, 1); g.tick(0.1); }
    for (let i = 0; i < 200 && g.state === 'play'; i++) { g.idle = 99; g.tick(0.1); }   // make sure the run ends
    g.tick(1.2);
    return { state: g.state, score: g.score };
  });
  expect(result.state).toBe('over');
  await expect(page.locator('#over')).toBeVisible();
  await expect(page.locator('#retry')).toBeVisible();
  await tap(page, 'retry');
  expect(await game(page, () => window.__game.state)).toBe('play');
  expect(errors).toEqual([]);
});

test('daily course is identical across reloads and screen sizes, and differs from a normal run', async ({ browser }) => {
  test.setTimeout(300_000);   // four full page loads
  const sigs = [];
  for (const viewport of [{ width: 1280, height: 720 }, { width: 375, height: 812 }, { width: 1280, height: 720 }]) {
    const page = await browser.newPage({ viewport });
    await openGame(page);
    await tap(page, 'dailyBtn');
    sigs.push(await courseSignature(page));
    await page.close();
  }
  expect(sigs[1]).toBe(sigs[0]);
  expect(sigs[2]).toBe(sigs[0]);
  const page = await browser.newPage();
  await openGame(page);
  await tap(page, 'startMsg');
  expect(await courseSignature(page)).not.toBe(sigs[0]);
  await page.close();
});

test('buying a character takes the price once, keeps it after reload, and updates the coin counter', async ({ page }) => {
  const errors = await openGame(page, { storage: { chickenCoins: '120' } });
  await page.locator('.hen[data-id="snow"]').dispatchEvent('pointerup');
  await expect(page.locator('#henAct')).toContainText('Unlock');
  await page.locator('#henAct').dispatchEvent('pointerup');
  expect(await page.evaluate(() => [localStorage.getItem('chickenCoins'), JSON.parse(localStorage.getItem('chickenHens')), localStorage.getItem('chickenSkin')]))
    .toEqual(['70', ['hen', 'snow'], 'snow']);
  await expect(page.locator('#coinN')).toHaveText('70');
  await page.reload();
  await expect(page.locator('#startMsg')).toHaveText('Play', { timeout: 60_000 });
  expect(await game(page, () => [window.__game.skin, window.__game.wallet])).toEqual(['snow', 70]);
  expect(errors).toEqual([]);
});

test('a locked character can be previewed but not played', async ({ page }) => {
  await openGame(page);
  await page.locator('.hen[data-id="gold"]').dispatchEvent('pointerup');
  await expect(page.locator('#henDesc')).toContainText('Preview only');
  await tap(page, 'startMsg');
  expect(await game(page, () => window.__game.skin)).toBe('hen');
});

test('power-ups: shield absorbs one hit, magnet pulls coins, slow-mo slows traffic', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await openGame(page);
  await tap(page, 'startMsg');
  const r = await game(page, () => {
    const g = window.__game, out = {}; g.resume(); g.tick(0.2);
    // shield: stand inside a car
    const ri = g.rows.findIndex((r, i) => i > 1 && r.type === 'road'), row = g.rows[ri], o = row.objs[0];
    g.powers.shield = 1; Object.assign(g.P, { row: ri, fr: ri, tr: ri, hop: false, x: 4 }); g.cam = ri - 2.4;
    o.x = 4.5 - o.w / 2;   // park a car right on the hen
    g.tick(1 / 60); out.shieldUsed = g.powers.shield === 0;
    for (let i = 0; i < 30; i++) { g.idle = 0; o.x = 4.5 - o.w / 2; g.tick(0.1); }   // still inside the car 3 s later
    out.survived = g.P.alive;
    return out;
  });
  expect(r).toEqual({ survived: true, shieldUsed: true });
  // fresh run for the other two
  await game(page, () => { const g = window.__game; for (let i = 0; i < 300 && g.state === 'play'; i++) { g.idle = 99; g.tick(0.1); } g.tick(1.2); });
  await tap(page, 'retry');
  const r2 = await game(page, () => {
    const g = window.__game, out = {}; g.resume(); g.tick(0.2);
    const gr = g.rows.findIndex((r, i) => i > 2 && r.type === 'grass' && r.coins.length);
    const c = g.rows[gr].coins[0].c;   // stand on the same grass row, two squares from the coin
    g.powers.magnet = 10; Object.assign(g.P, { row: gr, fr: gr, tr: gr, hop: false, x: c >= 4 ? c - 2 : c + 2 }); g.cam = gr - 2.4;
    const coinsBefore = g.rows[gr].coins.filter(k => !k.got).length;
    for (let i = 0; i < 40; i++) { g.idle = 0; g.tick(1 / 30); }
    out.magnetCollected = coinsBefore > 0 && g.rows[gr].coins.every(k => k.got);
    const rr = g.rows.findIndex((r, i) => i > g.P.row && r.type === 'road'), car = g.rows[rr].objs[0];
    const row = g.rows[rr], moved = x0 => (((car.x - x0) * row.dir) % row.L + row.L) % row.L;   // distance travelled, wrap-safe
    let x0 = car.x; g.idle = 0; g.tick(0.5); const v1 = moved(x0);
    g.powers.slow = 6; x0 = car.x; g.idle = 0; g.tick(0.5); const v2 = moved(x0);
    out.slowRatio = Math.round(v2 / v1 * 100) / 100; out.alive = g.P.alive;
    return out;
  });
  expect(r2.magnetCollected).toBe(true);
  expect(r2.alive).toBe(true);
  expect(r2.slowRatio).toBeCloseTo(0.45, 1);
  expect(errors).toEqual([]);
});

test('rooster crows the eagle away once per run', async ({ page }) => {
  const errors = await openGame(page, { storage: { chickenHens: '["hen","rooster"]', chickenSkin: 'rooster' } });
  await tap(page, 'startMsg');
  const r = await game(page, () => {
    const g = window.__game, out = { char: g.curChar }; g.resume(); g.tick(0.2);
    g.hop(0, 1); g.tick(0.4);
    g.idle = 10.5; g.tick(1 / 60); out.first = g.P.alive;
    g.tick(0.5); g.idle = 10.5; g.tick(1 / 60); out.second = g.P.alive;
    return out;
  });
  expect(r).toEqual({ char: 'rooster', first: true, second: false });
  await game(page, () => window.__game.tick(1.5));
  await tap(page, 'retry');
  const again = await game(page, () => { const g = window.__game; g.resume(); g.hop(0, 1); g.tick(0.4); g.idle = 10.5; g.tick(1 / 60); return g.P.alive; });
  expect(again).toBe(true);
  expect(errors).toEqual([]);
});

test('phone layout: title and game-over screens fit the width', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const errors = await openGame(page);
  const overflow = () => page.evaluate(() => [...document.querySelectorAll('#title *, #over *')]
    .filter(e => e.offsetParent && !e.closest('#henStrip') && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.id || e.className));
  expect(await overflow()).toEqual([]);
  await tap(page, 'startMsg');
  await game(page, () => { const g = window.__game; g.resume(); for (let i = 0; i < 300 && g.state === 'play'; i++) { g.idle = 99; g.tick(0.1); } g.tick(1.5); });
  await expect(page.locator('#over')).toBeVisible();
  await settle(page);
  expect(await overflow()).toEqual([]);
  expect(errors).toEqual([]);
  await page.close();
});

test('script and stylesheet versions match the service worker cache version', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const V = sw.match(/const V = "([^"]+)"/)[1];
  const tags = [...html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)].map(m => m[1]);
  expect(tags.length).toBeGreaterThan(5);
  for (const t of tags) expect(t).toContain(`?v=${V}`);
  for (const t of tags) expect(sw).toContain(t.split('?')[0].replace(/js\/(\w+)\.js/, '"$1"').replace('css/style.css', 'css/style.css'));
});
