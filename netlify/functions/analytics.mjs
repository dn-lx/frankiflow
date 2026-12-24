// Forwards the website's anonymous page statistics to PostHog.
// Needs POSTHOG_PROJECT_KEY in the Netlify environment variables (POSTHOG_HOST is optional).
// Without the key the events are dropped, and the website works as usual.
const EVENTS = new Set([
  '$pageview',
  'enquiry_submitted',
  'estimate_pdf_downloaded',
  'estimate_print_started',
  'estimate_request_opened',
]);
const PROPERTIES = ['source', 'service_key', 'language'];
const MAX_BODY = 2000;

const done = (status = 204) => new Response(null, { status });
const short = (value) => String(value ?? '').slice(0, 200);

function parse(text) {
  if (text.length > MAX_BODY) return null;
  try {
    const body = JSON.parse(text);
    return body && EVENTS.has(body.event) ? body : null;
  } catch {
    return null;
  }
}

export default async (request) => {
  if (request.method !== 'POST') return done(405);
  // Only this site's own pages may send events.
  if (request.headers.get('origin') !== new URL(request.url).origin) return done(403);
  const body = parse(await request.text());
  if (!body) return done(400);
  const key = process.env.POSTHOG_PROJECT_KEY;
  if (!key) return done();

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
  try {
    await fetch(`${host}/capture/`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ api_key: key, event: body.event, distinct_id: short(body.distinct_id), properties }),
    });
  } catch {
    // Statistics must never cause an error on the website.
  }
  return done();
};

export const config = { path: '/api/analytics' };
