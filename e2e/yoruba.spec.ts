import { test, expect } from '@playwright/test';

// Yoruba must render in Moonlight's own fonts, in both cases: no fallback glyphs, and tone
// marks on underdotted vowels sit ON the letter (not beside it). Canvas metrics make this
// checkable; a screenshot of the specimen is attached for eyes.

const FACES = [
  { font: '600 48px Fraunces', name: 'Fraunces' },
  { font: 'italic 400 48px Fraunces', name: 'Fraunces italic' },
  { font: '700 48px Figtree', name: 'Figtree' },
];
const WORDS = ['àlọ́', 'Àlọ́ o!', 'Ààlọ̀!', 'Adébáyọ̀', 'ẹ́ẹ̀ṣ'];

test('Yoruba renders in every face, upper and lower case', async ({ page }) => {
  await page.goto('/traditions');
  await expect(page.locator('h1')).toBeVisible();
  const report = await page.evaluate(
    async ({ faces, words }) => {
      const out: string[] = [];
      const cv = document.createElement('canvas');
      const cx = cv.getContext('2d')!;
      const all = [...words, ...words.map((w) => w.toUpperCase())];
      for (const f of faces) {
        await document.fonts.load(f.font, all.join(''));
        const family = f.font.split(' ').pop()!;
        // 1. coverage: if any glyph falls back, the two different fallbacks give different widths
        for (const w of all) {
          cx.font = `${f.font}, monospace`;
          const a = cx.measureText(w).width;
          cx.font = `${f.font.replace(family, `${family}, serif`)}`;
          const b = cx.measureText(w).width;
          if (Math.abs(a - b) > 0.5) out.push(`${f.name}: fallback glyph in "${w}" (${a.toFixed(1)} vs ${b.toFixed(1)})`);
        }
        // 2. placement: ọ́ must have the same ink box above/right as ó, and the same descent as ọ
        cx.font = f.font;
        for (const [dotted, accented, plain] of [
          ['ọ́', 'ó', 'ọ'],
          ['ọ̀', 'ò', 'ọ'],
          ['ẹ́', 'é', 'ẹ'],
          ['Ọ́', 'Ó', 'Ọ'],
          ['Ọ̀', 'Ò', 'Ọ'],
          ['Ẹ́', 'É', 'Ẹ'],
        ]) {
          const m = cx.measureText(dotted);
          const acc = cx.measureText(accented);
          const pl = cx.measureText(plain);
          const tol = 3;
          if (Math.abs(m.actualBoundingBoxAscent - acc.actualBoundingBoxAscent) > tol) out.push(`${f.name}: mark height off in ${dotted}`);
          if (Math.abs(m.actualBoundingBoxRight - Math.max(acc.actualBoundingBoxRight, pl.actualBoundingBoxRight)) > tol) out.push(`${f.name}: mark beside the letter in ${dotted}`);
          if (Math.abs(m.actualBoundingBoxDescent - pl.actualBoundingBoxDescent) > tol) out.push(`${f.name}: underdot lost in ${dotted}`);
        }
      }
      // specimen for the screenshot
      const box = document.createElement('div');
      box.id = 'yo-specimen';
      box.style.cssText = 'position:fixed;inset:0;z-index:99;background:#0E1638;color:#F7F1E3;padding:24px;display:grid;gap:8px;align-content:start';
      for (const f of faces) for (const s of [words.join(' · '), words.join(' · ').toUpperCase()]) {
        const d = document.createElement('div');
        d.style.font = f.font;
        d.textContent = s;
        box.append(d);
      }
      document.body.append(box);
      return out;
    },
    { faces: FACES, words: WORDS },
  );
  await test.info().attach('yoruba-specimen', { body: await page.locator('#yo-specimen').screenshot(), contentType: 'image/png' });
  expect(report).toEqual([]);
});

test('the riddle kicker and the opening call keep their tone marks', async ({ page }) => {
  await page.goto('/traditions');
  const ok = await page.evaluate(async () => {
    await document.fonts.ready;
    const probe = document.createElement('span');
    probe.style.cssText = 'font: 700 20px Figtree; text-transform: uppercase; letter-spacing: .2em';
    probe.textContent = 'Àlọ́ Riddle Race';
    document.body.append(probe);
    await document.fonts.load('700 20px Figtree', 'ÀLỌ́');
    return document.fonts.check('700 20px Figtree', 'ÀLỌ́ Ààlọ̀');
  });
  expect(ok).toBe(true);
});
