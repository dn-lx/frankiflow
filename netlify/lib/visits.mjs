// Visitor statistics for the admin: one summary per website and day in Netlify Blobs.
// No cookies and no IP addresses are stored. A visitor is recognised only within one day, by a
// fingerprint made with a random daily key; key and fingerprints are deleted when the next day starts.
import { createHash, randomBytes } from 'node:crypto';
import { getStore } from '@netlify/blobs';

const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|monitor|curl|wget|python|axios|facebookexternalhit|^$/i;
const PATH = /^\/(en\/)?([a-z-]{1,60}\/)?$/;
const AREA = /^[a-z][\w-]{0,30}$/i;
const DEVICES = ['desktop', 'tablet', 'phone'];
const KEEP_DAYS = 731;
export const SITES = ['main', 'develop'];

export const visitStore = () => getStore({ name: 'frankiflow-visits', consistency: 'strong' });

/** The live site and the develop site are counted; other previews are not. */
export function siteOf(url) {
  const { hostname } = new URL(url);
  if (hostname.startsWith('develop--')) return 'develop';
  return /^(www\.)?frankiflow\.de$/.test(hostname) || hostname === 'frankiflow.netlify.app' ? 'main' : null;
}

/** Date, hour and minute in Germany. */
export function berlin(now = new Date()) {
  const [date, time] = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', dateStyle: 'short', timeStyle: 'short' })
    .format(now).split(' ');
  return { date, hour: String(Number(time.slice(0, 2))) };
}

const text = (value, max = 60) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max) : '');
const amount = (value, max) => Math.min(max, Math.max(0, Math.round(Number(value)) || 0));

// Adds to a counter. A full list gets no new names, so invented names cannot fill the storage.
function add(list, name, n = 1, limit = 100) {
  if (!name || name === '__proto__' || !n) return;
  if (!Object.hasOwn(list, name) && Object.keys(list).length >= limit) return;
  list[name] = (Object.hasOwn(list, name) ? list[name] : 0) + n;
}

const BROWSERS = [['Edge', /Edg/], ['Samsung Internet', /SamsungBrowser/], ['Opera', /OPR|OPT\//], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]];
const SYSTEMS = [['iPhone / iPad', /iPhone|iPad/], ['Android', /Android/], ['Windows', /Windows/], ['macOS', /Mac OS X|Macintosh/], ['Linux', /Linux|X11/]];
const match = (list, agent) => list.find(([, pattern]) => pattern.test(agent))?.[0] || 'other';

const SOURCES = [
  ['Google', /(^|\.)google\.[a-z.]+$/], ['Bing', /(^|\.)bing\.com$/], ['DuckDuckGo', /(^|\.)duckduckgo\.com$/], ['Ecosia', /(^|\.)ecosia\.org$/],
  ['Facebook', /(^|\.)facebook\.com$/], ['Instagram', /(^|\.)instagram\.com$/], ['LinkedIn', /(^|\.)linkedin\.com$|^lnkd\.in$/],
  ['WhatsApp', /(^|\.)whatsapp\.com$|^wa\.(me|link)$/], ['ChatGPT', /(^|\.)(chatgpt|openai)\.com$/], ['MyHammer', /(^|\.)my-hammer\.de$/],
];
function sourceOf(visit) {
  if (visit.campaign) return visit.campaign.split(' / ')[0];
  const host = text(visit.referrer, 100).toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) return 'direct';
  return SOURCES.find(([, pattern]) => pattern.test(host))?.[0] || host.replace(/^www\./, '');
}

/** Turns a request into the few facts that are counted, or null if it must not be counted. */
export function readVisit(request, context, body) {
  const agent = request.headers.get('user-agent') || '';
  const path = String(body.pathname).replace(/index\.html$/, '');
  if (BOTS.test(agent) || !PATH.test(path)) return null;
  const { country, subdivision, city } = context?.geo || {};
  return {
    event: body.event,
    path,
    device: DEVICES.includes(body.device) ? body.device : 'desktop',
    referrer: body.referrer,
    campaign: text(body.campaign),
    language: (request.headers.get('accept-language') || '').slice(0, 2).toLowerCase().replace(/[^a-z]/g, ''),
    country: text(country?.code, 2),
    region: subdivision?.name ? `${text(subdivision.name)}, ${text(country?.code, 2)}` : '',
    city: city ? `${text(city)}, ${text(country?.code, 2)}` : '',
    browser: match(BROWSERS, agent),
    system: match(SYSTEMS, agent),
    person: `${context?.ip || ''}|${agent}`,
    body,
  };
}

/** Adds one visit event to the summary of a day. */
export function count(day, visit, now = new Date()) {
  const list = (name) => (day[name] ??= {});
  day.salt ??= randomBytes(16).toString('hex');
  day.seen ??= {};
  const id = createHash('sha256').update(`${day.salt}|${visit.person}`).digest('base64url').slice(0, 12);
  const minute = Math.floor(now / 60000);

  if (visit.event === '$pageview') {
    const known = day.seen[id];
    day.views = (day.views || 0) + 1;
    add(list('pages'), visit.path);
    add(list('hours'), berlin(now).hour);
    if (known) {
      if (known[0] === 1) day.single -= 1;
      day.seen[id] = [known[0] + 1, minute];
      return day;
    }
    day.seen[id] = [1, minute];
    day.visitors = (day.visitors || 0) + 1;
    day.single = (day.single || 0) + 1;
    add(list('sources'), sourceOf(visit), 1, 200);
    add(list('campaigns'), visit.campaign);
    add(list('entries'), visit.path);
    add(list('countries'), visit.country, 1, 250);
    add(list('regions'), visit.region, 1, 300);
    add(list('cities'), visit.city, 1, 500);
    for (const [name, key] of [['devices', 'device'], ['browsers', 'browser'], ['systems', 'system'], ['languages', 'language']]) add(list(name), visit[key]);
    return day;
  }
  if (visit.event !== '$engagement') {
    add(list('events'), visit.event);
    return day;
  }

  const { seconds, depth, areas, clicks } = visit.body;
  if (day.seen[id]) day.seen[id][1] = minute;
  const spent = amount(seconds, 1800);
  day.seconds = (day.seconds || 0) + spent;
  add(list('pageSeconds'), visit.path, spent);
  for (const step of [25, 50, 75, 100]) if (Array.isArray(depth) && depth.includes(step)) add(list('depth'), String(step));
  const heatOf = list('heat'), key = `${visit.path}|${visit.device}`;
  if (!heatOf[key] && Object.keys(heatOf).length >= 100) return day;
  const heat = (heatOf[key] ??= { seconds: {}, clicks: {}, points: {} });
  for (const [area, value] of Object.entries(areas && typeof areas === 'object' ? areas : {}).slice(0, 30)) {
    if (AREA.test(area)) add(heat.seconds, area, amount(value, 1800), 40);
  }
  for (const click of Array.isArray(clicks) ? clicks.slice(0, 40) : []) {
    if (!Array.isArray(click) || !AREA.test(click[0])) continue;
    const [area, x, y, label] = click;
    add(heat.clicks, area, 1, 40);
    add(heat.points, `${area}:${amount(x, 19)}:${amount(y, 39)}`, 1, 2000);
    add(list('buttons'), text(label, 40), 1, 200);
  }
  return day;
}

/** Adds up summaries. Daily keys and fingerprints are never part of the result. */
export function sum(days) {
  const total = {};
  const join = (into, from) => {
    for (const [name, value] of Object.entries(from)) {
      if (name === '__proto__') continue;
      if (typeof value === 'number') into[name] = (Object.hasOwn(into, name) ? into[name] : 0) + value;
      else if (value && typeof value === 'object') join(Object.hasOwn(into, name) ? into[name] : (into[name] = {}), value);
    }
  };
  for (const { salt, seen, ...day } of days) join(total, day);
  return total;
}

// Two visits can arrive at once: a write counts only if nobody else wrote in between, otherwise it is repeated.
async function change(store, key, edit) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const entry = await store.getWithMetadata(key, { type: 'json' });
    const next = edit(entry?.data ?? null);
    if (!next) return null;
    const { modified } = await store.setJSON(key, next, entry ? { onlyIfMatch: entry.etag } : { onlyIfNew: true });
    if (modified) return { isNew: !entry };
    await new Promise((resolve) => setTimeout(resolve, 30 + Math.random() * 120 * (attempt + 1)));
  }
  return null;
}

