// Website images (replaces the Supabase Storage bucket): public read, admin-only write.
import { getStore } from '@netlify/blobs';
import { isAdmin } from '../lib/neon.mjs';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const MAX_BYTES = 4 * 1024 * 1024;
const json = (body, status = 200) => Response.json(body, { status });

export default async (request) => {
  const key = decodeURIComponent(new URL(request.url).pathname.slice('/media/'.length));
  if (!key || key.includes('..')) return json({ error: 'Invalid path' }, 400);
  const store = getStore({ name: 'frankiflow-media', consistency: 'strong' });

  if (request.method === 'GET') {
    const file = await store.getWithMetadata(key, { type: 'arrayBuffer' });
    if (!file) return new Response('Not found', { status: 404 });
    return new Response(file.data, { headers: { 'content-type': file.metadata.type, 'cache-control': 'public, max-age=3600' } });
  }
  if (!['POST', 'DELETE'].includes(request.method)) return json({ error: 'Method not allowed' }, 405);
  if (!(await isAdmin(request))) return json({ error: 'Admin access required' }, 403);
  if (request.method === 'DELETE') {
    await store.delete(key);
    return json({ ok: true });
  }
  const type = request.headers.get('content-type');
  if (!TYPES.includes(type)) return json({ error: 'Only JPG, PNG, WebP, GIF or AVIF images' }, 415);
  const data = await request.arrayBuffer();
  if (data.byteLength > MAX_BYTES) return json({ error: 'Image is larger than 4 MB' }, 413);
  if (await store.getMetadata(key)) return json({ error: 'File already exists' }, 409);
  await store.set(key, data, { metadata: { type } });
  return json({ ok: true });
};

export const config = { path: '/media/*' };
