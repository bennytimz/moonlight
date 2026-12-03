# Moonlight: decisions log

These are decisions made while building, mostly where the brief was open or two parts of it pulled in different directions. They are listed roughly in build order.

## Platform

- **Netlify Server is the core.** `netlify/server/index.ts` default-exports a Node `http.Server`. Its `upgrade` event hands sockets to `ws` (with permessage-deflate, `maxPayload` 8 KB). One long-running process holds every live room in memory.
- **Netlify Blobs** (`moonlight` store, strong consistency) holds room snapshots (`room/<CODE>`), Books (`book/<id>`), voice notes (`audio/<id>`) and cached OG PNGs (`og/<id>`).
  - Snapshots are written 300 ms after a phase change and at most every 2 s otherwise.
- **Sleep and wake.** `onStart` restores recent unfinished rooms. Each phase whose deadline passed while the server slept advances once, and the new deadline is set relative to *now*, so a waking room does not race through phases.
  - Phones reconnect with backoff and receive a full resync.
- **Deltas.** The server sends a two-level patch (`shared/diff.ts`) of each client's public and private views. Players and the round object are diffed one level deep.
  - Every view kept as a diff baseline is a JSON snapshot. Views share arrays with engine state, and diffing a live array against itself silently dropped updates. The e2e screenshots caught this on the Pakkeleg roll feed.
- **Absolute deadlines.** Phases carry `endsAt` in server time. Clients estimate clock offset from `now` on every message and from ping/pong.
  - The Pakkeleg steal deadline is never sent: the public view hides it until the gong.
