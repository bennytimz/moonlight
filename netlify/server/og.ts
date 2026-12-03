// Open Graph images for Books (rendered on the server with resvg) and the
// Book page shell with per-book meta tags, so links unfurl beautifully.

import fs from 'node:fs';
import path from 'node:path';
import type { Book } from '../../shared/types.ts';

function assetsDir(): string {
  const here = (import.meta as any).dirname ?? path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  const cands = [path.join(here, 'assets'), path.join(here, 'netlify', 'server', 'assets'), path.join(process.cwd(), 'netlify', 'server', 'assets')];
  for (const c of cands) if (fs.existsSync(path.join(c, 'fraunces-600.ttf'))) return c;
  return cands[0];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface OgText {
  title: string;
  kicker: string;
  line: string;
  foot: string;
}

/** The shared OG artwork: indigo night, adire dots, a luminous moon. */
export function ogSvg(t: OgText, w = 1200, h = 630): string {
  const dots: string[] = [];
  for (let x = 40; x < w; x += 36) {
    dots.push(`<circle cx="${x}" cy="34" r="3.2"/>`, `<circle cx="${x + 18}" cy="${h - 34}" r="3.2"/>`);
  }
  const rings: string[] = [];
  for (let i = 0; i < 5; i++) rings.push(`<circle cx="930" cy="300" r="${150 + i * 34}" fill="none" stroke="#F3EBD3" stroke-opacity="${0.11 - i * 0.018}" stroke-width="1.5" stroke-dasharray="2 9"/>`);
  const titleSize = t.title.length > 26 ? 54 : t.title.length > 18 ? 64 : 76;
  const titleLines = wrap(t.title, t.title.length > 26 ? 22 : 18);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="sky" cx="0.75" cy="0.45" r="0.9">
      <stop offset="0" stop-color="#22307A"/><stop offset="0.55" stop-color="#141D4C"/><stop offset="1" stop-color="#0B1230"/>
    </radialGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#F3EBD3" stop-opacity="0.42"/><stop offset="0.5" stop-color="#E9A84A" stop-opacity="0.12"/><stop offset="1" stop-color="#E9A84A" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="moon" cx="0.4" cy="0.38" r="0.7">
      <stop offset="0" stop-color="#FFF9EA"/><stop offset="0.7" stop-color="#F3EBD3"/><stop offset="1" stop-color="#E3D3AC"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#sky)"/>
  <g fill="#F3EBD3" fill-opacity="0.22">${dots.join('')}</g>
  <circle cx="930" cy="300" r="300" fill="url(#glow)"/>
  ${rings.join('')}
  <circle cx="930" cy="300" r="128" fill="url(#moon)"/>
  <g fill="#C9B88E" fill-opacity="0.35"><circle cx="890" cy="262" r="18"/><circle cx="968" cy="330" r="12"/><circle cx="944" cy="250" r="7"/><circle cx="902" cy="350" r="9"/></g>
  <g fill="#E9A84A"><circle cx="86" cy="128" r="5"/></g>
  <text x="104" y="134" font-family="Figtree" font-weight="600" font-size="22" letter-spacing="4" fill="#E9A84A">${esc(t.kicker.toUpperCase())}</text>
  ${titleLines.map((ln, i) => `<text x="80" y="${236 + i * (titleSize + 8)}" font-family="Fraunces" font-weight="600" font-size="${titleSize}" fill="#F7F1E3">${esc(ln)}</text>`).join('')}
  <text x="80" y="${236 + titleLines.length * (titleSize + 8) + 30}" font-family="Fraunces" font-style="italic" font-size="34" fill="#F3EBD3" fill-opacity="0.86">${esc(t.line)}</text>
  <text x="80" y="${h - 76}" font-family="Figtree" font-weight="600" font-size="22" fill="#F3EBD3" fill-opacity="0.7">${esc(t.foot)}</text>
</svg>`;
}

function wrap(s: string, n: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > n && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

export function bookOgText(book: Pick<Book, 'family' | 'storyCount' | 'countries'>): OgText {
  const n = book.storyCount;
  const c = Math.max(1, book.countries.length);
  return {
    kicker: 'Moonlight · a family keepsake',
    title: `The Book of ${book.family}`,
    line: `${n} ${n === 1 ? 'story' : 'stories'} · ${c} ${c === 1 ? 'country' : 'countries'}`,
    foot: 'moonlight-night.netlify.app',
  };
}

let ready: Promise<typeof import('@resvg/resvg-wasm')> | null = null;
let fonts: Uint8Array[] = [];

async function resvg() {
  ready ??= (async () => {
    const mod = await import('@resvg/resvg-wasm');
    const dir = assetsDir();
    let wasm: Buffer;
    try {
      wasm = fs.readFileSync(path.join(dir, 'resvg.wasm'));
    } catch {
      const { createRequire } = await import('node:module');
      wasm = fs.readFileSync(createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm'));
    }
    await mod.initWasm(wasm);
    fonts = ['fraunces-600.ttf', 'fraunces-italic-400.ttf', 'figtree-600.ttf'].map((f) => new Uint8Array(fs.readFileSync(path.join(dir, f))));
    return mod;
  })();
  return ready;
}

export async function renderSvgPng(svg: string): Promise<Buffer> {
  const mod = await resvg();
  const r = new mod.Resvg(svg, { font: { fontBuffers: fonts, defaultFontFamily: 'Figtree', loadSystemFonts: false } as any, fitTo: { mode: 'original' } });
  return Buffer.from(r.render().asPng());
}

export async function renderOg(book: Book): Promise<Buffer> {
  return renderSvgPng(ogSvg(bookOgText(book)));
}

/** The app shell with this Book's title, description and image. */
export function bookPage(html: string, book: Book | null, origin: string, id: string): string {
  const title = book ? `The Book of ${book.family} — Moonlight` : 'A Book of Moonlight';
  const t = book ? bookOgText(book) : null;
  const desc = book
    ? `${t!.line}. Stories, voice notes and hummed songs from a Moonlight night${book.keeper ? ` — Keeper of the Moon: ${book.keeper.name}` : ''}.`
    : 'A keepsake from a Moonlight night.';
  const img = book ? `${origin}/og/book/${id}.png` : `${origin}/og.png`;
  const meta = `<title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <meta property="og:type" content="article">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:image" content="${esc(img)}">
    <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
    <meta property="og:url" content="${esc(`${origin}/book/${id}`)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="${esc(img)}">`;
  return html
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/<meta (name|property)="(description|og:[a-z:]+|twitter:[a-z]+)"[^>]*>\s*/g, '')
    .replace('</head>', `${meta}\n</head>`);
}
