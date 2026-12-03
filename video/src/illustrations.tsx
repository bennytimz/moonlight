import React from 'react';
import { AbsoluteFill, random } from 'remotion';
import { Band, C, Moon, SANS, SERIF, Sky, ramp, useT } from './kit';

/** A seated figure silhouette; `lit` adds a phone glow on the face. */
const Figure: React.FC<{ x: number; y: number; s?: number; lit?: number; hue?: string; sway?: number; child?: boolean; arm?: number }> = ({ x, y, s = 1, lit = 0, hue = '#0A1030', sway = 0, child, arm = 0 }) => {
  const t = useT();
  const k = child ? 0.72 : 1;
  const r = Math.sin(t * 0.9 + sway) * 1.6;
  return (
    <g transform={`translate(${x} ${y}) scale(${s * k}) rotate(${r})`}>
      <path d="M-62 0 C-60 -95 -40 -130 0 -130 C40 -130 60 -95 62 0 Z" fill={hue} />
      <circle cx={0} cy={-162} r={36} fill={hue} />
      {arm !== 0 && <path d={`M30 -100 Q 70 ${-140 - arm * 30} ${60 + arm * 10} ${-190 - arm * 20}`} stroke={hue} strokeWidth={20} strokeLinecap="round" fill="none" />}
      {lit > 0 && (
        <>
          <ellipse cx={0} cy={-150} rx={46} ry={40} fill="#FFF3D0" opacity={0.28 * lit} />
          <rect x={-14} y={-108} width={28} height={44} rx={6} fill="#FFF6DD" opacity={lit} />
          <circle cx={0} cy={-86} r={90} fill="url(#phoneglow)" opacity={lit} />
        </>
      )}
    </g>
  );
};

const defs = (
  <defs>
    <radialGradient id="phoneglow">
      <stop offset="0" stopColor="#CFE3FF" stopOpacity="0.55" />
      <stop offset="1" stopColor="#CFE3FF" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="fire">
      <stop offset="0" stopColor="#FFD58A" stopOpacity="0.9" />
      <stop offset="0.35" stopColor="#E9A84A" stopOpacity="0.45" />
      <stop offset="1" stopColor="#E9A84A" stopOpacity="0" />
    </radialGradient>
  </defs>
);

/** 0–8s: a moon rises over a family at one table, every face lit by a phone. */
export const Hook: React.FC = () => {
  const t = useT();
  const rise = ramp(t, 0, 5.5);
  const push = 1 + t * 0.012;
  return (
    <AbsoluteFill style={{ transform: `scale(${push})` }}>
      <Sky glow={[70, 30]} />
      <Moon x={1380} y={760 - rise * 470} r={150} glow={0.6 + rise * 0.6} />
      <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0 }}>
        {defs}
        <rect x={0} y={860} width={1920} height={220} fill="#070B20" />
        <rect x={380} y={812} width={1160} height={26} rx={8} fill="#121A44" />
        <rect x={420} y={838} width={22} height={140} fill="#0B1030" />
        <rect x={1480} y={838} width={22} height={140} fill="#0B1030" />
        {[
          [520, 0, 1.06],
          [720, 1, 0.95],
          [920, 2, 1.12],
          [1120, 3, 0.9],
          [1340, 4, 1],
        ].map(([x, i, s]) => (
          <Figure key={i} x={x} y={818} s={s} child={i === 3} lit={ramp(t, 1.2 + i * 0.35, 1.9 + i * 0.35) * (0.85 + 0.15 * Math.sin(t * 7 + i))} sway={i} />
        ))}
      </svg>
      <Band y={1010} opacity={0.25} />
    </AbsoluteFill>
  );
};

/** 8–17s: adire ripples open onto a courtyard where an elder tells a story under the moon. */
export const Origin: React.FC = () => {
  const t = useT();
  const open = ramp(t, 0, 1.6);
  const pan = -t * 9;
  const flick = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 17) * 0.05;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `translateX(${pan}px) scale(1.06)` }}>
        <Sky glow={[30, 25]} />
        <Moon x={520} y={250} r={120} />
        <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0 }}>
          {defs}
          {/* compound wall and roof */}
          <path d="M1180 640 L1180 470 L1300 400 L1700 400 L1820 470 L1820 640 Z" fill="#0C1336" />
          <path d="M1150 480 L1310 380 L1690 380 L1850 480" stroke="#141D4C" strokeWidth={18} fill="none" />
          <rect x={1440} y={520} width={90} height={120} rx={8} fill="#E9A84A" opacity={0.25 * flick} />
          {/* tree */}
          <path d="M330 860 C 340 700 320 600 300 520" stroke="#0A1030" strokeWidth={34} fill="none" />
          {[...Array(7)].map((_, i) => (
            <circle key={i} cx={240 + random('tx' + i) * 160} cy={460 + random('ty' + i) * 120} r={70 + random('tr' + i) * 40} fill="#0A1030" />
          ))}
          <rect x={0} y={840} width={1920} height={240} fill="#080D26" />
          {/* fire */}
          <circle cx={960} cy={830} r={260 * flick} fill="url(#fire)" />
          <path d={`M930 840 Q945 ${770 - flick * 30} 960 ${750 - flick * 40} Q975 ${780 - flick * 20} 990 840 Z`} fill="#E9A84A" />
          <path d={`M948 840 Q956 ${800 - flick * 20} 962 ${790 - flick * 25} Q970 ${808} 976 840 Z`} fill="#FFE3A6" />
          {/* elder with raised hand, children around */}
          <Figure x={700} y={850} s={1.15} hue="#0B1132" arm={0.6 + Math.sin(t * 1.6) * 0.4} sway={0.2} />
          <rect x={650} y={850} width={100} height={30} rx={6} fill="#0B1132" />
          {[
            [1110, 0.8],
            [1240, 0.75],
            [1370, 0.82],
            [880, 0.7],
          ].map(([x, s], i) => (
            <Figure key={i} x={x} y={880} s={s} child hue="#0A0F2C" sway={i * 1.7} />
          ))}
        </svg>
      </AbsoluteFill>
      {/* adire ripple reveal */}
      <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <defs>
          <mask id="rip">
            <rect width="1920" height="1080" fill="white" />
            <circle cx="960" cy="560" r={open * 1300} fill="black" />
          </mask>
        </defs>
        <rect width="1920" height="1080" fill={C.adire} mask="url(#rip)" />
        {[0, 1, 2, 3, 4].map((i) => (
          <circle key={i} cx={960} cy={560} r={open * 1300 + i * 40} fill="none" stroke={C.moon} strokeOpacity={(1 - open) * 0.6} strokeWidth={3} strokeDasharray="3 14" strokeLinecap="round" />
        ))}
      </svg>
      <Band y={1010} opacity={0.3} />
    </AbsoluteFill>
  );
};

