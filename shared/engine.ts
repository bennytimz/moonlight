// The Moon Engine: a server-authoritative state machine for one Moonlight room.
// Pure TypeScript with injected clock, randomness and profanity check, so the
// Netlify Server, the tests and Demo Night all run exactly the same rules.

import type {
  ActionResult,
  AlmondState,
  Answer,
  Book,
  BookStory,
  Gen,
  Geo,
  HostAction,
  HumRound,
  Moment,
  NightLength,
  PakkeRound,
  Parcel,
  PhaseKind,
  Player,
  PlayerAction,
  PrivateView,
  PublicPlayer,
  PublicView,
  RiddleRound,
  RoomState,
  RoundKind,
  TTTRound,
  TvnRound,
} from './types.ts';
import { GENS } from './types.ts';
import { TTT_PROMPTS, fillName, possessive } from './content/ttt.ts';
import { TVN_PROMPTS, HUM_PROMPTS, RIDDLES } from './content/packs.ts';
import { DEMO_FAMILY, DEMO_HUM, DEMO_PLAN, DEMO_RIDDLE_ID, DEMO_TIMES, DEMO_TTT, DEMO_TVN, demoPlan } from './content/demo.ts';

export interface Deps {
  now: () => number;
  rand: () => number;
  /** Returns true when the text is clean enough for a family table. */
  clean: (text: string) => boolean;
  id: (len: number) => string;
}

export const TIMES = {
  opening: 45,
  intro: 5,
  pakkeIntro: 10,
  write: 60,
  vote: 30,
  almondGuess: 12,
  almondReveal: 8,
  story: 45,
  scores: 7,
  riddle: 20,
  riddleReveal: 9,
  humRecord: 60,
  humGuess: 45,
  humJudge: 30,
  humReveal: 10,
  tvnAnswer: 30,
  tvnReveal: 8,
  pakkePile: 60,
  steal: [45, 90] as [number, number],
  crown: 12,
};

export const PLANS: Record<NightLength, RoundKind[]> = {
  short: ['ttt', 'ttt', 'riddle', 'pakke'],
  full: ['ttt', 'ttt', 'ttt', 'riddle', 'hum', 'tvn', 'ttt', 'ttt', 'pakke'],
};

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
export const ROLL_GAP_MS = 1200;
export const NUDGE_TOO_TRUE = 'Too close to the truth — make it a lie!';

export const POINTS = {
  findTruth: 1000,
  fooled: 500,
  subjectPerMiss: 300,
  almondHeist: 500,
  almondSpotted: 200,
  riddleMax: 1000,
  riddleMin: 200,
  humRight: 800,
  humClose: 400,
  humSubjectPerRight: 200,
  tvn: [1000, 600, 300],
  parcel: 1500,
};

const WEIGHT: Record<Gen, number> = { elder: 3, parent: 2.4, grownup: 1.3, young: 1 };

// ------------------------------------------------------------------ helpers

