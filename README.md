# Lantern Summit

An original 6 x 5 pay-anywhere tumbling slot set at a Himalayan sky-lantern festival, built as a playable sales prototype.

**Demo credits only. No real money can be staked, won or withdrawn.**

## What is in the prototype

| Feature | How it works |
|---|---|
| Pays anywhere | 8+ of the same symbol anywhere on the 6 x 5 grid pays (8-9, 10-11, 12+ tiers). |
| Tumbles | Winning symbols vanish, new ones fall in, repeat until no new wins. |
| Sky lanterns | Multiplier symbols from x2 to x500. When a spin ends with a win, all lanterns on the grid are added and multiply the tumble win. |
| Ember meter | Every tumble adds an ember. 20 embers charge a guaranteed x2 to x10 multiplier on the next winning spin. Fewer dead streaks. |
| Pick your climb | 4+ Snow Leopard Spirits start free spins. Choose Long Trail (15 spins from x1), Ridge Path (10 from x15) or Summit Dash (6 from x42). Lanterns add to a Summit multiplier that never drops. 3+ Spirits retrigger +5 spins. All three climbs have the same return. |
| Spirit Call (ante bet) | Stake 1.25x the bet and free spins trigger about 1.7x as often (1 in 139 instead of 1 in 241). Same RTP. Switchable per market (`FEATURES.ante`); bonus buy is off while it is on. |
| Bonus buy | 83x bet, switchable per market (`FEATURES.bonusBuy`). |
| Presentation | Title screen with feature cards and loading bar, generative background music (a calmer base theme and a faster free-spins theme with frame drum), reel whirr and landing sounds, win meter roll-up with coin ticks, lanterns that fly into the multiplier, a full-screen Snow Leopard Spirit reveal before free spins, idle symbol glints. |
| Big wins | Tiered celebration that climbs BIG (15x), MEGA (40x), EPIC (100x) and SUMMIT (250x), stamping each tier as the counter passes it. Tap once to skip to the total, again to close. Smaller wins get a NICE or GREAT WIN plaque. |
| UX | Portrait, one-thumb layout, turbo, tap-to-hurry, separate music and effects switches (remembered), history, session summary. |
| Autoplay | 10 to 100 spins, with a loss limit, a single-win limit and stop-on-free-spins. |
| Player protection | On-screen clock and session timer, and a reality check every 30 minutes that pauses autoplay and shows the session result. |

Math (200M simulated spins, see [docs/math-report.md](docs/math-report.md)): **RTP about 96.1%** (about 96.0% with Spirit Call), hit rate 1 in 3.6, free spins about 1 in 241 spins (1 in 139 with Spirit Call), average free-spin round 80x, max win cap 10,000x, high volatility.

All art is vector drawn in code and all sound is synthesized in code, so there are no third-party assets to license. The whole game is about 105 KB as a single file.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm run dev:lan      # same, also reachable from your phone on the same (trusted) Wi-Fi
npm run build        # static site in dist/
npm run build:single # one self-contained HTML file in dist-single/index.html
```

### Game server mode

By default the demo runs the engine in the browser with a secure RNG so a single link works anywhere. For buyers who want to see server-authoritative play:

```bash
npm run server                                   # http://localhost:8787
open "http://localhost:5173/?server=http://localhost:8787"
```

The server owns the RNG and the balance; the client only animates results. Endpoints: `POST /session`, `/spin` (`{ bet, ante }`), `/buy`, `/climb`, `/free-spin`, `/top-up`, `GET /health`.

The server listens on 127.0.0.1 and only accepts browser calls from `ALLOWED_ORIGINS` (default: the local Vite dev and preview servers). The page only accepts `?server=` URLs on localhost, its own origin, or origins listed in `VITE_GAME_SERVERS` at build time. See [SECURITY.md](SECURITY.md).

### Math tools

```bash
npm test                                   # engine self-test, 200k spins of invariants
npm run sim -- --spins 2000000             # full-game RTP per climb option
npm run sim -- --fs 1000000                # free-spin rounds only
npm run sim -- --spins 2000000 --ante      # Spirit Call (ante) only
npm run sim -- --spins 34000000 --report   # rewrite docs/math-report.md (~200M spins total, normal and Spirit Call)
```

## Android and iPhone builds (Capacitor)

The web build is the app. To wrap it:

```bash
npm install -D @capacitor/cli @capacitor/core @capacitor/android @capacitor/ios
npm run build
npx cap add android && npx cap add ios
npx cap sync
npx cap open android   # build an APK in Android Studio
npx cap open ios       # build in Xcode (needs a Mac and an Apple developer account for TestFlight)
```

`capacitor.config.json` is already set up (`webDir: dist`). Note that Apple and Google only allow real-money gambling apps from licensed operators; a free-play demo APK for sideloading and a TestFlight build for buyer previews are fine.

## Code map

```
src/engine/   config.ts (paytable, weights, features)  engine.ts (grid, tumbles, session)  rng.ts
src/game/     main.ts (UI + animation)  symbols.ts (vector art)  audio.ts (synth sound)  backend.ts (local or server)  validate.ts (server response checks)
server/       server.ts (authoritative demo game server)
sim/          simulate.ts  calibrate.ts  selftest.ts
docs/         math-report.md
```

## Security

See [SECURITY.md](SECURITY.md). In short: the public demo runs in the browser, so its credits can be edited by the player; that is fine for free play. Real stakes need server-authoritative outcomes and a real wallet.

## Before a real-money release

Lab certification of the RNG, math and client (GLI, BMM or iTech Labs), integration with the operator's wallet or an aggregator API, responsible-gaming features required per market, and a licensed operator or supplier licence. None of that is in this prototype.
