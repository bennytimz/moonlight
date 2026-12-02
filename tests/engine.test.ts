import { describe, it, expect, beforeEach } from 'vitest';
import { Room, createRoomState, type Deps, POINTS, NUDGE_TOO_TRUE, ROLL_GAP_MS, tooClose } from '../shared/engine';
import { diff, apply } from '../shared/diff';
import type { PakkeRound, RiddleRound, TTTRound, TvnRound, HumRound, RoomState } from '../shared/types';
import { RIDDLES } from '../shared/content/packs';
import { TTT_PROMPTS } from '../shared/content/ttt';
import { TVN_PROMPTS, HUM_PROMPTS } from '../shared/content/packs';

function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let clock = 1_700_000_000_000;
let n = 0;
const deps = (seed = 7): Deps => ({
  now: () => clock,
  rand: mulberry(seed),
  clean: (t) => !/badword/i.test(t),
  id: (len) => (++n).toString(36).padStart(Math.min(len, 8), '0') + 'x'.repeat(Math.max(0, len - 8)),
});
const S = (i: number) => `session-${i}-abcdefghijklmnop`;
const wait = (ms: number) => (clock += ms);

function room(players: [string, any][] = [['Grandma Ronke', 'elder'], ['Dad', 'parent'], ['Tolu', 'young'], ['Femi', 'parent']], seed = 7) {
  const r = new Room(createRoomState('MOON', {}, deps(seed)), deps(seed));
  const ids = players.map(([name, gen], i) => r.join(S(i), { name, gen, remote: i === 3 }, i === 3 ? { country: 'GB', countryName: 'United Kingdom', city: 'London' } : { country: 'NG', countryName: 'Nigeria', city: 'Lagos' }).playerId!);
  return { r, ids };
}

/** Skip deadlines until a phase is reached. */
function until(r: Room, kind: string, max = 60) {
  for (let i = 0; i < max && r.s.phase.kind !== kind; i++) {
    const d = r.s.phase.deadline;
    if (d == null) throw new Error(`stuck in ${r.s.phase.kind}`);
    clock = d + 1;
    r.tick();
  }
  expect(r.s.phase.kind).toBe(kind);
}

function startNight(r: Room, length: 'short' | 'full' = 'full') {
  expect(r.host({ type: 'start', length }).ok).toBe(true);
  expect(r.s.phase.kind).toBe('opening');
  for (const id of r.s.order) r.act(id, { type: 'alo' });
  wait(1600);
  r.tick();
  expect(r.s.phase.kind).toBe('intro');
}

beforeEach(() => {
  clock = 1_700_000_000_000;
});

describe('rooms and seats', () => {
  it('joins, names and refuses bad input', () => {
    const { r, ids } = room();
    expect(ids).toHaveLength(4);
    expect(r.join(S(9), { name: 'badword', gen: 'young' }, {}).error).toBe('name_rude');
    expect(r.join(S(9), { name: 'Ada', gen: 'robot' }, {}).error).toBe('gen');
    expect(r.join('short', { name: 'Ada', gen: 'young' }, {}).error).toBe('bad_session');
    const dup = r.join(S(10), { name: 'dad', gen: 'parent' }, {});
    expect(r.s.players[dup.playerId!].name).toBe('dad 2');
  });

  it('rejoin restores the same seat', () => {
    const { r, ids } = room();
    r.setConnected(ids[1], false);
    expect(r.s.players[ids[1]].connected).toBe(false);
    const again = r.join(S(1), { name: 'Someone else', gen: 'young' }, {});
    expect(again.playerId).toBe(ids[1]);
    expect(r.s.players[ids[1]].name).toBe('Dad');
    expect(r.s.players[ids[1]].connected).toBe(true);
  });

  it('remote seats keep their geo', () => {
    const { r, ids } = room();
    const femi = r.publicView().players[ids[3]];
    expect(femi.remote).toBe(true);
    expect(femi.city).toBe('London');
    expect(femi.country).toBe('GB');
    expect(r.s.players[ids[0]].remote).toBe(false);
  });

  it('kick removes the seat and blocks the session', () => {
    const { r, ids } = room();
    r.kick(ids[2]);
    expect(r.s.players[ids[2]]).toBeUndefined();
    expect(r.join(S(2), { name: 'Tolu', gen: 'young' }, {}).error).toBe('kicked');
  });

  it('needs three players and caps at twelve', () => {
    const { r } = room([['A', 'elder'], ['B', 'young']]);
    expect(r.host({ type: 'start' }).error).toBe('need_players');
    for (let i = 2; i < 12; i++) expect(r.join(S(i), { name: 'P' + i, gen: 'parent' }, {}).ok).toBe(true);
    expect(r.join(S(99), { name: 'Late', gen: 'parent' }, {}).error).toBe('full');
  });

  it('the opening waits for Ààlọ̀ from everyone', () => {
    const { r, ids } = room();
    r.host({ type: 'start' });
    r.act(ids[0], { type: 'alo' });
    wait(2000);
    r.tick();
    expect(r.s.phase.kind).toBe('opening');
    for (const id of ids) r.act(id, { type: 'alo' });
    wait(1600);
    r.tick();
    expect(r.s.phase.kind).toBe('intro');
  });
});

