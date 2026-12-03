# AURORA GP — night snow pass, 4 tracks, 5 cars, 9 rivals, minimap + braking boards + championship

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Glcepek1000/racing-ica-v2/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Glcepek1000/racing-ica-v2/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete pseudo-3D road racer in pure canvas 2D — no engine, no network, no build step. Open `game/index.html` and you are racing within seconds: the countdown runs on load and the autopilot drives until you take the wheel. Built for the make.fun bounty [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000) ("Make the best racing game", $100).

**Live demo:** https://glcepek1000.github.io/racing-ica-v2/game/

## Play

| Key | Action |
|---|---|
| Arrow keys / WASD | Steer, accelerate, brake |
| Space | Nitro (1 charge per lap, refills at the line) |
| 1 / 2 / 3 / 4 | Aurora Pass / Ember Ridge / Jungle Ruins / Dune Mirage |
| C | Change car |
| P | Pause, R restart, M mute |

## What is in the game

- **4 tracks that play differently** — Aurora Pass (night snow, aurora, grip 0.97), Ember Ridge (volcanic dusk, grip 0.95), Jungle Ruins (temple chicanes, grip 0.98), Dune Mirage (desert sweepers, grip 0.93). Every track has **named corners, 200/100/50 braking boards, 5 landmarks** (Aurora Arch, Lava Fall, Temple Gate, Stone Idol, Oasis), and its own weather (snow, embers, leaves, sand).
- **5 cars with distinct handling + silhouettes** — HALO S (balanced), VORTEX GT (fastest, loose), TERRA RALLY (grippiest), ZEPHYR S (best launch), OBSIDIAN X (hardest brakes, strongest nitro).
- **9 named rivals + rubber-banding** — NOVA, ORION, LYRA, VEGA, ATLAS, JUNO, SABLE, ONYX, FROST, each with its own livery and car; a ±1600-unit window keeps the field close for the whole race. You start P10.
- **Grip model** — each car has a lateral grip limit; corners scrub speed unless you brake early at the boards. Drift costs speed but rotates the car; slipstream gives +9% tucked behind a rival.
- **Minimap** — the track's shape with all 10 cars as dots, top-right, always visible.
- **Live gap readout** — seconds to the car ahead (or behind, when leading) with its name.
- **Championship** — points 25-18-15-12-10-8-6-4-2-1 accumulate across tracks in the session; the standings table shows after every race.
- **3 laps, countdown start, results table with real finish gaps, best lap.**
- **Feel** — speed lines at pace, nitro flames, drift smoke, WebAudio synth (engine, skid, countdown beeps, nitro whoosh, finish fanfare). No audio files.
- **Structure** — one job per file: `config.js` (tracks/cars/rules), `rng.js`, `track.js` (segments + corners + boards + minimap), `car.js` (player physics + grip model), `opponents.js` (rival AI), `race.js` (laps/positions/gaps/finish/championship), `render.js` (pseudo-3D renderer), `sprites.js` (cars/dressing/boards/landmarks), `minimap.js`, `hud.js`, `effects.js` (smoke/speed lines/weather), `audio.js`, `shots.js` (deterministic screenshot staging), `main.js` (loop/input/attract).

## Run it

```sh
./setup.sh        # serves game/ at http://localhost:8080
```

No dependencies, no build step, no network requests — every asset is procedural canvas drawing.

## Screenshots

Real renders of the game's own code (`game/?shot=race|start|drift|finish&clean=1`):

- `screenshots/1-race.jpg` — cover: lap 2/3, mid-pack P6, 5 rivals in view, drift smoke, braking board + corner banner, minimap.
- `screenshots/2-start.jpg` — countdown lights, full grid, checkered line, Aurora Arch.
- `screenshots/3-drift.jpg` — Ember Ridge hairpin, drift + slipstream, lava sun.
- `screenshots/4-finish.jpg` — race-complete results (YOU P1, real gaps) + championship table.

## Verification

See [TEST_RESULTS.md](TEST_RESULTS.md) — 54/54 logic tests pass, headless-Chromium render proof, clean-directory simulation with zero errors, dossier byte-identical across two runs.

## Entry

Built for the make.fun bounty **best-racing-game-20261202-2000** ("Make the best racing game", $100). Original game, art, sounds and names — no commercial copy. Force_Last v2 over the entrant's v1 (SOLSTICE GP: 3 tracks, 4 cars, 8 rivals, no minimap, no braking boards, no landmarks, no gap readout, no grip model, no championship).
