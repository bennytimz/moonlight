// Moonlight — the Moon Engine on Netlify Server.
//
// One long-running Node process holds every live room in memory, runs each
// room's server-authoritative state machine on server timers, and talks to
// the TV and the phones over WebSockets. Room snapshots, Books and voice notes
// are kept in Netlify Blobs, so a cold start picks up exactly where it left off.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import { getStore } from '@netlify/blobs';
import { getContext, onShutdown, onStart, type Config } from '@netlify/server';
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
import { Room, createRoomState, type Deps } from '../../shared/engine.ts';
import { diff } from '../../shared/diff.ts';
import type { Book, Geo, PrivateView, PublicView, RoomState } from '../../shared/types.ts';
import { bookPage, renderOg } from './og.ts';

export const config: Config = {
  includedFiles: ['assets/**', '../../dist/index.html'],
};

// ------------------------------------------------------------------ deps

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function randomId(len: number): string {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHA[bytes[i] % 62];
  return out;
}

const deps: Deps = {
  now: () => Date.now(),
  rand: () => crypto.randomInt(0, 2 ** 32) / 2 ** 32,
  clean: (t) => !matcher.hasMatch(t),
  id: randomId,
};

let storeCache: ReturnType<typeof getStore> | null = null;
function store() {
  storeCache ??= getStore({ name: 'moonlight', consistency: 'strong' });
  return storeCache;
}

const log = (...a: unknown[]) => console.log('[moon]', ...a);

// ------------------------------------------------------------------ rooms

interface Client {
  ws: WebSocket;
  code: string;
  session: string | null;
  pid: string | null;
  host: boolean;
  screen: boolean;
  pub: PublicView | null;
  me: PrivateView | null;
  bucket: number;
  bucketAt: number;
  geo: Geo;
}

interface Live {
  room: Room;
  clients: Set<Client>;
  timer: NodeJS.Timeout | null;
  saveTimer: NodeJS.Timeout | null;
  emptyTimer: NodeJS.Timeout | null;
  savedBook: string | null;
  lastSeq: number;
}

const rooms = new Map<string, Live>();
const loading = new Map<string, Promise<Live | null>>();
const CODE_ALPHA = 'BCDFGHJKLMNPQRSTVWXZ';

function live(state: RoomState): Live {
  const l: Live = { room: new Room(state, deps), clients: new Set(), timer: null, saveTimer: null, emptyTimer: null, savedBook: state.bookId && state.phase.kind === 'book' ? state.bookId : null, lastSeq: state.phase.seq };
  rooms.set(state.code, l);
  return l;
}

async function getRoom(code: string): Promise<Live | null> {
  code = code.toUpperCase();
  const hit = rooms.get(code);
  if (hit) return hit;
  if (!/^[A-Z]{4}$/.test(code)) return null;
  let p = loading.get(code);
  if (!p) {
    p = (async () => {
      try {
        const state = (await store().get(`room/${code}`, { type: 'json' })) as RoomState | null;
        if (!state || rooms.has(code)) return rooms.get(code) ?? null;
        const l = live(state);
        catchUp(l);
        return l;
      } catch (e) {
        log('load failed', code, e);
        return null;
      } finally {
        loading.delete(code);
      }
    })();
    loading.set(code, p);
  }
  return p;
}

/** After a sleep: move past any phase whose deadline expired, then carry on. */
function catchUp(l: Live) {
  const before = l.room.s.phase.seq;
  l.room.tick();
  if (l.room.s.phase.seq !== before) log('caught up', l.room.s.code, l.room.s.phase.kind);
  // With nobody connected yet, hold the night until the family returns.
  if (l.clients.size === 0 && !l.room.s.demo) l.room.autoPause();
  changed(l);
}

async function newCode(): Promise<string> {
  for (let tries = 0; tries < 40; tries++) {
    let code = '';
    const b = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) code += CODE_ALPHA[b[i] % CODE_ALPHA.length];
    if (rooms.has(code)) continue;
    try {
      const prev = (await store().getMetadata(`room/${code}`)) as { metadata?: Record<string, unknown> } | null;
      const updated = Number(prev?.metadata?.updatedAt ?? 0);
      if (prev && Date.now() - updated < 24 * 3600_000) continue;
    } catch {
      /* treat as free */
    }
    return code;
  }
  throw new Error('no codes');
}

// ------------------------------------------------------------------ broadcast

function send(c: Client, msg: unknown) {
  if (c.ws.readyState === c.ws.OPEN) c.ws.send(JSON.stringify(msg));
}