- **Randomness.** All randomness (dice, the Moon's house lie, shuffles, parcel picks) is server-side `crypto.randomInt`. The engine is pure and gets `now`, `rand`, `clean` and `id` injected, which makes it fully testable (Vitest, 34 tests).
- **Abuse limits.**
  - WebSocket: 30-message burst, 6 per second.
  - HTTP per IP: room creation 12 per minute; Book reads 120 per minute.
  - At most 500 live rooms per instance and 12 seats per room.
  - Audio uploads: 600 KB, a whitelist of audio MIME types, and 31 s or less.
  - Text: length-capped, with profanity filtered by `obscenity`.
- **Dev-only location header.** `x-moonlight-dev-geo` (used by the e2e and video scripts to seat a relative in London) is read only when `NETLIFY_DEV` is `"true"`, which the Netlify CLI sets for `netlify dev` and deployed sites never have, and never when `CONTEXT` is `production`. Unit-tested in `tests/devgeo.test.ts`.
- **Host token.** Creating a room returns a host token kept in `localStorage`. Pause, skip, kick and end check it on the server.
- **No GitHub continuous deployment.** The deploy is a single manual `netlify deploy --prod --build`.

## Game rules: interpretations

- **Tell Me True scoring.** As specified: +1000 for finding the truth and +500 per player fooled by your lie. The subject gets +300 for each voter who missed the truth, so voters who abstain give the subject nothing.
  - If fewer than four answers exist, the Moon adds one "house lie" from the prompt's decoy so the vote is never trivial.
  - Lies too close to the truth are rejected with a nudge (normalised edit distance).
- **The almond.** One random non-subject player holds it each Tell Me True round.
  - Holder: +500 if the majority is fooled about who holds it.
  - Guessers: +200 for each correct guess.
  - Playing the almond doubles the holder's round points. The doubling is applied at the almond reveal.
  - The brief says both "silent" and "the moon flickers". Resolved as: silent on phones (only the holder knows), and a brief flicker on the shared screen at the reveal.
- **Riddle.** Everyone picks from four options. Points fall linearly from 1000 to 200 across the timer.
  - Riddles are labelled honestly: "widely told" only where a published source records them. Anything else is "a riddle in the àlọ́ spirit".
- **Hum.** The hum needs microphone permission, asked in the lobby. With no mic in the room the round is skipped, as the brief says.
  - Guesses (song and year) are judged by the subject on their phone: right +800, close +400, and the subject gets +200 per right guess.
- **Then vs Now.** Exact +1000, ±1 +600, ±2 +300.
- **Pakkeleg.**
  - "Rolls" means dice per throw: 2 + floor(score / 2000), +2 for last place and for Young ones.
  - Throws are unlimited but rate-limited on the server to one per 1.2 s per player.
  - There are players + 2 parcels. A six takes a parcel from the pile; once the pile is empty, a six steals from whoever holds the most (ties broken randomly).
  - The hidden timer is 45–90 s, and each parcel is worth +1500 at the unwrap.
  - Traditionally the timer is *set* and known; hiding it is Moonlight's own twist. Both `/traditions` and the round card say so.
- **Short night.** Àlọ́ opening → Tell Me True ×2 → Riddle → Pakkeleg → Book.
- **Empty rooms auto-pause.** A room with no connected sockets pauses, then resumes when someone returns, so a sleeping TV never burns the timers.

## Demo Night

- **The family is played by the server.** The Adébáyọ̀ family (Grandma Ronke, Uncle Femi in London, Mum, Dad, Tolu) are scripted bot seats stored in room state. Their actions are scheduled against the phase sequence, so they survive a server sleep.
  - The judge is the sixth guest. Their phone and a live screen mirror sit side by side on wide displays.
- **Demo plan.** Tell Me True → Hum → Then vs Now → Pakkeleg, which comes to about 3–4 minutes.
  - The riddle is dropped from the demo only, to keep it short.
  - Reveal and unwrap steps run faster in the demo (2.5 s / 1.6 s against 3.4 s / 2.4 s).
- **Grandma's voice note** is edge-tts `en-NG-EzinneNeural`, slowed 14% and pitched down, with a light room echo (`scripts/demo-audio.py`).
- **Grandma's "hum"** is "New Britain" (1829, public domain), the tune of *Amazing Grace*, synthesised as a music box in numpy and encoded with ffmpeg. No recording of a real person is used.

## Design

- **"Indigo Night: adire under the moon."** The adire-dot bands, motifs and moon are all inline SVG.
  - No purple-pink gradients, no glassmorphism, no emoji as icons (line icons only), and no centred hero with three cards. The landing is split asymmetrically with the moon on the right.
  - Flags for remote seats render as regional-indicator text. On Windows these show as letters ("GB"), which is acceptable and still not an icon.
- **Fonts.** Fraunces + Figtree, subset with fontTools to the characters used (Latin-1, Yoruba underdots and tone marks, typographic punctuation).
  - Neither face handled Yoruba fully. Figtree has **no** underdot letters (ọ ẹ ṣ and capitals) and no combining dot, so the UI font fell back to a system font and lost tone marks (the "ÀLỌ́ RIDDLE RACE" kicker). Fraunces has no mark positioning for a tone on an underdotted vowel. `scripts/fonts.py` (`add_yoruba`) now, for every face (web woff2s and server TTFs):
    - builds the missing underdot letters as composites (base + the font's own dot, or a full stop);
    - builds ọ́ ọ̀ ẹ́ ẹ̀ (and capitals) as composites;
    - swaps them in with a `ccmp` ligature, appended to the font's existing `ccmp` when there is one (shapers read only the first `ccmp` record per language system).
  - `e2e/yoruba.spec.ts` checks every face in both cases with canvas metrics (no fallback glyphs; marks on, not beside, the letter) and attaches a specimen screenshot. Run against the old Figtree, it fails as expected.
- **Motion.** GSAP is lazy-loaded after first paint and skipped under `prefers-reduced-motion`. All sound is Web Audio synthesis (talking-drum, kalimba, bell, dice, gong, night bed); there are no audio files except the demo's.
- **The stage** is drawn at 1600×900 and scaled, so it works on a TV, a laptop, the remote mirror and the demo split.

## Accuracy

- Every cultural claim on `/traditions` links a source. Sources were checked during the build:
  - Àlọ́: a paper in the Open Journal of Modern Linguistics (doi:10.4236/ojml.2014.44040), and the Smithsonian object record for adire.
  - Hampâté Bâ quote: Wikipedia and ASC Leiden.
  - Risalamande almond: Wikipedia ("Risalamande" and "Yule and Christmas in Denmark").
  - Pakkeleg: ScandiKitchen and Culture Trip. A first-choice article at The Local could not be found, so it is not cited.
- No riddle is called "traditional" unless sourced.

## Demo video

- One film, `video/out/moonlight-demo.mp4`: 1920×1080, H.264/AAC, 2:39, following the brief's revised structure (hook and origin to 0:30, starting a night, Tell Me True in full, one beat per remaining part, the Book, Netlify Server and the end card).
- All gameplay is real footage captured from local `netlify dev` (CDP screencast to ffmpeg, `scripts/capture.mjs`), composited in Remotion (`video/`) with drawn opening and closing scenes. The lobby's `localhost` address is covered with the production URL.
- Voice-over: edge-tts `en-US-AvaNeural` at −5%. Yoruba words are spelled phonetically for the voice, and the captions show the real spelling.
- Music: an original kalimba bed synthesised in numpy at −28 LUFS, sidechain-ducked under the voice at −16 LUFS.
- Rendered in 15 s segments at concurrency 1, joined with ffmpeg concat. Checks: `freezedetect` (none of 1.5 s or longer) and EBU R128 (−15.6 LUFS integrated).
- The riddle segment was re-captured and re-rendered after the font fix.

## Performance (first visit to `/`, gzip)

- Total: 152 KB with preloaded fonts (budget 500 KB); about 210 KB once the italic face loads for the quote.
- Landing JS: 74.7 KB with React included and GSAP excluded (budget 80 KB). GSAP (27 KB) is loaded after paint.
- Run `npm run budget` after `npm run build`.

## Pre-flight checklist (before the one production deploy)

- [x] `npm run typecheck`: clean
- [x] `npm test`: 38 / 38 (engine, deltas, dev-only geo header)
- [x] `npm run build` + `npm run budget`: within budget
- [x] Local `netlify dev`: Blobs sandbox and WebSockets work, and rooms restore after a server reload
- [x] e2e: Short night with a TV and 4 phones (one remote) to the Book
- [x] e2e: solo Demo Night to the Book
- [x] e2e: Yoruba renders in every face, upper and lower case (`e2e/yoruba.spec.ts`)
- [x] Routes: `/`, `/room/:code`, `/room/:code/screen`, `/traditions`, `/how-it-works` return 200; unknown paths return 404 with the themed page; `/book/:id` has meta tags; `/og/book/:id.png`
- [x] No secrets in the repo; no GitHub link to Netlify
- [x] `netlify status` shows **moonlight-night** (id 4d78afb6…), not once-around; site API shows no repo, no build provider, no deploys yet
- [x] ONE `netlify deploy --prod --build` (deploy 6b10d72ab5d2611144901b22, Dec 3, 2026). Production deploys used: **1**
- [x] Made production public (`sso_login_context: non_production`); a logged-out request returned 401 before and 200 after
- [x] Production smoke test, all passing:
  - HTTP checks (`scripts/smoke.mjs`): every route, the themed 404, `/og.png`, fonts, and an audio Range request (206)
  - a Short night with a TV and 3 phones (one far away) through to the Book
  - Demo Night solo in 4.1 min
  - the Yoruba font tests
  - after 25 min idle the server had scaled to zero (`up: 0`); the Book then loaded from Blobs, its OG card rendered, and its voice note played (`scripts/book-audio.mjs`)
