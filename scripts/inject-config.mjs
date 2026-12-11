// Netlify build step: writes this deploy's database address into the browser configuration.
import { readFileSync, writeFileSync } from 'node:fs';

const url = process.env.NEXT_PUBLIC_NEON_DATA_API_URL;
if (!url?.startsWith('https://')) throw new Error('NEXT_PUBLIC_NEON_DATA_API_URL is not set for this deploy.');

const file = new URL('../public/assets/config.js', import.meta.url);
const source = readFileSync(file, 'utf8');
const next = source.replace(/neonDataUrl: '[^']*'/, () => `neonDataUrl: ${JSON.stringify(url).replaceAll('"', "'")}`);
if (next === source) throw new Error('neonDataUrl was not found in config.js.');
writeFileSync(file, next);
