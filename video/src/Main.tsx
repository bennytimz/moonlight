import React from 'react';
import { AbsoluteFill, Sequence } from 'remotion';
import demoJson from '../public/clips/demo.json';
import nightJson from '../public/clips/night-tv.json';
import night2Json from '../public/clips/night2-tv.json';
import night2Phone from '../public/clips/night2-phone.json';
import { Captions } from './Captions';
import { End, Hook, Origin, Quote, Title } from './illustrations';
import { Band, C, Card, Fade, Label, Moon, Phone, SANS, SERIF, Sky, ramp, useT } from './kit';
import { FPS, SCENES } from './timeline';

const DM = (demoJson as any).marks as Record<string, number>;
const NM = (nightJson as any).marks as Record<string, number>;
const N2 = (night2Json as any).marks as Record<string, number>;
// the second recording's phone started this much after its TV
const PHONE2_OFFSET = (N2.riddle ?? 0) - ((night2Phone as any).marks.riddle ?? N2.riddle ?? 0);
const dm = (k: string, alt?: string) => DM[k] ?? (alt ? DM[alt] : 0) ?? 0;
const PHONE_OFFSET = 1.74; // night-phone started this much after night-tv
const f = (s: number) => Math.round(s * FPS);

type Shot = { a: number; b: number; el: React.ReactNode };
/** Sequential shots with a short crossfade. */
const Shots: React.FC<{ shots: Shot[] }> = ({ shots }) => (
  <>
    {shots.map((s, i) => (
      <Sequence key={i} from={f(s.a)} durationInFrames={f(s.b - s.a + (i < shots.length - 1 ? 0.3 : 0))}>
        <Fade dur={s.b - s.a} inS={i ? 0.3 : 0.01}>
          {s.el}
        </Fade>
      </Sequence>
    ))}
  </>
);

const Backdrop: React.FC = () => (
  <>
    <Sky glow={[50, 15]} />
    <Band y={1036} opacity={0.18} speed={20} />
  </>
);

/** Covers the lobby's "localhost:8888" with the real address (source pixels). */
const LobbyUrl: React.FC = () => (
  <div style={{ position: 'absolute', left: 90, top: 268, height: 48, width: 1100, background: '#16205A', display: 'flex', alignItems: 'center', paddingLeft: 6, font: `500 30px ${SANS}`, color: 'rgba(247,241,227,.78)' }}>
    On your phone, scan the code or go to&nbsp;<b style={{ color: C.cream, fontWeight: 800 }}>moonlight-night.netlify.app</b>
  </div>
);

const TV_SMALL = { x: 96, y: 150, w: 1270 };
const PHONE_AT = { x: 1450, y: 100, h: 780 };

const Night: React.FC = () => (
  <>
    <Backdrop />
    <Label kicker="Starting a night" title="Light the Moon, scan in, answer the call" />
    <Shots
      shots={[
        {
          a: 0,
          b: 5.8,
          el: (
            <>
              <Card src="night-tv" start={3.6} rate={2.6} dur={5.8} {...TV_SMALL} push={[1, 1.04]} focus={[30, 40]}>
                <LobbyUrl />
              </Card>
              <Phone start={3.6 - PHONE_OFFSET} rate={2.6} {...PHONE_AT} />
            </>
          ),
        },
        {
          a: 5.8,
          b: 12.7,
          el: (
            <>
              <Card src="night-tv" start={(NM.opening ?? 22.7) - 0.3} dur={6.9} {...TV_SMALL} push={[1.02, 1.08]} />
              <Phone start={(NM.opening ?? 22.7) - 0.3 - PHONE_OFFSET} {...PHONE_AT} />
            </>
          ),
        },
      ]}
    />
  </>
);

