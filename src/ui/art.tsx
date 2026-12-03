// Moonlight's drawn world: the moon, original adire-inspired motifs and
// hand-drawn line icons. Everything is inline SVG — crisp at any size, tiny to ship.

import { useId, type CSSProperties, type ReactNode } from 'react';
import type { PublicPlayer } from '../../shared/types';

// ------------------------------------------------------------------ the moon

export type MoonMood = 'calm' | 'bright' | 'flicker' | 'pulse' | 'dim';

export function Moon({ phase = 1, mood = 'calm', size = 320, className = '' }: { phase?: number; mood?: MoonMood; size?: number | string; className?: string }) {
  const p = Math.max(0, Math.min(1, phase));
  // The shadow disc slides away as the moon waxes toward full.
  const shift = 22 + p * 190;
  const shadowOpacity = p >= 0.99 ? 0 : 0.9;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <div className={`moon moon--${mood} ${className}`} style={{ '--moon-size': typeof size === 'number' ? `${size}px` : size } as CSSProperties} aria-hidden="true">
      <div className="moon__glow" />
      <svg className="moon__rings" viewBox="-110 -110 220 220">
        {[78, 90, 102].map((r, i) => (
          <circle key={r} r={r} fill="none" stroke="currentColor" strokeWidth={0.6} strokeDasharray={i === 1 ? '0.6 5' : '1.2 7'} strokeLinecap="round" opacity={0.5 - i * 0.12} />
        ))}
      </svg>
      <svg className="moon__disc" viewBox="-60 -60 120 120">
        <defs>
          <radialGradient id={`mf${uid}`} cx="0.4" cy="0.36" r="0.72">
            <stop offset="0" stopColor="#FFFBEF" />
            <stop offset="0.62" stopColor="#F3EBD3" />
            <stop offset="1" stopColor="#D9C597" />
          </radialGradient>
          <mask id={`mp${uid}`}>
            <circle r="56" fill="#fff" />
            <circle r="57" cx={-shift} cy="-4" fill="#000" style={{ transition: 'cx 2.4s cubic-bezier(.3,.7,.2,1)' }} opacity={shadowOpacity} />
          </mask>
        </defs>
        <circle r="56" fill="#1B2660" opacity="0.55" />
        <g mask={`url(#mp${uid})`}>
          <circle r="56" fill={`url(#mf${uid})`} />
          <g fill="#C8B488" opacity="0.32">
            <circle cx="-14" cy="-12" r="9" />
            <circle cx="16" cy="10" r="6" />
            <circle cx="6" cy="-26" r="3.5" />
            <circle cx="-22" cy="18" r="4.5" />
            <circle cx="26" cy="-14" r="2.5" />
          </g>
          {/* a faint adire stitch circling the face */}
          <circle r="47" fill="none" stroke="#B9A274" strokeOpacity="0.28" strokeWidth="0.8" strokeDasharray="0.8 3.4" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}

// ------------------------------------------------------------------ adire motifs (original)

/** A horizontal band of original adire-inspired motifs: dots, rings, leaves, waves. */
export function AdireBand({ className = '', tone = 'cream' }: { className?: string; tone?: 'cream' | 'gold' }) {
  return <div className={`adire-band adire-band--${tone} ${className}`} aria-hidden="true" />;
}

