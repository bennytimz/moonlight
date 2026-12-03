// submission/primitive.png (1600×1000): how Moonlight uses Netlify Server. Rendered with the server's resvg.
import fs from 'node:fs';
import { renderSvgPng } from '../netlify/server/og.ts';

const W = 1600, H = 1000;
const box = (x, y, w, h, t, lines, engine = false) => `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="${engine ? '#1D2970' : '#18225A'}" stroke="${engine ? '#E9A84A' : 'rgba(243,235,211,.35)'}" stroke-width="${engine ? 3 : 2}" ${engine ? 'stroke-dasharray="3 9" stroke-linecap="round"' : ''}/>
  <text x="${x + w / 2}" y="${y + 56}" text-anchor="middle" font-family="Fraunces" font-size="34" font-weight="600" fill="#F7F1E3">${t}</text>
  ${lines.map((l, i) => `<text x="${x + w / 2}" y="${y + 100 + i * 34}" text-anchor="middle" font-family="Figtree" font-size="23" font-weight="600" fill="${engine ? '#E9A84A' : 'rgba(247,241,227,.75)'}">${l}</text>`).join('')}`;
const wire = (d) => `<path d="${d}" fill="none" stroke="#E9A84A" stroke-opacity=".7" stroke-width="3" stroke-dasharray="4 10" stroke-linecap="round"/>`;
const dot = (x, y, r = 7, c = '#F3EBD3') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const dots = [];
for (let x = 40; x < W; x += 40) dots.push(dot(x, 34, 3.5, 'rgba(243,235,211,.35)'), dot(x + 20, H - 34, 3.5, 'rgba(243,235,211,.35)'));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <radialGradient id="sky" cx=".62" cy=".3" r=".9"><stop offset="0" stop-color="#22307A"/><stop offset=".6" stop-color="#141C4A"/><stop offset="1" stop-color="#0B1130"/></radialGradient>
  <radialGradient id="moon" cx=".4" cy=".36" r=".72"><stop offset="0" stop-color="#FFF8E6"/><stop offset="1" stop-color="#E9DDB8"/></radialGradient>
  <radialGradient id="glow"><stop offset="0" stop-color="#F3EBD3" stop-opacity=".35"/><stop offset="1" stop-color="#F3EBD3" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
${dots.join('')}
<text x="80" y="128" font-family="Figtree" font-size="24" font-weight="600" letter-spacing="5" fill="#E9A84A">MOONLIGHT · NETLIFY SERVER</text>
<text x="80" y="200" font-family="Fraunces" font-size="62" font-weight="600" fill="#F7F1E3">One server that stays awake all night</text>
<text x="80" y="250" font-family="Fraunces" font-style="italic" font-size="30" fill="rgba(247,241,227,.8)">Every phone and the TV hold a WebSocket to the Moon Engine.</text>
${wire('M370 400 C 520 400, 560 520, 640 560')}
${wire('M370 590 C 500 590, 540 590, 640 590')}
${wire('M370 780 C 520 780, 560 660, 640 620')}
${wire('M960 590 C 1050 590, 1080 590, 1160 590')}
${box(80, 330, 290, 140, 'Phones', ['votes · lies · dice'])}
${box(80, 520, 290, 140, 'The TV', ['the shared screen'])}
${box(80, 710, 290, 140, 'Far away', ['London · live mirror'])}
<circle cx="800" cy="505" r="140" fill="url(#glow)"/>
${box(640, 330, 320, 520, 'Moon Engine', [], true)}
<circle cx="800" cy="505" r="58" fill="url(#moon)"/>
<circle cx="782" cy="493" r="10" fill="#E2D5AE"/><circle cx="818" cy="525" r="7" fill="#E2D5AE"/>
<text x="800" y="420" text-anchor="middle" font-family="Figtree" font-size="22" font-weight="600" fill="rgba(247,241,227,.7)">Netlify Server</text>
${['state machine', 'server timers', 'secret truths', 'crypto dice', 'private views'].map((l, i) => `<text x="800" y="${618 + i * 40}" text-anchor="middle" font-family="Figtree" font-size="25" font-weight="600" fill="#E9A84A">${l}</text>`).join('')}
${box(1160, 470, 360, 240, 'Netlify Blobs', ['room snapshots', 'the Books', 'voice notes · OG cards'])}
<text x="505" y="370" text-anchor="middle" font-family="Figtree" font-size="21" font-weight="600" letter-spacing="2" fill="rgba(247,241,227,.65)">WebSocket deltas</text>
<text x="1060" y="560" text-anchor="middle" font-family="Figtree" font-size="21" font-weight="600" letter-spacing="2" fill="rgba(247,241,227,.65)">save · wake</text>
<text x="1160" y="790" font-family="Figtree" font-size="22" font-weight="600" fill="rgba(247,241,227,.75)">Sleeps when idle; wakes, restores</text>
<text x="1160" y="822" font-family="Figtree" font-size="22" font-weight="600" fill="rgba(247,241,227,.75)">rooms and catches up missed timers.</text>
<text x="80" y="935" font-family="Fraunces" font-size="26" fill="#F7F1E3">moonlight-night.netlify.app</text>
</svg>`;
fs.mkdirSync('submission', { recursive: true });
fs.writeFileSync('submission/primitive.png', await renderSvgPng(svg));
console.log('primitive.png', fs.statSync('submission/primitive.png').size);
