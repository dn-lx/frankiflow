import { test, expect } from '@playwright/test';
import { blockExternalNetwork, openingFinished } from './helpers.mjs';

// The database client comes from esm.sh. The contact form must not depend on it:
// without a handler the browser submits natively and puts personal data into the URL.

test.beforeEach(async ({ page }) => {
  await blockExternalNetwork(page); // includes https://esm.sh
});

async function stubBackend(page, { insertStatus = 201 } = {}) {
  const inserts = [];
  const emails = [];
  await page.route('**/neon-auth/token/anonymous', route => route.fulfill({ json: { token: 'anonymous-test-token' } }));
  await page.route('**/frankiflow_quote_requests', route => {
    inserts.push({ method: route.request().method(), headers: route.request().headers(), body: route.request().postDataJSON() });
    return route.fulfill({ status: insertStatus, body: '' });
  });
  await page.route('**/.netlify/functions/frankiflow-email', route => {
    emails.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  return { inserts, emails };
}

async function submitEnquiry(page) {
  await openingFinished(page);
  const form = page.locator('#quoteForm');
  await form.locator('[name="customer_name"]').fill('Test User');
  await form.locator('[name="customer_email"]').fill('test@example.invalid');
  await form.locator('[name="privacy_accepted"]').check();
  await form.locator('button[type="submit"]').click();
}

function recordUrls(page) {
  const urls = [];
  page.on('request', request => urls.push(request.url()));
  return urls;
}

for (const path of ['/', '/en/']) {
  test(`contact form on ${path} sends the enquiry while esm.sh is unreachable`, async ({ page }) => {
    const backend = await stubBackend(page);
    const urls = recordUrls(page);
    await page.goto(path);
    await submitEnquiry(page);

    await expect(page.locator('#quoteNotice')).toBeVisible();
    await expect(page.locator('#quoteNotice')).not.toHaveClass(/error/);
    expect(backend.inserts).toHaveLength(1);
    expect(backend.inserts[0].method).toBe('POST');
    expect(backend.inserts[0].headers.authorization).toBe('Bearer anonymous-test-token');
    expect(backend.inserts[0].body).toMatchObject({ customer_email: 'test@example.invalid', privacy_accepted: true, status: 'new' });
    expect(backend.emails.map(email => email.event_type).sort()).toEqual(['admin_enquiry', 'enquiry_received']);
    expect(urls.filter(url => url.includes('customer_'))).toEqual([]);
    expect(new URL(page.url()).search).toBe('');
  });
}

test('contact form shows a fallback address when the enquiry cannot be saved', async ({ page }) => {
  const backend = await stubBackend(page, { insertStatus: 503 });
  await page.goto('/');
  await submitEnquiry(page);

  await expect(page.locator('#quoteNotice')).toHaveClass(/error/);
  await expect(page.locator('#quoteNotice a[href="mailto:info@frankiflow.de"]')).toBeVisible();
  await expect(page.locator('#quoteForm [name="customer_name"]')).toHaveValue('Test User');
  expect(backend.emails).toEqual([]);
});

test('contact form never submits via GET when its own script is missing', async ({ page }) => {
  await page.route('**/assets/js/site.js*', route => route.abort());
  const urls = recordUrls(page);
  await page.goto('/');
  await submitEnquiry(page);
  await page.waitForLoadState();

  expect(urls.filter(url => url.includes('customer_'))).toEqual([]);
  expect(new URL(page.url()).search).toBe('');
});