export function Motif({ kind, size = 48, className = '' }: { kind: 'rings' | 'leaf' | 'sun' | 'wave' | 'dots'; size?: number; className?: string }) {
  const s = { width: size, height: size };
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' as const };
  return (
    <svg viewBox="0 0 48 48" style={s} className={`motif ${className}`} aria-hidden="true">
      {kind === 'rings' && (
        <g {...common}>
          <circle cx="24" cy="24" r="20" strokeDasharray="1 4" />
          <circle cx="24" cy="24" r="13" />
          <circle cx="24" cy="24" r="6.5" />
          <circle cx="24" cy="24" r="1.6" fill="currentColor" />
        </g>
      )}
      {kind === 'leaf' && (
        <g {...common}>
          <path d="M24 6c10 7 10 29 0 36C14 35 14 13 24 6Z" />
          <path d="M24 9v30M24 18l-5-4M24 18l5-4M24 26l-6-4M24 26l6-4M24 34l-5-3M24 34l5-3" />
        </g>
      )}
      {kind === 'sun' && (
        <g {...common}>
          <circle cx="24" cy="24" r="8" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <path key={i} d={`M${24 + Math.cos(a) * 12} ${24 + Math.sin(a) * 12}L${24 + Math.cos(a) * 19} ${24 + Math.sin(a) * 19}`} />;
          })}
        </g>
      )}
      {kind === 'wave' && (
        <g {...common}>
          <path d="M4 16c5-6 10 6 15 0s10 6 15 0 10 6 10 0" />
          <path d="M4 26c5-6 10 6 15 0s10 6 15 0 10 6 10 0" />
          <path d="M4 36c5-6 10 6 15 0s10 6 15 0 10 6 10 0" />
        </g>
      )}
      {kind === 'dots' && (
        <g fill="currentColor">
          {[8, 18, 28, 38].flatMap((x, i) => [8, 18, 28, 38].map((y, j) => <circle key={`${i}${j}`} cx={x + ((j % 2) * 5)} cy={y} r={(i + j) % 3 === 0 ? 2.2 : 1.3} />))}
        </g>
      )}
    </svg>
  );
}

// ------------------------------------------------------------------ line icons

const ICONS: Record<string, ReactNode> = {
  lantern: (
    <>
      <path d="M9 4.5h6M10 4.5V3h4v1.5" />
      <path d="M8.5 7c0-1.4 1-2.5 3.5-2.5S15.5 5.6 15.5 7v9.5c0 1.6-1.2 2.6-3.5 2.6s-3.5-1-3.5-2.6Z" />
      <path d="M8.6 8.2h6.8M8.6 15.4h6.8M12 10.3c.9 1 1.2 2.1 0 3.3-1.2-1.2-.9-2.3 0-3.3Z" />
      <path d="M10 19.2l-.6 1.6h5.2l-.6-1.6" />
    </>
  ),
  almond: (
    <>
      <path d="M12 3.2c4.4 2.6 6.3 7.8 4.6 12.2-1 2.7-2.9 4.9-4.6 5.5-1.7-.6-3.6-2.8-4.6-5.5C5.7 11 7.6 5.8 12 3.2Z" />
      <path d="M12 6.5c-1.6 2.9-1.9 7-.3 11.3" opacity=".7" />
    </>
  ),
  drum: (
    <>
      <path d="M7 4c2 2 2 14 0 16M17 4c-2 2-2 14 0 16" />
      <path d="M7 4c3 1.4 7 1.4 10 0M7 20c3-1.4 7-1.4 10 0" />
      <path d="M8.6 7.5 15.4 16.5M15.4 7.5 8.6 16.5" opacity=".6" />
    </>
  ),
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="8.6" cy="8.6" r="1.1" fill="currentColor" />
      <circle cx="15.4" cy="15.4" r="1.1" fill="currentColor" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M6 11.5c0 3.3 2.7 5.8 6 5.8s6-2.5 6-5.8M12 17.3V21M9 21h6" />
    </>
  ),
  parcel: (
    <>
      <path d="M4.5 9h15v10.5h-15Z" />
      <path d="M3.5 6.2h17V9h-17ZM12 6.2v13.3" />
      <path d="M12 6c-1.8-3.4-5.6-3-4.6-.5.6 1.3 3 1 4.6.5ZM12 6c1.8-3.4 5.6-3 4.6-.5-.6 1.3-3 1-4.6.5Z" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.5c-2.3-1.6-5.2-2-8-1.6v13.4c2.8-.4 5.7 0 8 1.6 2.3-1.6 5.2-2 8-1.6V4.9c-2.8-.4-5.7 0-8 1.6Z" />
      <path d="M12 6.5v13.4" />
    </>
  ),
  moon: <path d="M15.5 3.6A8.6 8.6 0 1 0 20.4 15 7 7 0 0 1 15.5 3.6Z" />,
  share: (
    <>
      <path d="M12 3.5v11M8 7.2 12 3.5l4 3.7" />
      <path d="M6 11H5v9h14v-9h-1" />
    </>
  ),
  pause: <path d="M9 5.5v13M15 5.5v13" />,
  play: <path d="M8 5.2v13.6L18.5 12Z" />,
  skip: (
    <>
      <path d="M6 5.5 14 12l-8 6.5Z" />
      <path d="M17.5 5.5v13" />
    </>
  ),
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="2" />,
  check: <path d="M5 12.5l4.3 4.3L19 7" />,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  arrow: <path d="M4.5 12h14.5M13.5 6.5 19 12l-5.5 5.5" />,
  star: <path d="M12 3.6 14.4 9l5.9.5-4.5 3.9 1.4 5.8L12 16.1l-5.2 3.1 1.4-5.8-4.5-3.9L9.6 9Z" />,
  ear: (
    <>
      <path d="M7.5 9.5a4.5 4.5 0 1 1 9 0c0 2.6-2.3 3.4-2.9 5.4-.4 1.6-.8 4.6-3.3 4.6-1.5 0-2.4-1-2.4-2.4" />
      <path d="M10 9.7a2 2 0 0 1 4 0c0 1.2-1.2 1.4-1.4 2.6" />
    </>
  ),
  pen: (
    <>
      <path d="M15.6 4.6l3.8 3.8L9 18.8l-4.7 1 .9-4.8Z" />
      <path d="M13.6 6.6l3.8 3.8" />
    </>
  ),
  crown: (
    <>
      <path d="M4 17.5 3 7.5l5 4 4-6.5 4 6.5 5-4-1 10Z" />
      <path d="M4.5 20.5h15" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c-3 3.3-3 13.7 0 17M12 3.5c3 3.3 3 13.7 0 17" />
    </>
  ),
  sound: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z" />
      <path d="M15.5 9c1 1 1 5 0 6M18 6.5c2.4 2.6 2.4 8.4 0 11" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19c.6-3.4 2.8-5.3 5.5-5.3s4.9 1.9 5.5 5.3" />
      <circle cx="16.5" cy="9" r="2.4" />
      <path d="M15.3 13.9c2.5-.4 4.6 1.3 5.2 4.3" />
    </>
  ),
  leaf: <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14ZM5 19l7-7" />,
  heart: <path d="M12 19.5S4.5 15 4.5 9.6A3.9 3.9 0 0 1 12 7.9a3.9 3.9 0 0 1 7.5 1.7C19.5 15 12 19.5 12 19.5Z" />,
  qr: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <path d="M14 14h2v2M18 14h2M14 18v2h2M18 18h2v2" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="11.5" height="11.5" rx="2" />
      <path d="M5.5 15.5h-1v-11h11v1" />
    </>
  ),
  spark: <path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3" />,
};

