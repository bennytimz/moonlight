# Moonlight

**The game that makes your family tell its stories.**

![Moonlight: a Demo Night with the Adébáyọ̀ family](submission/hero.gif)

Moonlight is a party game for the whole family, from grandparents to the youngest, played under one moon. One screen (a TV or laptop) shows the night. Everyone else plays on their own phone, and relatives far away join with a live mirror of the screen. The game is built on guessing which story is true, so to win you have to ask Grandma what her first job really was. At the end of the night, Moonlight binds everything that was told into **the Book**, a keepsake page to share with the family.

**Play it:** https://moonlight-night.netlify.app. It is free, needs no account, and has a **Demo Night** you can play alone with the Adébáyọ̀ family.

## A night under the moon

| Round | What happens |
| --- | --- |
| **Àlọ́ opening** | In Yorùbá moonlight storytelling, the teller calls "Àlọ́ o!" and everyone answers "Àlọ́!". Every phone answers the call. |
| **Tell Me True** | Someone's real story hides among everyone's invented ones. Find the truth and fool the rest. One player secretly holds **the almond** (after the Danish *risalamande*) and can play it to double their points. |
| **Riddle** | A riddle in the àlọ́ spirit. Faster answers score more. |
| **Hum** | An elder hums a song from their youth into their phone. Name the song and the year. |
| **Then vs Now** | The eldest and youngest answer the same question about their own time. Guess the gap. |
| **Pakkeleg** | The Danish dice-and-parcels game. Roll a six for a parcel, then steal from whoever holds the most, before a timer only the Moon knows runs out. |
| **The Book** | Every true story, voice note and hum, bound into one page at its own address with a share card. |

Moonlight works for 3 to 12 players. Each player picks a generation (Elder, Parent, Grown-up or Young one), and young ones get extra dice. The host can pause, skip, kick or end the night, and a phone that drops reconnects to its own seat.

## Why it needs Netlify Server

Moonlight's core is the **Moon Engine**, a long-running [Netlify Server](https://docs.netlify.com/) (`netlify/server/index.ts`) that every phone and TV keeps a WebSocket open to.

- **Shared live state.** One room holds up to 12 phones and a TV, all on the same moment. The server holds each room in memory and pushes small two-level deltas (permessage-deflate) to each screen.
- **Secrets.** The truth, the almond holder and the hidden Pakkeleg timer exist only on the server. Each phone gets a private view with exactly what it may know.
- **Timers everyone trusts.** Every phase deadline is a server timestamp, and the server advances the night even if every phone is asleep.
- **Fair dice.** Dice are rolled on the server with crypto randomness, rate-limited per player.
- **Sleep and wake.** Rooms are saved to **Netlify Blobs** at every phase change. On wake, the server restores rooms and catches up any missed deadlines.
- **The Book.** Books, voice notes and server-rendered OG images (resvg-wasm) are kept in Blobs.

See [`/how-it-works`](https://moonlight-night.netlify.app/how-it-works) for the animated diagram.

## The traditions

Moonlight borrows from Yorùbá àlọ́ moonlight storytelling, Amadou Hampâté Bâ's "When an old man dies, a library burns", the Danish almond in *risalamande*, Danish *pakkeleg*, and Yorùbá adire cloth for its look. Each claim is sourced on [`/traditions`](https://moonlight-night.netlify.app/traditions). Riddles are labelled honestly: none is called "traditional" without a source.

## Run it locally

```sh
npm install
npm run build
netlify dev            # http://localhost:8888 (server + Blobs sandbox)
npm test               # engine unit tests (Vitest)
npx playwright test    # e2e against netlify dev: TV + 4 phones, and a solo Demo Night
npm run budget         # first-visit performance budget
```

Requires Node 24 and the Netlify CLI.

## Project map

```
shared/engine.ts        the pure, server-authoritative game engine
shared/diff.ts          delta protocol
shared/content/         150+ Tell Me True prompts, Then vs Now, Hum, riddles, Demo Night script
netlify/server/         Netlify Server: HTTP + WebSockets + Blobs + OG images
src/                    React client: landing, TV stage, phone controller, the Book, info pages
scripts/                font subsetting, demo audio, OG rendering, budget, screenshots
tests/, e2e/            Vitest and Playwright
```

Fonts: Fraunces and Figtree (SIL Open Font License, texts in `fonts-src/`). Grandma Ronke's hum is the public-domain hymn tune "New Britain" (1829), synthesised as a music box.

Made for Netlify Unwrapped.
