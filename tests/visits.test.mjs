import test from 'node:test';
import assert from 'node:assert/strict';
import statistics from '../netlify/functions/statistics.mjs';
import { readStatistics, readVisit, saveVisit, siteOf } from '../netlify/lib/visits.mjs';

// Stands in for Netlify Blobs, with the same "only if nobody else wrote" rule.
function memoryStore() {
  const data = new Map();
  let version = 0;
  const pause = () => new Promise((resolve) => setTimeout(resolve, Math.random() * 3));
  return {
    data,
    async getWithMetadata(key) { await pause(); const x = data.get(key); return x ? { data: JSON.parse(x.text), etag: x.etag } : null; },
    async get(key) { return JSON.parse(data.get(key).text); },
    async setJSON(key, value, { onlyIfMatch, onlyIfNew }) {
      await pause();
      const now = data.get(key);
      if (onlyIfNew ? now : now?.etag !== onlyIfMatch) return { modified: false };
      data.set(key, { text: JSON.stringify(value), etag: String(++version) });
      return { modified: true };
    },
    async list({ prefix }) { return { blobs: [...data.keys()].filter((key) => key.startsWith(prefix)).map((key) => ({ key })) }; },
    async delete(key) { data.delete(key); },
  };
}
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1';
const visit = (body, { agent = SAFARI, ip = '192.0.2.1' } = {}) => readVisit(
  new Request('https://frankiflow.de/api/analytics', { headers: { 'user-agent': agent, 'accept-language': 'de-DE,de' } }),
  { ip, geo: { city: 'Frankfurt am Main', country: { code: 'DE' }, subdivision: { name: 'Hessen' } } },
  { event: '$pageview', pathname: '/', device: 'phone', ...body },
);
const read = (store, now, page = '/') => readStatistics(store, { site: 'main', days: 7, page }, now);
const noon = new Date('2026-12-27T11:00:00Z');

test('only the live site and the develop site are counted, separately', () => {
  assert.equal(siteOf('https://frankiflow.de/x'), 'main');
  assert.equal(siteOf('https://develop--frankiflow.netlify.app/x'), 'develop');
  assert.equal(siteOf('https://deploy-preview-3--frankiflow.netlify.app/x'), null);
  assert.equal(siteOf('http://localhost:4300/'), null);
});

test('bots and invented addresses are ignored', () => {
  assert.equal(visit({}, { agent: 'Googlebot/2.1' }), null);
  assert.equal(visit({ pathname: '/<script>/' }), null);
});

test('visitors, views, origin and single-page visits are counted', async () => {
  const store = memoryStore();
  await saveVisit(store, 'main', visit({ referrer: 'www.google.de' }), noon);
  await saveVisit(store, 'main', visit({ pathname: '/calculator/' }), noon);
  await saveVisit(store, 'main', visit({ campaign: 'flyer / herbst' }, { ip: '192.0.2.2' }), noon);
  const { total, active, days } = await read(store, noon);
  assert.deepEqual([total.visitors, total.views, total.single, active], [2, 3, 1, 2]);
  assert.deepEqual(total.sources, { Google: 1, flyer: 1 });
  assert.deepEqual(total.cities, { 'Frankfurt am Main, DE': 2 });
  assert.deepEqual([total.browsers, total.systems], [{ Safari: 2 }, { 'iPhone / iPad': 2 }]);
  assert.deepEqual(days.at(-1), { date: '2026-12-27', visitors: 2, views: 3 });
});

test('visits that arrive at the same time are all counted', async () => {
  const store = memoryStore();
  await Promise.all(Array.from({ length: 6 }, (_, i) => saveVisit(store, 'main', visit({}, { ip: `192.0.2.${i}` }), noon)));
  assert.equal((await read(store, noon)).total.visitors, 6);
});

test('time, scroll depth and clicks make the heat map; nonsense is dropped', async () => {
  const store = memoryStore();
  await saveVisit(store, 'main', visit({}), noon);
  await saveVisit(store, 'main', visit({
    event: '$engagement', seconds: 40, depth: [25, 50, 33], areas: { start: 30, 'a b': 9, faq: 1e9 },
    clicks: [['start', 3, 5, 'Preis berechnen'], ['start', 99, -4, ''], ['<b>', 1, 1, 'x'], 'x'],
  }), noon);
  const { total, heat } = await read(store, noon);
  assert.equal(total.seconds, 40);
  assert.deepEqual(total.depth, { 25: 1, 50: 1 });
  assert.deepEqual(total.buttons, { 'Preis berechnen': 1 });
  assert.deepEqual(heat.phone, { seconds: { start: 30, faq: 1800 }, clicks: { start: 2 }, points: { 'start:3:5': 1, 'start:19:0': 1 } });
  assert.deepEqual(heat.desktop, { seconds: {}, clicks: {}, points: {} });
});

test('no IP address is stored, and yesterday\'s key and fingerprints are removed', async () => {
  const store = memoryStore();
  await saveVisit(store, 'main', visit({}), new Date(noon - 864e5));
  await saveVisit(store, 'main', visit({}), noon);
  const texts = [...store.data.values()].map((x) => x.text).join();
  assert.ok(!texts.includes('192.0.2') && !texts.includes('Mozilla'));
  const yesterday = JSON.parse(store.data.get('main/2026-12-26').text);
  assert.ok(!('salt' in yesterday) && !('seen' in yesterday));
  assert.equal(yesterday.visitors, 1);
  assert.ok(!JSON.stringify(await read(store, noon)).includes('salt'));
});

test('only admins can read the statistics', async () => {
  const response = await statistics(new Request('https://frankiflow.de/.netlify/functions/statistics', { method: 'POST', body: '{}' }));
  assert.equal(response.status, 403);
});
