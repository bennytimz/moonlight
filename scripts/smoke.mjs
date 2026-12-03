// Production smoke checks over plain HTTP (no browser): routes, OG images, a Book and its audio.
// Usage: node scripts/smoke.mjs <baseUrl> [bookId]
const base = (process.argv[2] || 'https://moonlight-night.netlify.app').replace(/\/$/, '');
const book = process.argv[3];
let bad = 0;
async function check(name, url, want, test) {
  try {
    const res = await fetch(url, { redirect: 'manual', headers: test?.headers });
    const body = Buffer.from(await res.arrayBuffer());
    const ok = [want].flat().includes(res.status) && (!test?.fn || test.fn(res, body));
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${res.status} ${name}  ${res.headers.get('content-type') ?? ''}`);
    return { res, body };
  } catch (e) {
    bad++;
    console.log(`FAIL --- ${name} ${e.message}`);
  }
}
const isPng = (r, b) => r.headers.get('content-type')?.includes('image/png') && b.subarray(1, 4).toString() === 'PNG';
const health = await check('health', `${base}/api/health`, 200, { body: true });
if (health?.body) console.log('     ', health.body.toString());
for (const p of ['/', '/traditions', '/how-it-works', '/room/ABCD', '/room/ABCD/screen']) await check(p, base + p, 200);
await check('/no-such-page (themed 404)', `${base}/no-such-page`, 404);
await check('/og.png', `${base}/og.png`, 200, { body: true, fn: isPng });
await check('/favicon.svg', `${base}/favicon.svg`, 200);
await check('/fonts/figtree.woff2', `${base}/fonts/figtree.woff2`, 200);
await check('demo voice note (range)', `${base}/demo/ronke-story.mp3`, [206, 200], { headers: { range: 'bytes=0-1023' }, fn: (r) => r.headers.get('content-type')?.startsWith('audio/') });
if (book) {
  await check('book json', `${base}/api/book/${book}`, 200, { body: true, fn: (r, b) => JSON.parse(b.toString()).family?.length > 0 });
  await check('book page has OG meta', `${base}/book/${book}`, 200, { body: true, fn: (r, b) => /og:image" content="[^"]*\/og\/book\//.test(b.toString()) });
  await check('book OG image', `${base}/og/book/${book}.png`, 200, { body: true, fn: isPng });
}
console.log(bad ? `${bad} FAILED` : 'all smoke checks passed');
process.exit(bad ? 1 : 0);
