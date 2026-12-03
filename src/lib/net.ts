// The phone/screen side of the Moon Engine connection: a reconnecting
// WebSocket that keeps a local copy of the public and private views,
// applying small deltas from the server, plus server-clock sync.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { apply, type Patch } from '../../shared/diff';
import type { HostAction, PlayerAction, PrivateView, PublicView } from '../../shared/types';

export type Status = 'connecting' | 'open' | 'cloud' | 'gone' | 'kicked';

export interface RoomSnapshot {
  pub: PublicView | null;
  me: PrivateView | null;
  host: boolean;
  status: Status;
}

let offset = 0; // serverNow - clientNow
export const serverNow = () => Date.now() + offset;

function noteServerTime(now: number) {
  const o = now - Date.now();
  // keep the smallest positive-latency estimate, but drift slowly
  offset = offset === 0 ? o : offset * 0.8 + o * 0.2;
}

export function session(): string {
  let s = localStorage.getItem('ml_session');
  if (!s || !/^[A-Za-z0-9_-]{16,64}$/.test(s)) {
    const b = new Uint8Array(18);
    crypto.getRandomValues(b);
    s = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    localStorage.setItem('ml_session', s);
  }
  return s;
}

export const hostToken = (code: string) => localStorage.getItem('ml_host_' + code.toUpperCase());
export const setHostToken = (code: string, t: string) => localStorage.setItem('ml_host_' + code.toUpperCase(), t);

type Pending = { resolve: (r: any) => void; timer: number };

export class Conn {
  snap: RoomSnapshot = { pub: null, me: null, host: false, status: 'connecting' };
  private ws: WebSocket | null = null;
  private listeners = new Set<() => void>();
  private tries = 0;
  private closed = false;
  private seq = 0;
  private pending = new Map<number, Pending>();
  private ping: number | undefined;
  private retry: number | undefined;

  constructor(
    public code: string,
    private as: 'screen' | 'player',
  ) {
    this.open();
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  get = () => this.snap;
  private emit(patch: Partial<RoomSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }

  private open() {
    if (this.closed) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws?room=${encodeURIComponent(this.code)}`);
    this.ws = ws;
    ws.onopen = () => {
      this.tries = 0;
      ws.send(JSON.stringify({ t: 'hello', session: session(), as: this.as, host: hostToken(this.code) ?? undefined }));
      clearInterval(this.ping);
      this.ping = window.setInterval(() => this.raw({ t: 'ping' }), 20_000);
    };
    ws.onmessage = (ev) => {
      let m: any;
      try {
        m = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (m.now) noteServerTime(m.now);
      if (m.t === 'full') this.emit({ pub: m.pub, me: m.me, host: !!m.host, status: 'open' });
      else if (m.t === 'd') {
        const pub = m.p ? apply(this.snap.pub as any, m.p as Patch) : this.snap.pub;
        const me = m.m ? apply(this.snap.me as any, m.m as Patch) : this.snap.me;
        this.emit({ pub: pub as PublicView, me: me as PrivateView | null });
      } else if (m.t === 'res') {
        const p = this.pending.get(m.id);
        if (p) {
          clearTimeout(p.timer);
          this.pending.delete(m.id);
          p.resolve(m);
        }
      } else if (m.t === 'err') {
        if (m.code === 'kicked') {
          this.closed = true;
          this.emit({ status: 'kicked' });
        } else if (m.code === 'no_room') {
          this.closed = true;
          this.emit({ status: 'gone' });
        }
      }
    };
    ws.onclose = () => {
      clearInterval(this.ping);
      if (this.closed) return;
      if (this.snap.status === 'open') this.emit({ status: 'cloud' });
      const delay = Math.min(8000, 400 * 2 ** this.tries++) + Math.random() * 300;
      this.retry = window.setTimeout(() => this.open(), delay);
    };
    ws.onerror = () => ws.close();
  }

  private raw(m: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(m));
      return true;
    }
    return false;
  }

  private request(m: Record<string, unknown>): Promise<{ ok: boolean; error?: string; nudge?: string; retryAt?: number; playerId?: string }> {
    const id = ++this.seq;
    return new Promise((resolve) => {
      if (!this.raw({ ...m, id })) return resolve({ ok: false, error: 'offline' });
      const timer = window.setTimeout(() => {
        this.pending.delete(id);
        resolve({ ok: false, error: 'timeout' });
      }, 8000);
      this.pending.set(id, { resolve, timer });
    });
  }

  join(name: string, gen: string, remote: boolean, geo?: unknown) {
    return this.request({ t: 'join', name, gen, remote, geo });
  }
  act(a: PlayerAction) {
    return this.request({ t: 'act', a });
  }
  host(a: HostAction) {
    return this.request({ t: 'host', a });
  }
  close() {
    this.closed = true;
    clearInterval(this.ping);
    clearTimeout(this.retry);
    this.ws?.close();
  }
}

export function useRoom(code: string, as: 'screen' | 'player') {
  const ref = useRef<Conn | null>(null);
  if (!ref.current || ref.current.code !== code) ref.current = new Conn(code, as);
  const conn = ref.current;
  useEffect(() => () => conn.close(), [conn]);
  const snap = useSyncExternalStore(conn.subscribe, conn.get);
  return { conn, ...snap };
}

/** Re-render every `ms` (for countdowns and time-based choreography). */
export function useNow(ms = 250) {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export async function createRoom(body: { family?: string; demo?: boolean }): Promise<{ code: string; hostToken: string }> {
  const res = await fetch('/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error('create failed');
  const j = await res.json();
  setHostToken(j.code, j.hostToken);
  return j;
}