describe('Tell Me True', () => {
  function writePhase() {
    const { r, ids } = room();
    startNight(r);
    until(r, 'ttt_write');
    const t = r.s.round as TTTRound;
    return { r, ids, t, subject: t.subjectId, others: ids.filter((i) => i !== t.subjectId) };
  }

  it('picks a subject and a question for their generation', () => {
    const { r, t } = writePhase();
    const p = TTT_PROMPTS.find((x) => x.id === t.promptId)!;
    expect(p.gens).toContain(r.s.players[t.subjectId].gen);
    expect(t.question).toContain(r.s.players[t.subjectId].name);
    expect(t.almond.holderId).not.toBe(t.subjectId);
  });

  it('weights subjects toward elders and parents and never twice in a row', () => {
    const counts: Record<string, number> = { elder: 0, parent: 0, young: 0 };
    for (let seed = 1; seed < 120; seed++) {
      clock = 1_700_000_000_000;
      const { r } = room(undefined, seed);
      startNight(r);
      until(r, 'ttt_write');
      const first = (r.s.round as TTTRound).subjectId;
      counts[r.s.players[first].gen]++;
      r.act(first, { type: 'answer', text: 'truth' });
      until(r, 'intro', 80);
      until(r, 'ttt_write');
      expect((r.s.round as TTTRound).subjectId).not.toBe(first);
    }
    expect(counts.elder + counts.parent).toBeGreaterThan(counts.young * 3);
  });

  it('rejects fakes that match the truth, both ways round', () => {
    const { r, t, subject, others } = writePhase();
    r.act(others[0], { type: 'answer', text: 'Sold akara before school' });
    r.act(subject, { type: 'answer', text: 'sold akara before school!' });
    expect(t.fakes[others[0]]).toBeUndefined();
    expect(r.privateView(others[0])!.r!.note).toBe(NUDGE_TOO_TRUE);
    const res = r.act(others[1], { type: 'answer', text: 'Sold akara before schol' });
    expect(res.ok).toBe(false);
    expect(res.nudge).toBe(NUDGE_TOO_TRUE);
    expect(tooClose('A spy', 'Sold akara')).toBe(false);
  });

  it('filters profanity', () => {
    const { r, others } = writePhase();
    const res = r.act(others[0], { type: 'answer', text: 'a badword job' });
    expect(res.ok).toBe(false);
    expect(res.nudge).toBeTruthy();
  });

  it('hides the truth and authors until the reveal', () => {
    const { r, subject, others } = writePhase();
    r.act(subject, { type: 'answer', text: 'Sold akara' });
    others.forEach((id, i) => r.act(id, { type: 'answer', text: 'Fake ' + i }));
    wait(1300);
    r.tick();
    expect(r.s.phase.kind).toBe('ttt_vote');
    const pub = JSON.stringify(r.publicView());
    expect(pub).not.toContain('"truth"');
    expect(pub).not.toContain('authors');
    // nobody may vote for their own lie
    const own = (r.s.round as TTTRound).answers.find((a) => a.authors.includes(others[0]))!;
    expect(r.act(others[0], { type: 'vote', answerId: own.id }).ok).toBe(false);
    expect((r.privateView(others[0])!.r!.options as any[]).some((o) => o.id === own.id)).toBe(false);
    expect(r.act(subject, { type: 'vote', answerId: own.id }).ok).toBe(false);
  });

  it('scores truth finders, liars and the subject', () => {
    const { r, subject, others } = writePhase();
    const [a, b, c] = others;
    r.act(subject, { type: 'answer', text: 'Sold akara' });
    r.act(a, { type: 'answer', text: 'Radio announcer' });
    r.act(b, { type: 'answer', text: 'Seamstress' });
    r.act(c, { type: 'answer', text: 'Spy' });
    wait(1300);
    r.tick();
    const t = r.s.round as TTTRound;
    const id = (txt: string) => t.answers.find((x) => x.text === txt)!.id;
    r.act(a, { type: 'vote', answerId: id('Sold akara') });
    r.act(b, { type: 'vote', answerId: id('Radio announcer') });
    r.act(c, { type: 'vote', answerId: id('Radio announcer') });
    wait(1300);
    r.tick();
    expect(r.s.phase.kind).toBe('ttt_reveal');
    expect(t.gains[a]).toBe(POINTS.findTruth + 2 * POINTS.fooled);
    expect(t.gains[b] ?? 0).toBe(0);
    expect(t.gains[subject]).toBe(2 * POINTS.subjectPerMiss);
    expect(r.s.players[a].score).toBe(2000);
    expect(r.s.stories[0].bestFake).toEqual({ text: 'Radio announcer', author: r.s.players[a].name, fooled: 2 });
  });

  it('adds the Moon’s lie when the table is small', () => {
    const { r, ids } = room([['Ronke', 'elder'], ['Dad', 'parent'], ['Tolu', 'young']]);
    startNight(r);
    until(r, 'ttt_write');
    const t = r.s.round as TTTRound;
    r.act(t.subjectId, { type: 'answer', text: 'Truth here' });
    for (const id of ids.filter((x) => x !== t.subjectId)) r.act(id, { type: 'answer', text: 'Lie ' + id });
    wait(1300);
    r.tick();
    expect(t.answers.some((a) => a.authors[0] === 'moon')).toBe(true);
    expect(t.answers).toHaveLength(4);
  });

  it('skips the round kindly if the truth never comes', () => {
    const { r } = writePhase();
    until(r, 'scores');
    expect((r.s.round as TTTRound).skipped).toBe(true);
  });

  it('keeps a voice note story for the Book', () => {
    const { r, subject, others } = writePhase();
    r.act(subject, { type: 'answer', text: 'Sold akara' });
    others.forEach((id, i) => r.act(id, { type: 'answer', text: 'Fake ' + i }));
    until(r, 'story');
    expect(r.act(others[0], { type: 'story', text: 'not me' }).ok).toBe(false);
    expect(r.act(subject, { type: 'story', audioUrl: 'https://evil.example/x.mp3' }).ok).toBe(false);
    expect(r.act(subject, { type: 'story', text: 'I fried akara by the road.', audioUrl: '/api/audio/abcdefghij123', duration: 12 }).ok).toBe(true);
    expect(r.s.phase.kind).toBe('story_share');
    expect(r.s.stories[0].story?.audioUrl).toBe('/api/audio/abcdefghij123');
  });
});

