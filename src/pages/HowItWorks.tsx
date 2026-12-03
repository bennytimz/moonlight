import { AdireBand, Icon, Moon } from '../ui/art';
import '../styles/pages.css';

export function Diagram() {
  return (
    <svg className="arch" viewBox="0 0 1000 560" role="img" aria-label="Phones and the TV talk to the Moon Engine on Netlify Server over WebSockets; the engine keeps snapshots, Books and voice notes in Netlify Blobs.">
      <defs>
        <marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 10 5 0 10Z" fill="#E9A84A" />
        </marker>
      </defs>
      {/* links */}
      {[
        'M190 120 C 300 120, 330 230, 410 250',
        'M190 280 C 300 280, 330 280, 410 280',
        'M190 440 C 300 440, 330 330, 410 310',
        'M590 280 C 680 280, 720 280, 800 280',
      ].map((d, i) => (
        <g key={i}>
          <path d={d} className="arch__wire" />
          <circle r="5" className="arch__pulse">
            <animateMotion dur={`${2.2 + i * 0.35}s`} repeatCount="indefinite" path={d} keyPoints={i % 2 ? '0;1' : '1;0'} keyTimes="0;1" calcMode="linear" />
          </circle>
          <circle r="4" className="arch__pulse arch__pulse--b">
            <animateMotion dur={`${2.6 + i * 0.3}s`} begin="1s" repeatCount="indefinite" path={d} />
          </circle>
        </g>
      ))}
      {/* phones */}
      {[
        [120, 'Phones at the table', 'votes · lies · dice'],
        [280, 'The TV', 'the shared screen'],
        [440, 'A far-away seat', 'London, live mirror'],
      ].map(([y, t, s]) => (
        <g key={t as string} transform={`translate(40 ${(y as number) - 44})`}>
          <rect width="150" height="88" rx="18" className="arch__box" />
          <text x="75" y="40" className="arch__t">{t}</text>
          <text x="75" y="64" className="arch__s">{s}</text>
        </g>
      ))}
      {/* engine */}
      <g transform="translate(410 150)">
        <rect width="180" height="260" rx="26" className="arch__box arch__box--engine" />
        <circle cx="90" cy="62" r="30" fill="#F3EBD3" />
        <circle cx="78" cy="58" r="30" fill="#18225A" opacity=".55" />
        <text x="90" y="124" className="arch__t">Moon Engine</text>
        <text x="90" y="146" className="arch__s">Netlify Server</text>
        <text x="90" y="182" className="arch__s2">state machine</text>
        <text x="90" y="202" className="arch__s2">server timers</text>
        <text x="90" y="222" className="arch__s2">secrets · dice</text>
      </g>
      <text x="300" y="215" className="arch__label">WebSockets · deltas</text>
      {/* blobs */}
      <g transform="translate(800 200)">
        <rect width="160" height="160" rx="22" className="arch__box" />
        <text x="80" y="58" className="arch__t">Netlify Blobs</text>
        <text x="80" y="88" className="arch__s2">room snapshots</text>
        <text x="80" y="108" className="arch__s2">the Books</text>
        <text x="80" y="128" className="arch__s2">voice notes</text>
      </g>
      <text x="695" y="262" className="arch__label">save · wake</text>
    </svg>
  );
}

const WHY = [
  ['people', 'Shared live state', 'One room, up to twelve phones and a TV, all seeing the same night at the same moment. The engine holds each room in memory and sends each screen only what changed — tiny deltas, compressed with permessage-deflate.'],
  ['almond', 'Secrets that stay secret', 'The truth, who holds the almond, every dice roll and the hidden Pakkeleg timer live only on the server. Phones are told exactly what they may know, exactly when they may know it.'],
  ['moon', 'Timers everyone trusts', 'Every phase runs on a server timer. Each deadline goes out as an absolute timestamp, so every screen counts down together — and the server moves on even if a phone falls asleep.'],
  ['dice', 'Dice nobody can cheat', 'Pakkeleg dice are rolled on the server with crypto-grade randomness, rate-limited to one roll per player every 1.2 seconds. The phone only asks.'],
];

export default function HowItWorks() {
  return (
    <main className="sky info">
      <header className="info__head">
        <a href="/" className="info__home">
          <Moon phase={1} size={44} /> Moonlight
        </a>
        <p className="kicker">Under the moon</p>
        <h1>A game that needs a server that stays awake</h1>
        <p className="info__lede">Moonlight’s heart is the Moon Engine: one long-running Netlify Server that holds every room, runs every timer and keeps every secret. The phones and the TV are just windows onto it.</p>
      </header>
      <AdireBand />
      <section className="info__wide">
        <Diagram />
      </section>
      <section className="why">
        {WHY.map(([icon, t, d]) => (
          <article key={t}>
            <span className="why__icon">
              <Icon name={icon} size={30} />
            </span>
            <h2>{t}</h2>
            <p>{d}</p>
          </article>
        ))}
      </section>
      <section className="trad">
        <Icon name="lantern" size={60} />
        <div>
          <p className="kicker">Sleeping and waking</p>
          <h2>When the server sleeps, the night doesn’t end</h2>
          <p>
            Netlify Server scales to zero when nobody is playing, and memory goes with it. So after every phase change the engine snapshots the room to <b>Netlify Blobs</b>. When it wakes, it restores rooms that were mid-night and <b>catches up</b> any phase whose deadline passed while it slept. Phones reconnect on their own with backoff and receive a full resync — you’ll only see a gentle “The moon slipped behind a cloud…”.
          </p>
          <p>
            Voice notes and hums are uploaded straight to the server (30 seconds, 600 KB at most, checked by type), kept in Blobs and served with long cache headers. When the night ends, the engine compiles <b>the Book</b> and stores it at a long, unguessable address, with its own Open Graph image rendered on the server.
          </p>
        </div>
      </section>
      <section className="trad">
        <Icon name="spark" size={60} />
        <div>
          <p className="kicker">The stack</p>
          <h2>Small on purpose</h2>
          <ul className="stack">
            <li>
              <b>Netlify Server</b> — <code>netlify/server/index.ts</code>, a Node HTTP server whose <code>upgrade</code> event hands sockets to <code>ws</code>.
            </li>
            <li>
              <b>Netlify Blobs</b> — room snapshots, Books, voice notes and OG images.
            </li>
            <li>
              <b>Request geo</b> — the far-away seat shows where a relative joined from, from the server’s request context.
            </li>
            <li>
              <b>The client</b> — React and Vite, hand-written CSS, inline SVG art, GSAP loaded after first paint, and every sound synthesised live with the Web Audio API.
            </li>
          </ul>
          <p>
            Read the code on <a href="https://github.com/Bennytimz/moonlight">GitHub</a>.
          </p>
        </div>
      </section>
      <footer className="info__foot">
        <AdireBand tone="gold" />
        <a className="btn" href="/">
          <Icon name="moon" /> Light the Moon
        </a>
      </footer>
    </main>
  );
}
