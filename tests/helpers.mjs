// Shared steps: open the game, wait until it's playable, and collect page errors.
import { expect } from '@playwright/test';

export async function openGame(page, { storage } = {}) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  if (storage) await page.addInitScript(s => { if (!sessionStorage.__seeded) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.__seeded = 1; } }, storage);
  await page.goto('/');
  await expect(page.locator('#startMsg')).toHaveText('Play', { timeout: 60_000 });
  await expect(page.locator('#startMsg')).toBeEnabled();
  // the tests step the game with __game.tick(); the game's own 60 fps loop would only compete for the (software) GPU
  await page.evaluate(() => window.__game.stopLoop());
  return errors;
}

// Wait for one-off CSS animations (e.g. the game-over title slamming in); looping ones are ignored.
export const settle = page => page.evaluate(() => Promise.all(document.getAnimations()
  .filter(a => a.effect && a.effect.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));

// Run game code through the test hook (window.__game) and return the result.
export const game = (page, fn, arg) => page.evaluate(fn, arg);

// Fingerprint of the course layout: lane types, speeds, vehicles, trees, coins, power-ups, events, train timing.
export const courseSignature = page => page.evaluate(() => {
  const g = window.__game; g.getRow(160);
  return g.rows.slice(1, 160).map(r => [r.type, r.speed ? r.speed.toFixed(4) : '', r.dir || '',
    (r.objs || []).map(o => o.kind + o.w.toFixed(2)).join(','), (r.trees || []).join(''),
    (r.coins || []).map(k => k.c != null ? k.c + 'x' + k.v : 'L' + r.objs.indexOf(k.log) + '@' + k.off.toFixed(3)).join(''),
    r.power ? r.power.kind + r.power.c : '', r.chase ? 'C' : '', r.golden ? 'G' : '',
    r.train ? r.train.t0.toFixed(4) : ''].join(':')).join('|');
});
