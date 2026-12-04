# Starlight Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Muspinku/makefun-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Muspinku/makefun-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Bounty:** [Make the best space exploration game — $175, 50 paid places](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Five Beacon Relics are lost across the Veyra Reach. You are the salvage
captain of the Kestrel — the only ship that can bring them home.

## The game

Fly a salvage ship across a 4200 × 3000 star map of nine original worlds
(Haven Ring, Emberfall, Tideglass, Rusthollow, Frostmere, Thornvale,
Quietmoon, Duskspire, Veldrun) and the drifting rocks of the Cinder Belt.
Every route is a decision: thrust burns fuel, scans cost fuel, the far
worlds pay best, and the mission clock never stops.

- **Scan (E)** — the scanner answers: what a world hides, and whether it is
  worth the fuel to reach it. Unscanned worlds are a `?` on the map.
- **Land (E)** — touch down on a scanned world to recover its relic, its
  fuel cache, or its salvage credits.
- **Dock (E)** — Haven Ring sells fuel and hull repairs, and pays the win
  bonus when you bring all 5 relics home.
- **Navigate (mouse)** — click any world to set a course: a dashed nav line
  with the distance and the fuel it will cost.
- **Survive** — asteroids in the Cinder Belt cost 18 hull a hit; an empty
  tank, a broken hull, or a dead clock ends the mission.

The HUD always shows fuel, hull, credits, relics (★ n/5), the mission
clock, a live minimap of the Reach, and the discovery log of everything
found so far.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Thrust (the ship drifts — cut thrust and it keeps gliding) |
| Shift | Boost (burns fuel faster) |
| Space | Brake |
| E | Scan / land / dock (context-sensitive) |
| Click a world | Set a navigation course |
| P | Pause |
| R | Fly again after victory or defeat |
| Enter | Launch from the title screen |

## Play it

No build step, no network: serve `game/` with any static server and open
`game/index.html` in desktop Chrome. For example:

```sh
python3 -m http.server 8080 --directory game
```

Then open <http://localhost:8080>. Screenshot states are available at
`?shot=start`, `?shot=play`, `?shot=scan` and `?shot=end` (with `&seed=N`
to rebuild the same Reach).

## How it is built

Vanilla JavaScript on canvas 2D — no libraries, no assets to download. The
source is split into files with one clear job each:

- `game/src/config.js` — tuning, palette, the Reach's worlds
- `game/src/random.js` — the seeded generator (one seed, one Reach)
- `game/src/world.js` — building the Reach: bodies, asteroids, stars
- `game/src/ship.js` — thrust, drift, fuel, hull, docking
- `game/src/input.js` — keyboard and mouse
- `game/src/scan.js` — scanning, landing, the discovery log
- `game/src/render.js` — every pixel: space, worlds, ship, HUD
- `game/src/audio.js` — synthesized sound effects (Web Audio, no files)
- `game/src/shots.js` — deterministic screenshot states
- `game/src/main.js` — the loop and the game states

`main.ts` (Node 22, standard library only) hands the entry in: it copies
`game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
with `buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