describe('the Hidden Almond', () => {
  function toReveal(play: boolean) {
    const { r, ids } = room();
    startNight(r);
    until(r, 'ttt_write');
    const t = r.s.round as TTTRound;
    const holder = t.almond.holderId!;
    const others = ids.filter((i) => i !== t.subjectId);
    expect(r.privateView(holder)!.r!.almond).toBe(true);
    for (const id of ids.filter((x) => x !== holder)) expect(r.privateView(id)!.r!.almond).toBeUndefined();
    expect(JSON.stringify(r.publicView())).not.toContain(holder === ids[0] ? '"holderId"' : 'holderId');
    if (play) expect(r.act(holder, { type: 'almond' }).ok).toBe(true);
    expect(r.act(others.find((x) => x !== holder)!, { type: 'almond' }).ok).toBe(false);
    r.act(t.subjectId, { type: 'answer', text: 'Truth' });
    others.forEach((id, i) => r.act(id, { type: 'answer', text: 'Lie number ' + i }));
    wait(1300);
    r.tick();
    const fakeByHolder = t.answers.find((a) => a.authors.includes(holder))!;
    for (const id of others) if (id !== holder) r.act(id, { type: 'vote', answerId: fakeByHolder.id });
    r.act(holder, { type: 'vote', answerId: t.answers.find((a) => a.truth)!.id });
    wait(1300);
    r.tick();
    until(r, 'almond_guess');
    return { r, t, holder, ids, others };
  }

  it('doubles a played almond and pays the heist when the majority is fooled', () => {
    const { r, t, holder, ids } = toReveal(true);
    const base = t.gains[holder];
    expect(base).toBe(1000 + 2 * 500);
    const scoreBefore = r.s.players[holder].score;
    // nobody spots the holder
    for (const id of ids) if (id !== holder) r.act(id, { type: 'guessAlmond', playerId: ids.find((x) => x !== id && x !== holder)! });
    wait(1300);
    r.tick();
    expect(r.s.phase.kind).toBe('almond_reveal');
    expect(t.almond.doubled).toBe(base);
    expect(t.almond.bonus).toBe(POINTS.almondHeist);
    expect(r.s.players[holder].score).toBe(scoreBefore + base + 500);
    expect(r.s.bestHeist?.holder).toBe(r.s.players[holder].name);
  });

  it('pays spotters and no heist when the holder is found', () => {
    const { r, t, holder, ids } = toReveal(false);
    for (const id of ids) if (id !== holder) r.act(id, { type: 'guessAlmond', playerId: holder });
    wait(1300);
    r.tick();
    expect(t.almond.doubled).toBe(0);
    expect(t.almond.bonus).toBe(0);
    for (const id of ids) if (id !== holder) expect(t.gains[id] ?? 0).toBeGreaterThanOrEqual(POINTS.almondSpotted);
    expect(t.almond.correct).toHaveLength(3);
  });
});

