import { test, expect } from '@playwright/test';
import { blockExternalNetwork, openingFinished } from './helpers.mjs';

test.beforeEach(async ({ page }) => blockExternalNetwork(page));

test('homepage renders core service UI', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle(/FrankiFlow|Gebäudereinigung/);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toContainText('Saubere Räume.');
  await expect(page.locator('#leistungen')).toContainText('Büroreinigung');
  await expect(page.locator('a[href="/calculator/"]').filter({ visible: true }).first()).toBeVisible();
});

test('price calculator shell renders without external writes', async ({ page }) => {
  await page.goto('/calculator/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#calculatorForm')).toBeVisible();
  await expect(page.locator('#visitPrice')).toBeVisible();
  await expect(page.locator('#printQuote')).toBeVisible();
});


test('quotation and checklist print footers stay at the bottom of every short A4 page', async ({ page }) => {
  await page.goto('/calculator/', { waitUntil: 'domcontentloaded' });
  await page.emulateMedia({ media: 'print' });

  await page.locator('#printSheet').evaluate(sheet => {
    sheet.setAttribute('aria-hidden','false');
    sheet.innerHTML = `
      <div class="print-document">
        <div class="print-topline"></div>
        <header class="print-head-legacy">
          <div class="print-brand"><p>FrankiFlow</p></div>
          <div class="print-featured"><div class="print-kind">QUOTATION</div><div class="print-featured-amount">€127.28</div></div>
        </header>
        <div class="print-divider"></div>
        <section class="print-client-block"><div><div class="print-customer-name">Test customer</div></div></section>
        <section class="print-service-intro"><h2>Office cleaning</h2><p>80 m²</p></section>
        <section class="print-breakdown-legacy"><div class="print-line"><span>Service</span><strong>Office cleaning</strong></div></section>
        <section class="print-month-totals"><div class="print-month-row"><span>Regular month</span><strong>€169.72</strong></div></section>
        <div class="print-note">Non-binding quotation.</div>
        <footer class="print-company-footer"><div class="print-footer-title">FrankiFlow Building Cleaning &amp; Property Services</div></footer>
      </div>
      <div class="print-checklist-document">
        <div class="print-topline"></div>
        <header class="print-checklist-head">
          <div class="print-brand"><p>FrankiFlow</p></div>
          <div class="print-checklist-titlebox"><span>SERVICE CHECKLIST</span><strong>Office cleaning</strong><small>1 / 1</small></div>
        </header>
        <div class="print-divider"></div>
        <section class="print-checklist-client"><div><span>Client / property</span><strong>Test customer</strong></div></section>
        <div class="print-checklist-grid"><section class="print-checklist-section"><h4>Office</h4><div class="print-checklist-items"><div class="print-checklist-item"><span class="check-symbol included"></span><em>Clean work surfaces</em></div></div></section></div>
        <div class="print-checklist-note">Standard service scope.</div>
        <footer class="print-company-footer"><div class="print-footer-title">FrankiFlow Building Cleaning &amp; Property Services</div></footer>
      </div>`;
  });

  const layouts = await page.locator('.print-document,.print-checklist-document').evaluateAll(nodes => nodes.map(doc => {
    const footer = doc.querySelector('.print-company-footer');
    const dr = doc.getBoundingClientRect();
    const fr = footer.getBoundingClientRect();
    const style = getComputedStyle(doc);
    return {
      className: doc.className,
      display: style.display,
      direction: style.flexDirection,
      minHeight: parseFloat(style.minHeight),
      docHeight: dr.height,
      footerBottomGap: dr.bottom - fr.bottom
    };
  }));

  expect(layouts).toHaveLength(2);
  for (const layout of layouts) {
    expect(layout.display).toBe('flex');
    expect(layout.direction).toBe('column');
    expect(layout.minHeight).toBeGreaterThan(1100);
    expect(layout.docHeight).toBeLessThan(1130);
    expect(layout.footerBottomGap).toBeGreaterThan(35);
    expect(layout.footerBottomGap).toBeLessThan(60);
  }
});


test('public navigation is the same on homepage and calculator', async ({ page }) => {
  const expected = {
    '/': ['Startseite', 'Leistungen', 'Über uns', 'Preisrechner', 'FAQ', 'Kontakt'],
    '/calculator/': ['Startseite', 'Leistungen', 'Über uns', 'Preisrechner', 'FAQ', 'Kontakt'],
    '/en/': ['Home', 'Services', 'About Us', 'Calculator', 'FAQ', 'Contact'],
    '/en/calculator/': ['Home', 'Services', 'About Us', 'Calculator', 'FAQ', 'Contact']
  };
  for (const [path, labels] of Object.entries(expected)) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const header = page.locator('header.mast:not(.bar)');
    await expect(header).toBeVisible();
    expect(await header.locator('nav a').evaluateAll(nodes => nodes.map(a => a.textContent.trim()))).toEqual(labels);
    await expect(header.locator('nav a').nth(3)).toHaveAttribute('href', path.startsWith('/en/') ? '/en/calculator/' : '/calculator/');
    const box = await header.boundingBox(), width = page.viewportSize().width;
    for (const part of ['.brand', '.right']) {
      const inner = await header.locator(part).boundingBox();
      expect(inner.x).toBeGreaterThanOrEqual(box.x - 1);
      expect(inner.x + inner.width).toBeLessThanOrEqual(width + 1);
    }
  }
});