// Views can share arrays with the live engine state, so every view kept as a
// diff baseline is a detached snapshot.
const snap = <T,>(v: T): T => (v == null ? v : (JSON.parse(JSON.stringify(v)) as T));

function sync(l: Live, c: Client, full = false, shared?: PublicView) {
  const pub = shared ?? snap(l.room.publicView());
  const me = c.pid ? snap(l.room.privateView(c.pid)) : null;
  if (full || !c.pub) {
    send(c, { t: 'full', pub, me, host: c.host, now: Date.now() });
  } else {
    const dp = diff(c.pub as any, pub as any);
    const dm = diff(c.me as any, me as any);
    if (dp || dm) send(c, { t: 'd', p: dp ?? undefined, m: dm ?? undefined, now: Date.now() });
  }
  c.pub = pub;
  c.me = me;
}

/** Call after anything in a room may have changed. */
function changed(l: Live) {
  const pub = snap(l.room.publicView());
  for (const c of l.clients) sync(l, c, false, pub);
  schedule(l);
  if (l.room.s.phase.seq !== l.lastSeq) {
    l.lastSeq = l.room.s.phase.seq;
    save(l, 300);
  } else save(l, 2000);
  if (l.room.s.phase.kind === 'book' && l.room.s.bookId && l.savedBook !== l.room.s.bookId) saveBook(l);
}

function schedule(l: Live) {
  if (l.timer) clearTimeout(l.timer);
  l.timer = null;
  const wake = l.room.nextWake();
  if (wake == null) return;
  const ms = Math.max(0, Math.min(wake - Date.now() + 5, 2 ** 31 - 1));
  l.timer = setTimeout(() => {
    l.timer = null;
    if (l.room.tick()) changed(l);
    else schedule(l);
  }, ms);
}

function save(l: Live, delay: number) {
  if (l.saveTimer) return;
  l.saveTimer = setTimeout(() => {
    l.saveTimer = null;
    void flush(l);
  }, delay);
}

async function flush(l: Live) {
  const s = l.room.s;
  try {
    await store().setJSON(`room/${s.code}`, s, { metadata: { updatedAt: s.updatedAt, phase: s.phase.kind, demo: s.demo } });
  } catch (e) {
    log('save failed', s.code, e);
  }
}

async function saveBook(l: Live) {
  const book = l.room.book();
  if (!book) return;
  l.savedBook = book.id;
  try {
    await store().setJSON(`book/${book.id}`, book, { metadata: { created: Date.now(), family: book.family } });
    log('book saved', book.id);
  } catch (e) {
    l.savedBook = null;
    log('book save failed', e);
  }
}

// ------------------------------------------------------------------ HTTP

function geoNow(): Geo {
  try {
    const g = getContext().geo;
    return { country: g?.country?.code, countryName: g?.country?.name, city: g?.city };
  } catch {
    return {};
  }
}

function originNow(req: http.IncomingMessage): string {
  try {
    return getContext().url.origin;
  } catch {
    const proto = (req.headers['x-forwarded-proto'] as string) || 'http';
    return `${proto}://${req.headers.host}`;
  }
}

const limits = new Map<string, { n: number; at: number }>();
function limited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const e = limits.get(key);
  if (!e || now - e.at > windowMs) {
    limits.set(key, { n: 1, at: now });
    if (limits.size > 5000) for (const [k, v] of limits) if (now - v.at > 600_000) limits.delete(k);
    return false;
  }
  e.n++;
  return e.n > max;
}

function ipOf(req: http.IncomingMessage): string {
  try {
    return getContext().ip;
  } catch {
    return (req.headers['x-nf-client-connection-ip'] as string) || req.socket.remoteAddress || 'x';
  }
}

function json(res: http.ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

async function readBody(req: http.IncomingMessage, max: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

const AUDIO_TYPES = new Set(['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/x-m4a']);
const MAX_AUDIO = 600 * 1024;

let shellCache: { html: string; at: number } | null = null;
const SHELL_PATHS = [
  path.join(import.meta.dirname ?? '.', '..', '..', 'dist', 'index.html'),
  path.join(import.meta.dirname ?? '.', 'dist', 'index.html'),
  path.join(process.cwd(), 'dist', 'index.html'),
];
async function shell(origin: string): Promise<string> {
  if (shellCache && Date.now() - shellCache.at < 300_000) return shellCache.html;
  let html = '';
  for (const p of SHELL_PATHS) {
    try {
      html = fs.readFileSync(p, 'utf8');
      break;
    } catch {
      /* next */
    }
  }
  if (!html) {
    const res = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(4000) });
    html = await res.text();
  }
  shellCache = { html, at: Date.now() };
  return html;
}

