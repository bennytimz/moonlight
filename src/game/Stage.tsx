// The shared screen. Drawn at 1600×900 and scaled to fit, so the TV, a laptop
// and a far-away relative's phone mirror all see exactly the same stage.

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Answer, AlmondState, Parcel, PhaseKind, PublicPlayer, PublicView, RollEvent } from '../../shared/types';
import { serverNow, useNow } from '../lib/net';
import * as sfx from '../lib/sound';
import { loadGsap } from '../lib/motion';
import { Avatar, Icon, Moon, Motif, flag, type MoonMood } from '../ui/art';
import { Counter, Die, Timer, Waveform } from '../ui/bits';
import { ORIGIN, ORIGIN_FOR, ROUND_HOW, ROUND_NAME, WAITING } from './copy';

const SoundCtx = createContext(false);
const useSound = () => useContext(SoundCtx);

type R = Record<string, any>;

/** Scales the 1600×900 stage into whatever box it is given. */
export function StageFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0);
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => setK(Math.min(el.clientWidth / 1600, el.clientHeight / 900));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className={`stage-box ${className}`}>
      <div className="stage-scale" style={{ transform: `translate(-50%, -50%) scale(${k || 0.0001})` }}>
        {children}
      </div>
    </div>
  );
}

function usePeople(pub: PublicView) {
  return useMemo(() => pub.order.map((id) => pub.players[id]).filter(Boolean), [pub.order, pub.players]);
}

