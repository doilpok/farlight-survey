# Farlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/doilpok/farlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/doilpok/farlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A 2D top-down space exploration game. You fly a small survey ship across a
fixed 3200×1800 chart, scan nine targets, survey each one up close, and bring
the chart home before the 12-minute window closes — or before the fuel, the
asteroid belt or the red giant Ashen Star ends the run.

## How to play

Serve `game/` with any static HTTP server and open `index.html` in a desktop
browser. No build step, no network requests, no assets to download.

- **WASD / arrow keys** — thrust and steer (the ship has real inertia and drag)
- **Click** — set a navigation course; hold the mouse to thrust
- **E** — fire a scan pulse, charting every target in range
- **F** — survey a charted target up close, at low speed
- **R** — restart · **P** — pause · **M** — mute

## The mission

- **9 targets** — six planets and three anomalies, each with its own name,
  look and resource (Helium-3, Titanite Ore, Xenospores).
- **Scan to chart, survey to collect.** A scan reveals a target's name and
  resource and points you at the next best lead. A survey banks its yield.
- **Fuel and time are the route.** Thrust burns fuel; the 12-minute clock
  never stops. Far targets pay more, but the trip home costs fuel too.
- **Hazards** — a drifting asteroid belt, the burning red giant Ashen Star,
  and periodic solar flares that dazzle your sensors.
- **Win** by charting and surveying all nine targets. **Lose** when the hull
  hits zero, the tanks run dry, or the clock runs out.

## What is in this repo

- `game/` — the game itself, plain static files: `index.html` plus
  `src/config.js`, `src/random.js`, `src/world.js`, `src/ship.js`,
  `src/input.js`, `src/scan.js`, `src/render.js`, `src/audio.js`,
  `src/main.js`. All art is drawn procedurally on canvas; all sound is
  synthesised with WebAudio. Nothing is loaded from the network.
- `screenshots/` — four real renders of the game's own code, taken in a
  headless browser through the game's deterministic `?shot=N` mode.
- `main.ts` — the hand-in program: it copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with
  `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — make.fun's dossier library, copied unchanged
  from the competition kit.

## Run the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Two runs write identical bytes into `out/`.

## License

MIT — see `LICENSE`.