async function loadBook(id: string): Promise<Book | null> {
  if (!/^[A-Za-z0-9]{20,40}$/.test(id)) return null;
  return (await store().get(`book/${id}`, { type: 'json' })) as Book | null;
}

async function handle(req: http.IncomingMessage, res: http.ServerResponse) {
  const url = new URL(req.url || '/', 'http://x');
  const path = url.pathname;
  const ip = ipOf(req);
  try {
    // --- create a room
    if (path === '/api/rooms' && req.method === 'POST') {
      if (limited('create:' + ip, 12, 60_000)) return json(res, 429, { error: 'slow_down' });
      if (rooms.size >= 500) return json(res, 503, { error: 'busy' });
      const body = await readBody(req, 2048);
      let input: { family?: string; demo?: boolean } = {};
      try {
        input = JSON.parse(body?.toString() || '{}');
      } catch {
        /* defaults */
      }
      const code = await newCode();
      const state = createRoomState(code, { demo: input.demo === true }, deps);
      const l = live(state);
      if (state.demo) l.room.addDemoFamily();
      else if (typeof input.family === 'string') l.room.host({ type: 'family', name: input.family });
      await flush(l);
      schedule(l);
      log('room', code, state.demo ? 'demo' : '');
      return json(res, 201, { code, hostToken: state.hostToken });
    }

    // --- does a room exist?
    let m = path.match(/^\/api\/rooms\/([A-Za-z]{4})$/);
    if (m && req.method === 'GET') {
      if (limited('peek:' + ip, 60, 60_000)) return json(res, 429, { error: 'slow_down' });
      const l = await getRoom(m[1]);
      if (!l) return json(res, 404, { error: 'no_room' });
      return json(res, 200, { code: l.room.s.code, family: l.room.s.family, phase: l.room.s.phase.kind, demo: l.room.s.demo, players: l.room.s.order.length });
    }

    // --- where am I? (used to suggest a far-away seat)
    if (path === '/api/geo') return json(res, 200, geoNow());

    // --- voice notes and hums
    if (path === '/api/audio' && req.method === 'POST') {
      if (limited('audio:' + ip, 20, 60_000)) return json(res, 429, { error: 'slow_down' });
      const code = (url.searchParams.get('room') || '').toUpperCase();
      const session = url.searchParams.get('session') || '';
      const l = await getRoom(code);
      if (!l || !l.room.playerFor(session)) return json(res, 403, { error: 'not_in_room' });
      const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (!AUDIO_TYPES.has(mime)) return json(res, 415, { error: 'audio_type' });
      const duration = Number(req.headers['x-duration'] || 0);
      if (!(duration > 0 && duration <= 31)) return json(res, 400, { error: 'duration' });
      if (Number(req.headers['content-length'] || 0) > MAX_AUDIO) return json(res, 413, { error: 'too_big' });
      const buf = await readBody(req, MAX_AUDIO);
      if (!buf) return json(res, 413, { error: 'too_big' });
      if (buf.length < 200) return json(res, 400, { error: 'too_small' });
      const id = randomId(22);
      await store().set(`audio/${id}`, new Uint8Array(buf).buffer as ArrayBuffer, { metadata: { mime, room: code, duration, created: Date.now() } });
      return json(res, 201, { url: `/api/audio/${id}`, duration });
    }

    m = path.match(/^\/api\/audio\/([A-Za-z0-9]{8,64})$/);
    if (m && (req.method === 'GET' || req.method === 'HEAD')) {
      const got = await store().getWithMetadata(`audio/${m[1]}`, { type: 'arrayBuffer' });
      if (!got) return json(res, 404, { error: 'not_found' });
      const data = Buffer.from(got.data as ArrayBuffer);
      const mime = String(got.metadata?.mime || 'audio/webm');
      const base = { 'content-type': mime, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=31536000, immutable' };
      const range = String(req.headers.range || '').match(/^bytes=(\d*)-(\d*)$/);
      if (range) {
        const start = range[1] ? Number(range[1]) : Math.max(0, data.length - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
        if (start >= data.length || start > end) {
          res.writeHead(416, { 'content-range': `bytes */${data.length}` });
          return res.end();
        }
        res.writeHead(206, { ...base, 'content-range': `bytes ${start}-${end}/${data.length}`, 'content-length': String(end - start + 1) });
        return res.end(req.method === 'HEAD' ? undefined : data.subarray(start, end + 1));
      }
      res.writeHead(200, { ...base, 'content-length': String(data.length) });
      return res.end(req.method === 'HEAD' ? undefined : data);
    }

    // --- the Book
    m = path.match(/^\/api\/book\/([A-Za-z0-9]+)$/);
    if (m) {
      if (limited('book:' + ip, 120, 60_000)) return json(res, 429, { error: 'slow_down' });
      const book = await loadBook(m[1]);
      if (!book) return json(res, 404, { error: 'not_found' });
      return json(res, 200, book, { 'cache-control': 'public, max-age=60' });
    }

    m = path.match(/^\/og\/book\/([A-Za-z0-9]+)\.png$/);
    if (m) {
      const id = m[1];
      const cached = await store().get(`og/${id}`, { type: 'arrayBuffer' }).catch(() => null);
      let png: Buffer;
      if (cached) png = Buffer.from(cached as ArrayBuffer);
      else {
        const book = await loadBook(id);
        if (!book) return json(res, 404, { error: 'not_found' });
        png = await renderOg(book);
        await store().set(`og/${id}`, new Uint8Array(png).buffer as ArrayBuffer).catch(() => {});
      }
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable', 'content-length': String(png.length) });
      return res.end(png);
    }

    m = path.match(/^\/book\/([A-Za-z0-9]+)\/?$/);
    if (m) {
      const origin = originNow(req);
      const [html, book] = await Promise.all([shell(origin), loadBook(m[1])]);
      res.writeHead(book ? 200 : 404, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60' });
      return res.end(bookPage(html, book, origin, m[1]));
    }

    if (path === '/api/health') return json(res, 200, { ok: true, rooms: rooms.size, up: Math.round(process.uptime()) });

    // --- everything else: the app shell (it renders its own 404 page)
    const html = await shell(originNow(req)).catch(() => '<!doctype html><title>Moonlight</title><p>The moon is behind a cloud.</p>');
    const app = /^\/(room\/[A-Za-z]{4}(\/screen)?|traditions|how-it-works)\/?$/.test(path);
    res.writeHead(app ? 200 : 404, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(html);
  } catch (e) {
    log('error', path, e);
    if (!res.headersSent) json(res, 500, { error: 'server' });
    else res.end();
  }
}

// ------------------------------------------------------------------ WebSockets

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 8 * 1024,
  perMessageDeflate: { threshold: 256, zlibDeflateOptions: { level: 6 }, serverNoContextTakeover: false, clientNoContextTakeover: true },
});

const server = http.createServer((req, res) => void handle(req, res));

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url || '/', 'http://x');
  if (url.pathname !== '/ws') return socket.destroy();
  const code = (url.searchParams.get('room') || '').toUpperCase();
  let geo = geoNow();
  // Local development only: lets the e2e/video scripts seat a relative "far away".
  const devGeo = process.env.NETLIFY_DEV === 'true' ? req.headers['x-moonlight-dev-geo'] : undefined;
  if (typeof devGeo === 'string') {
    const [country, countryName, city] = devGeo.split('|');
    geo = { country, countryName, city };
  }
  wss.handleUpgrade(req, socket, head, (ws) => void attach(ws, code, geo));
});