describe('Àlọ́ Riddle Race', () => {
  it('scores right answers by speed', () => {
    const { r, ids } = room();
    r.s.plan = ['riddle'];
    r.host({ type: 'start' });
    r.s.plan = ['riddle'];
    for (const id of ids) r.act(id, { type: 'alo' });
    wait(1600);
    r.tick();
    until(r, 'riddle');
    const rr = r.s.round as RiddleRound;
    const riddle = RIDDLES.find((x) => x.id === rr.riddleId)!;
    const right = rr.order.indexOf(riddle.answer);
    const wrong = (right + 1) % 4;
    r.act(ids[0], { type: 'riddle', choice: right });
    wait(10_000);
    r.act(ids[1], { type: 'riddle', choice: right });
    r.act(ids[2], { type: 'riddle', choice: wrong });
    expect(r.act(ids[2], { type: 'riddle', choice: right }).ok).toBe(false);
    expect(JSON.stringify(r.publicView())).not.toContain('"correct"');
    until(r, 'riddle_reveal');
    expect(rr.gains[ids[0]]).toBe(1000);
    expect(rr.gains[ids[1]]).toBe(600);
    expect(rr.gains[ids[2]]).toBeUndefined();
    expect(r.publicView().r!.correct).toBe(right);
  });

  it('has at least 20 riddles, each with four options', () => {
    expect(RIDDLES.length).toBeGreaterThanOrEqual(20);
    for (const q of RIDDLES) expect(q.options).toHaveLength(4);
  });
});

describe('The Hum', () => {
  it('is skipped when nobody has a microphone', () => {
    const { r } = room();
    r.host({ type: 'start' });
    r.s.plan = ['hum', 'riddle'];
    for (const id of r.s.order) r.act(id, { type: 'alo' });
    wait(1600);
    r.tick();
    expect(r.s.round?.kind).toBe('riddle');
  });

  it('records, guesses, judges and scores', () => {
    const { r, ids } = room();
    r.act(ids[0], { type: 'mic', granted: true });
    r.host({ type: 'start' });
    r.s.plan = ['hum'];
    for (const id of ids) r.act(id, { type: 'alo' });
    wait(1600);
    r.tick();
    until(r, 'hum_record');
    const h = r.s.round as HumRound;
    expect(h.subjectId).toBe(ids[0]);
    r.act(ids[0], { type: 'hum', audioUrl: '/api/audio/abcdefghijkl', duration: 14 });
    expect(r.s.phase.kind).toBe('hum_guess');
    r.act(ids[0], { type: 'humCaption', song: 'Amazing Grace', memory: 'Choir days' });
    r.act(ids[1], { type: 'humGuess', song: 'Amazing Grace', year: '1968' });
    r.act(ids[2], { type: 'humGuess', song: 'Abide With Me', year: '1972' });
    r.act(ids[3], { type: 'humGuess', song: 'Silent Night', year: '' });
    wait(1300);
    r.tick();
    expect(r.s.phase.kind).toBe('hum_judge');
    r.act(ids[0], { type: 'humJudge', marks: { [ids[1]]: 'right', [ids[2]]: 'close', [ids[3]]: 'none' } });
    expect(r.s.phase.kind).toBe('hum_reveal');
    expect(h.gains[ids[1]]).toBe(800);
    expect(h.gains[ids[2]]).toBe(400);
    expect(h.gains[ids[0]]).toBe(200);
    expect(r.s.hums[0].song).toBe('Amazing Grace');
  });
});

