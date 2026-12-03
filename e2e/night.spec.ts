import { test, expect, type Page, type Browser } from '@playwright/test';

// One browser, separate contexts: a TV screen plus phones, all on the real
// Netlify Server engine. Set PHONES to change the table size.

const PHONES = Number(process.env.PHONES || 4);
const FAMILY = [
  ['Grandma Ronke', 'Elder'],
  ['Dad', 'Parent'],
  ['Tolu', 'Young one'],
  ['Uncle Femi', 'Parent'],
  ['Ada', 'Grown-up'],
];

async function phone(browser: Browser, code: string, name: string, gen: string, remote = false) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(`/room/${code}`);
  await p.getByPlaceholder('Grandma Ronke').fill(name);
  await p.getByRole('button', { name: gen }).click();
  if (remote) await p.getByRole('radio', { name: /Far away/ }).click();
  await p.getByRole('button', { name: 'Take my seat' }).click();
  await expect(p.locator('.ctl')).toBeVisible();
  return p;
}

/** Do whatever this phone is asked to do right now. Returns the task name. */
async function play(p: Page, i: number): Promise<string> {
  const task = (await p.locator('.ctl').getAttribute('data-task').catch(() => null)) ?? '';
  const click = async (sel: string) => {
    const el = p.locator(sel).first();
    if (await el.isVisible().catch(() => false)) await el.click({ timeout: 3000 }).catch(() => {});
  };
  const almond = p.getByRole('button', { name: 'Play it' });
  if (await almond.isVisible().catch(() => false)) await almond.click().catch(() => {});
  switch (task) {
    case 'alo':
      await click('.alo__btn');
      break;
    case 'truth':
      await p.locator('textarea').fill('She sold akara before school');
      await click('button:has-text("Send the truth")');
      break;
    case 'lie':
      await p.locator('textarea').fill(`A tall tale number ${i}`);
      await click('button:has-text("Send my lie")');
      break;
    case 'vote':
    case 'riddle':
      await click('.choice');
      break;
    case 'guessAlmond':
      await click('.face');
      break;
    case 'story':
      await p.locator('textarea').fill('We laughed about it for years.');
      await click('button:has-text("Share the story")');
      break;
    case 'humGuess':
      await p.locator('input').nth(0).fill('Amazing Grace');
      await p.locator('input').nth(1).fill('1970');
      await click('button:has-text("Send my guess")');
      break;
    case 'tvnGuess':
    case 'tvnSecret':
      await click('.task button.btn--big');
      break;
    case 'roll':
      await click('.roll-task__btn:not([disabled])');
      break;
  }
  return task;
}

test('a Short night: one screen, four phones, all the way to the Book', async ({ browser }) => {
  const tv = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  await tv.goto('/');
  await tv.getByRole('button', { name: 'Light the Moon' }).click();
  await tv.getByPlaceholder('The Okafor Family').fill('The Test Family');
  await tv.getByRole('button', { name: 'Light the Moon' }).click();
  await tv.waitForURL(/\/room\/[A-Z]{4}\/screen/);
  const code = tv.url().match(/room\/([A-Z]{4})/)![1];
  await expect(tv.locator('.lobby__code')).toBeVisible();

  const phones: Page[] = [];
  for (let i = 0; i < PHONES; i++) phones.push(await phone(browser, code, FAMILY[i][0], FAMILY[i][1], i === PHONES - 1));
  await expect(tv.locator('.lobby__seat')).toHaveCount(PHONES);
  // a remote seat shows its lantern
  await expect(tv.locator('.lobby__seat .avatar__lantern')).toHaveCount(1);
  await tv.getByRole('button', { name: /Short night/ }).click();
  await expect(tv.locator('.opening__call')).toBeVisible();

  const seen = new Set<string>();
  const deadline = Date.now() + 9 * 60_000;
  while (Date.now() < deadline) {
    const tasks = await Promise.all(phones.map((p, i) => play(p, i)));
    tasks.forEach((t) => seen.add(t));
    if (tasks.every((t) => t === 'book')) break;
    await tv.waitForTimeout(400);
  }
  for (const t of ['alo', 'truth', 'lie', 'vote', 'riddle', 'roll', 'book']) expect(seen).toContain(t);
  await expect(tv.locator('.bookready')).toBeVisible();

  // the remote phone shows a live mirror of the screen
  await expect(phones[PHONES - 1].locator('.mirror')).toBeVisible();

  const href = await phones[0].getByRole('link', { name: 'Open the Book' }).getAttribute('href');
  const book = phones[0];
  await book.goto(href!);
  await expect(book.getByRole('heading', { name: 'The Book of The Test Family' })).toBeVisible();
  await expect(book.getByText('She sold akara before school').first()).toBeVisible();
  await expect(book.getByText('Keeper of the Moon')).toBeVisible();
});

test('Demo Night: a solo judge plays with the scripted family', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto('/');
  await p.getByRole('button', { name: 'Watch a Demo Night' }).click();
  await p.waitForURL(/\/room\/[A-Z]{4}$/);
  await p.getByPlaceholder('Grandma Ronke').fill('Judge');
  await p.getByRole('button', { name: 'Grown-up' }).click();
  await p.getByRole('button', { name: 'Take my seat' }).click();
  await expect(p.locator('.split')).toBeVisible();
  const seen = new Set<string>();
  const start = Date.now();
  while (Date.now() - start < 7 * 60_000) {
    const t = await play(p, 9);
    seen.add(t);
    if (t === 'book') break;
    await p.waitForTimeout(500);
  }
  const minutes = (Date.now() - start) / 60_000;
  console.log(`Demo Night took ${minutes.toFixed(1)} min; tasks: ${[...seen].join(', ')}`);
  for (const t of ['alo', 'lie', 'vote', 'guessAlmond', 'humGuess', 'tvnGuess', 'roll', 'book']) expect(seen).toContain(t);
  await p.getByRole('link', { name: 'Open the Book' }).first().click();
  await expect(p.getByRole('heading', { name: /The Book of The Adébáyọ̀ Family/ })).toBeVisible();
  console.log(`BOOK_URL ${p.url()}`);
  await expect(p.getByText('Amazing Grace').first()).toBeVisible();
  await expect(p.getByText('Selling akara by the roadside before school').first()).toBeVisible();
});
