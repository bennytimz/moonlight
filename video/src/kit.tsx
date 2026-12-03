import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';

export const C = {
  night: '#0E1638',
  night2: '#18225A',
  adire: '#2A3A8C',
  moon: '#F3EBD3',
  gold: '#E9A84A',
  kola: '#B5483A',
  sage: '#7FA38A',
  cream: '#F7F1E3',
};
export const SERIF = 'Fraunces, Georgia, serif';
export const SANS = 'Figtree, Arial, sans-serif';
export const ease = Easing.bezier(0.22, 1, 0.36, 1);

export const useT = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return f / fps;
};
export const ramp = (t: number, a: number, b: number, from = 0, to = 1) => interpolate(t, [a, b], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });

/** Indigo sky with drifting stars and a faint cloth weave. */
export const Sky: React.FC<{ glow?: [number, number] }> = ({ glow = [62, 28] }) => {
  const t = useT();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at ${glow[0]}% ${glow[1]}%, #26357F 0%, ${C.night2} 38%, ${C.night} 75%, #090F2A 100%)` }}>
      <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0 }}>
        {Array.from({ length: 90 }, (_, i) => {
          const x = random('sx' + i) * 1920 + t * (4 + random('sv' + i) * 6);
          const y = random('sy' + i) * 760;
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + random('st' + i) * 1.4) + i));
          return <circle key={i} cx={x % 1940} cy={y} r={0.8 + random('sr' + i) * 1.6} fill={C.moon} opacity={tw * 0.75} />;
        })}
      </svg>
      <AbsoluteFill
        style={{
          opacity: 0.07,
          backgroundImage: 'repeating-linear-gradient(0deg, rgba(255,255,255,.5) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgba(255,255,255,.35) 0 1px, transparent 1px 5px)',
        }}
      />
    </AbsoluteFill>
  );
};

/** The luminous moon: breathes, can wax via `phase` (0..1, 1 = full). */
export const Moon: React.FC<{ x: number; y: number; r: number; phase?: number; glow?: number }> = ({ x, y, r, phase = 1, glow = 1 }) => {
  const t = useT();
  const b = 1 + Math.sin(t * 1.3) * 0.012;
  const shadowDx = (1 - phase) * r * 1.9;
  return (
    <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
      <defs>
        <radialGradient id="mg" cx="0.4" cy="0.36" r="0.72">
          <stop offset="0" stopColor="#FFF9EA" />
          <stop offset="1" stopColor="#E6D8AF" />
        </radialGradient>
        <radialGradient id="halo">
          <stop offset="0" stopColor="#F3EBD3" stopOpacity={0.42 * glow} />
          <stop offset="0.45" stopColor="#E9A84A" stopOpacity={0.08 * glow} />
          <stop offset="1" stopColor="#F3EBD3" stopOpacity="0" />
        </radialGradient>
        <mask id={`mm${Math.round(x)}${Math.round(y)}`}>
          <rect x={x - r * 3} y={y - r * 3} width={r * 6} height={r * 6} fill="white" />
          {phase < 1 && <circle cx={x - shadowDx} cy={y - r * 0.08} r={r * 1.02} fill="black" />}
        </mask>
      </defs>
      <circle cx={x} cy={y} r={r * 3.1 * b} fill="url(#halo)" />
      {[1.45, 1.75, 2.1].map((k, i) => (
        <circle key={k} cx={x} cy={y} r={r * k} fill="none" stroke={C.moon} strokeOpacity={0.22 - i * 0.05} strokeWidth={2} strokeDasharray="2 12" strokeLinecap="round" transform={`rotate(${t * (6 - i * 2) * (i % 2 ? -1 : 1)} ${x} ${y})`} />
      ))}
      <g mask={`url(#mm${Math.round(x)}${Math.round(y)})`} transform={`translate(${x} ${y}) scale(${b}) translate(${-x} ${-y})`}>
        <circle cx={x} cy={y} r={r} fill="url(#mg)" />
        <circle cx={x - r * 0.3} cy={y - r * 0.12} r={r * 0.17} fill="#DCCB9C" opacity={0.6} />
        <circle cx={x + r * 0.28} cy={y + r * 0.22} r={r * 0.12} fill="#DCCB9C" opacity={0.55} />
        <circle cx={x + r * 0.1} cy={y - r * 0.42} r={r * 0.07} fill="#DCCB9C" opacity={0.5} />
        <circle cx={x - r * 0.18} cy={y + r * 0.45} r={r * 0.08} fill="#DCCB9C" opacity={0.45} />
        <circle cx={x} cy={y} r={r * 0.82} fill="none" stroke="#CDBB8A" strokeOpacity={0.4} strokeWidth={2} strokeDasharray="1 9" />
      </g>
    </svg>
  );
};