test('no CalcPura or FrankiHolz links on the public pages', async ({ page }) => {
  for (const path of ['/','/en/','/calculator/','/impressum/']) {
    await page.goto(path,{waitUntil:'domcontentloaded'});
    await expect(page.locator('a[href*="calcpura"],a[href*="stay.frankiflow"]')).toHaveCount(0);
  }
});


test('print media excludes the live Calculator', async ({ page }) => {
  await page.goto('/calculator/', { waitUntil: 'domcontentloaded' });
  await page.locator('#printSheet').evaluate(sheet => {
    sheet.setAttribute('aria-hidden','false');
    sheet.innerHTML='<div class="print-document"><div class="print-estimate-note"><strong>NON-BINDING ESTIMATE</strong><p>Estimate only.</p></div></div>';
  });
  await page.emulateMedia({ media: 'print' });
  for (const header of await page.locator('header.mast').all()) await expect(header).toBeHidden();
  await expect(page.locator('#calculatorForm')).toBeHidden();
  await expect(page.locator('footer.foot')).toBeHidden();
  await expect(page.locator('#printSheet')).toBeVisible();
  await expect(page.locator('.print-document')).toBeVisible();
  await expect(page.locator('.print-estimate-note')).toContainText('NON-BINDING ESTIMATE');
});


test('Homepage and Preisrechner share the same footer', async ({ page }) => {
  const texts = [];
  for (const path of ['/', '/calculator/']) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const footer = page.locator('footer.foot');
    await expect(footer).toBeAttached();
    texts.push(await footer.evaluate(el => el.textContent.replace(/\s+/g, ' ').trim()));
  }
  expect(texts[1]).toEqual(texts[0]);
  expect(texts[0]).toContain('Impressum');
});

// Phones and tablets keep the links behind the menu button.
async function openRoute(page, name) {
  const link = page.locator('header.mast:not(.bar) nav a', { hasText: name });
  if (await link.isVisible()) return link.click();
  await page.locator('header.mast:not(.bar) [data-action="menu"]').click();
  await page.locator('dialog[open] a', { hasText: name }).first().click();
}

test('page changes keep the same document, so the music keeps playing', async ({ page }) => {
  await page.goto('/calculator/', { waitUntil: 'load' });
  await page.evaluate(() => { window.persistProbe = 'same-document'; });
  await openRoute(page, 'Startseite');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#leistungen')).toBeAttached();
  await openRoute(page, 'Preisrechner');
  await expect(page).toHaveURL(/\/calculator\/$/);
  await expect(page.locator('#monthlyPrice')).toHaveText(/\d/);
  await page.locator('#areaSqm').fill('240');
  await expect(page.locator('#mobileMonthPrice')).toHaveText(/\d/);
  expect(await page.evaluate(() => window.persistProbe)).toBe('same-document');
});

test('promotion fallback is consistent when backend is unavailable', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const home = await page.locator('body').textContent();
  expect(home).toMatch(/20 ?%/);
  expect(home).not.toMatch(/25 ?% Rabatt/);
  await page.goto('/calculator/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#promoHint')).toContainText('20%');
});

test('the opening starts by itself and the music joins it at the first click', async ({ page }) => {
  const music = await page.evaluate(() => 'AudioContext' in window);
  await page.addInitScript(() => {
    window.starts = [];
    if (!window.AudioContext) return;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset) { window.starts.push([this.context.state, offset]); return start.call(this, when, offset); };
  });
  await page.goto('/', { waitUntil: 'load' });
  // Playwright's own look at the page counts as a visitor's gesture, so nothing is read before the click.
  await page.waitForTimeout(1500);
  await page.mouse.click(5, 5);
  await expect(page.locator('#arrival button')).toHaveCount(0);
  await expect(page.locator('#arrival output')).not.toHaveText('0 %');
  if (music) await expect.poll(() => page.evaluate(() => window.starts.some(([, offset]) => offset > 0 && offset < 6.3))).toBe(true);
  await openingFinished(page);
});

test('music is always on and has no switch', async ({ page }) => {
  test.skip(!await page.evaluate(() => 'AudioContext' in window), 'Playwright WebKit on Windows has no Web Audio');
  await page.addInitScript(() => {
    window.sounds = [];
    const Original = window.AudioContext;
    window.AudioContext = class extends Original { constructor(...args) { super(...args); window.sounds.push(this); } };
  });
  for (const path of ['/', '/calculator/']) {
    await page.goto(path, { waitUntil: 'load' });
    await expect(page.locator('#listening')).toHaveCount(0);
    if (path === '/') await openingFinished(page);
    await page.mouse.click(5, 300);
    await expect.poll(() => page.evaluate(() => window.sounds[0]?.state)).toBe('running');
    await expect(page.locator('#listening')).toHaveCount(0);
  }
});