/** Stores one visit event. The first one of a day removes the key and fingerprints of earlier days and summaries older than two years. */
export async function saveVisit(store, site, visit, now = new Date()) {
  const today = `${site}/${berlin(now).date}`;
  const saved = await change(store, today, (day) => count(day || {}, visit, now));
  if (!saved?.isNew) return;
  const { blobs } = await store.list({ prefix: `${site}/` });
  const old = `${site}/${berlin(new Date(now - KEEP_DAYS * 864e5)).date}`;
  await Promise.all(blobs.filter((blob) => blob.key < old).map((blob) => store.delete(blob.key)));
  const earlier = blobs.map((blob) => blob.key).filter((key) => key < today).sort().slice(-3);
  await Promise.all(earlier.map((key) => change(store, key, (day) => {
    if (!day?.salt) return null;
    const { salt, seen, ...rest } = day;
    return rest;
  })));
}

/** The numbers for the admin: a period, the period before it, and the heat map of one page per device. */
export async function readStatistics(store, { site, days, page }, now = new Date()) {
  const today = berlin(now).date;
  const dates = Array.from({ length: days * 2 }, (_, i) => new Date(Date.parse(today) - i * 864e5).toISOString().slice(0, 10)).reverse();
  const { blobs } = await store.list({ prefix: `${site}/` });
  const stored = new Set(blobs.map((blob) => blob.key));
  const load = async (date) => (stored.has(`${site}/${date}`) && (await store.get(`${site}/${date}`, { type: 'json' }))) || {};
  const all = await Promise.all(dates.map(load));
  const { heat = {}, ...total } = sum(all.slice(days));
  const { visitors = 0, views = 0, seconds = 0, single = 0 } = sum(all.slice(0, days));
  const active = Object.values(all.at(-1).seen || {}).filter(([, minute]) => minute >= Math.floor(now / 60000) - 5).length;
  return {
    total,
    previous: { visitors, views, seconds, single },
    days: dates.slice(days).map((date, i) => ({ date, visitors: all[days + i].visitors || 0, views: all[days + i].views || 0 })),
    active,
    first: [...stored].sort()[0]?.split('/')[1] || null,
    heat: Object.fromEntries(DEVICES.map((device) => [device, heat[`${page}|${device}`] || { seconds: {}, clicks: {}, points: {} }])),
  };
}