/** Fire a callback when a value changes (not on first mount). */
function useOnChange<T>(v: T, fn: (v: T, prev: T) => void) {
  const prev = useRef(v);
  useEffect(() => {
    if (prev.current !== v) fn(v, prev.current);
    prev.current = v;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
}

function moonMood(pub: PublicView, now: number): MoonMood {
  const k = pub.phase.kind;
  const r = pub.r as R | null;
  const t = now - pub.phase.startedAt;
  if (k === 'ttt_reveal' && r?.answers) {
    const fakes = (r.answers as Answer[]).filter((a) => !a.truth).length;
    return t > 3500 + fakes * ((r.step as number) || 3400) ? 'bright' : 'dim';
  }
  if (k === 'almond_reveal') return (r?.almond as AlmondState | null)?.played ? 'flicker' : 'calm';
  if (k === 'tvn_reveal' || k === 'riddle_reveal' || k === 'hum_reveal') return t > 1800 ? 'bright' : 'calm';
  if (k === 'crown' || k === 'opening') return 'bright';
  if (k === 'pakke_pile' || k === 'pakke_steal') return 'pulse';
  return 'calm';
}

export function Stage({ pub, sound = false, mirror = false }: { pub: PublicView; sound?: boolean; mirror?: boolean }) {
  const now = useNow(250);
  const people = usePeople(pub);
  const k = pub.phase.kind;
  const mood = moonMood(pub, now);
  const lastRoll = (pub.r as R | null)?.rolls?.slice(-1)[0]?.id;
  const [pulseKey, setPulseKey] = useState(0);
  useOnChange(lastRoll, () => setPulseKey((x) => x + 1));

  // night soundscape
  useEffect(() => {
    if (!sound) return;
    if (k === 'lobby' || k === 'book') sfx.stopBed();
    else sfx.startBed();
    sfx.bedSpeed(k === 'pakke_steal' ? 1.8 : k === 'pakke_pile' ? 1.3 : 1);
  }, [k, sound]);
  useEffect(() => () => void (sound && sfx.stopBed()), [sound]);
  useOnChange(pub.phase.seq, () => {
    if (!sound) return;
    if (k === 'opening') {
      sfx.drum('down');
      sfx.drum('up', 0.32);
    } else if (k === 'intro') sfx.chime([0, 4, 7]);
    else if (k === 'ttt_vote' || k === 'riddle' || k === 'tvn_answer') sfx.chime([2, 4]);
    else if (k === 'almond_guess') sfx.bell();
    else if (k === 'scores') sfx.chime([4, 2, 0, 4]);
    else if (k === 'pakke_steal') {
      sfx.drum('up');
      sfx.drum('up', 0.18);
    } else if (k === 'pakke_unwrap') sfx.gong();
    else if (k === 'crown') {
      sfx.swell();
      sfx.chime([0, 4, 7, 12, 14], 0.14);
    } else if (k === 'book') sfx.chime([12, 9, 7, 4]);
  });

  const head = headline(pub);
  return (
    <SoundCtx.Provider value={sound}>
      <div className={`stage stage--${k} ${mirror ? 'stage--mirror' : ''}`} data-phase={k}>
        <div className="stage__band" />
        <div className={`stage__moon stage__moon--${k === 'lobby' ? 'lobby' : k === 'crown' || k === 'book' ? 'crown' : 'night'}`}>
          <Moon key={mood === 'pulse' ? pulseKey : mood} phase={pub.moon} mood={mood} size={k === 'crown' ? 520 : 300} />
        </div>
        <header className="stage__top">
          <div>
            {head.kicker && <p className="kicker">{head.kicker}</p>}
            {head.sub && <p className="stage__sub">{head.sub}</p>}
          </div>
          {pub.paused ? (
            <div className="stage__paused">
              <Icon name="pause" size={22} /> Paused
            </div>
          ) : (
            k !== 'lobby' && <Timer deadline={pub.phase.deadline} startedAt={pub.phase.startedAt} size={78} />
          )}
        </header>
        <main className="stage__main" key={pub.phase.seq}>
          <PhaseView pub={pub} people={people} now={now} />
        </main>
        {k !== 'lobby' && k !== 'crown' && k !== 'book' && <PeopleRow pub={pub} people={people} />}
      </div>
    </SoundCtx.Provider>
  );
}

function headline(pub: PublicView): { kicker?: string; sub?: string } {
  const k = pub.phase.kind;
  if (k === 'lobby') return {};
  if (k === 'opening') return { kicker: `${pub.family} · tonight under the moon` };
  if (k === 'crown') return { kicker: 'The night is done' };
  if (k === 'book') return { kicker: pub.family };
  if (!pub.roundKind) return {};
  const n = pub.roundIndex + 1;
  return { kicker: `${ROUND_NAME[pub.roundKind]} · ${n} of ${pub.roundCount}` };
}

// ------------------------------------------------------------------ people row

function lit(pub: PublicView, id: string): boolean {
  const r = pub.r as R | null;
  if (!r) return false;
  const k = pub.phase.kind;
  if (k === 'opening') return (r.answered as string[])?.includes(id);
  if (k === 'ttt_write') return (r.submitted as string[])?.includes(id);
  if (k === 'ttt_vote') return (r.voted as string[])?.includes(id);
  if (k === 'almond_guess') return (r.almondGuessed as string[])?.includes(id);
  if (k === 'riddle') return (r.answered as string[])?.includes(id);
  if (k === 'hum_guess') return (r.guessed as string[])?.includes(id) || (id === r.subjectId && r.captioned);
  if (k === 'tvn_answer') return (r.answered as string[])?.includes(id);
  return false;
}

function PeopleRow({ pub, people }: { pub: PublicView; people: PublicPlayer[] }) {
  const r = pub.r as R | null;
  const gains: Record<string, number> = (r?.gains as Record<string, number>) ?? {};
  const k = pub.phase.kind;
  const showGains = ['ttt_reveal', 'almond_reveal', 'riddle_reveal', 'hum_reveal', 'tvn_reveal', 'scores', 'pakke_unwrap', 'story', 'story_share'].includes(k);
  const parcels = k.startsWith('pakke') ? (r?.parcels as Parcel[] | undefined) : undefined;
  const small = people.length > 8;
  return (
    <footer className={`people ${small ? 'people--small' : ''}`}>
      {people.map((p) => {
        const held = parcels?.filter((x) => x.holderId === p.id).length ?? 0;
        return (
          <div key={p.id} className="people__one">
            <Avatar p={p} size={small ? 50 : 62} lit={lit(pub, p.id)} />
            <div className="people__meta">
              <b>{p.name}</b>
              <small>{p.remote && p.city ? `${p.city} ${flag(p.country)}` : p.remote ? 'far away' : ' '}</small>
              <span className="people__score">
                <Counter value={p.score} />
                {showGains && gains[p.id] ? <em className="gain num">+{gains[p.id].toLocaleString('en-US')}</em> : null}
                {parcels && held > 0 ? (
                  <em className="people__parcels">
                    <Icon name="parcel" size={18} /> {held}
                  </em>
                ) : null}
              </span>
            </div>
          </div>
        );
      })}
    </footer>
  );
}

// ------------------------------------------------------------------ phases

function PhaseView({ pub, people, now }: { pub: PublicView; people: PublicPlayer[]; now: number }) {
  const k = pub.phase.kind;
  const r = (pub.r ?? {}) as R;
  const P = (id: string) => pub.players[id];
  switch (k) {
    case 'opening':
      return <Opening pub={pub} people={people} />;
    case 'intro':
      return <Intro pub={pub} />;
    case 'ttt_write':
      return (
        <Ask question={r.question} who={P(r.subjectId)} note={`${P(r.subjectId)?.name ?? 'Someone'} is writing the truth. Everyone else, write a lie good enough to fool the family.`}>
          <Waiting pub={pub} people={people} k={k} done={r.submitted} />
        </Ask>
      );
    case 'ttt_vote':
      return <Vote pub={pub} r={r} />;
    case 'ttt_reveal':
      return <Reveal pub={pub} r={r} now={now} />;
    case 'almond_guess':
      return <AlmondGuess pub={pub} people={people} r={r} />;
    case 'almond_reveal':
      return <AlmondReveal pub={pub} al={r.almond} />;
    case 'story':
      return <Listening who={P(r.subjectId)} line="is telling the story behind the truth…" sub={r.question} />;
    case 'story_share':
      return <StoryShare pub={pub} r={r} />;
    case 'riddle':
    case 'riddle_reveal':
      return <Riddle pub={pub} r={r} now={now} />;
    case 'hum_record':
      return <Listening who={P(r.subjectId)} line="is humming into their phone…" sub={`“${r.prompt}”`} icon="ear" />;
    case 'hum_guess':
    case 'hum_judge':
      return <HumPlay pub={pub} r={r} people={people} />;
    case 'hum_reveal':
      return <HumReveal pub={pub} r={r} />;
    case 'tvn_answer':
    case 'tvn_reveal':
      return <ThenNow pub={pub} r={r} people={people} />;
    case 'scores':
      return <Scores pub={pub} people={people} r={r} />;
    case 'pakke_pile':
    case 'pakke_steal':
      return <Pakke pub={pub} r={r} people={people} />;
    case 'pakke_unwrap':
      return <Unwrap pub={pub} r={r} now={now} />;
    case 'crown':
      return <Crown pub={pub} r={r} />;
    case 'book':
      return <BookReady pub={pub} />;
    default:
      return null;
  }
}

function Opening({ pub, people }: { pub: PublicView; people: PublicPlayer[] }) {
  const answered: string[] = ((pub.r as R)?.answered as string[]) ?? [];
  return (
    <div className="opening">
      <h1 className="opening__call">Àlọ́ o!</h1>
      <p className="opening__hint">Answer on your phone: <b>“Ààlọ̀!”</b></p>
      <div className="opening__lanterns">
        {people.map((p, i) => (
          <div key={p.id} className={`lantern ${answered.includes(p.id) ? 'lantern--lit' : ''}`} style={{ '--i': i } as CSSProperties}>
            <Icon name="lantern" size={54} />
            <span>{p.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function OriginCardView({ id }: { id: string }) {
  const o = ORIGIN[id];
  if (!o) return null;
  return (
    <aside className="origin">
      <Motif kind={o.motif} size={64} />
      <div>
        <p className="kicker">{o.place}</p>
        <h3>{o.title}</h3>
        <p>{o.body}</p>
      </div>
    </aside>
  );
}

function Intro({ pub }: { pub: PublicView }) {
  const kind = pub.roundKind!;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    loadGsap((g) => g.from(ref.current!.children, { y: 40, opacity: 0, duration: 0.9, stagger: 0.18, ease: 'power3.out' }));
  }, []);
  return (
    <div className="intro" ref={ref}>
      <p className="kicker">Round {pub.roundIndex + 1}</p>
      <h1>{ROUND_NAME[kind]}</h1>
      <p className="intro__how">{ROUND_HOW[kind]}</p>
      <OriginCardView id={ORIGIN_FOR[kind]} />
    </div>
  );
}

function Ask({ question, who, note, children }: { question: string; who?: PublicPlayer; note: string; children?: ReactNode }) {
  return (
    <div className="ask">
      {who && <Avatar p={who} size={96} />}
      <h1 className="ask__q">{question}</h1>
      <p className="ask__note">{note}</p>
      {children}
    </div>
  );
}

function Waiting({ pub, people, k, done }: { pub: PublicView; people: PublicPlayer[]; k: PhaseKind; done: string[] }) {
  const left = people.filter((p) => p.connected && !done?.includes(p.id)).length;
  const line = WAITING[k];
  if (!line || left === 0) return <p className="waiting waiting--done">Everyone’s in.</p>;
  return (
    <p className="waiting">
      <Icon name="moon" size={22} /> {line(left)}
    </p>
  );
}

const LETTERS = 'ABCDEFGHIJKLMNOP';

function Vote({ pub, r }: { pub: PublicView; r: R }) {
  const answers: { id: string; text: string }[] = r.answers ?? [];
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    loadGsap((g) => g.from(grid.current!.children, { y: -260, x: 0, rotation: () => g.utils.random(-14, 14), opacity: 0, duration: 0.8, stagger: 0.12, ease: 'back.out(1.4)' }));
  }, []);
  return (
    <div className="vote">
      <h2 className="vote__q">{r.question}</h2>
      <div ref={grid} className={`cards cards--${answers.length > 6 ? 'many' : 'few'}`}>
        {answers.map((a, i) => (
          <div key={a.id} className="card" style={{ '--i': i } as CSSProperties}>
            <span className="card__letter">{LETTERS[i]}</span>
            <p>{a.text}</p>
          </div>
        ))}
      </div>
      <p className="vote__hint">Vote on your phone for the one you believe is <b>true</b>.</p>
    </div>
  );
}

function revealOrder(answers: Answer[], votes: Record<string, string>) {
  const count = (id: string) => Object.values(votes).filter((v) => v === id).length;
  const fakes = answers.filter((a) => !a.truth).sort((a, b) => count(a.id) - count(b.id));
  return { fakes, truth: answers.find((a) => a.truth)!, count };
}

function Reveal({ pub, r, now }: { pub: PublicView; r: R; now: number }) {
  const sound = useSound();
  const answers: Answer[] = r.answers ?? [];
  const votes: Record<string, string> = r.votes ?? {};
  const { fakes, truth, count } = revealOrder(answers, votes);
  const t = now - pub.phase.startedAt;
  const per = (r.step as number) || 3400;
  const step = Math.floor((t - 3500) / per) + 1; // number of fakes shown
  const shown = Math.max(0, Math.min(fakes.length, step));
  const truthOn = t >= 3500 + fakes.length * per;
  useOnChange(shown, (v) => sound && v > 0 && sfx.drum(count(fakes[v - 1]?.id) > 0 ? 'down' : 'up'));
  useOnChange(truthOn, (v) => {
    if (v && sound) sfx.swell();
    if (v) sfx.buzz(30);
  });
  const P = (id: string) => pub.players[id];
  const authorName = (a: Answer) => (a.authors[0] === 'moon' ? 'The Moon’s own lie' : a.authors.map((x) => P(x)?.name ?? 'Someone').join(' & '));
  const voters = (a: Answer) => Object.entries(votes).filter(([, v]) => v === a.id).map(([id]) => P(id)).filter(Boolean);
  const order = answers;
  return (
    <div className="vote reveal">
      <h2 className="vote__q">{r.question}</h2>
      <div className={`cards cards--${order.length > 6 ? 'many' : 'few'}`}>
        {order.map((a, i) => {
          const fi = fakes.findIndex((f) => f.id === a.id);
          const flipped = a.truth ? truthOn : fi > -1 && fi < shown;
          const vs = voters(a);
          return (
            <div key={a.id} className={`card ${flipped ? 'card--flipped' : ''} ${a.truth && truthOn ? 'card--truth' : ''} ${!a.truth && flipped ? 'card--lie' : ''}`}>
              <span className="card__letter">{LETTERS[i]}</span>
              <p>{a.text}</p>
              {flipped && (
                <div className="card__back">
                  {a.truth ? <b className="card__tag card__tag--truth">The truth</b> : <b className="card__tag">{authorName(a)}</b>}
                  <div className="card__voters">
                    {vs.map((p) => (
                      <Avatar key={p!.id} p={p!} size={34} />
                    ))}
                    <span>{a.truth ? (vs.length ? `${vs.length} found it` : 'nobody found it') : vs.length ? `fooled ${vs.length}` : 'fooled nobody'}</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className={`reveal__line ${truthOn ? 'reveal__line--on' : ''}`}>
        {truthOn ? (
          <>
            <b>{P(r.subjectId)?.name}</b>: “{truth?.text}”
          </>
        ) : (
          'The lies turn over first…'
        )}
      </p>
    </div>
  );
}

function AlmondGuess({ pub, people, r }: { pub: PublicView; people: PublicPlayer[]; r: R }) {
  return (
    <div className="almond">
      <div className="almond__nut">
        <Icon name="almond" size={120} />
      </div>
      <h1>Who had the almond?</h1>
      <p className="ask__note">Someone has been hiding it all round. Tap who you suspect.</p>
      <Waiting pub={pub} people={people} k="almond_guess" done={r.almondGuessed ?? []} />
    </div>
  );
}

function AlmondReveal({ pub, al }: { pub: PublicView; al: AlmondState | null }) {
  const sound = useSound();
  useEffect(() => {
    if (sound) {
      sfx.bell();
      sfx.bell(0.4);
      if (al?.played) sfx.drum('up', 0.9);
    }
    sfx.buzz([20, 60, 20]);
  }, [sound, al?.played]);
  if (!al?.holderId) return null;
  const holder = pub.players[al.holderId];
  const correct = al.correct ?? [];
  return (
    <div className="almond almond--reveal">
      <div className="almond__holder">
        {holder && <Avatar p={holder} size={150} lit />}
        <div className="almond__badge">
          <Icon name="almond" size={54} />
        </div>
      </div>
      <h1>{holder?.name ?? 'Someone'} had the almond.</h1>
      <div className="almond__facts">
        {al.played ? (
          <p className="fact fact--gold">
            Played it in secret — points doubled: <Counter value={al.doubled ?? 0} prefix="+" />
          </p>
        ) : (
          <p className="fact">Kept it in their pocket all round.</p>
        )}
        {al.fooledMajority ? (
          <p className="fact fact--gold">
            Slipped past most of the family: <b className="num">+500</b>
          </p>
        ) : (
          <p className="fact">The family sniffed it out.</p>
        )}
        {correct.length > 0 && (
          <p className="fact">
            Spotted by {correct.map((id) => pub.players[id]?.name).filter(Boolean).join(', ')} · <b className="num">+200</b> each
          </p>
        )}
      </div>
    </div>
  );
}

function Listening({ who, line, sub, icon = 'mic' }: { who?: PublicPlayer; line: string; sub?: string; icon?: string }) {
  return (
    <div className="listening">
      <div className="listening__ring">
        {who && <Avatar p={who} size={150} />}
        <span className="listening__icon">
          <Icon name={icon} size={40} />
        </span>
      </div>
      <h1>
        {who?.name ?? 'Someone'} <span>{line}</span>
      </h1>
      {sub && <p className="ask__note">{sub}</p>}
    </div>
  );
}

function StoryShare({ pub, r }: { pub: PublicView; r: R }) {
  const sound = useSound();
  const story = r.story as { text?: string; audioUrl?: string } | null;
  const who = pub.players[r.subjectId];
  return (
    <div className="storyshare">
      <p className="kicker">The story behind the truth</p>
      <h2 className="storyshare__q">{r.question}</h2>
      <div className="storyshare__who">
        {who && <Avatar p={who} size={84} />}
        <div>
          <b>{who?.name}</b>
          <p>“{(r.answers as Answer[] | undefined)?.find((a) => a.truth)?.text}”</p>
        </div>
      </div>
      {story?.audioUrl && <Waveform src={story.audioUrl} big autoPlay={sound} bars={64} />}
      {story?.text && <blockquote className="storyshare__text">{story.text}</blockquote>}
    </div>
  );
}

function Riddle({ pub, r, now }: { pub: PublicView; r: R; now: number }) {
  const reveal = pub.phase.kind === 'riddle_reveal';
  const sound = useSound();
  useEffect(() => {
    if (reveal && sound) sfx.chime([0, 4, 7, 9]);
  }, [reveal, sound]);
  const choices: Record<string, number> = r.choices ?? {};
  const span = pub.phase.deadline ? pub.phase.deadline - pub.phase.startedAt : 20000;
  const frac = Math.max(0, 1 - (now - pub.phase.startedAt) / span);
  const pts = Math.round((200 + 800 * frac) / 10) * 10;
  return (
    <div className="riddle">
      <p className="kicker">{r.kind === 'widely' ? 'A riddle told the world over' : 'A riddle in the àlọ́ spirit · written for Moonlight'}</p>
      <h1 className="riddle__q">{r.q}</h1>
      <div className="riddle__opts">
        {(r.options as string[]).map((o, i) => {
          const pickers = Object.entries(choices).filter(([, c]) => c === i).map(([id]) => pub.players[id]).filter(Boolean);
          return (
            <div key={i} className={`opt ${reveal ? (i === r.correct ? 'opt--right' : 'opt--wrong') : ''}`}>
              <span className="card__letter">{LETTERS[i]}</span>
              <span>{o}</span>
              {reveal && (
                <span className="opt__who">
                  {pickers.map((p) => (
                    <Avatar key={p!.id} p={p!} size={30} />
                  ))}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {reveal ? (
        <p className="riddle__explain">{r.explain}</p>
      ) : (
        <div className="riddle__meter">
          <div style={{ width: `${frac * 100}%` }} />
          <span className="num">{pts} points for a right answer now</span>
        </div>
      )}
    </div>
  );
}

function HumPlay({ pub, r, people }: { pub: PublicView; r: R; people: PublicPlayer[] }) {
  const sound = useSound();
  const judging = pub.phase.kind === 'hum_judge';
  const who = pub.players[r.subjectId];
  const guesses = (r.guesses ?? {}) as Record<string, { song: string; year: string }>;
  return (
    <div className="hum">
      <p className="kicker">“{r.prompt}”</p>
      <h1>
        {judging ? (
          <>
            {who?.name} is judging your guesses…
          </>
        ) : (
          <>Listen. What’s the song — and the year?</>
        )}
      </h1>
      {r.audioUrl && <Waveform src={r.audioUrl} big autoPlay={sound && !judging} loop={!judging} bars={72} label={`${who?.name ?? ''} hums`} />}
      {judging ? (
        <div className="hum__guesses">
          {Object.entries(guesses).map(([id, g]) => (
            <div key={id} className="chip">
              <b>{pub.players[id]?.name}</b> {g.song}
              {g.year ? `, ${g.year}` : ''}
            </div>
          ))}
        </div>
      ) : (
        <Waiting pub={pub} people={people.filter((p) => p.id !== r.subjectId)} k="hum_guess" done={r.guessed ?? []} />
      )}
    </div>
  );
}

function HumReveal({ pub, r }: { pub: PublicView; r: R }) {
  const who = pub.players[r.subjectId];
  const guesses = (r.guesses ?? {}) as Record<string, { song: string; year: string }>;
  const judged = (r.judged ?? {}) as Record<string, string>;
  const cap = r.caption as { song: string; memory: string } | null;
  return (
    <div className="hum hum--reveal">
      <p className="kicker">{who?.name} was humming</p>
      <h1 className="hum__song">{cap?.song ?? 'A song only they remember'}</h1>
      {cap?.memory && <blockquote className="storyshare__text">“{cap.memory}”</blockquote>}
      <div className="hum__guesses">
        {Object.entries(guesses).map(([id, g]) => (
          <div key={id} className={`chip chip--${judged[id] ?? 'none'}`}>
            <b>{pub.players[id]?.name}</b> {g.song}
            {g.year ? `, ${g.year}` : ''}
            {judged[id] === 'right' && <em>right · +800</em>}
            {judged[id] === 'close' && <em>close · +400</em>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Dial({ value, guesses, pub, reveal }: { value: number | null; guesses: Record<string, number>; pub: PublicView; reveal: boolean }) {
  const needle = useRef<SVGGElement>(null);
  const sound = useSound();
  const angle = (v: number) => -120 + v * 24; // 0..10 across 240°
  useEffect(() => {
    if (!reveal || value == null) return;
    if (sound) {
      sfx.drum('up', 0);
      sfx.drum('down', 1.6);
    }
    loadGsap((g) => {
      g.fromTo(needle.current, { rotation: -120, svgOrigin: '200 200' }, { rotation: angle(value), svgOrigin: '200 200', duration: 2.2, ease: 'elastic.out(1, 0.45)' });
    });
  }, [reveal, value, sound]);
  const ticks = Array.from({ length: 11 }, (_, i) => i);
  return (
    <svg className="dial" viewBox="0 0 400 260">
      <path d="M 54 254 A 168 168 0 1 1 346 254" fill="none" stroke="rgba(243,235,211,.18)" strokeWidth="26" strokeLinecap="round" />
      <path d="M 54 254 A 168 168 0 1 1 346 254" fill="none" stroke="#E9A84A" strokeOpacity=".5" strokeWidth="2" strokeDasharray="2 8" />
      {ticks.map((i) => {
        const a = ((angle(i) - 90) * Math.PI) / 180;
        return (
          <g key={i}>
            <line x1={200 + Math.cos(a) * 140} y1={200 + Math.sin(a) * 140} x2={200 + Math.cos(a) * 154} y2={200 + Math.sin(a) * 154} stroke="#F3EBD3" strokeWidth="2.5" strokeLinecap="round" />
            <text x={200 + Math.cos(a) * 118} y={200 + Math.sin(a) * 118 + 8} textAnchor="middle" className="dial__n">
              {i}
            </text>
          </g>
        );
      })}
      {reveal &&
        Object.entries(guesses).map(([id, v], j) => {
          const a = ((angle(v) - 90) * Math.PI) / 180;
          const p = pub.players[id];
          const rr = 186 + (j % 2) * 16;
          return p ? <circle key={id} cx={200 + Math.cos(a) * rr} cy={200 + Math.sin(a) * rr} r="9" fill={`var(--h${p.hue % 12})`} stroke="#0E1638" strokeWidth="2.5" /> : null;
        })}
      <g ref={needle} style={reveal ? undefined : { transform: 'rotate(-120deg)', transformOrigin: '200px 200px' }}>
        <path d="M200 200 L196 84 Q200 70 204 84 Z" fill="#F3EBD3" />
      </g>
      <circle cx="200" cy="200" r="14" fill="#E9A84A" />
    </svg>
  );
}

function ThenNow({ pub, r, people }: { pub: PublicView; r: R; people: PublicPlayer[] }) {
  const reveal = pub.phase.kind === 'tvn_reveal';
  const elder = pub.players[r.elderId];
  const young = pub.players[r.youngId];
  const rated = pub.players[r.ratedId];
  const guesses = (r.guesses ?? {}) as Record<string, number>;
  return (
    <div className="tvn">
      <div className="tvn__pair">
        {elder && <Avatar p={elder} size={86} showPlace />}
        <span className="tvn__vs">then · now</span>
        {young && <Avatar p={young} size={86} showPlace />}
      </div>
      <h1 className="tvn__q">{r.question}</h1>
      <div className="tvn__dial">
        <Dial value={reveal ? r.secret : null} guesses={guesses} pub={pub} reveal={reveal} />
        {reveal && <p className="tvn__answer num">{r.secret}<small>/10</small></p>}
      </div>
      {reveal ? (
        <div className="hum__guesses">
          {Object.entries(guesses).map(([id, v]) => (
            <div key={id} className={`chip ${Math.abs(v - r.secret) <= 2 ? 'chip--right' : ''}`}>
              <i className="dot" style={{ background: `var(--h${(pub.players[id]?.hue ?? 0) % 12})` }} />
              <b>{pub.players[id]?.name}</b> {v}
            </div>
          ))}
        </div>
      ) : (
        <p className="waiting">
          <Icon name="moon" size={22} /> {rated?.name} sets the secret score. Everyone else, guess on your phone.
          <Waiting pub={pub} people={people} k="tvn_answer" done={r.answered ?? []} />
        </p>
      )}
    </div>
  );
}

function Scores({ pub, people, r }: { pub: PublicView; people: PublicPlayer[]; r: R }) {
  const ranked = [...people].sort((a, b) => b.score - a.score);
  const gains: Record<string, number> = r.gains ?? {};
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    loadGsap((g) => g.from(ref.current!.children, { x: -60, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out' }));
  }, []);
  const top = ranked[0]?.score || 1;
  return (
    <div className="scores">
      {r.skipped ? <p className="scores__skip">The Moon didn’t hear that one — on to the next.</p> : <h1>The table so far</h1>}
      <ol ref={ref} className="scores__list">
        {ranked.map((p, i) => (
          <li key={p.id}>
            <span className="scores__pos num">{i + 1}</span>
            <Avatar p={p} size={52} />
            <b>{p.name}</b>
            <span className="scores__bar">
              <i style={{ width: `${Math.max(4, (p.score / top) * 100)}%`, background: `var(--h${p.hue % 12})` }} />
            </span>
            <Counter value={p.score} className="scores__n" />
            {gains[p.id] ? <em className="gain num">+{gains[p.id].toLocaleString('en-US')}</em> : <em />}
          </li>
        ))}
      </ol>
    </div>
  );
}

// ------------------------------------------------------------------ pakkeleg

function Pakke({ pub, r, people }: { pub: PublicView; r: R; people: PublicPlayer[] }) {
  const sound = useSound();
  const steal = pub.phase.kind === 'pakke_steal';
  const parcels: Parcel[] = r.parcels ?? [];
  const rolls: RollEvent[] = r.rolls ?? [];
  const pile = parcels.filter((p) => !p.holderId);
  const recent = rolls.slice(-6).reverse();
  const last = rolls[rolls.length - 1];
  useOnChange(last?.id, () => {
    if (!last) return;
    if (sound) {
      sfx.dice(Math.min(4, last.dice.length));
      if (last.result === 'pile') sfx.chime([4, 7], 0.08);
      if (last.result === 'steal') sfx.drum('up', 0.12);
    }
  });
  const P = (id?: string) => (id ? pub.players[id] : undefined);
  return (
    <div className={`pakke ${steal ? 'pakke--steal' : ''}`}>
      <div className="pakke__title">
        <h1>{steal ? 'Steal!' : 'The pile'}</h1>
        <p>{steal ? 'A six steals from whoever holds the most. The timer is hidden — the gong could come any second.' : 'Roll a six on your phone to take a parcel.'}</p>
      </div>
      {steal ? (
        <div className="pakke__holders" aria-label="Who holds the parcels">
          {people
            .map((p) => ({ p, n: parcels.filter((x) => x.holderId === p.id).length }))
            .sort((a, b) => b.n - a.n)
            .map(({ p, n }) => (
              <div key={p.id} className={`holder ${n ? '' : 'holder--empty'} ${last?.result === 'steal' && (last.playerId === p.id || last.fromId === p.id) ? 'holder--hit' : ''}`}>
                <Avatar p={p} size={44} />
                <b>{p.name}</b>
                <span className="holder__parcels">
                  {Array.from({ length: n }, (_, i) => (
                    <Icon key={i} name="parcel" size={30} />
                  ))}
                </span>
              </div>
            ))}
        </div>
      ) : (
      <div className="pakke__pile" aria-label={`${pile.length} parcels left`}>
        {parcels.map((p, i) => (
          <div key={p.id} className={`parcel ${p.holderId ? 'parcel--taken' : ''}`} style={{ '--i': i, '--n': parcels.length } as CSSProperties}>
            <Icon name="parcel" size={58} />
          </div>
        ))}
        <span className="pakke__count num">{`${pile.length} left`}</span>
      </div>
      )}
      <div className="pakke__feed">
        {recent.map((e) => (
          <div key={e.id} className={`roll roll--${e.result}`}>
            <b>{P(e.playerId)?.name}</b>
            <span className="roll__dice">
              {e.dice.map((d, i) => (
                <Die key={i} value={d} size={40} tumble={e.id === last?.id} style={{ animationDelay: `${i * 40}ms` }} />
              ))}
            </span>
            <span className="roll__what">
              {e.result === 'pile' && 'takes a parcel!'}
              {e.result === 'steal' && `steals from ${P(e.fromId)?.name ?? 'someone'}!`}
              {e.result === 'empty' && 'a six — but nothing to steal'}
            </span>
          </div>
        ))}
      </div>
      <div className="pakke__dice">
        {people.map((p) => (
          <span key={p.id} className="chip chip--small">
            <b>{p.name}</b> {(r.dice as Record<string, number>)?.[p.id] ?? 2} dice
          </span>
        ))}
      </div>
    </div>
  );
}

function Unwrap({ pub, r, now }: { pub: PublicView; r: R; now: number }) {
  const parcels: Parcel[] = (r.parcels ?? []).filter((p: Parcel) => p.holderId);
  const t = now - pub.phase.startedAt;
  const per = (r.step as number) || 2400;
  const open = Math.min(parcels.length, Math.floor((t - 2000) / per) + 1);
  const sound = useSound();
  useOnChange(open, (v) => sound && v > 0 && sfx.kalimba(v * 2, 0, 0.3));
  return (
    <div className="unwrap">
      <h1>The gong! Unwrap your parcels.</h1>
      <p className="ask__note">Each parcel is worth <b className="num">1,500</b>.</p>
      <div className="unwrap__grid">
        {parcels.map((p, i) => (
          <div key={p.id} className={`gift ${i < open ? 'gift--open' : ''}`}>
            <div className="gift__wrap">
              <Icon name="parcel" size={64} />
            </div>
            <div className="gift__in">
              <small>{pub.players[p.holderId!]?.name ?? 'Someone'} unwraps</small>
              <b>{p.title}</b>
              <p>{p.body}</p>
              {p.by && <em>— {p.by}</em>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Crown({ pub, r }: { pub: PublicView; r: R }) {
  const keeper = pub.players[r.keeper];
  const ranking: string[] = r.ranking ?? [];
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    loadGsap((g) => {
      const tl = g.timeline();
      tl.from('.crown__crown', { y: -200, opacity: 0, duration: 1.2, ease: 'bounce.out' }, 0.4)
        .from('.crown__who', { scale: 0.6, opacity: 0, duration: 1, ease: 'back.out(1.6)' }, 0.2)
        .from('.crown__rest li', { y: 30, opacity: 0, stagger: 0.1, duration: 0.6 }, 1.4);
    });
  }, []);
  return (
    <div className="crown" ref={ref}>
      <p className="kicker">Keeper of the Moon</p>
      <div className="crown__who">
        <span className="crown__crown">
          <Icon name="crown" size={96} />
        </span>
        {keeper && <Avatar p={keeper} size={190} lit />}
      </div>
      <h1>{keeper?.name}</h1>
      <p className="crown__score num">
        <Counter value={keeper?.score ?? 0} /> points
      </p>
      <ol className="crown__rest">
        {ranking.slice(1, 6).map((id, i) => (
          <li key={id}>
            <span className="num">{i + 2}</span> {pub.players[id]?.name} <b className="num">{pub.players[id]?.score.toLocaleString('en-US')}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}

function BookReady({ pub }: { pub: PublicView }) {
  const [qr, setQr] = useState('');
  const url = pub.bookId ? `${location.origin}/book/${pub.bookId}` : '';
  useEffect(() => {
    if (!url) return;
    import('qrcode').then((Q) => Q.toString(url, { type: 'svg', margin: 0, color: { dark: '#0E1638', light: '#F3EBD300' } }).then(setQr));
  }, [url]);
  return (
    <div className="bookready">
      <div>
        <p className="kicker">Every story, kept</p>
        <h1>The Book of {pub.family} is ready.</h1>
        <p className="ask__note">Scan to open it on your phone, or find it on every phone now. Send it to the family who couldn’t be here.</p>
        {url && (
          <a className="btn btn--big" href={`/book/${pub.bookId}`}>
            <Icon name="book" /> Open the Book
          </a>
        )}
      </div>
      {qr && <div className="qr qr--big" dangerouslySetInnerHTML={{ __html: qr }} />}
    </div>
  );
}

export function useServerClock() {
  return serverNow;
}
