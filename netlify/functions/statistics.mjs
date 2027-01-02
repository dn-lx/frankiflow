// Visitor statistics for the admin. Admins only.
import { isAdmin } from '../lib/neon.mjs';
import { readStatistics, SITES, visitStore } from '../lib/visits.mjs';

const PERIODS = [1, 7, 30, 90, 365];
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export default async (request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!(await isAdmin(request))) return json({ error: 'Admin access required' }, 403);
  const { site, days, page } = await request.json().catch(() => ({}));
  if (!SITES.includes(site) || !PERIODS.includes(days)) return json({ error: 'Invalid request' }, 400);
  return json(await readStatistics(visitStore(), { site, days, page: String(page) }));
};