/** A drifting band of original adire-style motifs. */
export const Band: React.FC<{ y: number; speed?: number; color?: string; opacity?: number }> = ({ y, speed = 30, color = C.moon, opacity = 0.45 }) => {
  const t = useT();
  const off = -((t * speed) % 120);
  return (
    <svg width="1920" height="40" style={{ position: 'absolute', left: 0, top: y, opacity }}>
      {Array.from({ length: 20 }, (_, i) => {
        const x = off + i * 120;
        return (
          <g key={i} stroke={color} fill="none" strokeWidth={2}>
            <circle cx={x + 14} cy={20} r={10} />
            <circle cx={x + 14} cy={20} r={3.5} fill={color} />
            <path d={`M${x + 36} 20 q7 -9 14 0 t14 0 t14 0`} />
            <circle cx={x + 88} cy={13} r={2} fill={color} />
            <circle cx={x + 96} cy={27} r={2} fill={color} />
            <circle cx={x + 104} cy={13} r={2} fill={color} />
            <ellipse cx={x + 113} cy={20} rx={3} ry={9} />
          </g>
        );
      })}
    </svg>
  );
};

/** Real footage (1920×1080 source) shown on a card with a slow push. Children are overlays in source pixels. */
export const Card: React.FC<{
  src: string;
  start: number;
  rate?: number;
  dur: number;
  push?: [number, number];
  focus?: [number, number];
  x?: number;
  y?: number;
  w?: number;
  children?: React.ReactNode;
}> = ({ src, start, rate = 1, dur, push = [1.0, 1.06], focus = [50, 50], x = 173, y = 74, w = 1574, children }) => {
  const t = useT();
  const s = interpolate(t, [0, dur], push, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const h = (w * 9) / 16;
  const k = w / 1920;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 22, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,.55), 0 0 0 1.5px rgba(243,235,211,.22)', background: C.night }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: `scale(${k})`, transformOrigin: '0 0' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: `scale(${s})`, transformOrigin: `${focus[0]}% ${focus[1]}%` }}>
          <OffthreadVideo src={staticFile(`clips/${src}.mp4`)} startFrom={Math.round(start * 30)} playbackRate={rate} muted style={{ width: 1920, height: 1080 }} />
          {children}
        </div>
      </div>
    </div>
  );
};

/** A phone in a device frame playing the 780×1688 phone recording. */
export const Phone: React.FC<{ start: number; x: number; y: number; h?: number; rate?: number; tilt?: number; clip?: string }> = ({ start, x, y, h = 820, rate = 1, tilt = 0, clip = 'night-phone' }) => {
  const t = useT();
  const w = h * (390 / 844);
  const bob = Math.sin(t * 1.1) * 6;
  return (
    <div style={{ position: 'absolute', left: x, top: y + bob, width: w + 28, height: h + 28, borderRadius: 58, background: '#070B1E', boxShadow: '0 40px 90px rgba(0,0,0,.6), inset 0 0 0 2px rgba(243,235,211,.18)', padding: 14, transform: `rotate(${tilt}deg)` }}>
      <div style={{ width: w, height: h, borderRadius: 46, overflow: 'hidden', position: 'relative' }}>
        <OffthreadVideo src={staticFile(`clips/${clip}.mp4`)} startFrom={Math.round(start * 30)} playbackRate={rate} muted style={{ width: w, height: h }} />
        <div style={{ position: 'absolute', top: 10, left: '50%', width: 110, height: 28, marginLeft: -55, borderRadius: 20, background: '#070B1E' }} />
      </div>
    </div>
  );
};

/** Section label above the card. */
export const Label: React.FC<{ kicker: string; title: string }> = ({ kicker, title }) => {
  const t = useT();
  const o = ramp(t, 0.15, 0.8);
  return (
    <div style={{ position: 'absolute', left: 173, top: 16, display: 'flex', alignItems: 'baseline', gap: 18, opacity: o, transform: `translateY(${(1 - o) * 12}px)` }}>
      <span style={{ font: `700 20px ${SANS}`, letterSpacing: '0.22em', color: C.gold, textTransform: 'uppercase' }}>{kicker}</span>
      <span style={{ font: `600 30px ${SERIF}`, color: C.cream }}>{title}</span>
    </div>
  );
};

export const Fade: React.FC<{ dur: number; inS?: number; out?: number; children: React.ReactNode }> = ({ dur, inS = 0.45, out = 0, children }) => {
  const t = useT();
  const o = Math.min(ramp(t, 0, inS), out ? 1 - ramp(t, dur - out, dur) : 1);
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

export { Img };
