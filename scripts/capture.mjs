// Footage for the demo video: CDP screencast → ffmpeg (constant 30 fps H.264).
// Usage: node scripts/capture.mjs <clip|all>   (clips: landing, night, demo, book, how)
// Runs against local `netlify dev` (BASE_URL to override). One browser at a time.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:8888';
const OUT = 'video/public/clips';
fs.mkdirSync(OUT, { recursive: true });
const FPS = 30;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Records one page to <name>.mp4 until stop(). */
async function recorder(page, name, w, h) {
  const cdp = await page.context().newCDPSession(page);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', `${OUT}/${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  let latest = null;
  cdp.on('Page.screencastFrame', (f) => {
    latest = Buffer.from(f.data, 'base64');
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: w, maxHeight: h });
  const t0 = Date.now();
  let written = 0;
  const pump = setInterval(() => {
    if (!latest) return;
    const due = Math.floor(((Date.now() - t0) / 1000) * FPS);
    while (written < due) {
      ff.stdin.write(latest);
      written++;
    }
  }, 10);
  const marks = {};
  return {
    t: () => +((Date.now() - t0) / 1000).toFixed(2),
    mark(k) {
      marks[k] ??= +((Date.now() - t0) / 1000).toFixed(2);
    },
    async stop() {
      clearInterval(pump);
      await cdp.send('Page.stopScreencast').catch(() => {});
      ff.stdin.end();
      await new Promise((r) => ff.on('close', r));
      fs.writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ seconds: written / FPS, marks }, null, 1));
      console.log(name, (written / FPS).toFixed(1) + 's', JSON.stringify(marks));
    },
  };
}

async function landing(browser) {
  const p = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await p.goto('about:blank');
  const r = await recorder(p, 'landing', 1920, 1080);
  await p.goto(BASE + '/');
  await wait(9000);
  await r.stop();
}

const LIES = {
  'Grandma Ronke': 'Driving a danfo bus in Lagos',
  'Uncle Femi': 'Selling ice cream on a bicycle',
  Mum: 'Typist at a newspaper',
  Dad: 'Ball boy at the national stadium',
  Tolu: 'A secret agent',
};
const TRUTH = {
  'Grandma Ronke': 'Selling akara by the roadside before school',
  'Uncle Femi': 'Washing dishes in a London café',
  Mum: 'Plaiting hair on Saturdays',
  Dad: 'Fixing radios for the neighbours',
  Tolu: 'Walking the neighbour’s dog',
};

/** A real Short night: TV + five phones. Records the TV and Grandma's phone. */
async function night(browser) {
  const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await tv.goto(BASE + '/');
  await tv.getByRole('button', { name: 'Light the Moon' }).click();
  await tv.getByPlaceholder('The Okafor Family').fill('The Adébáyọ̀ Family');
  await tv.getByRole('button', { name: 'Light the Moon' }).click();
  await tv.waitForURL(/\/room\/[A-Z]{4}\/screen/);
  const code = tv.url().match(/room\/([A-Z]{4})/)[1];
  await wait(1500);
  const fam = [
    ['Grandma Ronke', 'Elder'],
    ['Uncle Femi', 'Parent', 'GB|United Kingdom|London'],
    ['Mum', 'Parent'],
    ['Dad', 'Parent'],
    ['Tolu', 'Young one'],
  ];
  const P = process.env.CLIP || 'night';
  const rec = await recorder(tv, P + '-tv', 1920, 1080);
  let grec = null;
  const phones = [];
  await wait(1500);
  for (const [name, gen, geo] of fam) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, extraHTTPHeaders: geo ? { 'x-moonlight-dev-geo': geo } : {} });
    const ph = await ctx.newPage();
    await ph.goto(`${BASE}/room/${code}`);
    if (!grec) grec = await recorder(ph, P + '-phone', 780, 1688);
    await ph.getByPlaceholder('Grandma Ronke').pressSequentially(name, { delay: 35 });
    await ph.getByRole('button', { name: gen }).click();
    if (geo) await ph.getByRole('radio', { name: /Far away/ }).click();
    await wait(300);
    await ph.getByRole('button', { name: 'Take my seat' }).click();
    rec.mark('joined:' + name);
    phones.push({ ph, name });
    await wait(1400);
  }
  await wait(2500);
  await tv.getByRole('button', { name: /Short night/ }).click();
  rec.mark('start');
  const done = new Set();
  for (let i = 0; i < 2000; i++) {
    const phase = await tv.locator('.stage').first().getAttribute('data-phase').catch(() => null);
    if (phase) rec.mark(phase);
    if (phase) grec.mark(phase);
    if (phase === 'scores' && done.has('riddle')) break;
    if (phase === 'pakke_intro' || phase === 'pakke_pile') break;
    await Promise.all(
      phones.map(async ({ ph, name }, k) => {
        const task = await ph.locator('.ctl').getAttribute('data-task').catch(() => null);
        const key = `${task}:${name}:${phase}`;
        if (!task || done.has(key)) return;
        const once = () => done.add(key);
        if (task === 'alo') {
          once();
          await wait(700 + k * 450);
          await ph.locator('.alo__btn').click().catch(() => {});
        } else if (task === 'truth') {
          once();
          await wait(1200);
          await ph.locator('textarea').pressSequentially(TRUTH[name], { delay: 40 });
          await ph.getByRole('button', { name: /Send the truth/ }).click().catch(() => {});
        } else if (task === 'lie') {
          once();
          await wait(1500 + k * 900);
          await ph.locator('textarea').pressSequentially(LIES[name], { delay: 45 });
          await ph.getByRole('button', { name: /Send my lie/ }).click().catch(() => {});
        } else if (task === 'vote') {
          once();
          await wait(2500 + k * 900);
          await ph.locator('.choice').nth(k % 3).click().catch(() => {});
        } else if (task === 'guessAlmond') {
          once();
          await wait(1200 + k * 500);
          await ph.locator('.face').nth((k + 1) % 4).click().catch(() => {});
        } else if (task === 'story') {
          once();
          await wait(1500);
          await ph.locator('textarea').pressSequentially('We laughed about it for years.', { delay: 30 });
          await ph.getByRole('button', { name: /Share the story/ }).click().catch(() => {});
        } else if (task === 'riddle') {
          once();
          done.add('riddle');
          await wait(2500 + k * 1300);
          await ph.locator('.choice').nth((k * 3) % 4).click().catch(() => {});
        }
      }),
    );
    await wait(250);
  }
  await wait(1500);
  await rec.stop();
  await grec.stop();
}

