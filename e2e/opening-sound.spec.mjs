import { test, expect } from '@playwright/test';
import { blockExternalNetwork, openingFinished } from './helpers.mjs';

test.beforeEach(async ({ page }) => blockExternalNetwork(page));

// Recording a trace unlocks the page's sound before the click, so this test runs without one.
test.use({ trace: 'off' });

test('the opening starts by itself and the music joins it at the first click', async ({ page }) => {
  const music = await page.evaluate(() => 'AudioContext' in window);
  await page.addInitScript(() => {
    window.starts = [];
    if (!window.AudioContext) return;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset) { window.starts.push([this.context.state, offset]); console.log('music scheduled'); return start.call(this, when, offset); };
  });
  const scheduled = music && page.waitForEvent('console', message => message.text() === 'music scheduled');
  await page.goto('/', { waitUntil: 'load' });
  // Playwright's own look at the page counts as a visitor's gesture, so nothing is read before the click.
  await scheduled;
  await page.waitForTimeout(1500);
  await page.mouse.click(5, 5);
  await expect(page.locator('#arrival button')).toHaveCount(0);
  await expect(page.locator('#arrival output')).not.toHaveText('0 %');
  if (music) await expect.poll(() => page.evaluate(() => window.starts.some(([, offset]) => offset > 0 && offset < 6.3))).toBe(true);
  await openingFinished(page);
});

test('the opening does not wait for the rest of the page and has no replay button', async ({ page }) => {
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const ready = performance.now(), box = document.querySelector('#arrival');
    new MutationObserver(() => {
      const shown = box.querySelector('output')?.textContent;
      if (shown && shown !== '0 %') window.openingWait ??= performance.now() - ready;
    }).observe(box, { subtree: true, childList: true, characterData: true });
  }));
  // This picture further down the page never arrives; the opening has to start and finish without it.
  await page.route('**/assets/img/hero-*', () => {});
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('[data-action="intro"]')).toHaveCount(0);
  await openingFinished(page);
  // Waiting for the whole page would take the full four seconds allowed to slow connections.
  expect(await page.evaluate(() => window.openingWait)).toBeLessThan(3900);
});
