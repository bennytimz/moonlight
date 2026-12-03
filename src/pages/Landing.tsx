import { useEffect, useRef, useState } from 'react';
import { navigate } from '../lib/router';
import { createRoom } from '../lib/net';
import { AdireBand, Icon, Moon, Motif } from '../ui/art';
import '../styles/landing.css';

const NIGHT = [
  { icon: 'drum', name: 'Àlọ́ o!', text: 'The screen calls, every phone answers “Ààlọ̀!” — and the night begins.' },
  { icon: 'pen', name: 'Tell Me True', text: 'Grandma tells the truth. Everyone else writes a lie. Find the real story.' },
  { icon: 'almond', name: 'The Hidden Almond', text: 'Each round, one phone secretly holds the almond. Play it to double up — then hide.' },
  { icon: 'ear', name: 'Riddles & the Hum', text: 'Race through a riddle. Guess the song an elder hums from their youth.' },
  { icon: 'dice', name: 'Pakkeleg', text: 'Roll sixes to grab the night’s best moments — then steal them before the hidden gong.' },
  { icon: 'book', name: 'The Book', text: 'Every story, voice note and hum, kept in a keepsake your family can open forever.' },
];

export default function Landing() {
  const [mode, setMode] = useState<'idle' | 'light' | 'busy' | 'demo'>('idle');
  const [family, setFamily] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const famRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode === 'light') famRef.current?.focus();
  }, [mode]);

  async function light(e?: React.FormEvent) {
    e?.preventDefault();
    setMode('busy');
    setErr('');
    try {
      const r = await createRoom({ family: family.trim() || 'Our Family' });
      navigate(`/room/${r.code}/screen`);
    } catch {
      setErr('The moon is behind a cloud. Try again in a moment.');
      setMode('light');
    }
  }

  async function demo() {
    setMode('demo');
    setErr('');
    try {
      const r = await createRoom({ demo: true });
      navigate(`/room/${r.code}`);
    } catch {
      setErr('The moon is behind a cloud. Try again in a moment.');
      setMode('idle');
    }
  }

  function join(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (/^[A-Z]{4}$/.test(c)) navigate(`/room/${c}`);
    else setErr('Room codes are four letters.');
  }

  return (
    <main className="sky landing">
      <section className="hero">
        <div className="hero__moon">
          <Moon phase={1} size="min(62vw, 440px)" />
        </div>
        <div className="hero__copy">
          <blockquote className="hero__quote">
            <p>“When an old man dies, a library burns.”</p>
            <cite>— Amadou Hampâté Bâ, Malian writer</cite>
          </blockquote>
          <h1 className="wordmark">Moonlight</h1>
          <p className="hero__line">The game that makes your family tell its stories.</p>

          {mode === 'light' || mode === 'busy' ? (
            <form className="light-form" onSubmit={light}>
              <label className="field">
                <span>Whose stories are we keeping tonight?</span>
                <input ref={famRef} className="input" maxLength={30} placeholder="The Okafor Family" value={family} onChange={(e) => setFamily(e.target.value)} />
              </label>
              <div className="hero__actions">
                <button className="btn btn--big" disabled={mode === 'busy'}>
                  <Icon name="moon" /> {mode === 'busy' ? 'Lighting…' : 'Light the Moon'}
                </button>
                <button type="button" className="btn btn--ghost btn--big" onClick={() => setMode('idle')}>
                  Back
                </button>
              </div>
              <p className="hint">Open this on the TV or laptop everyone can see. Phones join with a code.</p>
            </form>
          ) : (
            <div className="hero__actions">
              <button className="btn btn--big" onClick={() => setMode('light')}>
                <Icon name="moon" /> Light the Moon
              </button>
              <button className="btn btn--ghost btn--big" onClick={demo} disabled={mode === 'demo'}>
                <Icon name="play" /> {mode === 'demo' ? 'Gathering the family…' : 'Watch a Demo Night'}
              </button>
            </div>
          )}

          <form className="joinbar" onSubmit={join}>
            <label htmlFor="code">Got a code?</label>
            <input id="code" className="input joinbar__code" inputMode="text" autoCapitalize="characters" autoComplete="off" maxLength={4} placeholder="ABCD" value={code} onChange={(e) => setCode(e.target.value.replace(/[^a-z]/gi, '').toUpperCase())} />
            <button className="btn btn--moon btn--small">
              Join <Icon name="arrow" size={18} />
            </button>
          </form>
          {err && <p className="err" role="alert">{err}</p>}
        </div>
      </section>

      <AdireBand />

      <section className="story">
        <div className="story__lead">
          <p className="kicker">Where it comes from</p>
          <h2>Evenings used to belong to the elders.</h2>
          <p>
            In Yoruba homes, families gathered under the moonlight for <b>àlọ́</b> — riddles and folktales, opened with a call: <i>“Àlọ́ o!”</i> and the answer, <i>“Ààlọ̀!”</i>. Today the whole family sits at one table on separate phones. Moonlight turns those phones into the thing that brings the stories back.
          </p>
          <p className="story__meta">
            One TV or laptop. Everyone’s phones. 3–12 players, far-away relatives welcome. About 20 minutes. No accounts, no downloads.
          </p>
        </div>
        <ol className="night">
          {NIGHT.map((s, i) => (
            <li key={s.name} style={{ '--i': i } as React.CSSProperties}>
              <span className="night__icon">
                <Icon name={s.icon} size={30} />
              </span>
              <div>
                <h3>{s.name}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="foot">
        <AdireBand tone="gold" />
        <div className="foot__row">
          <Motif kind="rings" size={40} />
          <nav>
            <a href="/traditions">The traditions</a>
            <a href="/how-it-works">How it works</a>
            <a href="https://github.com/Bennytimz/moonlight" target="_blank" rel="noreferrer">
              Source
            </a>
          </nav>
          <p>Inspired by àlọ́ · the Hidden Almond · Pakkeleg. Built on Netlify Server.</p>
        </div>
      </footer>
    </main>
  );
}
