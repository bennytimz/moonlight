import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SANS, useT } from './kit';
import { VO, VO_AT } from './timeline';

type Chunk = { a: number; b: number; text: string };

/** Split each line into short caption chunks timed by edge-tts sentence cues (proportional by length within a cue). */
function chunks(): Chunk[] {
  const out: Chunk[] = [];
  for (const [k, at] of Object.entries(VO_AT)) {
    const v = VO[k];
    if (!v || k === 'b2') continue; // shown as on-screen type
    const sentences = v.text.match(/[^.!?…:]+[.!?…:]*[”"]?\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [v.text];
    // map sentences onto cues: if counts differ, spread all text over the whole speech span
    const groups: { a: number; b: number; text: string }[] = [];
    if (sentences.length === v.cues.length) sentences.forEach((s, i) => groups.push({ a: v.cues[i][0], b: v.cues[i][1], text: s }));
    else {
      const a = v.cues[0]?.[0] ?? 0;
      const b = v.cues[v.cues.length - 1]?.[1] ?? v.dur;
      const total = sentences.join(' ').length;
      let t = a;
      for (const s of sentences) {
        const d = ((b - a) * s.length) / total;
        groups.push({ a: t, b: t + d, text: s });
        t += d;
      }
    }
    for (const g of groups) {
      const words = g.text.split(/\s+/);
      const n = Math.max(1, Math.ceil(words.length / 8));
      const per = Math.ceil(words.length / n);
      const parts: string[] = [];
      for (let i = 0; i < words.length; i += per) parts.push(words.slice(i, i + per).join(' '));
      const len = parts.reduce((s, p) => s + p.length, 0);
      let t = g.a;
      for (const p of parts) {
        const d = ((g.b - g.a) * p.length) / len;
        out.push({ a: at + t, b: at + t + d, text: p });
        t += d;
      }
    }
  }
  return out;
}
const ALL = chunks();

export const Captions: React.FC = () => {
  const t = useT();
  const c = ALL.find((x) => t >= x.a - 0.05 && t < x.b + 0.1);
  if (!c) return null;
  const o = Math.min(1, (t - c.a + 0.05) / 0.12);
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 30, pointerEvents: 'none' }}>
      <div
        style={{
          font: `700 40px/1.25 ${SANS}`,
          color: C.cream,
          background: 'rgba(9,14,40,.86)',
          padding: '12px 30px 14px',
          borderRadius: 18,
          boxShadow: `inset 0 -3px 0 ${C.gold}`,
          maxWidth: 1500,
          textAlign: 'center',
          opacity: o,
          transform: `translateY(${(1 - o) * 8}px)`,
        }}
      >
        {c.text}
      </div>
    </AbsoluteFill>
  );
};
