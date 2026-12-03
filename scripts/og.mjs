// Renders the site-wide OG image, apple-touch-icon and a sample Book OG with the server's own renderer.
// Usage: node scripts/og.mjs
import fs from 'node:fs';
import { ogSvg, renderSvgPng, bookOgText } from '../netlify/server/og.ts';

const site = await renderSvgPng(
  ogSvg({ kicker: 'A FAMILY GAME FOR LONG NIGHTS', title: 'Moonlight', line: 'The game that makes your family tell its stories.', foot: 'moonlight-night.netlify.app' }),
);
fs.writeFileSync('public/og.png', site);
const sample = await renderSvgPng(ogSvg(bookOgText({ family: 'The Adébáyọ̀ Family', storyCount: 7, countries: ['NG', 'GB', 'US'] })));
fs.mkdirSync('submission', { recursive: true });
fs.writeFileSync('submission/book-og-sample.png', sample);
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="180" height="180"><rect width="180" height="180" fill="#0E1638"/><circle cx="90" cy="128" r="24" fill="none" stroke="#E9A84A" stroke-width="5" stroke-dasharray="4 9" stroke-linecap="round"/><circle cx="90" cy="128" r="9" fill="#E9A84A"/><path d="M106 26a42 42 0 1 0 34 59 34 34 0 0 1-34-59Z" fill="#F3EBD3"/></svg>`;
fs.writeFileSync('public/apple-touch-icon.png', await renderSvgPng(icon));
for (const f of ['public/og.png', 'public/apple-touch-icon.png', 'submission/book-og-sample.png']) console.log(f, fs.statSync(f).size);
