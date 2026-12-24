import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import { blockExternalNetwork } from './helpers.mjs';

// Estimate PDF, browser print and invoice. They must work without any other server.

test.beforeEach(async ({ page }) => {
  await blockExternalNetwork(page);
  await page.addInitScript(() => { window.print = () => { window.printed = true; }; });
});

async function open(page, path, { radios = {}, checks = [], customer = {} }) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(path);
  await expect(page.locator('#monthlyPrice')).toHaveText(/\d/);
  await page.evaluate(({ radios, checks, customer }) => {
    const fire = el => el.dispatchEvent(new Event('input', { bubbles: true }));
    for (const [name, value] of Object.entries(radios)) { const el = document.querySelector(`[name=${name}][value="${value}"]`); el.checked = true; fire(el); }
    for (const id of ['deepCleaning', 'equipment', 'windowCleaning', 'includeVat', 'includeChecklist', 'newCustomer']) { const el = document.getElementById(id); el.checked = checks.includes(id); fire(el); }
    for (const [id, value] of Object.entries(customer)) document.getElementById(id).value = value;
  }, { radios, checks, customer });
  return errors;
}

async function download(page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#downloadQuote').evaluate(button => button.click())]);
  const bytes = await readFile(await file.path());
  return { name: file.suggestedFilename(), pages: (await PDFDocument.load(bytes)).getPageCount() };
}

const everything = ['deepCleaning', 'equipment', 'windowCleaning', 'includeVat', 'includeChecklist', 'newCustomer'];
const longCustomer = {
  customerName: 'Prof. Dr. Maximiliane-Charlotte Freifrau von Hohenstein-Waldburg',
  customerCompany: 'Müller & Söhne Verwaltungs- und Grundstücksbeteiligungsgesellschaft Rhein-Main mbH & Co. Kommanditgesellschaft',
  customerEmail: 'maximiliane-charlotte.von-hohenstein-waldburg@example.invalid',
  customerPhone: '+49 69 1234567-890',
  customerAddress: 'Bürogebäude Nordend, Hinterhaus, 3. Obergeschoss links, Musterstraße 1234 a, 60316 Frankfurt am Main'
};

test('estimate PDF with every option downloads with one page per checklist', async ({ page }) => {
  const errors = await open(page, '/calculator/', { radios: { serviceKey: 'buero', frequency: 'weekly2', contractMonths: '12' }, checks: everything, customer: longCustomer });
  const file = await download(page);
  expect(file.name).toMatch(/^FrankiFlow-Kostenschaetzung-Mueller-Soehne-[\w-]+\.pdf$/);
  expect(file.pages).toBe(4);
  await expect(page.locator('#pdfNote')).toHaveText('');
  await expect(page.locator('#downloadQuote')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('estimate PDF works in English, without customer data and with a name in another script', async ({ page }) => {
  const errors = await open(page, '/en/calculator/', { radios: { serviceKey: 'fenster' } });
  const plain = await download(page);
  expect(plain.name).toMatch(/^FrankiFlow-Estimate-Window-cleaning-/);
  expect(plain.pages).toBe(1);
  await page.locator('#customerName').evaluate(input => { input.value = 'Дмитрий Şahin'; });
  expect((await download(page)).pages).toBe(1);
  expect(errors).toEqual([]);
});

test('a failed PDF shows a message and the button works again', async ({ page }) => {
  await page.route('**/assets/vendor/jspdf-*', route => route.abort());
  await open(page, '/calculator/', {});
  await page.locator('#downloadQuote').evaluate(button => button.click());
  await expect(page.locator('#pdfNote')).toContainText('Drucken');
  await expect(page.locator('#downloadQuote')).toBeEnabled();
});

async function sheetPages(page) {
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 794, height: 1123 });
  return page.locator('#printSheet > *').evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().height)));
}

test('printed estimate with every option keeps one sheet per page', async ({ page }) => {
  await open(page, '/calculator/', { radios: { serviceKey: 'buero', frequency: 'weekly2', contractMonths: '12' }, checks: everything, customer: longCustomer });
  await page.locator('#printQuote').evaluate(button => button.click());
  await page.waitForFunction(() => window.printed);
  const heights = await sheetPages(page);
  expect(heights).toHaveLength(4);
  for (const height of heights) expect(height).toBeLessThanOrEqual(1123);
});