const Ttt: React.FC = () => (
  <>
    <Backdrop />
    <Label kicker="Tell Me True" title="One true story, hidden among the lies" />
    <Shots
      shots={[
        { a: 0, b: 3.4, el: <Card src="demo" start={dm('intro') + 0.6} dur={3.4} push={[1.0, 1.05]} focus={[30, 30]} /> },
        { a: 3.4, b: 8.8, el: <Card src="demo" start={dm('task:lie') + 1.0} dur={5.4} push={[1.0, 1.06]} focus={[80, 40]} /> },
        { a: 8.8, b: 12.6, el: <Card src="demo" start={dm('ttt_vote') + 0.6} dur={3.8} push={[1.0, 1.05]} focus={[35, 45]} /> },
        { a: 12.6, b: 19.0, el: <Card src="demo" start={dm('ttt_reveal') + 1.5} rate={2} dur={6.4} push={[1.02, 1.1]} focus={[35, 50]} /> },
        { a: 19.0, b: 24.0, el: <Card src="demo" start={dm('story_share') + 0.4} dur={5} push={[1.0, 1.07]} focus={[35, 45]} /> },
      ]}
    />
  </>
);

const Almond: React.FC = () => {
  const played = DM.almond_played ?? dm('task:lie');
  return (
    <>
      <Backdrop />
      <Label kicker="The Hidden Almond" title="A Danish Christmas trick, in every round" />
      <Shots
        shots={[
          { a: 0, b: 4.2, el: <Card src="demo" start={played - 2.2} dur={4.2} push={[1.02, 1.09]} focus={[85, 35]} /> },
          { a: 4.2, b: 7.8, el: <Card src="demo" start={dm('almond_guess') + 0.6} dur={3.6} push={[1, 1.05]} focus={[40, 50]} /> },
          { a: 7.8, b: 12.2, el: <Card src="demo" start={dm('almond_reveal') + 0.3} dur={4.4} push={[1.02, 1.08]} focus={[35, 45]} /> },
        ]}
      />
    </>
  );
};

const Riddle: React.FC = () => {
  const r = N2.riddle;
  const rr = N2.riddle_reveal;
  return (
    <>
      <Backdrop />
      <Label kicker="Àlọ́ Riddle Race" title="Answer fast: the points are falling" />
      <Shots
        shots={[
          {
            a: 0,
            b: 6.4,
            el: (
              <>
                <Card src="night2-tv" start={r - 0.2} rate={1.3} dur={6.4} {...TV_SMALL} push={[1, 1.05]} focus={[30, 30]} />
                <Phone start={r - 0.2 - PHONE2_OFFSET} rate={1.3} {...PHONE_AT} clip="night2-phone" />
              </>
            ),
          },
          {
            a: 6.4,
            b: 11.2,
            el: (
              <>
                <Card src="night2-tv" start={rr + 0.2} dur={4.8} {...TV_SMALL} push={[1.03, 1.08]} focus={[30, 35]} />
                <Phone start={rr + 0.2 - PHONE2_OFFSET} {...PHONE_AT} clip="night2-phone" />
              </>
            ),
          },
        ]}
      />
    </>
  );
};

const Hum: React.FC = () => (
  <>
    <Backdrop />
    <Label kicker="The Hum" title="Hum a song you loved when you were twenty" />
    <Shots
      shots={[
        { a: 0, b: 7.2, el: <Card src="demo" start={dm('hum_guess') + 0.3} dur={7.2} push={[1.0, 1.07]} focus={[60, 45]} /> },
        { a: 7.2, b: 12.4, el: <Card src="demo" start={dm('hum_reveal') + 0.3} dur={5.2} push={[1.02, 1.08]} focus={[35, 40]} /> },
      ]}
    />
  </>
);

const Tvn: React.FC = () => (
  <>
    <Backdrop />
    <Label kicker="Then vs Now" title="The eldest and the youngest, one question" />
    <Shots
      shots={[
        { a: 0, b: 6.0, el: <Card src="demo" start={dm('tvn_answer') + 0.3} dur={6} push={[1.0, 1.06]} focus={[55, 45]} /> },
        { a: 6.0, b: 12.1, el: <Card src="demo" start={dm('tvn_reveal') + 0.2} dur={6.1} push={[1.02, 1.08]} focus={[40, 45]} /> },
      ]}
    />
  </>
);