async function attach(ws: WebSocket, code: string, geo: Geo) {
  const l = await getRoom(code);
  if (!l) {
    ws.send(JSON.stringify({ t: 'err', code: 'no_room' }));
    return ws.close(4004, 'no_room');
  }
  const c: Client = { ws, code: l.room.s.code, session: null, pid: null, host: false, screen: false, pub: null, me: null, bucket: 30, bucketAt: Date.now(), geo };
  l.clients.add(c);
  if (l.emptyTimer) clearTimeout(l.emptyTimer);
  l.emptyTimer = null;
  let alive = true;
  ws.on('pong', () => (alive = true));
  const hb = setInterval(() => {
    if (!alive) return ws.terminate();
    alive = false;
    ws.ping();
  }, 25_000);

  ws.on('message', (raw) => {
    // token bucket: 30 burst, 6 per second
    const now = Date.now();
    c.bucket = Math.min(30, c.bucket + ((now - c.bucketAt) / 1000) * 6);
    c.bucketAt = now;
    if (c.bucket < 1) return send(c, { t: 'err', code: 'slow_down' });
    c.bucket -= 1;
    let msg: any;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    try {
      onMessage(l, c, msg);
    } catch (e) {
      log('msg error', e);
    }
  });

  ws.on('close', () => {
    clearInterval(hb);
    l.clients.delete(c);
    if (c.pid && ![...l.clients].some((o) => o.pid === c.pid)) {
      l.room.setConnected(c.pid, false);
      changed(l);
    }
    if (l.clients.size === 0) {
      // Everyone left: pause the night after a grace period, keep the snapshot.
      l.emptyTimer = setTimeout(() => {
        if (l.clients.size) return;
        if (!l.room.s.demo && l.room.autoPause()) changed(l);
        void flush(l);
        if (l.room.s.phase.kind === 'book' || l.room.s.demo) evictLater(l);
      }, 60_000);
    }
  });
}

