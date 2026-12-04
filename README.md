# Stellar Drift Expedition

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Naivexyz/stellar-drift-expedition/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Naivexyz/stellar-drift-expedition/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original 2D space exploration game that runs offline in a desktop browser from static files — an entry for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## The game

Pilot the survey ship *Wayfarer* across a nine-planet star chart. Fuel is limited, so every route is a decision: burn toward a distant world for a bigger salvage payout, or play it safe and chart the near ones first.

- **Fly with thrust and drift** — arrow keys / WASD thrust, inertia and a velocity vector you can see; mouse click also steers.
- **Scan planets** — get close and press E (or click a planet) to run a scan; the progress ring and echo pulses answer you, and each discovery lands in the ship's log with a salvage payout.
- **Discoveries change the next move** — Marrow's fuel depot refills your tanks, and charting 5 worlds unlocks Aurelia Prime, the golden homeworld at the chart's edge.
- **Win or strand** — chart all nine worlds and reach Aurelia Prime to complete the expedition; run dry with no thrust left and you are stranded among the stars.

## How to play

Serve `game/` with any static server (for example `node serve.ts`, then open http://localhost:8080) and fly:

- **WASD / arrow keys** — thrust
- **E or click a planet** — scan when in range
- **R** — restart the expedition

## Files

- `game/index.html` — the page that loads the game
- `game/src/config.js` — constants and the nine-planet star chart
- `game/src/random.js` — seeded random numbers
- `game/src/world.js` — star chart, ship, fuel, discovery log, win/lose state
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — parallax starfield, planets, ship, scan feedback, HUD, minimap, discovery banners
- `game/src/main.js` — main loop, thrust-and-drift physics, scanning, win/lose
- `game/src/shots.js` — deterministic `?shot=` screenshot scenes
- `screenshots/` — four real renders of the game (cover first)
- `main.ts` — the make.fun hand-in program (copies `game/` and `screenshots/` to `/output` and writes `dossier.json`)
- `vendor/makefun-game.ts` — vendored make.fun library, unchanged from the kit

## License

MIT — see [LICENSE](LICENSE).
