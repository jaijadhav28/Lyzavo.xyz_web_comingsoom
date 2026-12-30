// Generates assets/js/fb-key.js at build time (git-ignored) so no API key string
// lives inside the public GitHub repository.
// Reads process.env.FB_API_KEY (Vercel env var) or ../Lyzavo.xyz_v2.0.2/.env locally.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_ENV = path.resolve(ROOT, '..', 'Lyzavo.xyz_v2.0.2', '.env');
const OUT = path.join(ROOT, 'assets', 'js', 'fb-key.js');

let apiKey = (process.env.FB_API_KEY || '').trim();
if (!apiKey && fs.existsSync(APP_ENV)) {
  for (const line of fs.readFileSync(APP_ENV, 'utf8').split(/\r?\n/)) {
    const m = /^EXPO_PUBLIC_FB_API_KEY=(.*)$/.exec(line.trim());
    if (m) {
      apiKey = m[1].trim().replace(/^["']|["']$/g, '');
      break;
    }
  }
}
if (!apiKey) {
  throw new Error('Missing FB_API_KEY (set FB_API_KEY on Vercel or EXPO_PUBLIC_FB_API_KEY in ../Lyzavo.xyz_v2.0.2/.env).');
}

fs.writeFileSync(OUT, `window.__LZ_FB_KEY__ = ${JSON.stringify(apiKey)};\n`);
console.log(`assets/js/fb-key.js written (${fs.statSync(OUT).size} B)`);
