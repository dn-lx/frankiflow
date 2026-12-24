import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../netlify/functions/analytics.mjs';

const site = 'https://site.example';
const post = (body, origin = site) =>
  new Request(`${site}/api/analytics`, { method: 'POST', headers: { origin }, body: JSON.stringify(body) });

async function run(request, key) {
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return new Response('ok'); };
  if (key) process.env.POSTHOG_PROJECT_KEY = key;
  try {
    return { status: (await handler(request)).status, sent };
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.POSTHOG_PROJECT_KEY;
  }
}

test('analytics drops events when no PostHog key is set', async () => {
  const { status, sent } = await run(post({ event: '$pageview', distinct_id: 'a', pathname: '/' }));
  assert.equal(status, 204);
  assert.equal(sent.length, 0);
});

test('analytics forwards only allowed events and properties', async () => {
  const { status, sent } = await run(post({
    event: 'enquiry_submitted', distinct_id: 'a', pathname: '/',
    properties: { source: 'homepage', customer_email: 'someone@example.com' },
  }), 'test-key');
  assert.equal(status, 204);
  assert.equal(sent[0].url, 'https://eu.i.posthog.com/capture/');
  assert.equal(sent[0].body.properties.source, 'homepage');
  assert.equal(sent[0].body.properties.customer_email, undefined);
  assert.equal(sent[0].body.properties.$process_person_profile, false);
});

test('analytics refuses other sites, other methods and unknown events', async () => {
  assert.equal((await run(post({ event: '$pageview' }, 'https://other.example'), 'k')).status, 403);
  assert.equal((await run(new Request(`${site}/api/analytics`), 'k')).status, 405);
  assert.equal((await run(post({ event: 'other' }), 'k')).status, 400);
});