describe('Then vs Now', () => {
  it('pairs the oldest and youngest and scores closeness', () => {
    const { r, ids } = room([['Ronke', 'elder'], ['Dad', 'parent'], ['Tolu', 'young'], ['Mum', 'parent'], ['Ada', 'grownup']]);
    r.host({ type: 'start' });
    r.s.plan = ['tvn'];
    for (const id of ids) r.act(id, { type: 'alo' });
    wait(1600);
    r.tick();
    until(r, 'tvn_answer');
    const t = r.s.round as TvnRound;
    expect(t.elderId).toBe(ids[0]);
    expect(t.youngId).toBe(ids[2]);
    const guessers = ids.filter((x) => x !== t.ratedId);
    r.act(t.ratedId, { type: 'tvn', value: 7 });
    [7, 8, 5, 1].forEach((v, i) => r.act(guessers[i], { type: 'tvn', value: v }));
    expect(r.act(guessers[0], { type: 'tvn', value: 11 }).ok).toBe(false);
    expect(JSON.stringify(r.publicView())).not.toContain('"secret"');
    wait(1300);
    r.tick();
    expect(r.s.phase.kind).toBe('tvn_reveal');
    expect(t.gains[guessers[0]]).toBe(1000);
    expect(t.gains[guessers[1]]).toBe(600);
    expect(t.gains[guessers[2]]).toBe(300);
    expect(t.gains[guessers[3]]).toBeUndefined();
    until(r, 'almond_guess');
  });

  it('has 30+ prompts and 15+ hum prompts', () => {
    expect(TVN_PROMPTS.length).toBeGreaterThanOrEqual(30);
    expect(HUM_PROMPTS.length).toBeGreaterThanOrEqual(15);
    expect(TTT_PROMPTS.length).toBeGreaterThanOrEqual(150);
  });
});

describe('Pakkeleg', () => {
  function pakke(seed = 3) {
    const { r, ids } = room(undefined, seed);
    r.host({ type: 'start' });
    r.s.plan = ['pakke'];
    for (const id of ids) r.act(id, { type: 'alo' });
    wait(1600);
    r.s.players[ids[0]].score = 4100;
    r.s.players[ids[1]].score = 2000;
    r.s.players[ids[2]].score = 500; // young one
    r.s.players[ids[3]].score = 100; // last place
    r.tick();
    until(r, 'pakke_pile');
    return { r, ids, p: r.s.round as PakkeRound };
  }

  it('gives dice by score with a fix for the last and the young', () => {
    const { p, ids } = pakke();
    expect(p.dice[ids[0]]).toBe(4);
    expect(p.dice[ids[1]]).toBe(3);
    expect(p.dice[ids[2]]).toBe(4);
    expect(p.dice[ids[3]]).toBe(4);
    expect(p.parcels).toHaveLength(6);
  });

  it('rolls on the server, rate limited, taking from the pile then stealing', () => {
    const { r, ids, p } = pakke();
    expect(r.act(ids[0], { type: 'roll' }).ok).toBe(true);
    const fast = r.act(ids[0], { type: 'roll' });
    expect(fast.ok).toBe(false);
    expect(fast.retryAt).toBe(clock + ROLL_GAP_MS);
    let guard = 0;
    while (r.s.phase.kind === 'pakke_pile' && guard++ < 500) {
      wait(ROLL_GAP_MS);
      for (const id of ids) r.act(id, { type: 'roll' });
    }
    expect(r.s.phase.kind).toBe('pakke_steal');
    expect(p.parcels.every((x) => x.holderId)).toBe(true);
    for (const ev of p.rolls) expect(ev.result === 'none').toBe(!ev.dice.includes(6) || ev.result === 'none');
    // the hidden timer is never public
    expect(r.publicView().phase.deadline).toBeNull();
    expect(JSON.stringify(r.publicView())).not.toContain('hiddenEnd');
    expect(p.hiddenEnd! - clock).toBeGreaterThanOrEqual(45_000 - 1);
    expect(p.hiddenEnd! - clock).toBeLessThanOrEqual(90_000 + ROLL_GAP_MS);
    let steals = 0;
    for (let i = 0; i < 30 && r.s.phase.kind === 'pakke_steal'; i++) {
      wait(ROLL_GAP_MS);
      for (const id of ids) r.act(id, { type: 'roll' });
      steals += p.rolls.filter((e) => e.result === 'steal' && e.at === clock).length;
      r.tick();
    }
    expect(steals).toBeGreaterThan(0);
    const stolen = p.rolls.find((e) => e.result === 'steal')!;
    expect(stolen.fromId).not.toBe(stolen.playerId);
  });

  it('pays 1500 per parcel at the gong, then crowns the Keeper and opens the Book', () => {
    const { r, ids, p } = pakke();
    let guard = 0;
    while (r.s.phase.kind === 'pakke_pile' && guard++ < 500) {
      wait(ROLL_GAP_MS);
      for (const id of ids) r.act(id, { type: 'roll' });
    }
    const before = Object.fromEntries(ids.map((id) => [id, r.s.players[id].score]));
    until(r, 'pakke_unwrap');
    for (const id of ids) {
      const held = p.parcels.filter((x) => x.holderId === id).length;
      expect(r.s.players[id].score - before[id]).toBe(held * 1500);
    }
    expect((r.publicView().r!.parcels as any[])[0].title).toBeTruthy();
    until(r, 'crown');
    const keeper = r.publicView().r!.keeper;
    expect(keeper).toBe(r.ranking()[0].id);
    until(r, 'book');
    expect(r.s.bookId).toMatch(/.{20,}/);
    const book = r.book()!;
    expect(book.keeper?.name).toBe(r.ranking()[0].name);
    expect(book.countries.map((c) => c.code).sort()).toEqual(['GB', 'NG']);
  });
});

