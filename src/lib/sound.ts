// Every sound in Moonlight is synthesised live with the Web Audio API:
// a talking drum, kalimba plucks, the almond bell, dice, a gong, and a quiet
// night bed of crickets and a slow kalimba loop. No audio files to download.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let bedGain: GainNode | null = null;
let bedTimer: number | undefined;
let bedTempo = 1;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('ml_muted') === '1';
const listeners = new Set<() => void>();

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem('ml_muted', m ? '1' : '0');
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05);
  listeners.forEach((l) => l());
}
export const onMute = (fn: () => void) => (listeners.add(fn), () => listeners.delete(fn));

export function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);
  }
  return ctx;
}

/** Call from a tap: browsers only allow sound after a gesture. */
export function unlock() {
  const c = audio();
  if (c && c.state !== 'running') void c.resume();
  return c;
}
export const audioReady = () => !!ctx && ctx.state === 'running';

function out(): AudioNode | null {
  const c = audio();
  return c && master && c.state === 'running' ? master : null;
}

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  return s;
}

/** A talking-drum hit: a membrane whose pitch bends as the armpit squeezes. */
export function drum(bend: 'up' | 'down' = 'down', when = 0, vol = 0.8) {
  const o = out();
  if (!o || !ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  const [a, b] = bend === 'down' ? [210, 120] : [120, 205];
  osc.frequency.setValueAtTime(a, t);
  osc.frequency.exponentialRampToValueAtTime(b, t + 0.28);
  env(g, t, vol, 0.004, 0.55);
  osc.connect(g).connect(o);
  osc.start(t);
  osc.stop(t + 0.7);
  // the slap of the stick
  const n = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1800;
  f.Q.value = 1.2;
  const ng = ctx.createGain();
  env(ng, t, vol * 0.35, 0.002, 0.06);
  n.connect(f).connect(ng).connect(o);
  n.start(t);
  n.stop(t + 0.1);
}

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const noteHz = (i: number, base = 392) => base * 2 ** (PENTA[((i % PENTA.length) + PENTA.length) % PENTA.length] / 12);

/** A kalimba tine: bright attack, warm sine body, a metallic overtone. */
export function kalimba(step = 0, when = 0, vol = 0.32) {
  const o = out();
  if (!o || !ctx) return;
  const t = ctx.currentTime + when;
  const hz = noteHz(step);
  for (const [mult, v, dec] of [
    [1, vol, 1.4],
    [5.4, vol * 0.12, 0.18],
    [2, vol * 0.18, 0.6],
  ] as const) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = hz * mult;
    env(g, t, v, 0.003, dec);
    osc.connect(g).connect(o);
    osc.start(t);
    osc.stop(t + dec + 0.05);
  }
}

export function chime(steps: number[] = [0, 2, 4], gap = 0.09) {
  steps.forEach((s, i) => kalimba(s, i * gap, 0.26));
}

/** The almond bell: small, clear, a little secret. */
export function bell(when = 0) {
  const o = out();
  if (!o || !ctx) return;
  const t = ctx.currentTime + when;
  for (const [m, v] of [
    [1, 0.22],
    [2.76, 0.1],
    [5.4, 0.05],
    [8.9, 0.02],
  ]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = 1046 * m;
    env(g, t, v, 0.002, 2.2 / Math.sqrt(m));
    osc.connect(g).connect(o);
    osc.start(t);
    osc.stop(t + 2.4);
  }
}

/** Dice on a wooden table. */
export function dice(n = 3) {
  const o = out();
  if (!o || !ctx) return;
  const t0 = ctx.currentTime;
  const hits = 4 + n * 2;
  for (let i = 0; i < hits; i++) {
    const t = t0 + i * 0.045 + Math.random() * 0.03;
    const s = noise(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2200 + Math.random() * 2200;
    f.Q.value = 6;
    const g = ctx.createGain();
    env(g, t, 0.5 * (1 - i / hits) + 0.05, 0.001, 0.03);
    s.connect(f).connect(g).connect(o);
    s.start(t, Math.random() * 0.5);
    s.stop(t + 0.05);
  }
}

/** The gong that ends Pakkeleg. */
export function gong() {
  const o = out();
  if (!o || !ctx) return;
  const t = ctx.currentTime;
  for (const [hz, v, d] of [
    [72, 0.5, 6],
    [74.5, 0.35, 5.5],
    [143, 0.18, 4],
    [217, 0.12, 3.2],
    [381, 0.06, 2.4],
  ]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = hz;
    env(g, t, v, 0.02, d);
    osc.connect(g).connect(o);
    osc.start(t);
    osc.stop(t + d + 0.1);
  }
  const n = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 900;
  const g = ctx.createGain();
  env(g, t, 0.12, 0.01, 1.4);
  n.connect(f).connect(g).connect(o);
  n.start(t);
  n.stop(t + 1.5);
}

/** A soft swell for the truth reveal. */
export function swell() {
  chime([4, 7, 9, 12], 0.12);
  drum('up', 0.0, 0.7);
}

// ----------------------------------------------------------------- night bed

const LOOP = [0, 4, 2, 7, 4, 9, 7, 4, 2, 0, 2, 4];

export function startBed() {
  const c = audio();
  if (!c || !master || bedTimer) return;
  bedGain = c.createGain();
  bedGain.gain.value = 0.0001;
  bedGain.connect(master);
  bedGain.gain.setTargetAtTime(0.5, c.currentTime, 2);
  let i = 0;
  const step = () => {
    if (!ctx || !bedGain || ctx.state !== 'running') return void (bedTimer = window.setTimeout(step, 800));
    const t = ctx.currentTime;
    // kalimba, very quiet
    const hz = noteHz(LOOP[i % LOOP.length], 262);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = hz;
    env(g, t, 0.05, 0.004, 1.8);
    osc.connect(g).connect(bedGain);
    osc.start(t);
    osc.stop(t + 2);
    // crickets: short amplitude-modulated chirps
    if (i % 2 === 0) {
      for (let k = 0; k < 3; k++) {
        const ct = t + 0.2 + k * 0.07 + Math.random() * 0.4;
        const co = ctx.createOscillator();
        const cg = ctx.createGain();
        co.frequency.value = 4300 + Math.random() * 500;
        env(cg, ct, 0.012, 0.004, 0.04);
        co.connect(cg).connect(bedGain);
        co.start(ct);
        co.stop(ct + 0.06);
      }
    }
    i++;
    bedTimer = window.setTimeout(step, (i % 4 === 3 ? 1300 : 650) / bedTempo);
  };
  step();
}

export function bedSpeed(x: number) {
  bedTempo = x;
}

export function stopBed() {
  clearTimeout(bedTimer);
  bedTimer = undefined;
  if (bedGain && ctx) {
    const g = bedGain;
    g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.6);
    setTimeout(() => g.disconnect(), 3000);
  }
  bedGain = null;
}

/** Ducks the bed while a voice note plays. */
export function duck(on: boolean) {
  if (bedGain && ctx) bedGain.gain.setTargetAtTime(on ? 0.08 : 0.5, ctx.currentTime, 0.3);
}

// ----------------------------------------------------------------- haptics

export function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
}