/** 17–24s: the quote, word by word. */
export const Quote: React.FC = () => {
  const t = useT();
  const words = 'When an old man dies, a library burns.'.split(' ');
  return (
    <AbsoluteFill>
      <Sky glow={[50, 40]} />
      <Moon x={1650} y={230} r={70} phase={0.35} />
      <Band y={130} opacity={0.35} speed={18} />
      <Band y={900} opacity={0.35} speed={-18} />
      <AbsoluteFill style={{ justifyContent: 'center', padding: '0 220px', transform: `scale(${1 + t * 0.008})` }}>
        <div style={{ font: `italic 400 98px/1.12 ${SERIF}`, color: C.cream, maxWidth: 1400 }}>
          “
          {words.map((w, i) => {
            const o = ramp(t, 0.3 + i * 0.22, 0.75 + i * 0.22);
            return (
              <span key={i} style={{ opacity: o, display: 'inline-block', transform: `translateY(${(1 - o) * 18}px)`, marginRight: 24, color: i >= 5 ? C.gold : C.cream }}>
                {w}
              </span>
            );
          })}
          ”
        </div>
        <div style={{ marginTop: 40, font: `600 34px ${SANS}`, color: 'rgba(247,241,227,.75)', opacity: ramp(t, 2.6, 3.4) }}>— Amadou Hampâté Bâ, Malian writer</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** 24–30s: the phones light up, lines rise to the moon, and the wordmark draws itself. */
export const Title: React.FC = () => {
  const t = useT();
  const draw = ramp(t, 1.4, 3.6);
  return (
    <AbsoluteFill>
      <Sky glow={[50, 30]} />
      <Moon x={960} y={330} r={160 + ramp(t, 0, 4) * 20} glow={1.2} />
      <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0 }}>
        {defs}
        {[560, 760, 960, 1160, 1360].map((x, i) => {
          const p = ramp(t, 0.3 + i * 0.12, 1.6 + i * 0.12);
          return (
            <g key={i}>
              <path d={`M${x} 900 Q ${(x + 960) / 2} 640 960 ${480}`} stroke={C.gold} strokeOpacity={0.55} strokeWidth={3} strokeDasharray="4 12" strokeDashoffset={-t * 40} fill="none" pathLength={1} style={{ strokeDasharray: `${p} 1` }} />
              <rect x={x - 22} y={870} width={44} height={74} rx={10} fill="#FFF6DD" opacity={0.6 + 0.4 * Math.sin(t * 5 + i)} />
              <circle cx={x} cy={907} r={70} fill="url(#phoneglow)" />
            </g>
          );
        })}
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center' }}>
        <div style={{ display: 'inline-block', font: `600 190px/1 ${SERIF}`, color: C.cream, clipPath: `inset(0 ${100 - draw * 100}% 0 0)`, letterSpacing: '-0.02em' }}>Moonlight</div>
        <div style={{ marginTop: 22, font: `500 44px ${SERIF}`, color: C.moon, opacity: ramp(t, 3.2, 4) }}>The game that makes your family tell its stories.</div>
      </div>
    </AbsoluteFill>
  );
};

/** End card. */
export const End: React.FC = () => {
  const t = useT();
  return (
    <AbsoluteFill>
      <Sky glow={[50, 32]} />
      <Moon x={960} y={330} r={190} glow={1.3} />
      <Band y={40} opacity={0.35} speed={14} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 580, textAlign: 'center', transform: `scale(${1 + t * 0.006})` }}>
        <div style={{ font: `600 150px/1 ${SERIF}`, color: C.cream, opacity: ramp(t, 0.1, 0.8) }}>Moonlight</div>
        <div style={{ marginTop: 26, font: `700 50px ${SANS}`, color: C.gold, opacity: ramp(t, 0.6, 1.2) }}>moonlight-night.netlify.app</div>
        <div style={{ marginTop: 26, font: `600 30px ${SANS}`, color: 'rgba(247,241,227,.85)', opacity: ramp(t, 1.1, 1.7) }}>Built on Netlify Server · Free, no login · Play a Demo Night solo</div>
        <div style={{ marginTop: 14, font: `italic 400 30px ${SERIF}`, color: 'rgba(247,241,227,.7)', opacity: ramp(t, 1.5, 2.1) }}>Inspired by àlọ́ · the Hidden Almond · Pakkeleg</div>
      </div>
    </AbsoluteFill>
  );
};