describe('host controls', () => {
  it('pauses and resumes the server timer', () => {
    const { r } = room();
    startNight(r);
    const left = r.s.phase.deadline! - clock;
    r.host({ type: 'pause' });
    expect(r.publicView().paused).toBe(true);
    wait(600_000);
    r.tick();
    expect(r.s.phase.kind).toBe('intro');
    r.host({ type: 'resume' });
    expect(r.s.phase.deadline! - clock).toBe(Math.max(left, 3000));
  });

  it('skips and ends the night into the Book', () => {
    const { r } = room();
    startNight(r);
    r.host({ type: 'skip' });
    expect(r.s.phase.kind).toBe('ttt_write');
    r.host({ type: 'end' });
    expect(r.s.phase.kind).toBe('book');
    expect(r.book()).toBeTruthy();
  });

  it('kicking the subject mid-round moves on gracefully', () => {
    const { r } = room();
    startNight(r);
    until(r, 'ttt_write');
    r.kick((r.s.round as TTTRound).subjectId);
    expect(r.s.phase.kind).toBe('scores');
  });
});

describe('cold start', () => {
  it('restores from a snapshot and catches up an expired phase', () => {
    const { r } = room();
    startNight(r);
    until(r, 'ttt_write');
    const snapshot = JSON.parse(JSON.stringify(r.s)) as RoomState;
    // the server sleeps for ten minutes
    wait(10 * 60_000);
    const woke = new Room(snapshot, deps());
    expect(woke.s.phase.kind).toBe('ttt_write');
    woke.tick();
    // the write phase had no truth, so the round is skipped and the night goes on
    expect(woke.s.phase.kind).toBe('scores');
    expect(woke.s.phase.deadline!).toBeGreaterThan(clock);
  });

  it('auto-pauses an empty room and resumes when someone returns', () => {
    const { r } = room();
    startNight(r);
    expect(r.autoPause()).toBe(true);
    wait(3_600_000);
    r.tick();
    expect(r.s.phase.kind).toBe('intro');
    expect(r.autoResume()).toBe(true);
    expect(r.s.phase.deadline).toBeGreaterThan(clock);
  });
});