test('a one-off job is not described as a monthly contract', async ({ page }) => {
  await open(page, '/calculator/', { radios: { serviceKey: 'treppenhaus', frequency: 'once' }, checks: ['newCustomer'] });
  await page.locator('#printQuote').evaluate(button => button.click());
  await page.waitForFunction(() => window.printed);
  const text = await page.locator('#printSheet').textContent();
  expect(text).toContain('Gesamt, einmalig');
  expect(text).not.toMatch(/Vertragslaufzeit|Regulärer Monat|\/ Monat|Vertragsmonat/);
});

test('invoice shows service period, net amount and VAT on one page', async ({ page }) => {
  await open(page, '/calculator/', { radios: { serviceKey: 'buero', frequency: 'weekly2', contractMonths: '12' }, checks: everything, customer: longCustomer });
  await page.evaluate(async () => {
    document.getElementById('serviceDate').value = '01.–31.12.2026';
    const { printDoc } = await import('/assets/calculator-print.js');
    await printDoc('invoice', { payment_terms: 'Zahlbar innerhalb von 14 Tagen', account_holder: 'Beispiel', bank_name: 'Beispielbank', iban: 'DE00', bic: 'XXXX' }, 'RE-1');
  });
  const text = await page.locator('#printSheet').textContent();
  for (const part of ['RECHNUNG', 'RE-1', '01.–31.12.2026', 'Nettobetrag', 'MwSt. 19 %', 'IBAN: DE00']) expect(text).toContain(part);
  expect(text).not.toContain('unverbindlich');
  const heights = await sheetPages(page);
  expect(heights).toHaveLength(1);
  expect(heights[0]).toBeLessThanOrEqual(1123);
});

test('the estimate note never lies under the price panel', async ({ page }) => {
  await open(page, '/calculator/', {});
  const overlaps = await page.evaluate(async () => {
    const found = [], note = document.querySelector('.knote'), panel = document.querySelector('.kpanel');
    for (const part of [0, .5, 1]) {
      window.scrollTo(0, note.getBoundingClientRect().bottom + scrollY - innerHeight * (1.3 - part));
      await new Promise(done => requestAnimationFrame(done));
      const a = note.getBoundingClientRect(), b = panel.getBoundingClientRect();
      found.push(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom);
    }
    return found;
  });
  expect(overlaps).toEqual([false, false, false]);
});

test('property care page shows its checklist and the header a named WhatsApp icon', async ({ page }) => {
  for (const [path, item] of [['/objektbetreuung-frankfurt/', /Schlüssel/], ['/en/property-care-frankfurt/', /key/i]]) {
    await page.goto(path);
    await expect(page.locator('.tasks')).toContainText(item);
    await expect(page.locator('header.mast:not(.bar) a.wa')).toHaveAttribute('aria-label', 'WhatsApp');
  }
});

test('property care page shows the checklist saved in the admin area', async ({ page }) => {
  const sections = [{ title_de: 'Eigener Bereich', title_en: 'Own section', optional: true, items: [{ de: 'Heizung <b>prüfen</b>', en: 'Check the heating' }] }];
  let asked = '';
  await page.route('**/neon-auth/token/anonymous', route => route.fulfill({ json: { token: 'anonymous' } }));
  await page.route('**/frankiflow_checklists?*', route => { asked = route.request().url(); return route.fulfill({ json: [{ sections }] }); });
  for (const [path, title, item] of [['/objektbetreuung-frankfurt/', 'Eigener Bereich', 'Heizung <b>prüfen</b>'], ['/en/property-care-frankfurt/', 'Own section', 'Check the heating']]) {
    await page.goto(path);
    await expect(page.locator('.tasks h3')).toHaveText([title]);
    await expect(page.locator('.tasks .optn li')).toHaveText([item]);
    expect(asked).toContain('service_key=eq.objektbetreuung');
  }
});
