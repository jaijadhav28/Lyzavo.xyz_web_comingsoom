// Bundles _src/auth/entry.mjs (Firebase Auth) into assets/js/auth.js.
// Run only when the sign-in code or the Firebase version changes:
//   ESBUILD=<path to esbuild package> node scripts/build-auth.mjs
// Uses the firebase package installed in the app (../Lyzavo.xyz_v2.0.2/node_modules) and
// reads the PUBLIC web config (EXPO_PUBLIC_FB_*) from ../Lyzavo.xyz_v2.0.2/.env.
// These values are the same public client config the web app ships; no secrets are bundled.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_DIR = path.resolve(ROOT, '..', 'Lyzavo.xyz_v2.0.2');

const env = {};
const envFile = path.join(APP_DIR, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^(EXPO_PUBLIC_FB_[A-Z_]+)=(.*)$/.exec(line.trim());
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const config = {
  authDomain: env.EXPO_PUBLIC_FB_AUTH_DOMAIN || 'resumebuilder-ce6ec.firebaseapp.com',
  projectId: env.EXPO_PUBLIC_FB_PROJECT_ID || 'resumebuilder-ce6ec',
  appId: env.EXPO_PUBLIC_FB_APP_ID || '1:27222314748:web:d38a5f71939f95ec89d179',
};
for (const [k, v] of Object.entries(config)) if (!v) throw new Error(`missing Firebase web config: ${k}`);

const esbuild = await import(process.env.ESBUILD ? pathToFileURL(createRequire(import.meta.url).resolve(process.env.ESBUILD)).href : 'esbuild');

const result = await esbuild.build({
  entryPoints: [path.join(ROOT, '_src', 'auth', 'entry.mjs')],
  outfile: path.join(ROOT, 'assets', 'js', 'auth.js'),
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2019'],
  legalComments: 'none',
  nodePaths: [path.join(APP_DIR, 'node_modules')],
  define: { __FB_CONFIG__: JSON.stringify(config) },
  metafile: true,
});
const bytes = fs.statSync(path.join(ROOT, 'assets', 'js', 'auth.js')).size;
console.log(`assets/js/auth.js ${(bytes / 1024).toFixed(1)} KB, warnings: ${result.warnings.length}`);