describe('full nights', () => {
  it('plays a whole Short night with everyone to the Book', () => {
    const { r, ids } = room();
    startNight(r, 'short');
    let guard = 0;
    while (r.s.phase.kind !== 'book' && guard++ < 400) {
      const k = r.s.phase.kind;
      const t = r.s.round as any;
      for (const id of ids) {
        if (k === 'ttt_write') r.act(id, { type: 'answer', text: id === t.subjectId ? 'The real story' : 'A lie by ' + id });
        if (k === 'ttt_vote') {
          const opts = r.privateView(id)!.r!.options as any[];
          if (opts?.length) r.act(id, { type: 'vote', answerId: opts[0].id });
        }
        if (k === 'almond_guess') r.act(id, { type: 'guessAlmond', playerId: ids.find((x) => x !== id)! });
        if (k === 'riddle') r.act(id, { type: 'riddle', choice: 0 });
        if (k === 'pakke_pile' || k === 'pakke_steal') r.act(id, { type: 'roll' });
      }
      if (k === 'story') r.act(t.subjectId, { type: 'story', text: 'Once upon a time.' });
      wait(k.startsWith('pakke') ? ROLL_GAP_MS : 1300);
      r.tick();
      if (r.s.phase.kind === k && r.s.phase.deadline && !k.startsWith('pakke')) {
        clock = r.s.phase.deadline + 1;
        r.tick();
      }
    }
    expect(r.s.phase.kind).toBe('book');
    const book = r.book()!;
    expect(book.stories.length).toBe(2);
    expect(book.riddles.length).toBe(1);
    expect(book.stories[0].story?.text).toBe('Once upon a time.');
  });

  it('runs Demo Night with server-driven seats and one human guest', () => {
    const d = deps(11);
    const r = new Room(createRoomState('DEMO', { demo: true }, d), d);
    r.addDemoFamily();
    const me = r.join(S(1), { name: 'Judge', gen: 'grownup' }, { country: 'US', countryName: 'United States', city: 'Houston' }).playerId!;
    expect(r.join(S(2), { name: 'Other', gen: 'grownup' }, {}).error).toBe('demo_full');
    expect(r.s.phase.kind).toBe('opening');
    r.act(me, { type: 'alo' });
    let guard = 0;
    const seen = new Set<string>();
    while (r.s.phase.kind !== 'book' && guard++ < 2000) {
      seen.add(r.s.phase.kind);
      const k = r.s.phase.kind;
      const v = r.privateView(me)!;
      if (v.task === 'lie') r.act(me, { type: 'answer', text: 'She drove the first taxi in Ibadan' });
      if (v.task === 'vote') r.act(me, { type: 'vote', answerId: (v.r!.options as any[])[0].id });
      if (v.r?.almond && !v.r.played && k === 'ttt_write') r.act(me, { type: 'almond' });
      if (v.task === 'guessAlmond') r.act(me, { type: 'guessAlmond', playerId: 'b_tolu' });
      if (v.task === 'riddle') r.act(me, { type: 'riddle', choice: 0 });
      if (v.task === 'humGuess') r.act(me, { type: 'humGuess', song: 'Amazing Grace', year: '1970' });
      if (v.task === 'tvnGuess') r.act(me, { type: 'tvn', value: 6 });
      if (v.task === 'roll') r.act(me, { type: 'roll' });
      const wake = r.nextWake();
      clock = wake ? Math.max(clock + 50, wake + 1) : clock + 1000;
      r.tick();
    }
    expect(r.s.phase.kind).toBe('book');
    for (const k of ['ttt_vote', 'ttt_reveal', 'almond_reveal', 'story_share', 'riddle_reveal', 'hum_guess', 'hum_reveal', 'tvn_reveal', 'pakke_steal', 'crown']) expect(seen).toContain(k);
    const book = r.book()!;
    expect(book.stories[0].story?.audioUrl).toBe('/demo/ronke-story.mp3');
    expect(book.hums[0].song).toBe('Amazing Grace');
    expect(book.countries.length).toBe(3);
    expect(r.s.players[me].score).toBeGreaterThan(0);
    const elapsed = (clock - r.s.createdAt) / 1000;
    expect(elapsed).toBeLessThan(330);
  });
});

describe('deltas', () => {
  it('patches round-trip', () => {
    const { r, ids } = room();
    const a = r.publicView();
    r.host({ type: 'start' });
    r.act(ids[0], { type: 'alo' });
    const b = r.publicView();
    const p = diff(a as any, b as any)!;
    expect(apply(a as any, p)).toEqual(JSON.parse(JSON.stringify(b)));
    expect(JSON.stringify(p).length).toBeLessThan(JSON.stringify(b).length);
  });
});
