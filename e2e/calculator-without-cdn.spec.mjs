import { test, expect } from '@playwright/test';
import { blockExternalNetwork } from './helpers.mjs';

// The calculator must not depend on the database client from esm.sh for anything a visitor does.

test.beforeEach(async ({ page }) => {
  await blockExternalNetwork(page); // includes https://esm.sh
});

async function stubBackend(page, { insertStatus = 201 } = {}) {
  const inserts = [];
  const emails = [];
  await page.route('**/neon-auth/token/anonymous', route => route.fulfill({ json: { token: 'anonymous-test-token' } }));
  await page.route('**/pricing_config?*', route => route.fulfill({
    json: [{ key: 'promotion_settings', value: { enabled: true, first_month_discount_pct: 33 } }]
  }));
  await page.route('**/frankiflow_checklists?*', route => route.fulfill({ json: [] }));
  await page.route('**/frankiflow_quote_requests', route => {
    inserts.push(route.request().postDataJSON());
    return route.fulfill({ status: insertStatus, body: '' });
  });
  await page.route('**/.netlify/functions/frankiflow-email', route => {
    emails.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  return { inserts, emails };
}

async function sendRequest(page) {
  await page.locator('#areaSqm').fill('180');
  await page.locator('#requestService').click();
  await page.locator('#requestName').fill('Test User');
  await page.locator('#requestEmail').fill('test@example.invalid');
  await page.locator('#requestPrivacy').check();
  await page.locator('#submitServiceRequest').click();
}

test('calculator calculates with fallback pricing when esm.sh and the database are unreachable', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error));
  await page.goto('/calculator/');

  const monthly = page.locator('#monthlyPrice');
  await expect(monthly).toHaveText(/\d/);
  const initial = await monthly.textContent();
  await page.locator('#areaSqm').fill('180');
  await expect(monthly).not.toHaveText(initial);
  expect(pageErrors).toEqual([]);
});

test('calculator reads live pricing and sends the request while esm.sh is unreachable', async ({ page }) => {
  const backend = await stubBackend(page);
  await page.goto('/calculator/');
  await expect(page.locator('#promoHint')).toContainText('33%');
  await sendRequest(page);

  await expect(page.locator('#requestNotice')).toHaveClass(/success/);
  expect(backend.inserts).toHaveLength(1);
  expect(backend.inserts[0]).toMatchObject({ customer_email: 'test@example.invalid', area_sqm: 180, privacy_accepted: true, status: 'new' });
  expect(backend.emails.map(email => email.event_type).sort()).toEqual(['admin_enquiry', 'enquiry_received']);
  expect(backend.emails.find(email => email.event_type === 'admin_enquiry').quote_snapshot.monthly_price).toMatch(/\d/);
});

test('calculator shows a fallback address when the request cannot be saved', async ({ page }) => {
  const backend = await stubBackend(page, { insertStatus: 503 });
  await page.goto('/calculator/');
  await sendRequest(page);

  await expect(page.locator('#requestNotice')).toHaveClass(/error/);
  await expect(page.locator('#requestNotice a[href="mailto:info@frankiflow.de"]')).toBeVisible();
  await expect(page.locator('#requestName')).toHaveValue('Test User');
  expect(backend.emails).toEqual([]);
});

test('admin mode without esm.sh still shows prices and keeps invoices hidden', async ({ page }) => {
  await page.goto('/calculator/?admin=1');
  await expect(page.locator('#monthlyPrice')).toHaveText(/\d/);
  await expect(page.locator('#printInvoice')).toBeHidden();
});
