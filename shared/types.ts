// Shared types for the Moon Engine, the server and the clients.

export type Gen = 'elder' | 'parent' | 'grownup' | 'young';
export const GENS: Gen[] = ['elder', 'parent', 'grownup', 'young'];
export const GEN_LABEL: Record<Gen, string> = {
  elder: 'Elder',
  parent: 'Parent',
  grownup: 'Grown-up',
  young: 'Young one',
};

export type RoundKind = 'ttt' | 'riddle' | 'hum' | 'tvn' | 'pakke';
export type NightLength = 'short' | 'full';

export type PhaseKind =
  | 'lobby'
  | 'opening'
  | 'intro'
  | 'ttt_write'
  | 'ttt_vote'
  | 'ttt_reveal'
  | 'almond_guess'
  | 'almond_reveal'
  | 'story'
  | 'story_share'
  | 'riddle'
  | 'riddle_reveal'
  | 'hum_record'
  | 'hum_guess'
  | 'hum_judge'
  | 'hum_reveal'
  | 'tvn_answer'
  | 'tvn_reveal'
  | 'scores'
  | 'pakke_intro'
  | 'pakke_pile'
  | 'pakke_steal'
  | 'pakke_unwrap'
  | 'crown'
  | 'book';

export interface Geo {
  country?: string; // ISO code, e.g. GB
  countryName?: string;
  city?: string;
}

export interface Player {
  id: string;
  name: string;
  gen: Gen;
  score: number;
  connected: boolean;
  remote: boolean;
  geo: Geo;
  mic: boolean;
  bot?: boolean;
  hue: number; // avatar colour index
  joinedAt: number;
  subjectCount: number;
}

export interface Phase {
  kind: PhaseKind;
  seq: number;
  startedAt: number;
  /** Absolute server timestamp (ms). Null when there is no visible deadline. */
  deadline: number | null;
}

export interface AlmondState {
  holderId: string | null;
  played: boolean;
  guesses: Record<string, string>;
  doubled?: number; // points added by doubling
  bonus?: number; // +500 heist bonus
  correct?: string[];
  fooledMajority?: boolean;
}

export interface Answer {
  id: string;
  text: string;
  authors: string[]; // empty = truth, ['moon'] = house lie
  truth: boolean;
}

export interface TTTRound {
  kind: 'ttt';
  subjectId: string;
  promptId: string;
  question: string;
  truth: string | null;
  fakes: Record<string, string>;
  answers: Answer[];
  votes: Record<string, string>; // voter -> answer id
  almond: AlmondState;
  story: { text?: string; audioUrl?: string; duration?: number } | null;
  storyDone: boolean;
  gains: Record<string, number>;
  houseLie: string;
  rejected?: Record<string, boolean>;
  revealStep?: number;
  skipped?: boolean;
}

export interface RiddleRound {
  kind: 'riddle';
  riddleId: string;
  order: number[];
  answers: Record<string, { choice: number; at: number }>;
  gains: Record<string, number>;
}

export interface HumRound {
  kind: 'hum';
  subjectId: string;
  prompt: string;
  audioUrl: string | null;
  duration: number;
  caption: { song: string; memory: string } | null;
  guesses: Record<string, { song: string; year: string }>;
  judged: Record<string, 'right' | 'close' | 'none'> | null;
  gains: Record<string, number>;
  skipped?: boolean;
}

export interface TvnRound {
  kind: 'tvn';
  elderId: string;
  youngId: string;
  ratedId: string;
  promptId: string;
  question: string;
  secret: number | null;
  guesses: Record<string, number>;
  almond: AlmondState;
  gains: Record<string, number>;
  skipped?: boolean;
}

export interface Parcel {
  id: string;
  title: string;
  body: string;
  by?: string;
  audioUrl?: string;
  holderId: string | null;
}

export interface RollEvent {
  id: number;
  playerId: string;
  dice: number[];
  result: 'none' | 'pile' | 'steal' | 'empty';
  parcelId?: string;
  fromId?: string;
  at: number;
}

export interface PakkeRound {
  kind: 'pakke';
  dice: Record<string, number>;
  parcels: Parcel[];
  rolls: RollEvent[];
  nextRollAt: Record<string, number>;
  rollSeq: number;
  hiddenEnd: number | null; // SECRET until the gong
  unwrapStep?: number;
  gains: Record<string, number>;
}