export function Icon({ name, size = 24, className = '', title }: { name: keyof typeof ICONS | string; size?: number; className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`icon ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {ICONS[name]}
    </svg>
  );
}

// ------------------------------------------------------------------ people

export const HUES = ['#E9A84A', '#7FA38A', '#D2775F', '#8FA6E0', '#E0C27A', '#B98C6A', '#6FB3A8', '#D9A0A0', '#A7B86E', '#C79BD0', '#E3B58C', '#9DB4C0'];

export function flag(code?: string): string {
  if (!code || !/^[A-Z]{2}$/.test(code)) return '';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function initials(name: string): string {
  const parts = name.replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean);
  const pick = parts.length > 1 && /^(grandma|grandpa|uncle|auntie|aunt|mama|papa|nana|baba|iya|mum|dad)$/i.test(parts[0]) ? parts[1] : parts[0];
  return (pick?.[0] ?? '?').toUpperCase();
}

export function Avatar({ p, size = 56, lit, showPlace = false, className = '' }: { p: PublicPlayer; size?: number; lit?: boolean; showPlace?: boolean; className?: string }) {
  const hue = HUES[p.hue % HUES.length];
  return (
    <div className={`avatar ${lit ? 'avatar--lit' : ''} ${p.connected ? '' : 'avatar--away'} ${className}`} style={{ '--hue': hue, '--size': `${size}px` } as CSSProperties}>
      <div className="avatar__face">
        <span>{initials(p.name)}</span>
        {p.remote && (
          <span className="avatar__lantern" title="Joining from far away">
            <Icon name="lantern" size={Math.max(14, size * 0.34)} />
          </span>
        )}
      </div>
      {showPlace && (
        <div className="avatar__name">
          <b>{p.name}</b>
          {p.remote && (p.city || p.country) ? (
            <small>
              {p.city ?? ''} {flag(p.country)}
            </small>
          ) : null}
        </div>
      )}
    </div>
  );
}
