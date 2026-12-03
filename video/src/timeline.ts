// The film's timeline, in seconds. Shared by the Remotion composition and scripts/mix.mjs.
import vo from './vo.json';

export const FPS = 30;

/** Voice-over clip start times. */
export const VO_AT: Record<string, number> = {
  h1: 0.8,
  h2: 8.4,
  h3: 17.4,
  h4: 24.5,
  n1: 30.5,
  t1: 42.9,
  t2: 53.3,
  a1: 66.6,
  r1: 78.5,
  m1: 89.2,
  v1: 101.2,
  p1: 112.9,
  b1: 126.4,
  b2: 139.0,
  x1: 142.0,
  x2: 155.6,
};

/** Story sounds from the game itself, placed between lines. */
export const FX = [
  { src: 'audio/ronke-story.mp3', at: 61.6, from: 0, dur: 4.6, gain: 0 },
  { src: 'audio/ronke-hum.mp3', at: 96.2, from: 0.3, dur: 4.6, gain: 0 },
];

export const SCENES: { id: string; from: number; to: number }[] = [
  { id: 'hook', from: 0, to: 8.2 },
  { id: 'origin', from: 8.2, to: 17.2 },
  { id: 'quote', from: 17.2, to: 24.4 },
  { id: 'title', from: 24.4, to: 30.3 },
  { id: 'night', from: 30.3, to: 42.7 },
  { id: 'ttt', from: 42.7, to: 66.4 },
  { id: 'almond', from: 66.4, to: 78.2 },
  { id: 'riddle', from: 78.2, to: 89.0 },
  { id: 'hum', from: 89.0, to: 101.0 },
  { id: 'tvn', from: 101.0, to: 112.7 },
  { id: 'pakke', from: 112.7, to: 126.2 },
  { id: 'book', from: 126.2, to: 141.8 },
  { id: 'server', from: 141.8, to: 155.4 },
  { id: 'end', from: 155.4, to: 160.4 },
];

export const TOTAL = SCENES[SCENES.length - 1].to;

export type Vo = { text: string; dur: number; cues: [number, number][] };
export const VO = vo as unknown as Record<string, Vo>;
