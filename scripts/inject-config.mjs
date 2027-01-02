// Netlify build step: writes this deploy's database address into the browser configuration.
import { readFileSync, writeFileSync } from 'node:fs';
import { assertSameDatabase } from './same-database.mjs';

const url = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
if (!url?.startsWith('https://')) throw new Error('NEXT_PUBLIC_NEON_DATA_API_URL is not set for this deploy.');
assertSameDatabase(url, process.env.DATABASE_URL);

const file = new URL('../public/assets/config.js', import.meta.url);
const source = readFileSync(file, 'utf8');
const next = source.replace(/neonDataUrl: '[^']*'/, () => `neonDataUrl: ${JSON.stringify(url).replaceAll('"', "'")}`);
if (next === source) throw new Error('neonDataUrl was not found in config.js.');
writeFileSync(file, next);

// Preview deploys such as develop must not appear in search results next to the real site.
if (process.env.CONTEXT && process.env.CONTEXT !== 'production') {
  writeFileSync(new URL('../public/_headers', import.meta.url), '/*\n  X-Robots-Tag: noindex\n');
}