export type Round = TTTRound | RiddleRound | HumRound | TvnRound | PakkeRound;

export interface Moment {
  kind: 'truth' | 'fake' | 'story' | 'hum' | 'tvn' | 'almond';
  title: string;
  body: string;
  by?: string;
  audioUrl?: string;
  weight: number;
}

export interface BookStory {
  question: string;
  subject: string;
  truth: string;
  bestFake?: { text: string; author: string; fooled: number };
  story?: { text?: string; audioUrl?: string; duration?: number };
}

export interface Book {
  id: string;
  family: string;
  date: number;
  demo: boolean;
  players: { name: string; gen: Gen; city?: string; country?: string; countryName?: string; remote: boolean; score: number; hue: number }[];
  countries: { code: string; name: string }[];
  keeper: { name: string; score: number } | null;
  stories: BookStory[];
  hums: { subject: string; prompt: string; audioUrl: string; song: string; memory: string; duration: number }[];
  thenNow: { question: string; rated: string; answer: number; closest: string[] }[];
  riddles: { question: string; answer: string }[];
  almond: { holder: string; text: string } | null;
  storyCount: number;
}

export interface RoomState {
  v: 1;
  code: string;
  createdAt: number;
  updatedAt: number;
  hostToken: string;
  family: string;
  length: NightLength;
  demo: boolean;
  players: Record<string, Player>;
  order: string[];
  sessions: Record<string, string>; // session -> player id
  kickedSessions: string[];
  aloAnswered: string[];
  plan: RoundKind[];
  roundIndex: number;
  roundNo: number; // counts rounds of each kind for display
  phase: Phase;
  paused: { remaining: number | null; auto: boolean } | null;
  round: Round | null;
  lastSubject: string | null;
  usedPrompts: string[];
  moments: Moment[];
  stories: BookStory[];
  hums: Book['hums'];
  thenNow: Book['thenNow'];
  riddles: Book['riddles'];
  bestHeist: { holder: string; text: string; score: number } | null;
  bookId: string | null;
  bots: BotAction[];
  emptySince: number | null;
  seq: number;
}

export interface BotAction {
  at: number;
  playerId: string;
  phaseSeq: number;
  action: PlayerAction;
}

/** Everything a phone can ask the engine to do. */
export type PlayerAction =
  | { type: 'alo' }
  | { type: 'mic'; granted: boolean }
  | { type: 'answer'; text: string }
  | { type: 'vote'; answerId: string }
  | { type: 'almond' }
  | { type: 'guessAlmond'; playerId: string }
  | { type: 'story'; text?: string; audioUrl?: string; duration?: number }
  | { type: 'skipStory' }
  | { type: 'riddle'; choice: number }
  | { type: 'hum'; audioUrl: string; duration: number }
  | { type: 'humGuess'; song: string; year: string }
  | { type: 'humCaption'; song: string; memory: string }
  | { type: 'humJudge'; marks: Record<string, 'right' | 'close' | 'none'> }
  | { type: 'tvn'; value: number }
  | { type: 'roll' };

export type HostAction =
  | { type: 'start'; length?: NightLength }
  | { type: 'family'; name: string }
  | { type: 'kick'; playerId: string }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'skip' }
  | { type: 'end' };

export interface ActionResult {
  ok: boolean;
  error?: string;
  nudge?: string;
  retryAt?: number;
}

// ---------------------------------------------------------------- views

export interface PublicPlayer {
  id: string;
  name: string;
  gen: Gen;
  score: number;
  connected: boolean;
  remote: boolean;
  city?: string;
  country?: string;
  hue: number;
  bot?: boolean;
}

export interface PublicView {
  code: string;
  family: string;
  length: NightLength;
  demo: boolean;
  players: Record<string, PublicPlayer>;
  order: string[];
  phase: Phase;
  paused: boolean;
  roundIndex: number;
  roundCount: number;
  roundKind: RoundKind | null;
  moon: number; // 0..1 waxing
  r: Record<string, unknown> | null; // round-specific public data
  bookId: string | null;
}

export interface PrivateView {
  id: string;
  name: string;
  gen: Gen;
  remote: boolean;
  task: string; // what this phone should do now
  r: Record<string, unknown> | null; // round-specific private data
}
