import type { PhaseKind, RoundKind } from '../../shared/types';

export const ROUND_NAME: Record<RoundKind, string> = {
  ttt: 'Tell Me True',
  riddle: 'Àlọ́ Riddle Race',
  hum: 'The Hum',
  tvn: 'Then vs Now',
  pakke: 'Pakkeleg',
};

export const ROUND_HOW: Record<RoundKind, string> = {
  ttt: 'One of you tells the truth. Everyone else writes a convincing lie. Then find the real story.',
  riddle: 'A riddle, four answers, one race. The quicker you are, the more you score.',
  hum: 'One of you hums a song from long ago. Guess the song — and the year.',
  tvn: 'Two generations, one question. Guess the secret number out of ten.',
  pakke: 'Roll a six to take a parcel from the pile. When the pile is empty, a hidden timer starts — and a six steals.',
};

export interface OriginCard {
  title: string;
  place: string;
  body: string;
  motif: 'rings' | 'leaf' | 'sun' | 'wave' | 'dots';
}

export const ORIGIN: Record<string, OriginCard> = {
  alo: {
    title: 'Àlọ́',
    place: 'Yoruba moonlight storytelling',
    body: 'On moonlit evenings, Yoruba families gathered to tell riddles and folktales. The teller calls “Àlọ́ o!” and everyone answers “Ààlọ̀!”',
    motif: 'rings',
  },
  almond: {
    title: 'The Hidden Almond',
    place: 'Denmark, at Christmas',
    body: 'In Danish homes at Christmas, one whole almond hides in the risalamande rice pudding. Whoever finds it wins a small prize — and may keep it secret for as long as they can.',
    motif: 'leaf',
  },
  pakke: {
    title: 'Pakkeleg',
    place: 'Denmark · “the present game”',
    body: 'A Danish Christmas dice game: roll a six to take a present from the pile. Once the pile is empty, a timer is set — tonight the Moon hides it — and a six lets you take someone else’s.',
    motif: 'sun',
  },
  riddle: {
    title: 'Riddles first',
    place: 'In the àlọ́ spirit',
    body: 'Àlọ́ evenings held riddles as well as stories. Tonight’s riddles are either told the world over or written for Moonlight in the àlọ́ spirit — never passed off as traditional.',
    motif: 'dots',
  },
  hum: {
    title: 'Songs remember',
    place: 'Across every generation',
    body: 'A song can carry a whole year inside it. Tonight, an elder hums — and the family travels back with them.',
    motif: 'wave',
  },
  tvn: {
    title: 'Then vs Now',
    place: 'Two generations, one table',
    body: 'Grandparents and grandchildren see the world differently. How differently? Guess the secret score.',
    motif: 'wave',
  },
};

export const ORIGIN_FOR: Record<RoundKind, string> = { ttt: 'almond', riddle: 'riddle', hum: 'hum', tvn: 'almond', pakke: 'pakke' };

export const WAITING: Partial<Record<PhaseKind, (left: number) => string>> = {
  ttt_write: (n) => (n === 1 ? 'One last storyteller is still writing…' : `The others are still lying… ${n} left`),
  ttt_vote: (n) => (n === 1 ? 'One more vote to come…' : `${n} still deciding…`),
  almond_guess: (n) => `${n} still sniffing out the almond…`,
  riddle: (n) => `${n} still thinking…`,
  hum_guess: (n) => `${n} still humming along…`,
  tvn_answer: (n) => `${n} still weighing it up…`,
};