async function demo(browser) {
  const p = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await p.goto(BASE + '/');
  await p.getByRole('button', { name: 'Watch a Demo Night' }).click();
  await p.waitForURL(/\/room\/[A-Z]{4}$/);
  await p.getByPlaceholder('Grandma Ronke').fill('You');
  await p.getByRole('button', { name: 'Grown-up' }).click();
  const r = await recorder(p, 'demo', 1920, 1080);
  await p.getByRole('button', { name: 'Take my seat' }).click();
  for (let i = 0; i < 1500; i++) {
    const phase = await p.locator('.stage').first().getAttribute('data-phase').catch(() => null);
    if (phase) r.mark(phase);
    const task = await p.locator('.ctl').getAttribute('data-task').catch(() => null);
    if (task) r.mark('task:' + task);
    const play = p.getByRole('button', { name: 'Play it' });
    if (await play.isVisible().catch(() => false)) {
      await wait(1800);
      await play.click().catch(() => {});
      r.mark('almond_played');
    }
    if (task === 'alo') {
      await wait(1200);
      await p.locator('.alo__btn').click().catch(() => {});
    }
    if (task === 'lie') {
      await wait(1500);
      await p.locator('textarea').pressSequentially('She drove the first taxi in Ibadan', { delay: 45 });
      await wait(400);
      await p.getByRole('button', { name: 'Send my lie' }).click();
    }
    if (task === 'vote') {
      await wait(2500);
      await p.locator('.choice').nth(2).click().catch(() => {});
    }
    if (task === 'guessAlmond') {
      await wait(1500);
      await p.locator('.face').nth(3).click().catch(() => {});
    }
    if (task === 'humGuess') {
      await wait(4000);
      await p.locator('.task input').nth(0).pressSequentially('Amazing Grace', { delay: 50 });
      await p.locator('.task input').nth(1).pressSequentially('1962', { delay: 80 });
      await p.getByRole('button', { name: 'Send my guess' }).click();
    }
    if (task === 'tvnGuess') {
      await wait(2000);
      await p.locator('.task button.btn--big').click().catch(() => {});
    }
    if (task === 'roll') await p.locator('.roll-task__btn:not([disabled])').click().catch(() => {});
    if (task === 'book') {
      await wait(5000);
      fs.writeFileSync(`${OUT}/book-url.txt`, (await p.getByRole('link', { name: 'Open the Book' }).first().getAttribute('href')) || '');
      break;
    }
    await wait(200);
  }
  await r.stop();
}

async function book(browser) {
  const href = fs.readFileSync(`${OUT}/book-url.txt`, 'utf8').trim();
  const p = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await p.goto(BASE + href);
  await wait(800);
  const r = await recorder(p, 'book', 1920, 1080);
  await wait(1800);
  await p.evaluate(
    () =>
      new Promise((done) => {
        const start = performance.now();
        const total = document.documentElement.scrollHeight - innerHeight;
        const step = (t) => {
          const k = Math.min(1, (t - start) / 14000);
          scrollTo(0, total * (0.5 - Math.cos(Math.PI * k) / 2));
          k < 1 ? requestAnimationFrame(step) : done();
        };
        requestAnimationFrame(step);
      }),
  );
  await wait(1000);
  await r.stop();
}

async function how(browser) {
  const p = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await p.goto(BASE + '/how-it-works');
  await p.evaluate(() => document.querySelector('.arch')?.scrollIntoView({ block: 'center' }));
  await wait(500);
  const r = await recorder(p, 'how', 1920, 1080);
  await wait(9000);
  await r.stop();
}

const which = process.argv[2] || 'all';
const all = { landing, night, demo, book, how };
const browser = await chromium.launch();
try {
  for (const [k, fn] of Object.entries(all)) if (which === 'all' || which === k) await fn(browser);
} finally {
  await browser.close();
}
