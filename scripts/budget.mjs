// Performance budget for the first visit to "/": everything the landing page fetches before interaction.
// Fails if total transfer > 500 KB or landing JS (excluding GSAP) > 80 KB gzipped.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const dist = 'dist';
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const refs = new Set();
for (const m of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) if (!/og\.png|apple-touch/.test(m[1])) refs.add(m[1]);
// static imports of the entry chunk (modulepreload) are already in index.html; add Landing's CSS imports
const gz = (b) => zlib.gzipSync(b, { level: 9 }).length;
let total = gz(Buffer.from(html));
let js = 0;
const rows = [['index.html', total]];
for (const r of refs) {
  const f = path.join(dist, r);
  if (!fs.existsSync(f)) continue;
  const buf = fs.readFileSync(f);
  const size = /\.(woff2|png|jpg|mp3)$/.test(r) ? buf.length : gz(buf);
  if (r.endsWith('.js') && !/gsap/.test(r)) js += size;
  total += size;
  rows.push([r, size]);
}
for (const [n, s] of rows) console.log(`${(s / 1024).toFixed(1).padStart(7)} KB  ${n}`);
console.log(`first visit: ${(total / 1024).toFixed(1)} KB (budget 500)   landing JS gz: ${(js / 1024).toFixed(1)} KB (budget 80)`);
if (total > 500 * 1024 || js > 80 * 1024) {
  console.error('BUDGET EXCEEDED');
  process.exit(1);
}