const Pakke: React.FC = () => (
  <>
    <Backdrop />
    <Label kicker="Pakkeleg finale" title="Roll a six. Grab a parcel. Steal it back." />
    <Shots
      shots={[
        { a: 0, b: 4.4, el: <Card src="demo" start={dm('pakke_pile') + 1} rate={1.3} dur={4.4} push={[1.0, 1.06]} focus={[40, 50]} /> },
        { a: 4.4, b: 8.4, el: <Card src="demo" start={dm('pakke_steal') + 1.5} rate={1.2} dur={4} push={[1.04, 1.1]} focus={[40, 50]} /> },
        { a: 8.4, b: 10.9, el: <Card src="demo" start={DM.pakke_unwrap ?? 224} rate={1.5} dur={2.5} push={[1, 1.05]} focus={[40, 50]} /> },
        { a: 10.9, b: 13.9, el: <Card src="demo" start={DM.crown ?? 237.6} dur={3} push={[1.02, 1.09]} focus={[35, 45]} /> },
      ]}
    />
  </>
);

const BookScene: React.FC = () => {
  const t = useT();
  const o = ramp(t, 12.3, 13.3);
  return (
    <>
      <Backdrop />
      <Label kicker="The Book" title="Every story, kept" />
      <Card src="book" start={0.4} dur={16} push={[1.0, 1.04]} />
      <AbsoluteFill style={{ opacity: o }}>
        <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 55%, rgba(9,14,40,.82), rgba(9,14,40,.95))' }} />
        <Moon x={960} y={330} r={110} glow={1.1} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', font: `italic 400 96px ${SERIF}`, color: C.cream, transform: `translateY(${(1 - o) * 20}px)` }}>
          A library that doesn’t burn.
        </div>
      </AbsoluteFill>
    </>
  );
};

