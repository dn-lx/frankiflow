// Receives the website's anonymous page statistics: counts them for the admin (netlify/lib/visits.mjs)
// and forwards the events, but not the engagement data, to PostHog.
// Needs POSTHOG_PROJECT_KEY in the Netlify environment variables (POSTHOG_HOST is optional).
// Without the key nothing is sent to PostHog; the admin statistics work without it.
import { readVisit, saveVisit, siteOf, visitStore } from '../lib/visits.mjs';

const EVENTS = new Set([
  '$pageview',
  'enquiry_submitted',
  'estimate_pdf_downloaded',
  'estimate_print_started',
  'estimate_request_opened',
]);
const PROPERTIES = ['source', 'service_key', 'language'];
const ENGAGEMENT = '$engagement'; // time, scroll depth and clicks; for the admin only
const MAX_BODY = 8000;

const done = (status = 204) => new Response(null, { status });
const short = (value) => String(value ?? '').slice(0, 200);

function parse(text) {
  if (text.length > MAX_BODY) return null;
  try {
    const body = JSON.parse(text);
    return body && (EVENTS.has(body.event) || body.event === ENGAGEMENT) ? body : null;
  } catch {
    return null;
  }
}

async function countForAdmin(request, context, body) {
  const site = siteOf(request.url);
  const visit = site && readVisit(request, context, body);
  if (visit) await saveVisit(visitStore(), site, visit);
}

async function forwardToPostHog(body) {
  const key = process.env.POSTHOG_PROJECT_KEY;
  if (!key || body.event === ENGAGEMENT) return;
  const properties = {
    $pathname: short(body.pathname),
    // No person profile and no location: the visitor stays anonymous.
    $process_person_profile: false,
    $geoip_disable: true,
  };
  for (const name of PROPERTIES) {
    if (body.properties?.[name] !== undefined) properties[name] = short(body.properties[name]);
  }
  const host = process.env.POSTHOG_HOST || 'https://eu.i.posthog.com';
  await fetch(`${host}/capture/`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ api_key: key, event: body.event, distinct_id: short(body.distinct_id), properties }),
  });
}

export default async (request, context) => {
  if (request.method !== 'POST') return done(405);
  // Only this site's own pages may send events.
  if (request.headers.get('origin') !== new URL(request.url).origin) return done(403);
  const body = parse(await request.text());
  if (!body) return done(400);
  // Statistics must never cause an error on the website.
  const results = await Promise.allSettled([countForAdmin(request, context, body), forwardToPostHog(body)]);
  for (const { reason } of results) if (reason) console.error('Statistics:', reason.message);
  return done();
};

export const config = {
  path: '/api/analytics',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 120 },
};
