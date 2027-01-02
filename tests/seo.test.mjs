import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../public', import.meta.url);
const site = 'https://frankiflow.de';
const sitemap = readFileSync(new URL('public/sitemap.xml', new URL('../', import.meta.url)), 'utf8');
const paths = [...sitemap.matchAll(/<loc>https:\/\/frankiflow\.de([^<]*)<\/loc>/g)].map(m => m[1]);
const page = path => readFileSync(new URL(`${root.href}${path}index.html`), 'utf8');
const text = html => html.replaceAll('&amp;', '&').replace(/<[^>]+>/g, '');
const pick = (html, re) => html.match(re)?.[1];

test('every page has its own title and description of a length search results can show', () => {
  assert.equal(paths.length, 20);
  const titles = new Set(), descriptions = new Set();
  for (const path of paths) {
    const html = page(path), title = text(pick(html, /<title>([^<]*)</)), description = text(pick(html, /<meta name="description" content="([^"]*)"/));
    assert.ok(title.length <= 65, `${path}: title has ${title.length} characters`);
    assert.ok(description.length <= 160, `${path}: description has ${description.length} characters`);
    titles.add(title); descriptions.add(description);
    assert.equal(html.match(/<h1[\s>]/g).length, 1, `${path}: one main heading`);
    assert.equal(pick(html, /<link rel="canonical" href="([^"]*)"/), site + path);
  }
  assert.equal(titles.size, 20);
  assert.equal(descriptions.size, 20);
});

test('structured data is valid and repeats only questions the visitor can read', () => {
  for (const path of paths) {
    const html = page(path), json = pick(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    if (!json) { assert.match(path, /impressum|datenschutz|company-policy/); continue; }
    const items = JSON.parse(json)['@graph'], business = items[0];
    assert.equal(business['@id'], `${site}/#business`);
    assert.ok(business.address.streetAddress && business.address.postalCode);
    assert.equal(business.openingHoursSpecification.dayOfWeek.length, 5);
    assert.ok(html.includes(`href="${business.hasMap}"`), `${path}: link to the Google profile`);
    assert.ok(html.includes(`${business.openingHoursSpecification.opens}–${business.openingHoursSpecification.closes}`), `${path}: opening hours are visible`);
    const faq = items.find(i => i['@type'] === 'FAQPage');
    const visible = [...html.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p>/g)].map(m => [text(m[1]), text(m[2])]);
    if (faq) assert.deepEqual(faq.mainEntity.map(q => [text(q.name), text(q.acceptedAnswer.text)]), visible, path);
  }
});

test('the sitemap links the German and English version of each page', () => {
  assert.equal(sitemap.match(/hreflang="de-DE"/g).length, 20);
  assert.equal(sitemap.match(/hreflang="en"/g).length, 20);
});

test('the legal notice shows the business address without scripts', () => {
  for (const path of ['/impressum/', '/en/impressum/']) {
    assert.match(page(path), /data-legal="street">[^<]*\d/);
    assert.doesNotMatch(page(path), /class="gap"|bitte ergänzen|Please add/);
  }
});

test('every page credits the developer quietly in the footer', () => {
  for (const path of paths) {
    const html = readFileSync(new URL(`../public${path}index.html`, import.meta.url), 'utf8');
    assert.equal(html.match(/<a class="madeby" href="https:\/\/dnlx\.net\/"/g)?.length, 1, path);
  }
});

test('the search engine ownership files are published and stay out of the sitemap', () => {
  const read = name => readFileSync(new URL('../public/' + name, import.meta.url), 'utf8');
  assert.equal(read('google8c271aedd694e512.html'), 'google-site-verification: google8c271aedd694e512.html');
  assert.equal(read('425cd8336f3e2dc6810b103052d1db67.txt'), '425cd8336f3e2dc6810b103052d1db67');
  assert.doesNotMatch(sitemap, /google8c271aedd694e512|425cd8336f3e2dc6810b103052d1db67/);
});