export function normalise(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\b(a|an|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** True when a fake is the truth in disguise. */
export function tooClose(fake: string, truth: string): boolean {
  const a = normalise(fake);
  const b = normalise(truth);
  if (!a || !b) return false;
  if (a === b) return true;
  return a.length > 5 && lev(a, b) <= 1;
}

export function cleanText(t: unknown, max: number): string | null {
  if (typeof t !== 'string') return null;
  const s = t.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s || s.length > max) return null;
  return s;
}

function fill(text: string, names: Record<string, string>): string {
  let out = text;
  for (const [k, v] of Object.entries(names)) {
    out = out.replace(new RegExp(`\\{${k}\\}(’s|'s)`, 'g'), possessive(v)).replace(new RegExp(`\\{${k}\\}`, 'g'), v);
  }
  return out;
}

function validAudioUrl(u: unknown): u is string {
  return typeof u === 'string' && (/^\/api\/audio\/[A-Za-z0-9_-]{8,64}$/.test(u) || /^\/demo\/[a-z0-9-]+\.(mp3|ogg|webm|m4a)$/.test(u));
}

export function createRoomState(code: string, opts: { family?: string; demo?: boolean }, d: Deps): RoomState {
  const now = d.now();
  return {
    v: 1,
    code,
    createdAt: now,
    updatedAt: now,
    hostToken: d.id(24),
    family: opts.family || 'Our Family',
    length: 'full',
    demo: !!opts.demo,
    players: {},
    order: [],
    sessions: {},
    kickedSessions: [],
    aloAnswered: [],
    plan: [],
    roundIndex: -1,
    roundNo: 0,
    phase: { kind: 'lobby', seq: 0, startedAt: now, deadline: null },
    paused: null,
    round: null,
    lastSubject: null,
    usedPrompts: [],
    moments: [],
    stories: [],
    hums: [],
    thenNow: [],
    riddles: [],
    bestHeist: null,
    bookId: null,
    bots: [],
    emptySince: null,
    seq: 0,
  };
}

// ------------------------------------------------------------------ the room

export class Room {
  s: RoomState;
  private d: Deps;
  constructor(s: RoomState, d: Deps) {
    this.s = s;
    this.d = d;
  }

  private get now() {
    return this.d.now();
  }
  private get T() {
    return this.s.demo ? { ...TIMES, ...DEMO_TIMES } : TIMES;
  }
  private rint(n: number) {
    return Math.floor(this.d.rand() * n);
  }
  private pick<T>(arr: T[]): T {
    return arr[this.rint(arr.length)];
  }
  private shuffle<T>(arr: T[]): T[] {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.rint(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  private touch() {
    this.s.updatedAt = this.now;
  }

  get players(): Player[] {
    return this.s.order.map((id) => this.s.players[id]).filter(Boolean);
  }
  private connected(ids: string[]): string[] {
    return ids.filter((id) => this.s.players[id]?.connected);
  }
  private name(id: string | null | undefined): string {
    return (id && this.s.players[id]?.name) || 'Someone';
  }

  // -------------------------------------------------------------- seats

  join(session: string, input: { name?: unknown; gen?: unknown; remote?: unknown }, geo: Geo): ActionResult & { playerId?: string } {
    if (typeof session !== 'string' || session.length < 16 || session.length > 64) return { ok: false, error: 'bad_session' };
    if (this.s.kickedSessions.includes(session)) return { ok: false, error: 'kicked' };
    const existing = this.s.sessions[session];
    if (existing && this.s.players[existing]) {
      this.s.players[existing].connected = true;
      this.touch();
      return { ok: true, playerId: existing };
    }
    const humans = this.players.filter((p) => !p.bot).length;
    if (this.s.demo && humans >= 1) return { ok: false, error: 'demo_full' };
    if (this.players.length >= MAX_PLAYERS) return { ok: false, error: 'full' };
    if (this.s.phase.kind === 'book') return { ok: false, error: 'ended' };
    let name = cleanText(input.name, 24);
    if (!name) return { ok: false, error: 'name' };
    if (!this.d.clean(name)) return { ok: false, error: 'name_rude' };
    const gen = GENS.includes(input.gen as Gen) ? (input.gen as Gen) : null;
    if (!gen) return { ok: false, error: 'gen' };
    const taken = new Set(this.players.map((p) => p.name.toLowerCase()));
    if (taken.has(name.toLowerCase())) {
      let n = 2;
      while (taken.has(`${name} ${n}`.toLowerCase())) n++;
      name = `${name} ${n}`;
    }
    const id = 'p_' + this.d.id(8);
    const usedHues = new Set(this.players.map((p) => p.hue));
    let hue = 0;
    while (usedHues.has(hue) && hue < 11) hue++;
    this.s.players[id] = {
      id,
      name,
      gen,
      score: 0,
      connected: true,
      remote: input.remote === true,
      geo: { country: geo.country, countryName: geo.countryName, city: geo.city },
      mic: false,
      hue,
      joinedAt: this.now,
      subjectCount: 0,
    };
    this.s.order.push(id);
    this.s.sessions[session] = id;
    this.touch();
    if (this.s.demo && this.s.phase.kind === 'lobby') this.startNight('short');
    return { ok: true, playerId: id };
  }

  addDemoFamily() {
    for (const m of DEMO_FAMILY) {
      this.s.players[m.id] = { id: m.id, name: m.name, gen: m.gen, score: 0, connected: true, remote: m.remote, geo: m.geo, mic: true, bot: true, hue: m.hue, joinedAt: this.now, subjectCount: 0 };
      this.s.order.push(m.id);
    }
    this.s.family = 'The Adébáyọ̀ Family';
  }

  playerFor(session: string): string | null {
    const id = this.s.sessions[session];
    return id && this.s.players[id] ? id : null;
  }

  setConnected(pid: string, on: boolean) {
    const p = this.s.players[pid];
    if (p && !p.bot && p.connected !== on) {
      p.connected = on;
      this.touch();
      if (!on) this.checkEarly();
    }
  }

  // -------------------------------------------------------------- phases

  private enter(kind: PhaseKind, seconds: number | null) {
    const now = this.now;
    this.s.seq++;
    this.s.phase = { kind, seq: this.s.seq, startedAt: now, deadline: seconds == null ? null : now + Math.round(seconds * 1000) };
    this.s.bots = [];
    if (this.s.demo) {
      for (const b of demoPlan(this.s, kind)) this.s.bots.push({ at: now + b.delay, playerId: b.pid, phaseSeq: this.s.seq, action: b.action });
    }
    if (this.s.paused) {
      this.s.paused = { remaining: seconds == null ? null : seconds * 1000, auto: this.s.paused.auto };
      this.s.phase.deadline = null;
    }
    this.touch();
  }

  /** Bring the deadline forward once everyone is in. */
  private soon(ms = 1200) {
    const p = this.s.phase;
    if (this.s.paused) {
      if (this.s.paused.remaining != null) this.s.paused.remaining = Math.min(this.s.paused.remaining, ms);
      return;
    }
    if (p.deadline != null) p.deadline = Math.min(p.deadline, this.now + ms);
  }

  private startNight(length: NightLength) {
    this.s.length = length;
    this.s.plan = this.s.demo ? [...DEMO_PLAN] : [...PLANS[length]];
    this.s.roundIndex = -1;
    this.s.aloAnswered = [];
    this.enter('opening', this.T.opening);
  }

  /** Runs due bot moves and any expired deadlines. Safe to call any time. */
  tick(): boolean {
    let changed = false;
    const now = this.now;
    if (this.s.bots.length) {
      const due = this.s.bots.filter((b) => b.at <= now && b.phaseSeq === this.s.phase.seq);
      if (due.length && !this.s.paused) {
        this.s.bots = this.s.bots.filter((b) => !due.includes(b) && b.phaseSeq === this.s.phase.seq);
        for (const b of due) {
          if (b.phaseSeq !== this.s.phase.seq) continue;
          this.act(b.playerId, b.action);
          changed = true;
        }
      }
    }
    let guard = 0;
    while (!this.s.paused && this.s.phase.deadline != null && this.s.phase.deadline <= this.now && guard++ < 40) {
      this.advance();
      changed = true;
    }
    return changed;
  }

  nextWake(): number | null {
    if (this.s.paused) return null;
    let t = this.s.phase.deadline;
    for (const b of this.s.bots) if (b.phaseSeq === this.s.phase.seq && (t == null || b.at < t)) t = b.at;
    return t;
  }

  advance(): void {
    const r = this.s.round;
    switch (this.s.phase.kind) {
      case 'lobby':
        return;
      case 'opening':
        return this.nextRound();
      case 'intro':
        return this.beginRound();
      case 'ttt_write':
        return this.toVote();
      case 'ttt_vote':
        return this.tttReveal();
      case 'ttt_reveal':
        return (r as TTTRound).almond.holderId && this.s.players[(r as TTTRound).almond.holderId!] ? this.enter('almond_guess', this.T.almondGuess) : this.enter('story', this.T.story);
      case 'almond_guess':
        this.scoreAlmond();
        return this.enter('almond_reveal', this.T.almondReveal);
      case 'almond_reveal':
        return r?.kind === 'ttt' ? this.enter('story', this.T.story) : this.enter('scores', this.T.scores);
      case 'story':
      case 'story_share':
        return this.enter('scores', this.T.scores);
      case 'riddle':
        this.scoreRiddle();
        return this.enter('riddle_reveal', this.T.riddleReveal);
      case 'riddle_reveal':
        return this.enter('scores', this.T.scores);
      case 'hum_record':
        (r as HumRound).skipped = true;
        return this.enter('scores', 4);
      case 'hum_guess':
        if (!Object.keys((r as HumRound).guesses).length) return this.humReveal();
        return this.enter('hum_judge', this.T.humJudge);
      case 'hum_judge':
        return this.humReveal();
      case 'hum_reveal':
        return this.enter('scores', this.T.scores);
      case 'tvn_answer':
        return this.tvnReveal();
      case 'tvn_reveal': {
        const t = r as TvnRound;
        return t.almond.holderId && this.s.players[t.almond.holderId] ? this.enter('almond_guess', this.T.almondGuess) : this.enter('scores', this.T.scores);
      }
      case 'scores':
        return this.nextRound();
      case 'pakke_intro':
        return this.enter('pakke_pile', this.T.pakkePile);
      case 'pakke_pile':
        return this.startSteal();
      case 'pakke_steal':
        return this.endPakke();
      case 'pakke_unwrap':
        return this.crown();
      case 'crown':
        return this.finish();
      case 'book':
        return;
    }
  }

  private nextRound(): void {
    this.s.roundIndex++;
    if (this.s.roundIndex >= this.s.plan.length) return this.crown();
    const kind = this.s.plan[this.s.roundIndex];
    const ok =
      kind === 'ttt' ? this.setupTTT() : kind === 'riddle' ? this.setupRiddle() : kind === 'hum' ? this.setupHum() : kind === 'tvn' ? this.setupTvn() : this.setupPakke();
    if (!ok) return this.nextRound();
    this.enter('intro', kind === 'pakke' ? this.T.pakkeIntro : this.T.intro);
  }

  private beginRound() {
    const k = this.s.round?.kind;
    if (k === 'ttt') this.enter('ttt_write', this.T.write);
    else if (k === 'riddle') this.enter('riddle', this.T.riddle);
    else if (k === 'hum') this.enter('hum_record', this.T.humRecord);
    else if (k === 'tvn') this.enter('tvn_answer', this.T.tvnAnswer);
    else if (k === 'pakke') this.enter('pakke_pile', this.T.pakkePile);
    else this.nextRound();
  }

  // -------------------------------------------------------------- Tell Me True

  private chooseSubject(exclude: string[] = []): Player | null {
    const pool = this.players.filter((p) => !exclude.includes(p.id));
    if (!pool.length) return null;
    const notLast = pool.filter((p) => p.id !== this.s.lastSubject);
    const cands = notLast.length ? notLast : pool;
    const weights = cands.map((p) => WEIGHT[p.gen] / (1 + p.subjectCount * 1.5) * (p.connected ? 1 : 0.15));
    const total = weights.reduce((a, b) => a + b, 0);
    let x = this.d.rand() * total;
    for (let i = 0; i < cands.length; i++) {
      x -= weights[i];
      if (x <= 0) return cands[i];
    }
    return cands[cands.length - 1];
  }

  private newAlmond(exclude: string[]): AlmondState {
    const pool = this.players.filter((p) => !exclude.includes(p.id));
    const conn = pool.filter((p) => p.connected);
    const holder = conn.length ? this.pick(conn) : pool.length ? this.pick(pool) : null;
    return { holderId: holder?.id ?? null, played: false, guesses: {} };
  }

  private setupTTT(): boolean {
    if (this.players.length < 2) return false;
    if (this.s.demo && !this.s.usedPrompts.includes('demo_ttt')) {
      this.s.usedPrompts.push('demo_ttt');
      const viewer = this.players.find((p) => !p.bot);
      this.s.round = {
        kind: 'ttt',
        subjectId: DEMO_TTT.subject,
        promptId: 'demo_ttt',
        question: DEMO_TTT.question,
        truth: null,
        fakes: {},
        answers: [],
        votes: {},
        almond: { holderId: viewer?.id ?? 'b_dad', played: false, guesses: {} },
        story: null,
        storyDone: false,
        gains: {},
        houseLie: DEMO_TTT.houseLie,
      };
      this.s.players[DEMO_TTT.subject].subjectCount++;
      this.s.lastSubject = DEMO_TTT.subject;
      return true;
    }
    const subject = this.chooseSubject();
    if (!subject) return false;
    let pool = TTT_PROMPTS.filter((p) => p.gens.includes(subject.gen) && !this.s.usedPrompts.includes(p.id));
    if (!pool.length) pool = TTT_PROMPTS.filter((p) => !this.s.usedPrompts.includes(p.id));
    if (!pool.length) pool = TTT_PROMPTS;
    const prompt = this.pick(pool);
    this.s.usedPrompts.push(prompt.id);
    subject.subjectCount++;
    this.s.lastSubject = subject.id;
    this.s.round = {
      kind: 'ttt',
      subjectId: subject.id,
      promptId: prompt.id,
      question: fillName(prompt.text, subject.name),
      truth: null,
      fakes: {},
      answers: [],
      votes: {},
      almond: this.newAlmond([subject.id]),
      story: null,
      storyDone: false,
      gains: {},
      houseLie: prompt.lie,
    };
    return true;
  }

  private toVote() {
    const r = this.s.round as TTTRound;
    if (!r.truth || !this.s.players[r.subjectId]) {
      r.skipped = true;
      return this.enter('scores', 5);
    }
    const groups = new Map<string, Answer>();
    for (const [pid, text] of Object.entries(r.fakes)) {
      if (!this.s.players[pid] || tooClose(text, r.truth)) continue;
      const key = normalise(text);
      const g = groups.get(key);
      if (g) g.authors.push(pid);
      else groups.set(key, { id: '', text, authors: [pid], truth: false });
    }
    const answers: Answer[] = [{ id: '', text: r.truth, authors: [], truth: true }, ...groups.values()];
    if (answers.length < 4 && r.houseLie && !tooClose(r.houseLie, r.truth) && ![...groups.keys()].includes(normalise(r.houseLie)))
      answers.push({ id: '', text: r.houseLie, authors: ['moon'], truth: false });
    r.answers = this.shuffle(answers).map((a, i) => ({ ...a, id: 'a' + i }));
    this.enter('ttt_vote', this.T.vote);
  }

  private voters(r: TTTRound): string[] {
    return this.s.order.filter((id) => id !== r.subjectId);
  }

  private tttReveal() {
    const r = this.s.round as TTTRound;
    const g: Record<string, number> = {};
    const add = (id: string, n: number) => {
      if (!this.s.players[id]) return;
      g[id] = (g[id] ?? 0) + n;
    };
    let misses = 0;
    const fooledBy: Record<string, number> = {};
    for (const [voter, aid] of Object.entries(r.votes)) {
      const a = r.answers.find((x) => x.id === aid);
      if (!a || !this.s.players[voter]) continue;
      if (a.truth) add(voter, POINTS.findTruth);
      else {
        misses++;
        fooledBy[aid] = (fooledBy[aid] ?? 0) + 1;
        for (const author of a.authors) if (author !== 'moon') add(author, POINTS.fooled);
      }
    }
    add(r.subjectId, misses * POINTS.subjectPerMiss);
    r.gains = g;
    for (const [id, n] of Object.entries(g)) this.s.players[id].score += n;

    // keepsakes
    const subj = this.name(r.subjectId);
    let best: BookStory['bestFake'];
    for (const a of r.answers) {
      const n = fooledBy[a.id] ?? 0;
      if (!a.truth && a.authors[0] !== 'moon' && n > 0 && (!best || n > best.fooled))
        best = { text: a.text, author: a.authors.map((x) => this.name(x)).join(' & '), fooled: n };
    }
    this.s.stories.push({ question: r.question, subject: subj, truth: r.truth!, bestFake: best });
    this.s.moments.push({ kind: 'truth', title: r.question, body: r.truth!, by: subj, weight: 3 });
    if (best) this.s.moments.push({ kind: 'fake', title: `The lie that fooled ${best.fooled}`, body: best.text, by: best.author, weight: 2 + best.fooled });

    const fakes = r.answers.filter((a) => !a.truth).length;
    const step = this.s.demo ? 2.5 : 3.4;
    r.revealStep = step * 1000;
    this.enter('ttt_reveal', 3.5 + fakes * step + (this.s.demo ? 5 : 6.5));
  }

  // -------------------------------------------------------------- the almond

  private scoreAlmond() {
    const r = this.s.round as TTTRound | TvnRound;
    const al = r.almond;
    const holder = al.holderId;
    if (!holder || !this.s.players[holder]) return;
    const eligible = this.s.order.filter((id) => id !== holder);
    const correct = eligible.filter((id) => al.guesses[id] === holder);
    al.correct = correct;
    al.fooledMajority = eligible.length - correct.length > eligible.length / 2;
    const base = r.gains[holder] ?? 0;
    al.doubled = al.played ? base : 0;
    al.bonus = al.fooledMajority ? POINTS.almondHeist : 0;
    const add = (id: string, n: number) => {
      if (!n || !this.s.players[id]) return;
      r.gains[id] = (r.gains[id] ?? 0) + n;
      this.s.players[id].score += n;
    };
    add(holder, al.doubled + al.bonus);
    for (const id of correct) add(id, POINTS.almondSpotted);
    const heist = al.doubled + al.bonus;
    const fooledN = eligible.length - correct.length;
    if (heist > 0 && (!this.s.bestHeist || heist > this.s.bestHeist.score)) {
      const text = al.played
        ? `Played the almond in secret, doubled to +${base * 2}, and slipped past ${fooledN} of ${eligible.length}.`
        : `Held the almond all round and slipped past ${fooledN} of ${eligible.length}.`;
      this.s.bestHeist = { holder: this.name(holder), text, score: heist };
      this.s.moments.push({ kind: 'almond', title: 'The almond heist', body: text, by: this.name(holder), weight: 2 });
    }
  }

  // -------------------------------------------------------------- riddle

  private setupRiddle(): boolean {
    let riddle = this.s.demo ? RIDDLES.find((x) => x.id === DEMO_RIDDLE_ID)! : undefined;
    if (!riddle) {
      let pool = RIDDLES.filter((x) => !this.s.usedPrompts.includes(x.id));
      if (!pool.length) pool = RIDDLES;
      riddle = this.pick(pool);
    }
    this.s.usedPrompts.push(riddle.id);
    this.s.round = { kind: 'riddle', riddleId: riddle.id, order: this.shuffle([0, 1, 2, 3]), answers: {}, gains: {} };
    return true;
  }

  private scoreRiddle() {
    const r = this.s.round as RiddleRound;
    const riddle = RIDDLES.find((x) => x.id === r.riddleId)!;
    const start = this.s.phase.startedAt;
    const span = this.T.riddle * 1000;
    for (const [pid, a] of Object.entries(r.answers)) {
      if (!this.s.players[pid]) continue;
      if (r.order[a.choice] !== riddle.answer) continue;
      const frac = Math.max(0, Math.min(1, 1 - (a.at - start) / span));
      const pts = Math.round((POINTS.riddleMin + (POINTS.riddleMax - POINTS.riddleMin) * frac) / 10) * 10;
      r.gains[pid] = pts;
      this.s.players[pid].score += pts;
    }
    this.s.riddles.push({ question: riddle.q, answer: riddle.options[riddle.answer] });
  }

  // -------------------------------------------------------------- the hum

  private setupHum(): boolean {
    if (this.s.demo) {
      this.s.round = { kind: 'hum', subjectId: DEMO_HUM.subject, prompt: DEMO_HUM.prompt, audioUrl: null, duration: 0, caption: null, guesses: {}, judged: null, gains: {} };
      return true;
    }
    const withMic = this.players.filter((p) => p.mic && p.connected);
    if (!withMic.length || this.players.length < 2) return false;
    const older = withMic.filter((p) => p.gen === 'elder' || p.gen === 'parent');
    const subject = this.pick(older.length ? older : withMic);
    let pool = HUM_PROMPTS.filter((p) => !this.s.usedPrompts.includes(p));
    if (!pool.length) pool = HUM_PROMPTS;
    const prompt = this.pick(pool);
    this.s.usedPrompts.push(prompt);
    this.s.round = { kind: 'hum', subjectId: subject.id, prompt, audioUrl: null, duration: 0, caption: null, guesses: {}, judged: null, gains: {} };
    return true;
  }

  private humReveal() {
    const r = this.s.round as HumRound;
    const marks = r.judged ?? {};
    let rights = 0;
    for (const [pid, m] of Object.entries(marks)) {
      if (!this.s.players[pid] || !r.guesses[pid] || pid === r.subjectId) continue;
      const pts = m === 'right' ? POINTS.humRight : m === 'close' ? POINTS.humClose : 0;
      if (m === 'right') rights++;
      if (pts) {
        r.gains[pid] = pts;
        this.s.players[pid].score += pts;
      }
    }
    if (rights && this.s.players[r.subjectId]) {
      r.gains[r.subjectId] = rights * POINTS.humSubjectPerRight;
      this.s.players[r.subjectId].score += rights * POINTS.humSubjectPerRight;
    }
    if (r.audioUrl) {
      const song = r.caption?.song || 'A hummed memory';
      const memory = r.caption?.memory || '';
      this.s.hums.push({ subject: this.name(r.subjectId), prompt: r.prompt, audioUrl: r.audioUrl, song, memory, duration: r.duration });
      this.s.moments.push({ kind: 'hum', title: `${this.name(r.subjectId)} hummed`, body: memory ? `${song} — ${memory}` : song, by: this.name(r.subjectId), audioUrl: r.audioUrl, weight: 4 });
    }
    this.enter('hum_reveal', this.T.humReveal);
  }

  // -------------------------------------------------------------- then vs now

  private setupTvn(): boolean {
    if (this.s.demo) {
      this.s.round = {
        kind: 'tvn', elderId: DEMO_TVN.elder, youngId: DEMO_TVN.young, ratedId: DEMO_TVN.rated, promptId: 'demo_tvn',
        question: DEMO_TVN.question, secret: null, guesses: {}, almond: { holderId: DEMO_TVN.almondHolder, played: false, guesses: {} }, gains: {},
      };
      return true;
    }
    const ps = this.players;
    if (ps.length < 3) return false;
    const rank: Record<Gen, number> = { elder: 0, parent: 1, grownup: 2, young: 3 };
    const sorted = [...ps].sort((a, b) => rank[a.gen] - rank[b.gen] || (a.connected === b.connected ? 0 : a.connected ? -1 : 1));
    const oldestRank = rank[sorted[0].gen];
    const elder = this.pick(sorted.filter((p) => rank[p.gen] === oldestRank));
    const rest = sorted.filter((p) => p.id !== elder.id);
    const youngestRank = rank[rest[rest.length - 1].gen];
    const young = this.pick(rest.filter((p) => rank[p.gen] === youngestRank));
    let pool = TVN_PROMPTS.filter((p) => !this.s.usedPrompts.includes(p.id));
    if (!pool.length) pool = TVN_PROMPTS;
    const prompt = this.pick(pool);
    this.s.usedPrompts.push(prompt.id);
    const rated = prompt.rated === 'elder' ? elder : young;
    this.s.round = {
      kind: 'tvn',
      elderId: elder.id,
      youngId: young.id,
      ratedId: rated.id,
      promptId: prompt.id,
      question: fill(prompt.text, { elder: elder.name, young: young.name }),
      secret: null,
      guesses: {},
      almond: this.newAlmond([rated.id]),
      gains: {},
    };
    return true;
  }

  private tvnReveal() {
    const r = this.s.round as TvnRound;
    if (r.secret == null || !this.s.players[r.ratedId]) {
      r.skipped = true;
      return this.enter('scores', 5);
    }
    let bestDiff = 99;
    for (const [pid, v] of Object.entries(r.guesses)) {
      if (!this.s.players[pid]) continue;
      const diff = Math.abs(v - r.secret);
      bestDiff = Math.min(bestDiff, diff);
      const pts = POINTS.tvn[diff] ?? 0;
      if (pts) {
        r.gains[pid] = pts;
        this.s.players[pid].score += pts;
      }
    }
    const closest = Object.entries(r.guesses).filter(([pid, v]) => this.s.players[pid] && Math.abs(v - r.secret!) === bestDiff).map(([pid]) => this.name(pid));
    this.s.thenNow.push({ question: r.question, rated: this.name(r.ratedId), answer: r.secret, closest });
    this.s.moments.push({ kind: 'tvn', title: r.question, body: `${this.name(r.ratedId)} said ${r.secret} out of 10.`, by: this.name(r.ratedId), weight: 2 });
    this.enter('tvn_reveal', this.T.tvnReveal);
  }

  // -------------------------------------------------------------- pakkeleg

  diceFor(p: Player, all: Player[]): number {
    const min = Math.min(...all.map((x) => x.score));
    const last = all.length > 1 && p.score === min;
    return Math.min(8, Math.max(2, 2 + Math.floor(p.score / 2000)) + (last || p.gen === 'young' ? 2 : 0));
  }

  private setupPakke(): boolean {
    const ps = this.players;
    if (!ps.length) return false;
    const dice: Record<string, number> = {};
    for (const p of ps) dice[p.id] = this.diceFor(p, ps);
    const need = ps.length + 2;
    const moments = [...this.s.moments].sort((a, b) => b.weight - a.weight).slice(0, need);
    const parcels: Parcel[] = moments.map((m, i) => ({ id: 'g' + i, title: m.title, body: m.body, by: m.by, audioUrl: m.audioUrl, holderId: null }));
    const fillers = [
      ['A moonbeam', 'For whoever needs a little light this year.'],
      ['A spare almond', 'Hide it somewhere clever.'],
      ['One more story', 'Owed by the person on your left, before the night is out.'],
      ['A seat by the fire', 'The warmest chair, for the rest of the night.'],
      ['The last puff-puff', 'Still warm. Probably.'],
      ['A song request', 'Choose the next song in the house.'],
    ];
    let k = 0;
    while (parcels.length < need) {
      const [title, body] = fillers[k++ % fillers.length];
      parcels.push({ id: 'g' + parcels.length, title, body, holderId: null });
    }
    this.s.round = { kind: 'pakke', dice, parcels: this.shuffle(parcels), rolls: [], nextRollAt: {}, rollSeq: 0, hiddenEnd: null, gains: {} };
    return true;
  }

  private startSteal() {
    const r = this.s.round as PakkeRound;
    const [lo, hi] = this.T.steal;
    const secs = lo + this.d.rand() * (hi - lo);
    this.enter('pakke_steal', secs);
    r.hiddenEnd = this.s.phase.deadline;
  }

  private roll(pid: string): ActionResult {
    const r = this.s.round as PakkeRound;
    const now = this.now;
    const next = r.nextRollAt[pid] ?? 0;
    if (now < next) return { ok: false, error: 'too_fast', retryAt: next };
    r.nextRollAt[pid] = now + ROLL_GAP_MS;
    const n = r.dice[pid] ?? 2;
    const dice = Array.from({ length: n }, () => 1 + this.rint(6));
    const ev: PakkeRound['rolls'][number] = { id: ++r.rollSeq, playerId: pid, dice, result: 'none', at: now };
    if (dice.includes(6)) {
      const pile = r.parcels.filter((p) => !p.holderId);
      if (pile.length) {
        const parcel = this.pick(pile);
        parcel.holderId = pid;
        ev.result = 'pile';
        ev.parcelId = parcel.id;
      } else if (this.s.phase.kind === 'pakke_steal') {
        const counts = new Map<string, number>();
        for (const p of r.parcels) if (p.holderId && p.holderId !== pid && this.s.players[p.holderId]) counts.set(p.holderId, (counts.get(p.holderId) ?? 0) + 1);
        if (counts.size) {
          const max = Math.max(...counts.values());
          const victim = this.pick([...counts.entries()].filter(([, c]) => c === max).map(([id]) => id));
          const parcel = this.pick(r.parcels.filter((p) => p.holderId === victim));
          parcel.holderId = pid;
          ev.result = 'steal';
          ev.parcelId = parcel.id;
          ev.fromId = victim;
        } else ev.result = 'empty';
      }
    }
    r.rolls.push(ev);
    if (r.rolls.length > 24) r.rolls.splice(0, r.rolls.length - 24);
    if (this.s.phase.kind === 'pakke_pile' && r.parcels.every((p) => p.holderId)) this.startSteal();
    this.touch();
    return { ok: true };
  }

  private endPakke() {
    const r = this.s.round as PakkeRound;
    for (const p of r.parcels) {
      if (p.holderId && this.s.players[p.holderId]) {
        r.gains[p.holderId] = (r.gains[p.holderId] ?? 0) + POINTS.parcel;
        this.s.players[p.holderId].score += POINTS.parcel;
      }
    }
    const held = r.parcels.filter((p) => p.holderId).length;
    const step = this.s.demo ? 1.6 : 2.4;
    r.unwrapStep = step * 1000;
    this.enter('pakke_unwrap', Math.min(26, (this.s.demo ? 3.5 : 5) + held * step));
  }

  private crown() {
    this.enter('crown', this.T.crown);
  }

  ranking(): Player[] {
    return [...this.players].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
  }

  private finish() {
    if (!this.s.bookId) this.s.bookId = this.d.id(24);
    this.s.round = null;
    this.enter('book', null);
  }

  // -------------------------------------------------------------- inputs

  act(pid: string, a: PlayerAction): ActionResult {
    const p = this.s.players[pid];
    if (!p) return { ok: false, error: 'no_player' };
    if (!a || typeof a !== 'object') return { ok: false, error: 'bad' };
    if (a.type === 'mic') {
      p.mic = a.granted === true;
      this.touch();
      return { ok: true };
    }
    if (this.s.paused && a.type !== 'alo') return { ok: false, error: 'paused' };
    const kind = this.s.phase.kind;
    const r = this.s.round;
    const res = this.dispatch(pid, a, kind, r);
    if (res.ok) {
      this.touch();
      this.checkEarly();
    }
    return res;
  }

  private dispatch(pid: string, a: PlayerAction, kind: PhaseKind, r: RoomState['round']): ActionResult {
    switch (a.type) {
      case 'alo':
        if (kind !== 'opening') return { ok: false, error: 'phase' };
        if (!this.s.aloAnswered.includes(pid)) this.s.aloAnswered.push(pid);
        return { ok: true };

      case 'answer': {
        if (kind !== 'ttt_write' || r?.kind !== 'ttt') return { ok: false, error: 'phase' };
        const text = cleanText(a.text, 80);
        if (!text) return { ok: false, error: 'empty' };
        if (!this.d.clean(text)) return { ok: false, nudge: 'Let’s keep it family-friendly — try another.' };
        if (pid === r.subjectId) {
          r.truth = text;
          for (const [fp, ft] of Object.entries(r.fakes)) {
            if (tooClose(ft, text)) {
              delete r.fakes[fp];
              (r.rejected ??= {})[fp] = true;
            }
          }
          return { ok: true };
        }
        if (r.truth && tooClose(text, r.truth)) return { ok: false, nudge: NUDGE_TOO_TRUE };
        r.fakes[pid] = text;
        if (r.rejected) delete r.rejected[pid];
        return { ok: true };
      }

      case 'vote': {
        if (kind !== 'ttt_vote' || r?.kind !== 'ttt') return { ok: false, error: 'phase' };
        if (pid === r.subjectId) return { ok: false, error: 'subject' };
        const ans = r.answers.find((x) => x.id === a.answerId);
        if (!ans) return { ok: false, error: 'answer' };
        if (ans.authors.includes(pid)) return { ok: false, nudge: 'That one’s yours — find the truth!' };
        r.votes[pid] = ans.id;
        return { ok: true };
      }

      case 'almond': {
        if (!r || (r.kind !== 'ttt' && r.kind !== 'tvn')) return { ok: false, error: 'phase' };
        if (!['ttt_write', 'ttt_vote', 'tvn_answer'].includes(kind)) return { ok: false, error: 'phase' };
        if (r.almond.holderId !== pid) return { ok: false, error: 'not_holder' };
        r.almond.played = true;
        return { ok: true };
      }

      case 'guessAlmond': {
        if (kind !== 'almond_guess' || !r || (r.kind !== 'ttt' && r.kind !== 'tvn')) return { ok: false, error: 'phase' };
        if (!this.s.players[a.playerId] || a.playerId === pid) return { ok: false, error: 'target' };
        r.almond.guesses[pid] = a.playerId;
        return { ok: true };
      }

      case 'story': {
        if (kind !== 'story' || r?.kind !== 'ttt' || pid !== r.subjectId) return { ok: false, error: 'phase' };
        const text = a.text == null || a.text === '' ? undefined : cleanText(a.text, 400);
        if (text === null) return { ok: false, error: 'text' };
        if (text && !this.d.clean(text)) return { ok: false, nudge: 'Let’s keep it family-friendly.' };
        let audioUrl: string | undefined;
        let duration: number | undefined;
        if (a.audioUrl != null) {
          if (!validAudioUrl(a.audioUrl)) return { ok: false, error: 'audio' };
          audioUrl = a.audioUrl;
          duration = Math.max(1, Math.min(31, Number(a.duration) || 15));
        }
        if (!text && !audioUrl) return { ok: false, error: 'empty' };
        r.story = { text, audioUrl, duration };
        r.storyDone = true;
        const st = this.s.stories[this.s.stories.length - 1];
        if (st && st.question === r.question) st.story = r.story;
        this.s.moments.push({ kind: 'story', title: `${this.name(pid)} tells the story`, body: text || r.truth || '', by: this.name(pid), audioUrl, weight: audioUrl ? 5 : 4 });
        this.enter('story_share', audioUrl ? (duration ?? 15) + 5 : 12);
        return { ok: true };
      }

      case 'skipStory':
        if (kind !== 'story' || r?.kind !== 'ttt' || pid !== r.subjectId) return { ok: false, error: 'phase' };
        r.storyDone = true;
        this.enter('scores', this.T.scores);
        return { ok: true };

      case 'riddle': {
        if (kind !== 'riddle' || r?.kind !== 'riddle') return { ok: false, error: 'phase' };
        if (r.answers[pid]) return { ok: false, error: 'already' };
        const c = Number(a.choice);
        if (!Number.isInteger(c) || c < 0 || c > 3) return { ok: false, error: 'choice' };
        r.answers[pid] = { choice: c, at: this.now };
        return { ok: true };
      }

      case 'hum': {
        if (kind !== 'hum_record' || r?.kind !== 'hum' || pid !== r.subjectId) return { ok: false, error: 'phase' };
        if (!validAudioUrl(a.audioUrl)) return { ok: false, error: 'audio' };
        r.audioUrl = a.audioUrl;
        r.duration = Math.max(1, Math.min(21, Number(a.duration) || 10));
        this.enter('hum_guess', this.T.humGuess);
        return { ok: true };
      }

      case 'humGuess': {
        if (kind !== 'hum_guess' || r?.kind !== 'hum' || pid === r.subjectId) return { ok: false, error: 'phase' };
        const song = cleanText(a.song, 60);
        const year = cleanText(a.year ?? '', 12) ?? '';
        if (!song) return { ok: false, error: 'empty' };
        if (!this.d.clean(song + ' ' + year)) return { ok: false, nudge: 'Let’s keep it family-friendly.' };
        r.guesses[pid] = { song, year };
        return { ok: true };
      }

      case 'humCaption': {
        if (!['hum_guess', 'hum_judge'].includes(kind) || r?.kind !== 'hum' || pid !== r.subjectId) return { ok: false, error: 'phase' };
        const song = cleanText(a.song, 60);
        const memory = cleanText(a.memory ?? '', 200) ?? '';
        if (!song) return { ok: false, error: 'empty' };
        if (!this.d.clean(song + ' ' + memory)) return { ok: false, nudge: 'Let’s keep it family-friendly.' };
        r.caption = { song, memory };
        return { ok: true };
      }

      case 'humJudge': {
        if (kind !== 'hum_judge' || r?.kind !== 'hum' || pid !== r.subjectId) return { ok: false, error: 'phase' };
        const marks: Record<string, 'right' | 'close' | 'none'> = {};
        if (a.marks && typeof a.marks === 'object') {
          for (const [k, v] of Object.entries(a.marks)) if (r.guesses[k] && (v === 'right' || v === 'close' || v === 'none')) marks[k] = v;
        }
        r.judged = marks;
        this.humReveal();
        return { ok: true };
      }

      case 'tvn': {
        if (kind !== 'tvn_answer' || r?.kind !== 'tvn') return { ok: false, error: 'phase' };
        const v = Number(a.value);
        if (!Number.isInteger(v) || v < 0 || v > 10) return { ok: false, error: 'value' };
        if (pid === r.ratedId) r.secret = v;
        else r.guesses[pid] = v;
        return { ok: true };
      }

      case 'roll':
        if ((kind !== 'pakke_pile' && kind !== 'pakke_steal') || r?.kind !== 'pakke') return { ok: false, error: 'phase' };
        return this.roll(pid);
    }
    return { ok: false, error: 'unknown' };
  }

  /** Move on early when everyone who is here has done their part. */
  private checkEarly() {
    const kind = this.s.phase.kind;
    const r = this.s.round;
    const here = this.connected(this.s.order);
    const all = (ids: string[], done: (id: string) => boolean) => ids.length > 0 && this.connected(ids).every(done);
    switch (kind) {
      case 'opening':
        if (here.length && here.every((id) => this.s.aloAnswered.includes(id))) this.soon(1500);
        break;
      case 'ttt_write': {
        const t = r as TTTRound;
        if (t.truth && all(this.voters(t), (id) => !!t.fakes[id])) this.soon();
        break;
      }
      case 'ttt_vote': {
        const t = r as TTTRound;
        if (all(this.voters(t), (id) => !!t.votes[id])) this.soon();
        break;
      }
      case 'almond_guess': {
        const t = r as TTTRound | TvnRound;
        if (all(this.s.order.filter((id) => id !== t.almond.holderId), (id) => !!t.almond.guesses[id])) this.soon();
        break;
      }
      case 'riddle': {
        const t = r as RiddleRound;
        if (all(this.s.order, (id) => !!t.answers[id])) this.soon(800);
        break;
      }
      case 'hum_guess': {
        const t = r as HumRound;
        if (t.caption && all(this.s.order.filter((id) => id !== t.subjectId), (id) => !!t.guesses[id])) this.soon();
        break;
      }
      case 'tvn_answer': {
        const t = r as TvnRound;
        if (t.secret != null && all(this.s.order.filter((id) => id !== t.ratedId), (id) => t.guesses[id] != null)) this.soon();
        break;
      }
    }
  }

  // -------------------------------------------------------------- host

  host(a: HostAction): ActionResult {
    if (!a || typeof a !== 'object') return { ok: false, error: 'bad' };
    const kind = this.s.phase.kind;
    switch (a.type) {
      case 'family': {
        const name = cleanText(a.name, 30);
        if (!name) return { ok: false, error: 'name' };
        if (!this.d.clean(name)) return { ok: false, error: 'name_rude' };
        this.s.family = name;
        break;
      }
      case 'start':
        if (kind !== 'lobby') return { ok: false, error: 'phase' };
        if (this.players.length < MIN_PLAYERS) return { ok: false, error: 'need_players' };
        this.startNight(a.length === 'short' ? 'short' : 'full');
        break;
      case 'kick':
        this.kick(a.playerId);
        break;
      case 'pause':
        if (this.s.paused || kind === 'lobby' || kind === 'book') return { ok: false, error: 'phase' };
        this.s.paused = { remaining: this.s.phase.deadline == null ? null : Math.max(0, this.s.phase.deadline - this.now), auto: false };
        this.s.phase.deadline = null;
        break;
      case 'resume':
        if (!this.s.paused) return { ok: false, error: 'phase' };
        this.resume();
        break;
      case 'skip':
        if (kind === 'lobby' || kind === 'book') return { ok: false, error: 'phase' };
        if (this.s.paused) this.resume();
        this.advance();
        break;
      case 'end':
        if (kind === 'book') return { ok: false, error: 'phase' };
        this.s.paused = null;
        this.finish();
        break;
      default:
        return { ok: false, error: 'unknown' };
    }
    this.touch();
    return { ok: true };
  }

  private resume() {
    const rem = this.s.paused?.remaining;
    this.s.paused = null;
    // Shift pending bot moves forward so the demo keeps its rhythm.
    this.s.phase.deadline = rem == null ? null : this.now + Math.max(rem, 3000);
    const r = this.s.round;
    if (r?.kind === 'pakke' && this.s.phase.kind === 'pakke_steal') r.hiddenEnd = this.s.phase.deadline;
  }

  autoPause() {
    if (this.s.paused || ['lobby', 'book'].includes(this.s.phase.kind)) return false;
    this.s.paused = { remaining: this.s.phase.deadline == null ? null : Math.max(0, this.s.phase.deadline - this.now), auto: true };
    this.s.phase.deadline = null;
    this.touch();
    return true;
  }

  autoResume() {
    if (!this.s.paused?.auto) return false;
    this.resume();
    this.touch();
    return true;
  }

  kick(pid: string) {
    const p = this.s.players[pid];
    if (!p || p.bot) return;
    for (const [sess, id] of Object.entries(this.s.sessions)) {
      if (id === pid) {
        this.s.kickedSessions.push(sess);
        delete this.s.sessions[sess];
      }
    }
    delete this.s.players[pid];
    this.s.order = this.s.order.filter((x) => x !== pid);
    this.s.aloAnswered = this.s.aloAnswered.filter((x) => x !== pid);
    const r = this.s.round;
    if (!r) return this.checkEarly();
    // A round whose key person left cannot go on.
    const key =
      (r.kind === 'ttt' && r.subjectId === pid) || (r.kind === 'hum' && r.subjectId === pid) || (r.kind === 'tvn' && r.ratedId === pid);
    if (r.kind === 'ttt' || r.kind === 'tvn') {
      if (r.almond.holderId === pid) r.almond.holderId = null;
    }
    if (r.kind === 'pakke') for (const parcel of r.parcels) if (parcel.holderId === pid) parcel.holderId = null;
    const active = !['scores', 'intro', 'book', 'crown', 'lobby', 'opening'].includes(this.s.phase.kind);
    if (key && active) {
      (r as TTTRound).skipped = true;
      this.enter('scores', 4);
    } else this.checkEarly();
  }

  // -------------------------------------------------------------- views

  moon(): number {
    const k = this.s.phase.kind;
    if (['crown', 'book', 'pakke_pile', 'pakke_steal', 'pakke_unwrap'].includes(k)) return 1;
    if (k === 'lobby') return 0.12;
    const n = Math.max(1, this.s.plan.length);
    return Math.min(0.94, 0.18 + (0.76 * Math.max(0, this.s.roundIndex)) / Math.max(1, n - 1));
  }

  publicView(): PublicView {
    const s = this.s;
    const players: Record<string, PublicPlayer> = {};
    for (const p of this.players)
      players[p.id] = { id: p.id, name: p.name, gen: p.gen, score: p.score, connected: p.connected, remote: p.remote, city: p.geo.city, country: p.geo.country, hue: p.hue, bot: p.bot };
    const phase = { ...s.phase };
    if (phase.kind === 'pakke_steal') phase.deadline = null; // the hidden timer stays hidden
    return {
      code: s.code,
      family: s.family,
      length: s.length,
      demo: s.demo,
      players,
      order: [...s.order],
      phase,
      paused: !!s.paused,
      roundIndex: s.roundIndex,
      roundCount: s.plan.length,
      roundKind: s.round?.kind ?? null,
      moon: this.moon(),
      r: this.publicRound(),
      bookId: s.phase.kind === 'book' ? s.bookId : null,
    };
  }

  private publicRound(): Record<string, unknown> | null {
    const s = this.s;
    const k = s.phase.kind;
    const r = s.round;
    if (k === 'opening') return { answered: [...s.aloAnswered] };
    if (k === 'crown' || k === 'book') {
      const rank = this.ranking();
      return { ranking: rank.map((p) => p.id), keeper: rank[0]?.id ?? null };
    }
    if (!r) return null;
    const reveal = (...ks: PhaseKind[]) => ks.includes(k);
    switch (r.kind) {
      case 'ttt': {
        const out: Record<string, unknown> = {
          subjectId: r.subjectId,
          question: r.question,
          submitted: Object.keys(r.fakes).concat(r.truth ? [r.subjectId] : []),
          skipped: !!r.skipped,
          gains: {},
        };
        if (k === 'ttt_vote') {
          out.answers = r.answers.map((a) => ({ id: a.id, text: a.text }));
          out.voted = Object.keys(r.votes);
        }
        if (reveal('ttt_reveal', 'almond_guess', 'almond_reveal', 'story', 'story_share', 'scores')) {
          out.answers = r.answers;
          out.votes = r.votes;
          out.gains = r.gains;
          out.step = r.revealStep ?? 3400;
        }
        if (k === 'almond_guess') out.almondGuessed = Object.keys(r.almond.guesses);
        if (reveal('almond_reveal', 'story', 'story_share', 'scores')) out.almond = r.almond.holderId ? r.almond : null;
        if (reveal('story_share', 'scores')) out.story = r.story;
        return out;
      }
      case 'riddle': {
        const riddle = RIDDLES.find((x) => x.id === r.riddleId)!;
        const out: Record<string, unknown> = {
          q: riddle.q,
          options: r.order.map((i) => riddle.options[i]),
          kind: riddle.kind,
          answered: Object.keys(r.answers),
          gains: {},
        };
        if (reveal('riddle_reveal', 'scores')) {
          out.correct = r.order.indexOf(riddle.answer);
          out.explain = riddle.explain;
          out.choices = Object.fromEntries(Object.entries(r.answers).map(([id, a]) => [id, a.choice]));
          out.gains = r.gains;
        }
        return out;
      }
      case 'hum': {
        const out: Record<string, unknown> = {
          subjectId: r.subjectId,
          prompt: r.prompt,
          audioUrl: r.audioUrl,
          duration: r.duration,
          guessed: Object.keys(r.guesses),
          captioned: !!r.caption,
          skipped: !!r.skipped,
          gains: {},
        };
        if (reveal('hum_judge', 'hum_reveal', 'scores')) out.guesses = r.guesses;
        if (reveal('hum_reveal', 'scores')) {
          out.caption = r.caption;
          out.judged = r.judged ?? {};
          out.gains = r.gains;
        }
        return out;
      }
      case 'tvn': {
        const out: Record<string, unknown> = {
          elderId: r.elderId,
          youngId: r.youngId,
          ratedId: r.ratedId,
          question: r.question,
          answered: Object.keys(r.guesses).concat(r.secret != null ? [r.ratedId] : []),
          skipped: !!r.skipped,
          gains: {},
        };
        if (reveal('tvn_reveal', 'almond_guess', 'almond_reveal', 'scores')) {
          out.secret = r.secret;
          out.guesses = r.guesses;
          out.gains = r.gains;
        }
        if (k === 'almond_guess') out.almondGuessed = Object.keys(r.almond.guesses);
        if (reveal('almond_reveal', 'scores')) out.almond = r.almond.holderId ? r.almond : null;
        return out;
      }
      case 'pakke': {
        const unwrap = reveal('pakke_unwrap');
        return {
          dice: r.dice,
          parcels: r.parcels.map((p) => (unwrap ? p : { id: p.id, holderId: p.holderId })),
          rolls: r.rolls,
          gains: unwrap ? r.gains : {},
          step: r.unwrapStep ?? 2400,
        };
      }
    }
  }

  privateView(pid: string): PrivateView | null {
    const p = this.s.players[pid];
    if (!p) return null;
    const k = this.s.phase.kind;
    const r = this.s.round;
    let task = 'watch';
    let pr: Record<string, unknown> | null = null;
    const almond = (al: AlmondState) => (al.holderId === pid ? { almond: true, played: al.played } : {});
    switch (k) {
      case 'opening':
        task = this.s.aloAnswered.includes(pid) ? 'wait' : 'alo';
        break;
      case 'ttt_write':
      case 'ttt_vote':
      case 'almond_guess':
      case 'story':
        if (r?.kind === 'ttt') {
          const subj = r.subjectId === pid;
          pr = { subject: subj, ...almond(r.almond) };
          if (k === 'ttt_write') {
            task = subj ? (r.truth ? 'wait' : 'truth') : r.fakes[pid] ? 'wait' : 'lie';
            pr.mine = subj ? r.truth : r.fakes[pid] ?? null;
            if (r.rejected?.[pid]) pr.note = NUDGE_TOO_TRUE;
          } else if (k === 'ttt_vote') {
            task = subj ? 'wait' : r.votes[pid] ? 'wait' : 'vote';
            pr.options = subj ? [] : r.answers.filter((a) => !a.authors.includes(pid)).map((a) => ({ id: a.id, text: a.text }));
            pr.myVote = r.votes[pid] ?? null;
          } else if (k === 'almond_guess') {
            task = r.almond.guesses[pid] ? 'wait' : 'guessAlmond';
            pr.candidates = this.s.order.filter((id) => id !== pid && id !== r.subjectId);
            pr.myGuess = r.almond.guesses[pid] ?? null;
          } else if (k === 'story') {
            task = subj ? 'story' : 'wait';
          }
        } else if (r?.kind === 'tvn' && k === 'almond_guess') {
          task = r.almond.guesses[pid] ? 'wait' : 'guessAlmond';
          pr = { ...almond(r.almond), candidates: this.s.order.filter((id) => id !== pid && id !== r.ratedId), myGuess: r.almond.guesses[pid] ?? null };
        }
        break;
      case 'riddle':
        if (r?.kind === 'riddle') {
          task = r.answers[pid] ? 'wait' : 'riddle';
          pr = { myChoice: r.answers[pid]?.choice ?? null };
        }
        break;
      case 'hum_record':
        if (r?.kind === 'hum') {
          task = r.subjectId === pid ? 'hum' : 'wait';
          pr = { subject: r.subjectId === pid, prompt: r.prompt };
        }
        break;
      case 'hum_guess':
        if (r?.kind === 'hum') {
          const subj = r.subjectId === pid;
          task = subj ? (r.caption ? 'wait' : 'humCaption') : r.guesses[pid] ? 'wait' : 'humGuess';
          pr = { subject: subj, mine: subj ? r.caption : r.guesses[pid] ?? null };
        }
        break;
      case 'hum_judge':
        if (r?.kind === 'hum') {
          const subj = r.subjectId === pid;
          task = subj ? 'humJudge' : 'wait';
          pr = { subject: subj, guesses: subj ? r.guesses : undefined };
        }
        break;
      case 'tvn_answer':
        if (r?.kind === 'tvn') {
          const rated = r.ratedId === pid;
          const mine = rated ? r.secret : r.guesses[pid];
          task = mine == null ? (rated ? 'tvnSecret' : 'tvnGuess') : 'wait';
          pr = { rated, mine: mine ?? null, ...almond(r.almond) };
        }
        break;
      case 'pakke_pile':
      case 'pakke_steal':
        if (r?.kind === 'pakke') {
          task = 'roll';
          pr = { dice: r.dice[pid] ?? 2, nextRollAt: r.nextRollAt[pid] ?? 0, parcels: r.parcels.filter((x) => x.holderId === pid).length };
        }
        break;
      case 'lobby':
        task = 'lobby';
        break;
      case 'book':
        task = 'book';
        break;
    }
    if ((k === 'intro' || k === 'ttt_reveal' || k === 'tvn_reveal') && r && (r.kind === 'ttt' || r.kind === 'tvn')) {
      pr = { ...(pr ?? {}), ...almond(r.almond) };
    }
    return { id: pid, name: p.name, gen: p.gen, remote: p.remote, task, r: pr };
  }

  // -------------------------------------------------------------- the book

  book(): Book | null {
    const s = this.s;
    if (!s.bookId) return null;
    const rank = this.ranking();
    const countries = new Map<string, string>();
    for (const p of this.players) if (p.geo.country) countries.set(p.geo.country, p.geo.countryName || p.geo.country);
    return {
      id: s.bookId,
      family: s.family,
      date: this.now,
      demo: s.demo,
      players: rank.map((p) => ({ name: p.name, gen: p.gen, city: p.geo.city, country: p.geo.country, countryName: p.geo.countryName, remote: p.remote, score: p.score, hue: p.hue })),
      countries: [...countries.entries()].map(([code, name]) => ({ code, name })),
      keeper: rank[0] ? { name: rank[0].name, score: rank[0].score } : null,
      stories: s.stories,
      hums: s.hums,
      thenNow: s.thenNow,
      riddles: s.riddles,
      almond: s.bestHeist ? { holder: s.bestHeist.holder, text: s.bestHeist.text } : null,
      storyCount: s.stories.length + s.hums.length + s.thenNow.length,
    };
  }
}

export type { Moment };
