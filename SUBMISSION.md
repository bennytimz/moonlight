# Netlify Unwrapped: submission

- **Name:** Ayomide Oluwadare
- **Email:** oluwadare1803@gmail.com
- **App name:** Moonlight
- **Theme:** Games
- **Primitive:** Netlify Server
- **Live URL:** https://moonlight-night.netlify.app
- **Netlify team:** bennytimz
- **Code URL:** https://github.com/bennytimz/moonlight
- **Test login:** none needed: Moonlight is free and login-free. Use **Watch a Demo Night** to play alone.
- **Social handles:** X: @your-handle · LinkedIn: your-profile · Bluesky: @your-handle

## How Moonlight uses Netlify Server

Moonlight's whole game runs inside one long-running Netlify Server, the Moon Engine, which every phone and TV keeps a WebSocket open to. The server holds each family's room in memory. It runs every phase timer, keeps the secrets (the true story, the almond holder, the hidden Pakkeleg timer) and rolls every die, then pushes each screen a small delta of only what that player is allowed to see. Because the server stays up, the night keeps moving even when phones sleep. Rooms are snapshotted to Netlify Blobs at every phase change, so after a cold start the server restores them and catches up missed deadlines. The same server stores voice notes and hums, binds the finished night into a shareable Book, and renders each Book's Open Graph card with resvg-wasm.

![Architecture](submission/primitive.png)
