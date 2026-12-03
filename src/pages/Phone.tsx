import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Gen, PrivateView, PublicPlayer, PublicView } from '../../shared/types';
import { GEN_LABEL } from '../../shared/types';
import { serverNow, useNow, useRoom, type Conn } from '../lib/net';
import * as sfx from '../lib/sound';
import { preloadGsap } from '../lib/motion';
import { Avatar, Icon, Moon, Motif, flag } from '../ui/art';
import { Counter, Die, Timer } from '../ui/bits';
import { Stage, StageFrame } from '../game/Stage';
import { Cloud, Gone, MuteButton } from '../game/common';
import { ROUND_NAME, WAITING } from '../game/copy';
import { Recorder, askMic, canRecord, upload, type Take } from '../game/recorder';
import '../styles/game.css';

type R = Record<string, any>;

function useWide() {
  const q = '(min-width: 900px) and (min-height: 560px)';
  const [wide, setWide] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const f = () => setWide(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return wide;
}

export default function Phone({ code }: { code: string }) {
  const { conn, pub, me, status } = useRoom(code, 'player');
  const wide = useWide();
  useEffect(() => {
    preloadGsap();
    document.title = `Moonlight · ${code}`;
  }, [code]);

  if (status === 'gone') return <Gone code={code} />;
  if (status === 'kicked') return <Gone code={code} kicked />;
  if (!pub)
    return (
      <div className="sky page-loader">
        <Moon phase={0.3} size={110} />
      </div>
    );

  const demo = pub.demo;
  const showStage = !!me && pub.phase.kind !== 'lobby' && (demo || me.remote);
  const split = showStage && demo && wide;

  const panel = me ? <Controller pub={pub} me={me} conn={conn} /> : <Join pub={pub} conn={conn} />;

  if (split) {
    return (
      <div className="split sky">
        <div className="split__stage">
          <StageFrame>
            <Stage pub={pub} sound />
          </StageFrame>
        </div>
        <aside className="split__phone">
          <div className="device">
            <div className="device__notch" />
            {panel}
          </div>
          <p className="split__note">
            <Icon name="lantern" size={18} /> You are the sixth guest. The family plays their part on the server.
          </p>
        </aside>
        {status === 'cloud' && <Cloud />}
      </div>
    );
  }

  return (
    <div className={`phone sky ${showStage ? 'phone--mirror' : ''}`}>
      {showStage && (
        <div className="mirror">
          <StageFrame>
            <Stage pub={pub} sound={demo} mirror />
          </StageFrame>
        </div>
      )}
      {panel}
      {status === 'cloud' && <Cloud />}
    </div>
  );
}

// ------------------------------------------------------------------ joining

const GEN_ICON: Record<Gen, string> = { elder: 'leaf', parent: 'heart', grownup: 'star', young: 'spark' };

function Join({ pub, conn }: { pub: PublicView; conn: Conn }) {
  const [name, setName] = useState(localStorage.getItem('ml_name') ?? '');
  const [gen, setGen] = useState<Gen | null>((localStorage.getItem('ml_gen') as Gen) || null);
  const [remote, setRemote] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const geo = useRef<{ country?: string; city?: string; countryName?: string }>({});

  useEffect(() => {
    fetch('/api/geo')
      .then((r) => r.json())
      .then((g) => {
        geo.current = g;
        const theirs = Object.values(pub.players).filter((p) => !p.bot).map((p) => p.country).filter(Boolean);
        if (g.country && theirs.length && !theirs.includes(g.country)) setRemote(true);
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const started = pub.phase.kind !== 'lobby';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !gen) return setErr(!name.trim() ? 'What shall the family call you?' : 'Choose your generation.');
    sfx.unlock();
    setBusy(true);
    const r = await conn.join(name.trim(), gen, remote, geo.current);
    setBusy(false);
    if (!r.ok) {
      setErr(
        r.error === 'name_rude' ? 'Let’s pick a family-friendly name.' : r.error === 'full' ? 'This table is full — twelve is the most.' : r.error === 'demo_full' ? 'This demo already has its guest. Start your own from the home page.' : r.error === 'ended' ? 'This night has ended.' : 'Something went wrong — try again.',
      );
      return;
    }
    localStorage.setItem('ml_name', name.trim());
    localStorage.setItem('ml_gen', gen);
    sfx.buzz(25);
  };

  return (
    <form className="panel join" onSubmit={submit}>
      <div className="join__head">
        <Moon phase={0.2} size={64} />
        <div>
          <p className="kicker">{pub.demo ? 'Demo Night · you are the sixth guest' : `Room ${pub.code}`}</p>
          <h1>{pub.demo ? 'Join the Adébáyọ̀s' : `Join ${pub.family}`}</h1>
        </div>
      </div>
      {started && !pub.demo && <p className="join__late">The night has begun — you’ll join from the next round.</p>}
      <label className="field">
        <span>Your name at this table</span>
        <input className="input" maxLength={24} autoComplete="nickname" placeholder="Grandma Ronke" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <fieldset className="gens">
        <legend>Your generation</legend>
        {(['elder', 'parent', 'grownup', 'young'] as Gen[]).map((g) => (
          <button type="button" key={g} className={`gen ${gen === g ? 'gen--on' : ''}`} onClick={() => setGen(g)} aria-pressed={gen === g}>
            <Icon name={GEN_ICON[g]} size={26} />
            {GEN_LABEL[g]}
          </button>
        ))}
      </fieldset>
      {!pub.demo && (
        <div className="where" role="radiogroup" aria-label="Where are you?">
          <button type="button" role="radio" aria-checked={!remote} className={`where__opt ${!remote ? 'where__opt--on' : ''}`} onClick={() => setRemote(false)}>
            <Icon name="people" size={22} /> At the table
          </button>
          <button type="button" role="radio" aria-checked={remote} className={`where__opt ${remote ? 'where__opt--on' : ''}`} onClick={() => setRemote(true)}>
            <Icon name="lantern" size={22} /> Far away
          </button>
        </div>
      )}
      {remote && <p className="join__note">You’ll see a live view of the TV on your phone.</p>}
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
      <button className="btn btn--big btn--wide" disabled={busy}>
        {busy ? 'Finding your seat…' : 'Take my seat'}
      </button>
    </form>
  );
}

// ------------------------------------------------------------------ the controller

function Controller({ pub, me, conn }: { pub: PublicView; me: PrivateView; conn: Conn }) {
  const k = pub.phase.kind;
  const self = pub.players[me.id];
  const r = (me.r ?? {}) as R;
  const [nudge, setNudge] = useState('');
  useEffect(() => setNudge(''), [pub.phase.seq]);

  const act = async (a: Parameters<Conn['act']>[0]) => {
    const res = await conn.act(a);
    if (res.nudge) {
      setNudge(res.nudge);
      sfx.buzz([30, 40, 30]);
    } else if (res.ok) sfx.buzz(18);
    return res;
  };

  // haptics on phase changes
  const prev = useRef(pub.phase.seq);
  useEffect(() => {
    if (prev.current !== pub.phase.seq) {
      prev.current = pub.phase.seq;
      if (['ttt_write', 'ttt_vote', 'riddle', 'tvn_answer', 'almond_guess', 'pakke_pile'].includes(k)) sfx.buzz(35);
      if (k === 'pakke_unwrap') sfx.buzz([80, 60, 160]);
    }
  }, [pub.phase.seq, k]);

  return (
    <section className="panel ctl" data-task={me.task}>
      <header className="ctl__top">
        {self && <Avatar p={self} size={40} />}
        <div className="ctl__who">
          <b>{me.name}</b>
          <small>
            <Counter value={self?.score ?? 0} /> pts{pub.roundKind && k !== 'book' && k !== 'crown' ? ` · ${ROUND_NAME[pub.roundKind]}` : ''}
          </small>
        </div>
        {pub.paused ? <span className="ctl__paused">Paused</span> : k !== 'pakke_steal' && <Timer deadline={pub.phase.deadline} startedAt={pub.phase.startedAt} size={48} quiet />}
        <MuteButton />
      </header>
      {r.almond && <AlmondChip played={!!r.played} canPlay={['ttt_write', 'ttt_vote', 'tvn_answer'].includes(k)} onPlay={() => act({ type: 'almond' })} />}
      <div className="ctl__body" key={pub.phase.seq + me.task}>
        <Task pub={pub} me={me} act={act} conn={conn} />
      </div>
      {nudge && (
        <p className="nudge" role="alert">
          {nudge}
        </p>
      )}
    </section>
  );
}

function AlmondChip({ played, canPlay, onPlay }: { played: boolean; canPlay: boolean; onPlay: () => void }) {
  useEffect(() => {
    sfx.buzz([20, 80, 20]);
  }, []);
  return (
    <div className={`almondchip ${played ? 'almondchip--played' : ''}`}>
      <span className="almondchip__nut">
        <Icon name="almond" size={30} />
      </span>
      <div>
        <b>{played ? 'Almond played. Keep a straight face.' : 'You have the almond.'}</b>
        <small>{played ? 'Your points this round will be doubled.' : 'Only you can see this. Play it to double your points — silently.'}</small>
      </div>
      {!played && canPlay && (
        <button className="btn btn--small" onClick={onPlay}>
          Play it
        </button>
      )}
    </div>
  );
}

type Act = (a: any) => Promise<{ ok: boolean; nudge?: string; retryAt?: number }>;

function Task({ pub, me, act, conn }: { pub: PublicView; me: PrivateView; act: Act; conn: Conn }) {
  const r = (me.r ?? {}) as R;
  const pr = (pub.r ?? {}) as R;
  const P = (id: string) => pub.players[id];
  switch (me.task) {
    case 'lobby':
      return <LobbyWait pub={pub} me={me} act={act} />;
    case 'alo':
      return <Alo act={act} />;
    case 'truth':
      return <Write title="Tell us the truth" hint="Only the Moon sees this. Keep it short and real." q={pr.question} onSend={(text) => act({ type: 'answer', text })} cta="Send the truth" />;
    case 'lie':
      return <Write title="Write a convincing lie" hint={`Make the family believe it about ${P(pr.subjectId)?.name ?? 'them'}.`} q={pr.question} note={r.note} onSend={(text) => act({ type: 'answer', text })} cta="Send my lie" />;
    case 'vote':
      return <VoteTask q={pr.question} options={r.options ?? []} onVote={(id) => act({ type: 'vote', answerId: id })} />;
    case 'guessAlmond':
      return <Pick title="Who had the almond?" ids={r.candidates ?? []} pub={pub} onPick={(id) => act({ type: 'guessAlmond', playerId: id })} />;
    case 'story':
      return <StoryTask code={pub.code} q={pr.question} act={act} />;
    case 'riddle':
      return <RiddleTask q={pr.q} options={pr.options ?? []} onPick={(i) => act({ type: 'riddle', choice: i })} />;
    case 'hum':
      return <HumTask code={pub.code} prompt={r.prompt} act={act} />;
    case 'humCaption':
      return <HumCaption act={act} />;
    case 'humGuess':
      return <TwoFields title="What song is it?" a="Song" b="Year (a guess is fine)" bMode="numeric" cta="Send my guess" onSend={(song, year) => act({ type: 'humGuess', song, year })} />;
    case 'humJudge':
      return <Judge guesses={r.guesses ?? {}} pub={pub} onSend={(marks) => act({ type: 'humJudge', marks })} />;
    case 'tvnSecret':
      return <Slider title="Your secret score" q={pr.question} cta="Lock it in" onSend={(v) => act({ type: 'tvn', value: v })} />;
    case 'tvnGuess':
      return <Slider title={`Guess ${P(pr.ratedId)?.name ?? 'their'}’s score`} q={pr.question} cta="Send my guess" onSend={(v) => act({ type: 'tvn', value: v })} />;
    case 'roll':
      return <Roll pub={pub} me={me} act={act} />;
    case 'book':
      return <BookTask pub={pub} />;
    case 'wait':
    case 'watch':
    default:
      return <Watch pub={pub} me={me} conn={conn} />;
  }
}

function LobbyWait({ pub, me, act }: { pub: PublicView; me: PrivateView; act: Act }) {
  const [mic, setMic] = useState<'idle' | 'yes' | 'no'>(localStorage.getItem('ml_mic') === '1' ? 'yes' : 'idle');
  useEffect(() => {
    if (mic === 'yes') void act({ type: 'mic', granted: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const others = pub.order.filter((id) => id !== me.id).map((id) => pub.players[id]);
  return (
    <div className="task task--center">
      <Moon phase={0.14} size={120} />
      <h2>You’re at the table.</h2>
      <p className="task__hint">Watch the moon on the TV. The host will begin when everyone has a seat.</p>
      {canRecord() && mic !== 'yes' && (
        <button
          className="btn btn--ghost btn--wide"
          onClick={async () => {
            const ok = await askMic();
            setMic(ok ? 'yes' : 'no');
            localStorage.setItem('ml_mic', ok ? '1' : '0');
            void act({ type: 'mic', granted: ok });
          }}
        >
          <Icon name="mic" /> Let the Moon hear your voice
        </button>
      )}
      {mic === 'yes' && (
        <p className="task__ok">
          <Icon name="check" size={20} /> Microphone ready for stories and hums.
        </p>
      )}
      {mic === 'no' && <p className="task__hint">No microphone — you can still type your stories.</p>}
      {others.length > 0 && (
        <div className="task__faces">
          {others.map((p) => (
            <Avatar key={p.id} p={p} size={36} />
          ))}
        </div>
      )}
    </div>
  );
}

function Alo({ act }: { act: Act }) {
  return (
    <div className="task task--center alo">
      <p className="kicker">The screen calls</p>
      <h2 className="alo__call">“Àlọ́ o!”</h2>
      <button
        className="alo__btn"
        onClick={() => {
          sfx.unlock();
          sfx.buzz([40, 50, 60]);
          void act({ type: 'alo' });
        }}
      >
        Ààlọ̀!
      </button>
      <p className="task__hint">Answer the call to begin the night.</p>
    </div>
  );
}

function Write({ title, hint, q, note, onSend, cta }: { title: string; hint: string; q: string; note?: string; onSend: (t: string) => Promise<{ ok: boolean }>; cta: string }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="task"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        await onSend(text.trim());
        setBusy(false);
      }}
    >
      <p className="task__q">{q}</p>
      <h2>{title}</h2>
      {note && <p className="nudge nudge--inline">{note}</p>}
      <textarea className="input" maxLength={80} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type here…" enterKeyHint="send" />
      <p className="task__hint">
        {hint} <span className="num">{80 - text.length}</span>
      </p>
      <button className="btn btn--big btn--wide" disabled={!text.trim() || busy}>
        <Icon name="pen" /> {cta}
      </button>
    </form>
  );
}

function VoteTask({ q, options, onVote }: { q: string; options: { id: string; text: string }[]; onVote: (id: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="task">
      <p className="task__q">{q}</p>
      <h2>Which one is true?</h2>
      <div className="choices">
        {options.map((o) => (
          <button key={o.id} className={`choice ${picked === o.id ? 'choice--on' : ''}`} onClick={() => (setPicked(o.id), onVote(o.id))}>
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

function Pick({ title, ids, pub, onPick }: { title: string; ids: string[]; pub: PublicView; onPick: (id: string) => void }) {
  return (
    <div className="task">
      <h2>{title}</h2>
      <p className="task__hint">One quick tap.</p>
      <div className="faces">
        {ids.map((id) => {
          const p = pub.players[id];
          return p ? (
            <button key={id} className="face" onClick={() => onPick(id)}>
              <Avatar p={p} size={64} />
              <b>{p.name}</b>
            </button>
          ) : null;
        })}
      </div>
    </div>
  );
}

function RiddleTask({ q, options, onPick }: { q: string; options: string[]; onPick: (i: number) => void }) {
  return (
    <div className="task">
      <p className="task__q">{q}</p>
      <div className="choices choices--grid">
        {options.map((o, i) => (
          <button key={i} className="choice" onClick={() => onPick(i)}>
            <span className="choice__l">{'ABCD'[i]}</span>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function RecordBox({ max, onTake, label }: { max: number; onTake: (t: Take) => void; label: string }) {
  const rec = useRef<Recorder | null>(null);
  const [state, setState] = useState<'idle' | 'rec' | 'err'>('idle');
  const [t, setT] = useState(0);
  const [lvl, setLvl] = useState(0);
  useEffect(() => () => rec.current?.cancel(), []);
  useEffect(() => {
    if (state !== 'rec') return;
    let raf = 0;
    const tick = () => {
      setT(rec.current?.elapsed() ?? 0);
      setLvl(rec.current?.meter() ?? 0);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state]);
  const start = async () => {
    try {
      const r = new Recorder();
      rec.current = r;
      await r.start(max, (take) => {
        setState('idle');
        if (take) onTake(take);
      });
      sfx.buzz(30);
      setState('rec');
    } catch {
      setState('err');
    }
  };
  const stop = async () => {
    const take = await rec.current?.stop();
    setState('idle');
    if (take) onTake(take);
  };
  if (state === 'err') return <p className="nudge nudge--inline">The microphone isn’t available — type it instead.</p>;
  return (
    <div className={`recbox ${state === 'rec' ? 'recbox--on' : ''}`}>
      <button className="recbox__btn" onClick={state === 'rec' ? stop : start} aria-label={state === 'rec' ? 'Stop recording' : label} style={{ '--lvl': lvl } as CSSProperties}>
        <Icon name={state === 'rec' ? 'stop' : 'mic'} size={40} />
      </button>
      <p className="num">{state === 'rec' ? `${Math.floor(t)}s of ${max}s — tap to finish` : label}</p>
      {state === 'rec' && (
        <div className="recbox__bar">
          <i style={{ width: `${(t / max) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

function StoryTask({ code, q, act }: { code: string; q: string; act: Act }) {
  const [take, setTake] = useState<Take | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async () => {
    setBusy(true);
    setErr('');
    let audioUrl: string | undefined;
    let duration: number | undefined;
    if (take) {
      const up = await upload(code, take);
      if (!up) {
        setErr('That voice note didn’t make it — try again or type it.');
        setBusy(false);
        return;
      }
      audioUrl = up.url;
      duration = up.duration;
    }
    await act({ type: 'story', text: text.trim() || undefined, audioUrl, duration });
    setBusy(false);
  };
  return (
    <div className="task">
      <p className="task__q">{q}</p>
      <h2>Tell us the story</h2>
      <p className="task__hint">Record up to 30 seconds, or type a few lines. It goes into the family’s Book.</p>
      {canRecord() && !take && <RecordBox max={30} onTake={setTake} label="Record a voice note" />}
      {take && (
        <div className="take">
          <audio src={take.url} controls preload="auto" />
          <button className="btn btn--ghost btn--small" onClick={() => setTake(null)}>
            Record again
          </button>
        </div>
      )}
      <textarea className="input" rows={3} maxLength={400} placeholder="…or write it here" value={text} onChange={(e) => setText(e.target.value)} />
      {err && <p className="nudge nudge--inline">{err}</p>}
      <button className="btn btn--big btn--wide" disabled={busy || (!take && !text.trim())} onClick={send}>
        <Icon name="book" /> {busy ? 'Keeping it…' : 'Share the story'}
      </button>
      <button className="btn btn--ghost btn--wide" onClick={() => act({ type: 'skipStory' })}>
        Not tonight
      </button>
    </div>
  );
}

function HumTask({ code, prompt, act }: { code: string; prompt: string; act: Act }) {
  const [take, setTake] = useState<Take | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async () => {
    if (!take) return;
    setBusy(true);
    const up = await upload(code, take);
    if (!up) {
      setErr('That hum didn’t make it — try once more.');
      setBusy(false);
      return;
    }
    await act({ type: 'hum', audioUrl: up.url, duration: up.duration });
    setBusy(false);
  };
  return (
    <div className="task">
      <p className="kicker">Your turn to hum</p>
      <h2>{prompt}</h2>
      <p className="task__hint">Up to 20 seconds. No words — just the tune. The family will guess.</p>
      {!take ? (
        <RecordBox max={20} onTake={setTake} label="Tap and hum" />
      ) : (
        <div className="take">
          <audio src={take.url} controls preload="auto" />
          <button className="btn btn--ghost btn--small" onClick={() => setTake(null)}>
            Hum again
          </button>
        </div>
      )}
      {err && <p className="nudge nudge--inline">{err}</p>}
      <button className="btn btn--big btn--wide" disabled={!take || busy} onClick={send}>
        <Icon name="ear" /> {busy ? 'Sending…' : 'Play it to the family'}
      </button>
    </div>
  );
}

function HumCaption({ act }: { act: Act }) {
  return (
    <TwoFields
      title="While they guess: what was it?"
      a="The song’s title"
      b="A line about your memory of it"
      long
      cta="Save for the Book"
      onSend={(song, memory) => act({ type: 'humCaption', song, memory })}
    />
  );
}

function TwoFields({ title, a, b, cta, onSend, long = false, bMode }: { title: string; a: string; b: string; cta: string; onSend: (a: string, b: string) => Promise<any>; long?: boolean; bMode?: 'numeric' }) {
  const [x, setX] = useState('');
  const [y, setY] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="task"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!x.trim()) return;
        setBusy(true);
        await onSend(x.trim(), y.trim());
        setBusy(false);
      }}
    >
      <h2>{title}</h2>
      <label className="field">
        <span>{a}</span>
        <input className="input" maxLength={60} value={x} onChange={(e) => setX(e.target.value)} />
      </label>
      <label className="field">
        <span>{b}</span>
        {long ? <textarea className="input" rows={3} maxLength={200} value={y} onChange={(e) => setY(e.target.value)} /> : <input className="input" inputMode={bMode} maxLength={12} value={y} onChange={(e) => setY(e.target.value)} />}
      </label>
      <button className="btn btn--big btn--wide" disabled={!x.trim() || busy}>
        {cta}
      </button>
    </form>
  );
}

function Judge({ guesses, pub, onSend }: { guesses: Record<string, { song: string; year: string }>; pub: PublicView; onSend: (m: Record<string, string>) => void }) {
  const [marks, setMarks] = useState<Record<string, 'right' | 'close' | 'none'>>({});
  const set = (id: string, m: 'right' | 'close' | 'none') => setMarks((x) => ({ ...x, [id]: m }));
  return (
    <div className="task">
      <h2>Who got it?</h2>
      <p className="task__hint">Right is +800, close is +400 — and you earn +200 for every right guess.</p>
      <div className="judge">
        {Object.entries(guesses).map(([id, g]) => (
          <div key={id} className="judge__row">
            <div>
              <b>{pub.players[id]?.name}</b>
              <p>
                {g.song}
                {g.year ? `, ${g.year}` : ''}
              </p>
            </div>
            <div className="judge__btns">
              {(['right', 'close', 'none'] as const).map((m) => (
                <button key={m} className={`pill ${(marks[id] ?? 'none') === m ? 'pill--on' : ''} pill--${m}`} onClick={() => set(id, m)}>
                  {m === 'none' ? 'no' : m}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button className="btn btn--big btn--wide" onClick={() => onSend(marks)}>
        <Icon name="check" /> That’s my verdict
      </button>
    </div>
  );
}

function Slider({ title, q, cta, onSend }: { title: string; q: string; cta: string; onSend: (v: number) => void }) {
  const [v, setV] = useState(5);
  return (
    <div className="task">
      <p className="task__q">{q}</p>
      <h2>{title}</h2>
      <div className="slider">
        <output className="slider__v num">{v}</output>
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={v}
          onChange={(e) => {
            setV(Number(e.target.value));
            sfx.buzz(6);
          }}
          style={{ '--p': `${v * 10}%` } as CSSProperties}
          aria-label="Score out of ten"
        />
        <div className="slider__ends">
          <span>0</span>
          <span>10</span>
        </div>
      </div>
      <button className="btn btn--big btn--wide" onClick={() => onSend(v)}>
        {cta}
      </button>
    </div>
  );
}

function Roll({ pub, me, act }: { pub: PublicView; me: PrivateView; act: Act }) {
  const r = (me.r ?? {}) as R;
  const pr = (pub.r ?? {}) as R;
  const now = useNow(100);
  const mine = ((pr.rolls ?? []) as any[]).filter((e) => e.playerId === me.id);
  const last = mine[mine.length - 1];
  const [rolling, setRolling] = useState(false);
  const wait = Math.max(0, (r.nextRollAt ?? 0) - now);
  const steal = pub.phase.kind === 'pakke_steal';
  const roll = async () => {
    if (wait > 0 || rolling) return;
    setRolling(true);
    sfx.buzz([15, 30, 15, 30, 15]);
    await act({ type: 'roll' });
    setTimeout(() => setRolling(false), 350);
  };
  useEffect(() => {
    if (last?.result === 'pile' || last?.result === 'steal') sfx.buzz([60, 40, 120]);
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dice: number[] = last?.dice ?? Array.from({ length: r.dice ?? 2 }, () => 6);
  return (
    <div className="task task--center roll-task">
      <p className="kicker">{steal ? 'Steal phase · the timer is hidden' : `${pr.parcels?.filter((p: any) => !p.holderId).length ?? 0} parcels in the pile`}</p>
      <div className={`roll-task__dice ${rolling ? 'roll-task__dice--go' : ''}`}>
        {dice.map((d, i) => (
          <Die key={`${last?.id ?? 'x'}-${i}`} value={d} size={dice.length > 4 ? 52 : 64} tumble={!!last} style={{ animationDelay: `${i * 50}ms`, opacity: last ? 1 : 0.35 }} />
        ))}
      </div>
      <p className="roll-task__result">
        {!last ? `You throw ${r.dice} dice. Sixes win.` : last.result === 'pile' ? 'A six! You took a parcel.' : last.result === 'steal' ? `A six! You stole from ${pub.players[last.fromId]?.name ?? 'someone'}.` : last.result === 'empty' ? 'A six — but nobody else has a parcel.' : 'No six. Again!'}
      </p>
      <button className="btn btn--big btn--wide roll-task__btn" onClick={roll} disabled={wait > 0}>
        <Icon name="dice" /> {wait > 0 ? 'Shaking…' : 'Roll'}
      </button>
      <p className="task__hint">
        <Icon name="parcel" size={18} /> You hold <b className="num">{r.parcels ?? 0}</b> {r.parcels === 1 ? 'parcel' : 'parcels'}
      </p>
    </div>
  );
}

function BookTask({ pub }: { pub: PublicView }) {
  return (
    <div className="task task--center">
      <Moon phase={1} size={140} mood="bright" />
      <h2>The Book of {pub.family} is ready.</h2>
      <p className="task__hint">Every story from tonight, kept. Send it to everyone who couldn’t be here.</p>
      {pub.bookId && (
        <a className="btn btn--big btn--wide" href={`/book/${pub.bookId}`}>
          <Icon name="book" /> Open the Book
        </a>
      )}
      <a className="btn btn--ghost btn--wide" href="/">
        Light another moon
      </a>
    </div>
  );
}

/** Waiting is never just waiting. */
function Watch({ pub, me }: { pub: PublicView; me: PrivateView; conn: Conn }) {
  const k = pub.phase.kind;
  const r = (pub.r ?? {}) as R;
  const self = pub.players[me.id];
  const gains: Record<string, number> = r.gains ?? {};
  const mine = gains[me.id];
  const people = pub.order.map((id) => pub.players[id]).filter(Boolean);
  const doneList: string[] =
    k === 'ttt_write' ? r.submitted : k === 'ttt_vote' ? r.voted : k === 'almond_guess' ? r.almondGuessed : k === 'riddle' ? r.answered : k === 'hum_guess' ? r.guessed : k === 'tvn_answer' ? r.answered : [];
  const relevant = people.filter((p) => p.connected && !(k === 'ttt_vote' && p.id === r.subjectId) && !(k === 'hum_guess' && p.id === r.subjectId));
  const left = doneList ? relevant.filter((p) => !doneList.includes(p.id)).length : 0;
  let line: ReactNode = 'Eyes on the moon.';
  let sub: ReactNode = null;
  if (WAITING[k] && left > 0) line = WAITING[k]!(left);
  else if (k === 'ttt_write' && me.r?.subject) line = 'The truth is in. Now the others are lying…';
  else if (k === 'intro') line = pub.roundKind ? ROUND_NAME[pub.roundKind] : 'Next round';
  else if (k === 'opening') line = 'Your lantern is lit. Waiting for the others…';
  else if (k === 'ttt_reveal') line = 'Watch the lies turn over…';
  else if (k === 'almond_reveal') line = 'Who had the almond?';
  else if (k === 'story') line = `${pub.players[r.subjectId]?.name ?? 'Someone'} is telling the story…`;
  else if (k === 'story_share') line = 'Listen…';
  else if (k === 'hum_record') line = `${pub.players[r.subjectId]?.name ?? 'Someone'} is humming. Get ready to guess.`;
  else if (k === 'hum_judge') line = `${pub.players[r.subjectId]?.name ?? 'Someone'} is judging the guesses…`;
  else if (k === 'scores') line = 'The table so far';
  else if (k === 'pakke_unwrap') line = 'The gong! Unwrapping…';
  else if (k === 'crown') line = r.keeper === me.id ? 'You are the Keeper of the Moon!' : `${pub.players[r.keeper]?.name ?? 'Someone'} keeps the moon tonight.`;
  if (mine) sub = <Counter value={mine} prefix="+" className="watch__gain" />;
  if (k === 'scores') {
    const rank = [...people].sort((a, b) => b.score - a.score).findIndex((p) => p.id === me.id) + 1;
    sub = (
      <>
        {mine ? <Counter value={mine} prefix="+" className="watch__gain" /> : null}
        <p className="task__hint">
          You’re {ordinal(rank)} of {people.length}
        </p>
      </>
    );
  }
  return (
    <div className="task task--center watch">
      <div className="watch__moon">
        <Moon phase={pub.moon} size={130} mood={k === 'crown' && r.keeper === me.id ? 'bright' : 'calm'} />
      </div>
      <h2>{line}</h2>
      {sub}
      {k === 'ttt_write' && <Motif kind="dots" size={60} className="watch__motif" />}
      {self && k === 'crown' && <p className="task__hint num">{self.score.toLocaleString('en-US')} points</p>}
    </div>
  );
}

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