function evictLater(l: Live) {
  setTimeout(() => {
    if (l.clients.size) return;
    if (l.timer) clearTimeout(l.timer);
    rooms.delete(l.room.s.code);
  }, 10 * 60_000);
}

function onMessage(l: Live, c: Client, msg: any) {
  const room = l.room;
  switch (msg.t) {
    case 'ping':
      return send(c, { t: 'pong', now: Date.now(), id: msg.id });

    case 'hello': {
      const session = typeof msg.session === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(msg.session) ? msg.session : null;
      c.session = session;
      c.screen = msg.as === 'screen';
      c.host = typeof msg.host === 'string' && msg.host.length > 10 && crypto.timingSafeEqual(Buffer.from(msg.host.padEnd(64).slice(0, 64)), Buffer.from(room.s.hostToken.padEnd(64).slice(0, 64)));
      if (session && room.s.kickedSessions.includes(session)) {
        send(c, { t: 'err', code: 'kicked' });
        return c.ws.close(4003, 'kicked');
      }
      if (session && !c.screen) {
        const pid = room.playerFor(session);
        if (pid) {
          c.pid = pid;
          room.setConnected(pid, true);
        }
      }
      if (room.autoResume()) log('resumed', room.s.code);
      sync(l, c, true);
      return changed(l);
    }

    case 'join': {
      if (!c.session || c.screen) return send(c, { t: 'res', id: msg.id, ok: false, error: 'bad_session' });
      const geo: Geo = c.geo.country ? c.geo : sanitizeGeo(msg.geo);
      const r = room.join(c.session, { name: msg.name, gen: msg.gen, remote: msg.remote }, geo);
      if (r.ok && r.playerId) c.pid = r.playerId;
      send(c, { t: 'res', id: msg.id, ...r });
      return changed(l);
    }

    case 'act': {
      if (!c.pid) return send(c, { t: 'res', id: msg.id, ok: false, error: 'not_joined' });
      const r = room.act(c.pid, msg.a);
      send(c, { t: 'res', id: msg.id, ...r });
      return changed(l);
    }

    case 'host': {
      if (!c.host) return send(c, { t: 'res', id: msg.id, ok: false, error: 'not_host' });
      const a = msg.a;
      const kickedPid = a?.type === 'kick' ? a.playerId : null;
      const r = room.host(a);
      send(c, { t: 'res', id: msg.id, ...r });
      if (r.ok && kickedPid) {
        for (const o of l.clients)
          if (o.pid === kickedPid) {
            send(o, { t: 'err', code: 'kicked' });
            o.pid = null;
            o.ws.close(4003, 'kicked');
          }
      }
      return changed(l);
    }
  }
}

function sanitizeGeo(g: any): Geo {
  if (!g || typeof g !== 'object') return {};
  const s = (v: unknown, n: number) => (typeof v === 'string' && v.length <= n ? v : undefined);
  return { country: s(g.country, 2), countryName: s(g.countryName, 60), city: s(g.city, 60) };
}

// ------------------------------------------------------------------ lifecycle

onStart(async () => {
  // Wake-up: restore rooms that were mid-night when the server last slept.
  try {
    const { blobs } = await store().list({ prefix: 'room/' });
    const recent: string[] = [];
    await Promise.all(
      blobs.slice(-200).map(async (b) => {
        const meta = await store().getMetadata(b.key).catch(() => null);
        const md = (meta?.metadata ?? {}) as Record<string, unknown>;
        if (md.phase === 'book' || md.demo === true) return;
        if (Date.now() - Number(md.updatedAt ?? 0) > 6 * 3600_000) return;
        recent.push(b.key.slice(5));
      }),
    );
    for (const code of recent) await getRoom(code);
    log(`awake, restored ${recent.length} room(s)`);
  } catch (e) {
    log('restore skipped', e);
  }
});

onShutdown(async ({ drained }) => {
  await Promise.all([...rooms.values()].map((l) => flush(l)));
  for (const l of rooms.values()) for (const c of l.clients) c.ws.close(1012, 'moon_setting');
  await drained;
});

export default server;
