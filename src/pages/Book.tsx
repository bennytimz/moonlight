import { useEffect, useRef, useState } from 'react';
import type { Book } from '../../shared/types';
import { GEN_LABEL } from '../../shared/types';
import { AdireBand, Avatar, Icon, Moon, Motif, flag } from '../ui/art';
import { Waveform } from '../ui/bits';
import '../styles/game.css';
import '../styles/book.css';

export default function BookPage({ id }: { id: string }) {
  const [book, setBook] = useState<Book | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading');
  useEffect(() => {
    fetch(`/api/book/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((b: Book) => {
        setBook(b);
        setState('ok');
        document.title = `The Book of ${b.family} — Moonlight`;
      })
      .catch(() => setState('missing'));
  }, [id]);

  if (state === 'loading')
    return (
      <div className="sky page-loader">
        <Moon phase={0.6} size={110} />
      </div>
    );
  if (state === 'missing' || !book)
    return (
      <main className="sky gone">
        <Moon phase={0.25} size={150} mood="dim" />
        <h1>This Book is still behind the clouds.</h1>
        <p>We couldn’t find it. Check the link — Books live at a long, private address.</p>
        <a className="btn" href="/">
          Back to Moonlight
        </a>
      </main>
    );
  return <TheBook book={book} />;
}

function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))),
      { rootMargin: '0px 0px -8% 0px' },
    );
    root.querySelectorAll('.rise').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return ref;
}

function TheBook({ book }: { book: Book }) {
  const ref = useReveal();
  const date = new Date(book.date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const places = book.countries.length;
  return (
    <main className="sky book" ref={ref}>
      <header className="book__cover">
        <AdireBand tone="gold" />
        <div className="book__coverin">
          <Moon phase={1} size="min(46vw, 260px)" mood="bright" />
          <p className="kicker">A Moonlight keepsake{book.demo ? ' · Demo Night' : ''}</p>
          <h1>The Book of {book.family}</h1>
          <p className="book__date">{date}</p>
          <p className="book__count num">
            {book.storyCount} {book.storyCount === 1 ? 'story' : 'stories'} · {places} {places === 1 ? 'country' : 'countries'}
          </p>
          <ShareButton family={book.family} />
        </div>
        <ul className="book__people">
          {book.players.map((p, i) => (
            <li key={i}>
              <Avatar p={{ id: String(i), name: p.name, gen: p.gen, score: p.score, connected: true, remote: p.remote, hue: p.hue, city: p.city, country: p.country }} size={48} />
              <span>
                <b>{p.name}</b>
                <small>
                  {GEN_LABEL[p.gen]}
                  {p.city ? ` · ${p.city}` : ''} {flag(p.country)}
                </small>
              </span>
            </li>
          ))}
        </ul>
      </header>

      {book.stories.length > 0 && (
        <section className="chapter">
          <Chapter n="I" title="Told true" motif="rings" />
          {book.stories.map((s, i) => (
            <article key={i} className="entry rise">
              <p className="entry__q">{s.question}</p>
              <p className="entry__truth">“{s.truth}”</p>
              <p className="entry__by">— {s.subject}</p>
              {s.story?.audioUrl && <Waveform src={s.story.audioUrl} label={`${s.subject}’s voice note`} />}
              {s.story?.text && <blockquote className="entry__story">{s.story.text}</blockquote>}
              {s.bestFake && (
                <p className="entry__fake">
                  <Icon name="spark" size={18} /> The lie that fooled {s.bestFake.fooled}: <i>“{s.bestFake.text}”</i> — {s.bestFake.author}
                </p>
              )}
            </article>
          ))}
        </section>
      )}

      {book.hums.length > 0 && (
        <section className="chapter">
          <Chapter n="II" title="Hummed" motif="wave" />
          {book.hums.map((h, i) => (
            <article key={i} className="entry rise">
              <p className="entry__q">{h.prompt}</p>
              <p className="entry__truth">{h.song}</p>
              <p className="entry__by">— hummed by {h.subject}</p>
              <Waveform src={h.audioUrl} label={`${h.subject} hums`} />
              {h.memory && <blockquote className="entry__story">{h.memory}</blockquote>}
            </article>
          ))}
        </section>
      )}

      {book.thenNow.length > 0 && (
        <section className="chapter">
          <Chapter n="III" title="Then & now" motif="leaf" />
          {book.thenNow.map((t, i) => (
            <article key={i} className="entry entry--tvn rise">
              <p className="entry__q">{t.question}</p>
              <p className="entry__score num">
                {t.answer}
                <small>/10</small>
              </p>
              <p className="entry__by">
                — {t.rated}
                {t.closest.length ? ` · closest guess: ${t.closest.join(', ')}` : ''}
              </p>
            </article>
          ))}
        </section>
      )}

      {(book.almond || book.riddles.length > 0) && (
        <section className="chapter chapter--pair">
          {book.almond && (
            <article className="entry entry--almond rise">
              <span className="entry__nut">
                <Icon name="almond" size={44} />
              </span>
              <p className="kicker">The almond’s best heist</p>
              <p className="entry__truth">{book.almond.holder}</p>
              <p className="entry__plain">{book.almond.text}</p>
            </article>
          )}
          {book.riddles.length > 0 && (
            <article className="entry rise">
              <p className="kicker">Riddles we solved</p>
              {book.riddles.map((r, i) => (
                <p key={i} className="entry__plain">
                  {r.question} <b>{r.answer}.</b>
                </p>
              ))}
            </article>
          )}
        </section>
      )}

      {book.keeper && (
        <section className="keeper rise">
          <Icon name="crown" size={64} />
          <p className="kicker">Keeper of the Moon</p>
          <h2>{book.keeper.name}</h2>
          <p className="num">{book.keeper.score.toLocaleString('en-US')} points</p>
        </section>
      )}

      <section className="book__end rise">
        <AdireBand />
        <p>
          Gathered from {book.countries.map((c) => `${c.name} ${flag(c.code)}`).join(' · ') || 'one warm table'}.
        </p>
        <div className="book__actions">
          <ShareButton family={book.family} />
          <a className="btn btn--ghost" href="/">
            <Icon name="moon" /> Light your own moon
          </a>
        </div>
        <p className="book__small">
          Moonlight is inspired by <a href="/traditions">àlọ́, the Hidden Almond and Pakkeleg</a>.
        </p>
      </section>
    </main>
  );
}

function Chapter({ n, title, motif }: { n: string; title: string; motif: 'rings' | 'leaf' | 'wave' }) {
  return (
    <div className="chapter__head rise">
      <Motif kind={motif} size={42} />
      <span className="num">{n}</span>
      <h2>{title}</h2>
    </div>
  );
}

function ShareButton({ family }: { family: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = location.href;
    const text = `The Book of ${family} — our stories from a Moonlight night.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `The Book of ${family}`, text, url });
        return;
      } catch {
        /* cancelled — fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const t = document.createElement('textarea');
      t.value = url;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  return (
    <button className="btn" onClick={share}>
      <Icon name={copied ? 'check' : 'share'} /> {copied ? 'Link copied' : 'Send to family'}
    </button>
  );
}
