// Opens a Book and plays its first voice note; passes if the audio actually advances.
// Usage: node scripts/book-audio.mjs <bookUrl>
import { chromium } from '@playwright/test';
const url = process.argv[2];
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage();
  const t0 = Date.now();
  await p.goto(url);
  await p.getByRole('heading', { name: /The Book of/ }).waitFor();
  console.log('book visible after', Date.now() - t0, 'ms');
  const play = p.locator('.wave__btn').first();
  await play.scrollIntoViewIfNeeded();
  await play.click();
  await p.waitForTimeout(2500);
  const t = await p.evaluate(() => Math.max(0, ...[...document.querySelectorAll('audio')].map((a) => a.currentTime)));
  console.log('audio currentTime after 2.5s:', t.toFixed(2));
  if (!(t > 0.5)) throw new Error('voice note did not play');
  console.log('BOOK AUDIO OK');
} finally {
  await browser.close();
}
