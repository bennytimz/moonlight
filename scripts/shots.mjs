// Screenshot tour for design review: landing, demo split view at key phases, a phone, the Book.
// Usage: node scripts/shots.mjs <outDir>   (needs `netlify dev` on :8888)
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const out = process.argv[2] || 'shots';
fs.mkdirSync(out, { recursive: true });
const base = process.env.BASE_URL || 'http://localhost:8888';
const browser = await chromium.launch();
try {
  const land = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await land.goto(base + '/');
  await land.waitForTimeout(4200);
  await land.screenshot({ path: `${out}/landing.png` });
  const mob = await (await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true })).newPage();
  await mob.goto(base + '/');
  await mob.waitForTimeout(4200);
  await mob.screenshot({ path: `${out}/landing-360.png` });

  const p = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  await p.goto(base + '/');
  await p.getByRole('button', { name: 'Watch a Demo Night' }).click();
  await p.waitForURL(/\/room\/[A-Z]{4}$/);
  await p.screenshot({ path: `${out}/join.png` });
  await p.getByPlaceholder('Grandma Ronke').fill('Judge');
  await p.getByRole('button', { name: 'Grown-up' }).click();
  await p.getByRole('button', { name: 'Take my seat' }).click();
  const taken = new Set();
  let book = null;
  for (let i = 0; i < 400; i++) {
    const phase = await p.locator('.stage').first().getAttribute('data-phase').catch(() => null);
    const task = await p.locator('.ctl').getAttribute('data-task').catch(() => null);
    const key = phase;
    if (phase && !taken.has(key)) {
      taken.add(key);
      await p.waitForTimeout(phase === 'ttt_reveal' ? 9000 : phase === 'pakke_steal' ? 2500 : 1200);
      await p.screenshot({ path: `${out}/${String(taken.size).padStart(2, '0')}-${phase}.png` });
    }
    if (task === 'lie') {
      await p.locator('textarea').fill('She drove the first taxi in Ibadan');
      await p.getByRole('button', { name: 'Send my lie' }).click();
    }
    if (task === 'vote') await p.locator('.choice').first().click();
    if (task === 'guessAlmond') await p.locator('.face').first().click();
    if (task === 'humGuess') {
      await p.locator('.task input').nth(0).fill('Amazing Grace');
      await p.locator('.task input').nth(1).fill('1968');
      await p.getByRole('button', { name: 'Send my guess' }).click();
    }
    if (task === 'tvnGuess') await p.locator('.task button.btn--big').click();
    if (task === 'roll') await p.locator('.roll-task__btn:not([disabled])').click().catch(() => {});
    const play = p.getByRole('button', { name: 'Play it' });
    if (await play.isVisible().catch(() => false)) await play.click();
    if (task === 'book') {
      book = await p.getByRole('link', { name: 'Open the Book' }).first().getAttribute('href');
      break;
    }
    await p.waitForTimeout(500);
  }
  if (book) {
    const b = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage();
    await b.goto(base + book);
    await b.waitForTimeout(1500);
    await b.screenshot({ path: `${out}/book-top.png` });
    await b.evaluate(() => document.querySelectorAll('.rise').forEach((e) => e.classList.add('in')));
    await b.screenshot({ path: `${out}/book-full.png`, fullPage: true });
    fs.writeFileSync(`${out}/book.txt`, book);
  }
} finally {
  await browser.close();
}