const CHIPS = ['Live shared state', 'Secrets stay on the server', 'Server timers', 'Fair server dice', 'Saved to Netlify Blobs'];
const box = (x: number, y: number, w: number, h: number, t: string, sub: string, engine = false) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={26} fill={engine ? '#1D2970' : '#18225A'} stroke={engine ? C.gold : 'rgba(243,235,211,.35)'} strokeWidth={engine ? 3 : 2} strokeDasharray={engine ? '3 9' : undefined} strokeLinecap="round" />
    <text x={x + w / 2} y={y + 58} textAnchor="middle" style={{ font: `600 36px ${SERIF}` }} fill={C.cream}>{t}</text>
    <text x={x + w / 2} y={y + 98} textAnchor="middle" style={{ font: `600 24px ${SANS}` }} fill="rgba(247,241,227,.75)">{sub}</text>
  </g>
);
const WIRES = ['M420 330 C 560 330, 600 470, 700 500', 'M420 540 C 560 540, 600 540, 700 540', 'M420 750 C 560 750, 600 610, 700 580', 'M1220 540 C 1300 540, 1340 540, 1420 540'];
const Pulse: React.FC<{ d: string; t: number; speed: number; rev?: boolean; color: string }> = ({ d, t, speed, rev, color }) => {
  const ref = React.useRef<SVGPathElement>(null);
  const [pt, setPt] = React.useState<[number, number] | null>(null);
  React.useLayoutEffect(() => {
    const p = ref.current;
    if (!p) return;
    const L = p.getTotalLength();
    let k = (t * speed) % 1;
    if (rev) k = 1 - k;
    const q = p.getPointAtLength(L * k);
    setPt([q.x, q.y]);
  }, [t, speed, rev, d]);
  return (
    <>
      <path ref={ref} d={d} fill="none" stroke="none" />
      {pt && <circle cx={pt[0]} cy={pt[1]} r={9} fill={color} style={{ filter: `drop-shadow(0 0 8px ${C.gold})` }} />}
    </>
  );
};
const Server: React.FC = () => {
  const t = useT();
  const s = 1 + t * 0.006;
  return (
    <>
      <Sky glow={[50, 40]} />
      <Label kicker="Under the hood" title="One Netlify Server, awake all night" />
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, transform: `scale(${s})`, transformOrigin: '50% 50%' }}>
        {WIRES.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={C.gold} strokeOpacity={0.65} strokeWidth={3} strokeDasharray="4 12" strokeLinecap="round" strokeDashoffset={-t * 30 * (i % 2 ? 1 : -1)} />
        ))}
        {WIRES.map((d, i) => (
          <React.Fragment key={'p' + i}>
            <Pulse d={d} t={t + i * 0.37} speed={0.45 + i * 0.05} color={C.moon} />
            <Pulse d={d} t={t + i * 0.21} speed={0.38 + i * 0.04} rev color={C.gold} />
          </React.Fragment>
        ))}
        {box(120, 250, 300, 160, 'Phones', 'votes · lies · dice')}
        {box(120, 460, 300, 160, 'The TV', 'the shared screen')}
        {box(120, 670, 300, 160, 'Far away', 'London · live mirror')}
        {box(700, 200, 520, 680, '', '', true)}
        <text x={960} y={268} textAnchor="middle" style={{ font: `600 44px ${SERIF}` }} fill={C.cream}>Moon Engine</text>
        <text x={960} y={308} textAnchor="middle" style={{ font: `600 26px ${SANS}` }} fill="rgba(247,241,227,.75)">Netlify Server · netlify/server/index.ts</text>
        {['room state machine', 'server timers, absolute deadlines', 'truths · almond · hidden timer', 'crypto dice, rate-limited', 'per-player views, tiny deltas'].map((l, i) => (
          <text key={l} x={960} y={560 + i * 56} textAnchor="middle" style={{ font: `700 28px ${SANS}` }} fill={C.gold} opacity={ramp(t, 1 + i * 0.5, 1.6 + i * 0.5)}>
            {l}
          </text>
        ))}
        {box(1420, 420, 380, 240, 'Netlify Blobs', 'snapshots · Books · audio')}
        <text x={1610} y={610} textAnchor="middle" style={{ font: `600 24px ${SANS}` }} fill="rgba(247,241,227,.75)">wakes up and catches up</text>
        <text x={560} y={235} textAnchor="middle" style={{ font: `700 22px ${SANS}`, letterSpacing: '0.12em' }} fill="rgba(247,241,227,.65)">WEBSOCKETS</text>
        <text x={1320} y={505} textAnchor="middle" style={{ font: `700 22px ${SANS}`, letterSpacing: '0.12em' }} fill="rgba(247,241,227,.65)">SAVE · WAKE</text>
      </svg>
      <Moon x={960} y={420} r={62 * s} glow={1} />
      <div style={{ position: 'absolute', left: 120, right: 120, top: 908, display: 'flex', justifyContent: 'center', gap: 16 }}>
        {CHIPS.map((c, i) => {
          const o = ramp(t, 2.2 + i * 1.7, 2.8 + i * 1.7);
          return (
            <span key={c} style={{ opacity: o, transform: `translateY(${(1 - o) * 14}px)`, font: `700 24px ${SANS}`, color: C.night, background: i === 4 ? C.moon : C.gold, padding: '8px 18px', borderRadius: 999 }}>
              {c}
            </span>
          );
        })}
      </div>
    </>
  );
};

const VIEWS: Record<string, React.FC> = { hook: Hook, origin: Origin, quote: Quote, title: Title, night: Night, ttt: Ttt, almond: Almond, riddle: Riddle, hum: Hum, tvn: Tvn, pakke: Pakke, book: BookScene, server: Server, end: End };

export const Main: React.FC = () => (
  <AbsoluteFill style={{ background: C.night }}>
    {SCENES.map((s, i) => {
      const V = VIEWS[s.id];
      const last = i === SCENES.length - 1;
      return (
        <Sequence key={s.id} from={f(s.from)} durationInFrames={f(s.to - s.from + (last ? 0 : 0.45))}>
          <Fade dur={s.to - s.from} inS={i ? 0.45 : 0.01} out={last ? 0.8 : 0}>
            <V />
          </Fade>
        </Sequence>
      );
    })}
    <Captions />
  </AbsoluteFill>
);
