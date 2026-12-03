import type { Gen, Geo, PhaseKind, PlayerAction, RoomState, TTTRound, TvnRound, HumRound } from '../types.ts';

// Demo Night: a warm scripted family played by server-driven seats.
// The viewer is a real sixth guest; everything runs on the real engine.

export interface DemoMember {
  id: string;
  name: string;
  gen: Gen;
  geo: Geo;
  remote: boolean;
  hue: number;
}

export const DEMO_FAMILY: DemoMember[] = [
  { id: 'b_ronke', name: 'Grandma Ronke', gen: 'elder', geo: { country: 'NG', countryName: 'Nigeria', city: 'Ibadan' }, remote: false, hue: 0 },
  { id: 'b_femi', name: 'Uncle Femi', gen: 'parent', geo: { country: 'GB', countryName: 'United Kingdom', city: 'London' }, remote: true, hue: 1 },
  { id: 'b_mum', name: 'Mum', gen: 'parent', geo: { country: 'NG', countryName: 'Nigeria', city: 'Lagos' }, remote: false, hue: 2 },
  { id: 'b_dad', name: 'Dad', gen: 'parent', geo: { country: 'NG', countryName: 'Nigeria', city: 'Lagos' }, remote: false, hue: 3 },
  { id: 'b_tolu', name: 'Tolu', gen: 'young', geo: { country: 'NG', countryName: 'Nigeria', city: 'Lagos' }, remote: false, hue: 4 },
];

export const DEMO_TTT = {
  subject: 'b_ronke',
  question: 'What was Grandma Ronke’s first job?',
  truth: 'Selling akara by the roadside before school',
  houseLie: 'Typing letters at the post office',
  fakes: {
    b_femi: 'Ringing the bell at the mission school',
    b_mum: 'Sewing robes for the church choir',
    b_dad: 'Reading the news on Radio Ibadan',
    b_tolu: 'A secret agent',
  } as Record<string, string>,
  // who each bot votes for: a fake author id, 'truth', or 'viewer'
  votes: { b_femi: 'b_mum', b_mum: 'truth', b_dad: 'viewer', b_tolu: 'b_dad' } as Record<string, string>,
  almondGuesses: { b_ronke: 'b_mum', b_femi: 'b_dad', b_mum: 'b_tolu', b_dad: 'b_femi', b_tolu: 'viewer' } as Record<string, string>,
  story: {
    text:
      'Every morning my mother woke me before the cockerel. I fried akara by the roadside, and the whole street knew my smell before they knew my name. The school bus driver took two every day — and never once paid! That roadside taught me to talk to anybody.',
    audioUrl: '/demo/ronke-story.mp3',
    duration: 20,
  },
};

export const DEMO_RIDDLE_ID = 'r16'; // the talking drum

export const DEMO_HUM = {
  subject: 'b_ronke',
  prompt: 'Hum a church, mosque or choir song you remember.',
  audioUrl: '/demo/ronke-hum.mp3',
  duration: 18,
  caption: {
    song: 'Amazing Grace',
    memory: 'We sang it every Sunday at St. Anne’s. I was nineteen and the loudest alto in Ibadan.',
  },
  guesses: {
    b_femi: { song: 'Amazing Grace', year: '1968' },
    b_mum: { song: 'Abide With Me', year: '1972' },
    b_dad: { song: 'Silent Night', year: '1965' },
    b_tolu: { song: 'Twinkle Twinkle Little Star', year: '2010' },
  } as Record<string, { song: string; year: string }>,
};

export const DEMO_TVN = {
  elder: 'b_ronke',
  young: 'b_tolu',
  question: 'How would Grandma Ronke rate TikTok out of 10?',
  rated: 'b_ronke',
  secret: 7,
  guesses: { b_femi: 2, b_mum: 4, b_dad: 1, b_tolu: 8 } as Record<string, number>,
  almondHolder: 'b_tolu',
  almondGuesses: { b_ronke: 'b_femi', b_femi: 'b_mum', b_mum: 'b_dad', b_dad: 'b_tolu' } as Record<string, string>,
};

export const DEMO_PLAN = ['ttt', 'hum', 'tvn', 'pakke'] as const;

/** Faster timings for a solo judge. Seconds. */
export const DEMO_TIMES = {
  opening: 30,
  intro: 4,
  pakkeIntro: 7,
  scores: 4,
  almondReveal: 6,
  riddleReveal: 7,
  humReveal: 8,
  tvnReveal: 7,
  crown: 10,
  write: 50,
  vote: 25,
  almondGuess: 15,
  story: 20,
  riddle: 20,
  humGuess: 35,
  humJudge: 15,
  tvnAnswer: 30,
  pakkePile: 25,
  steal: [14, 20] as [number, number],
};

interface Planned {
  pid: string;
  delay: number;
  action: PlayerAction;
}

function viewerId(s: RoomState): string | null {
  return s.order.find((id) => !s.players[id].bot) ?? null;
}

