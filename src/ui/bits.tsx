import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { serverNow, useNow } from '../lib/net';
import { audio, duck } from '../lib/sound';
import { Icon } from './art';

/** Countdown ring synced to the server's absolute deadline. */
export function Timer({ deadline, startedAt, size = 64, quiet = false }: { deadline: number | null; startedAt: number; size?: number; quiet?: boolean }) {
  const now = useNow(200);
  if (deadline == null) return null;
  const total = Math.max(1, deadline - startedAt);
  const left = Math.max(0, deadline - now);
  const frac = left / total;
  const secs = Math.ceil(left / 1000);
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className={`timer ${secs <= 5 && !quiet ? 'timer--low' : ''}`} style={{ width: size, height: size }} role="timer" aria-label={`${secs} seconds left`}>
      <svg viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="4" strokeDasharray="1.5 4.2" />
        <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} transform="rotate(-90 32 32)" style={{ transition: 'stroke-dashoffset .25s linear' }} />
      </svg>
      <span className="num">{secs}</span>
    </div>
  );
}

/** Big score numbers that roll up. */
export function Counter({ value, className = '', prefix = '' }: { value: number; className?: string; prefix?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const b = value;
    if (a === b) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dur = reduce ? 0 : Math.min(1600, 500 + Math.abs(b - a) / 3);
    let raf = 0;
    const tick = (t: number) => {
      const k = dur ? Math.min(1, (t - start) / dur) : 1;
      const e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (b - a) * e));
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = b;
    };
  }, [value]);
  return (
    <span className={`num ${className}`}>
      {prefix}
      {shown.toLocaleString('en-US')}
    </span>
  );
}

/** Deterministic pseudo-waveform for when decoding is not possible. */
function seededBars(seed: string, n: number) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return Array.from({ length: n }, (_, i) => {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const base = 0.35 + 0.45 * Math.abs(Math.sin(i / 3.1));
    return Math.min(1, base * (0.55 + ((h >>> 0) % 1000) / 1400));
  });
}

const barCache = new Map<string, number[]>();

async function decodeBars(url: string, n: number): Promise<number[] | null> {
  const key = url + n;
  if (barCache.has(key)) return barCache.get(key)!;
  try {
    const c = audio();
    if (!c) return null;
    const buf = await (await fetch(url)).arrayBuffer();
    const data = await c.decodeAudioData(buf);
    const ch = data.getChannelData(0);
    const step = Math.floor(ch.length / n);
    const bars: number[] = [];
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let j = 0; j < step; j += 16) sum += Math.abs(ch[i * step + j] || 0);
      bars.push(sum / (step / 16));
    }
    const max = Math.max(...bars, 0.0001);
    const out = bars.map((b) => Math.max(0.08, Math.min(1, (b / max) ** 0.7)));
    barCache.set(key, out);
    return out;
  } catch {
    return null;
  }
}

/** A voice note with a drawn waveform. */
export function Waveform({
  src,
  bars = 56,
  autoPlay = false,
  loop = false,
  big = false,
  label,
  onEnd,
}: {
  src: string;
  bars?: number;
  autoPlay?: boolean;
  loop?: boolean;
  big?: boolean;
  label?: string;
  onEnd?: () => void;
}) {
  const el = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [prog, setProg] = useState(0);
  const fallback = useMemo(() => seededBars(src, bars), [src, bars]);
  const [shape, setShape] = useState<number[]>(fallback);

  useEffect(() => {
    let live = true;
    decodeBars(src, bars).then((b) => live && b && setShape(b));
    return () => {
      live = false;
    };
  }, [src, bars]);

  useEffect(() => {
    const a = el.current;
    if (!a || !autoPlay) return;
    const p = a.play();
    p?.catch(() => setBlocked(true));
    return () => a.pause();
  }, [src, autoPlay]);

  useEffect(() => {
    duck(playing);
    return () => duck(false);
  }, [playing]);

  const toggle = () => {
    const a = el.current;
    if (!a) return;
    setBlocked(false);
    if (a.paused) void a.play().catch(() => setBlocked(true));
    else a.pause();
  };

  return (
    <div className={`wave ${big ? 'wave--big' : ''} ${playing ? 'wave--on' : ''}`}>
      <button className="wave__btn" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
        <Icon name={playing ? 'pause' : 'play'} size={big ? 34 : 22} />
      </button>
      <div className="wave__bars" aria-hidden="true">
        {shape.map((h, i) => (
          <i key={i} style={{ '--h': h, opacity: i / shape.length <= prog ? 1 : 0.38 } as CSSProperties} />
        ))}
      </div>
      {label && <span className="wave__label">{label}</span>}
      {blocked && (
        <button className="wave__tap" onClick={toggle}>
          Tap to listen
        </button>
      )}
      <audio
        ref={el}
        src={src}
        preload="auto"
        loop={loop}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProg(1);
          onEnd?.();
        }}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          if (a.duration) setProg(a.currentTime / a.duration);
        }}
      />
    </div>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

export function Die({ value, size = 56, tumble = false, style }: { value: number; size?: number; tumble?: boolean; style?: CSSProperties }) {
  return (
    <svg className={`die ${value === 6 ? 'die--six' : ''} ${tumble ? 'die--tumble' : ''}`} viewBox="0 0 100 100" width={size} height={size} style={style} aria-label={`${value}`}>
      <rect x="6" y="6" width="88" height="88" rx="20" />
      {PIPS[value]?.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="8.5" />)}
    </svg>
  );
}

export function useSecondsLeft(deadline: number | null) {
  const now = useNow(250);
  return deadline == null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
}

export const elapsed = (startedAt: number) => serverNow() - startedAt;
