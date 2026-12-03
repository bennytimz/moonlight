// Render review stills: node stills.mjs 3 12 21 ... (seconds)
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';
const secs = process.argv.slice(2).map(Number);
const out = process.env.STILLS || 'out/stills';
fs.mkdirSync(out, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Moonlight' });
for (const s of secs) {
  await renderStill({ serveUrl, composition, frame: Math.round(s * 30), output: `${out}/s${String(s).padStart(5, '0')}.jpg`, imageFormat: 'jpeg', jpegQuality: 80, scale: 0.5 });
  console.log('still', s);
}