const jitter = (base: number, i: number) => base + i * 1300 + ((i * 7919) % 900);

/** Bot moves for the phase just entered. Delays in ms. */
export function demoPlan(s: RoomState, kind: PhaseKind): Planned[] {
  const out: Planned[] = [];
  const viewer = viewerId(s);
  const bots = DEMO_FAMILY.map((m) => m.id).filter((id) => s.players[id]);
  const r = s.round;
  switch (kind) {
    case 'opening':
      bots.forEach((pid, i) => out.push({ pid, delay: 1500 + i * 700, action: { type: 'alo' } }));
      break;
    case 'ttt_write': {
      out.push({ pid: DEMO_TTT.subject, delay: 5200, action: { type: 'answer', text: DEMO_TTT.truth } });
      Object.entries(DEMO_TTT.fakes).forEach(([pid, text], i) => out.push({ pid, delay: jitter(6500, i), action: { type: 'answer', text } }));
      break;
    }
    case 'ttt_vote': {
      const t = r as TTTRound;
      Object.entries(DEMO_TTT.votes).forEach(([pid, target], i) => {
        let ans = t.answers.find((a) => (target === 'truth' ? a.truth : target === 'viewer' ? viewer && a.authors.includes(viewer) : a.authors.includes(target)));
        if (!ans) ans = t.answers.find((a) => !a.authors.includes(pid) && !a.truth && a.authors[0] !== 'moon') ?? t.answers.find((a) => !a.authors.includes(pid));
        if (ans) out.push({ pid, delay: jitter(3500, i), action: { type: 'vote', answerId: ans.id } });
      });
      break;
    }
    case 'almond_guess': {
      const guesses = s.round?.kind === 'tvn' ? DEMO_TVN.almondGuesses : DEMO_TTT.almondGuesses;
      Object.entries(guesses).forEach(([pid, target], i) => {
        const t = target === 'viewer' ? viewer : target;
        if (t && s.players[t]) out.push({ pid, delay: 1100 + i * 650, action: { type: 'guessAlmond', playerId: t } });
      });
      break;
    }
    case 'story':
      if ((r as TTTRound).subjectId === DEMO_TTT.subject)
        out.push({ pid: DEMO_TTT.subject, delay: 2500, action: { type: 'story', ...DEMO_TTT.story } });
      break;
    case 'riddle': {
      const picks: [string, number, number][] = [
        ['b_tolu', 0, 3000],
        ['b_femi', 0, 5200],
        ['b_mum', 1, 6400],
        ['b_dad', 0, 8800],
        ['b_ronke', 0, 9500],
      ];
      for (const [pid, correct, delay] of picks) {
        const rr = s.round as any;
        const choice = correct === 0 ? rr.order.indexOf(0) : rr.order.indexOf(2);
        out.push({ pid, delay, action: { type: 'riddle', choice } });
      }
      break;
    }
    case 'hum_record':
      out.push({ pid: DEMO_HUM.subject, delay: 2500, action: { type: 'hum', audioUrl: DEMO_HUM.audioUrl, duration: DEMO_HUM.duration } });
      break;
    case 'hum_guess':
      out.push({ pid: DEMO_HUM.subject, delay: 4000, action: { type: 'humCaption', ...DEMO_HUM.caption } });
      Object.entries(DEMO_HUM.guesses).forEach(([pid, g], i) => out.push({ pid, delay: jitter(7000, i), action: { type: 'humGuess', ...g } }));
      break;
    case 'hum_judge': {
      const h = r as HumRound;
      const marks: Record<string, 'right' | 'close' | 'none'> = {};
      for (const [pid, g] of Object.entries(h.guesses)) {
        const song = g.song.toLowerCase();
        marks[pid] = /grace/.test(song) ? 'right' : /abide|hymn|church|choir|gospel|psalm/.test(song) ? 'close' : 'none';
      }
      out.push({ pid: DEMO_HUM.subject, delay: 4500, action: { type: 'humJudge', marks } });
      break;
    }
    case 'tvn_answer': {
      out.push({ pid: DEMO_TVN.rated, delay: 3000, action: { type: 'tvn', value: DEMO_TVN.secret } });
      Object.entries(DEMO_TVN.guesses).forEach(([pid, value], i) => out.push({ pid, delay: jitter(4200, i), action: { type: 'tvn', value } }));
      out.push({ pid: DEMO_TVN.almondHolder, delay: 2000, action: { type: 'almond' } });
      break;
    }
    case 'pakke_pile':
    case 'pakke_steal': {
      // Bots roll steadily; the engine's rate limit keeps it fair.
      bots.forEach((pid, i) => {
        for (let k = 0; k < 40; k++) out.push({ pid, delay: 900 + i * 260 + k * (1450 + i * 90), action: { type: 'roll' } });
      });
      break;
    }
  }
  return out;
}
