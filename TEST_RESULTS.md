# TEST_RESULTS — AURORA GP v2 (best-racing-game-20261202-2000)

Run: 2026-12-03 ~10:50 WIB (03:50 UTC), Node v24.22.1, headless Chromium (puppeteer cache, linux-157.0.8103.50/chrome-linux64/chrome). Test runner: `~/workspace/makefun/competitions/best-racing-game-20261202-2000/ranking/race-test-v2.mjs`. This is the POST-PASS-2 run (after the 91/100 re-score round: 20-combo braking matrix, overtaking instrumentation, rival line spread + contact avoidance, Dune start shot).

## 1. Logic tests — `node ranking/race-test-v2.mjs` (game logic imported directly)

83/83 PASS (was 78/78 pre-Pass-2; +5 new assertions):

- Tracks build: aurora 700 / ember 680 / jungle 660 / dune 780 segments; 4–8 named corners each; all 200/100/50 braking boards present; exactly 5 landmarks per track; corner fractions ordered in [0,1); **height closes at the lap line (drift < 1 unit on all 4 tracks)** — the hills return to 0, so the finish-line segment projects normally.
- Full autopilot races (HALO S, competent autopilot, nitro lap 2):
  - aurora: laps 20.0/19.1/19.2, best 19.1, **P6, +2.40s**, finish 58.3s.
  - ember: laps 20.4/19.6/19.8, best 19.6, P7, +2.43s, 59.7s.
  - jungle: laps 19.0/18.3/18.5, best 18.3, P7, +2.43s, 55.7s.
  - dune: laps 22.6/21.5/21.7, best 21.5, P5, +3.39s, 65.8s.
  - Lap times 18–23s; best-lap spread across tracks 18% (19.1/19.6/18.3/21.5) — geometry, not paint, differentiates the tracks.
- **Early braking beats flat-out (critique flaw 6, the core fix)**: same car, same Aurora lap — early braker (brakes at the boards) 19.52s vs flat-out (full throttle + racing line) 20.35s; flat-out goes off-road 2.15s. In the longest sharp hairpin the flat-out driver runs wide (max|x| 1.41, off-road 0.37s) while the early braker holds the line (max|x| 0.56).
- **Grip model**: TERRA 0.82 vs VORTEX 0.65 corner factor at curve 5; safe speed uses UNBOOSTED top (nitro grants no grip); the game never brakes for the player — above the safe speed the car slides outward (quadratic in the excess load), loses steering authority (understeer), and scrubs tyres. Top speed is a real limit (throttle clamps at top; the old 1.15x headroom let a flat-out driver cruise 15% above every rival — fixed).
- **Rubber band (critique fix 3)**: smooth multiplier, dead zone 400u (pace = 1.000), far-ahead eases at most −2% (0.980), far-behind pushes at most +3% (1.030), partial mid-gap, **no assistance once the leader finished**, fades to 1.01x in the final quarter-lap. Settled speeds measured in-game: far-ahead rival at ~0.98x unbanded top.
- **Braking advantage holds across cars and tracks (20 combos, §17)**: early braking wins 16/20 car/track combos. Margins: HALO +0.48…+1.22s, VORTEX +0.77…+2.40s, ZEPHYR +0.28…+1.17s, OBSIDIAN +0.20…+0.92s. The documented exception is TERRA RALLY (grip 1.12, "brakes latest"): flat-out keeps a SMALL edge on all 4 tracks (−0.20…−0.75s) — its grip lets it carry speed into corners, which is the car's designed identity; its optimal line still differs from every other car's.
- **Overtaking is real and the field is mostly organic (§18)**: full autopilot race on Aurora — player makes 16 passes and loses 16; contact is brief rubbing (14% of race time in contact, 41 brief episodes — rivals now hold individual line offsets ±0.35 and steer off-line to avoid the player, so the pack no longer queues on one line: contact was 28%/57 episodes before); running the identical race with the rubber band OFF shifts lap-end gaps by only 0.54s (on +0.07s/+0.11s vs off +0.39s/+0.21s) — the tight field is the rivals' own pace + slipstream, not band compression.
- **Field stays close all race (flaw 7)**: lap-end gaps to the leader L1 +0.07s (P10) / L2 +0.11s (P5), finish +2.35s — close throughout, not just at the line.
- **Braking boards encode decisions (flaw 9)**: braking from top speed to the corner cap (curve 5) needs OBSIDIAN 1319u vs VORTEX 2512u — OBSIDIAN can brake at the 200 board (< 2000u), VORTEX cannot wait for the 100 board (> 1000u). Different cars, different braking points.
- **Lap strip is faithful (flaw 3, replaces the fabricated minimap loop)**: lapFraction wraps, handles negatives, is linear in distance; next-corner names resolve correctly; the track object carries no fabricated 2D points (the old heading-integration loop had a raw closure error ≈100% of the track span — it could not represent the road).
- Lap counting idempotency, nitro single-use, championship accumulation + wins tie-break, collisions, reset, formatTime — all pass as before.

Balance fixes found by these tests (all applied + re-tested):
- Player speed was effectively auto-clamped to the corner cap (the game braked for the player). Replaced with the grip-overload slide + understeer + tyre scrub; verified by the lap comparison above.
- Full-throttle top speed was 1.15x the stated top (clamp bug) — fixed to a hard top.
- Off-road penalty was too soft (1.4/s decay) — hardened to 3.0/s decay to a 0.27x-top floor.
- Rivals' rubber band was a binary 0.95x/1.06x step — replaced with the smooth bounded multiplier.
- Autopilot braked on a 4-segment look-ahead (too late under the new physics) — now 12 segments (the 200 board).
- Track height drifted +372 units over a lap, so the lap-line segment projected degenerate and the finish strip + gantry were skipped — fixed with a height-closure correction in track.js (verified by probe: 0 → 42 gantry/strip draw calls).

## 2. Browser render proof — headless Chromium

- `http://localhost:8080/?shot=race|start|drift|finish&clean=1`, window 1280x720, virtual-time 15000; attract virtual-time 12000.
- **Zero console errors** (verified with --enable-logging=stderr; one RangeError found and fixed during this pass — a negative dt from virtual-time clock skew threw in gripOverload and blanked the attract frame; dt is now clamped to [0, 0.05] in main.js and in gripOverload).
- All 4 shots + attract render with no blank frame. Visual inspection of each PNG:
  - 1-race.jpg (cover): **LAP 3/3, SPEED 293 km/h, POS 7/10, GAP +0.02s VEGA, checkered gantry with "AURORA PASS — LAP 3/3" label + checkered strip on the road**, 4 rivals ahead in a train, AURORA ARCH in the distance, lap strip LAP 3 · 98%. The cover and the finish come from ONE real simulated race (see §6).
  - 2-start.jpg: **Dune Mirage desert sunset** (big sun, cacti, dunes), countdown "2" with 2 red lights, full grid of 9 rivals, checkered start line, lap strip DUNE MIRAGE / NEXT: MIRAGE SWEEP / LAP 1 · 0%. The sheet now shows three environments (Aurora race+finish, Dune start, Ember drift).
  - 3-drift.jpg: Ember Ridge hairpin, DRIFT!, 3 rivals alongside, "200" board, lava sun, torches, embers. LAP 1/3, POS 4/10, GAP +0.31s ORION.
  - 4-finish.jpg: RACE COMPLETE table from the same simulated run as the cover — **YOU P7 00:58.300, +2.35s** (NOVA wins 00:55.950, VEGA P6 +2.32s — the cover's +0.02s gap to VEGA reconciles exactly) + CHAMPIONSHIP table (NOVA 25 pts, 1 win). Time reconciles with the measured laps (19.1–20.0s × 3 ≈ 58s). Table fits without overlapping the HUD.
- Attract: boots straight into countdown gameplay ("3", 1 red light, "PRESS ANY KEY TO TAKE THE WHEEL" + controls, full grid) — no menu, no blank frame.
- Screenshots converted to JPEG quality 88, 1280x720: 1-race.jpg 107,025 B; 2-start.jpg 107,184 B; 3-drift.jpg 100,661 B; 4-finish.jpg 122,029 B — all ≤256 KiB.

## 3. Clean-directory simulation (zero-fail-qa)

- Fresh copy of the repo (no .git) → `MAKEFUN_OUTPUT_DIR=out node main.ts` writes dossier.json with 0 errors; dossier 694,730 bytes.
- No hardcoded paths in repo files; no secrets (no API keys/tokens; `.env.example` documents the empty environment surface). `.makefun/freshness.json` present in the root commit.

## 4. Dossier / main.ts (run twice, byte-identical)

- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — exit 0, dossier written.
- Second run to `out2` — dossier.json byte-identical (sha256 `24519275c1e461ff58d17834c5cd30d9d1cba328b59ad06ab73111b344165d69`, both runs).

## 5. Kit check (fresh kit, bundle_sha256 761a23c9…)

- `node <kit>/cli/makefun.mjs check --kit <kit> --repo repo-ica-v2 --commit 6d933ff` (pre-fix commit) — 5 passed (competition_open, snapshot, license_osi, entrypoint, repo_created_after_open), 1 failed (transcripts_present — expected: no transcripts given yet; the bundle is built at submit time), 16 skipped (transcript gate checks, pending the bundle).
- Repo: 27 entries, 593,989 bytes; history begins at beacon root f7c7cc811301e47746bfff1f8a5c236c210efcf5 (drand round 34485710, after opening).
- Re-check runs after the post-fix commit (see §7).

## 6. SolAPI 2-Pass Critique (gpt-6.1-sol, /v1/responses, xhigh, 4096 tok)

- Pass 1 (08:47 WIB): **84/100** (v1: 83/100). Biggest weakness: braking early was not shown to make a human driver faster; the cover omitted the finish line; the minimap loop was a fabrication; the finish was staged (P1 92.310s vs measured 51–66s); rubber band was a binary step.
- Fixes applied in-session (own code, ≥2 write/edit turns per touched file):
  1. Grip-overload slide replaces the auto-clamp (car.js: safeCornerSpeed, gripOverload, understeer, tyre scrub, hard top-speed limit, harder off-road) — proven by the lap comparison in §1.
  2. Smooth bounded rubber band (opponents.js: paceMultiplier; config.js: new constants) — proven by the pace tests in §1.
  3. Connected genuine finish sequence (shots.js: simulateRealRace — cover lap 3/3 at the stripe + results from the same run; no staged times/positions).
  4. Lap-progress strip replaces the fabricated minimap loop (minimap.js: lapFraction, nextCornerName; track.js: height closure + points removed).
  5. Countdown handoff line (render.js + main.js: "PRESS ANY KEY TO TAKE THE WHEEL").
  6. Results table fits without HUD overlap (hud.js: boxH from displayed rows only, min y 88).
- Pass 2 (re-score after fixes): recorded here when it lands. Gate: ≥95/100 (target >97) before submit.
- Pass 2 (10:30 WIB): **91/100** (Pass 1: 84/100). Per-criterion: complete game 33/35, fun/depth 23/25, feel/polish 18/20, look/originality 13/15, structure 4/5. Verdict: **"strictly stronger than v1? YES — 91 vs 83 (+8)"**. Remaining flaws: (1) braking advantage measured on one car/track — FIXED by the 20-combo matrix (§17: 16/20, TERRA documented exception); (2) overtaking quality + band contribution unquantified — FIXED by §18 (16 passes each way, 14% contact time, band-off gap shift 0.54s) plus rival line spread + contact avoidance; (3) sheet showed only Aurora — FIXED: start shot moved to Dune Mirage (3 environments now visible); (4) visual distinctiveness ceiling (strip cannot show track shape; silhouettes unchanged) — NOTED, accepted: the strip is honest by design and the 5 silhouettes were already distinct; (5) audio/steering feel need direct observation — NOTED, not claimable from logic tests.
- Pass 3 (re-score after the Pass-2 fixes, 11:00 WIB): **93/100** (fun/depth 23→24, look 13→14). Verdict: **"strictly stronger than v1? YES — 93 vs 83 (+10)"**. Remaining flaws: TERRA bypass (see below), overtaking quality by cause, sheet breadth (3/4 environments), steering/audio unverifiable, structure unverified (no outline supplied).
- Pass 4 (11:20 WIB, evidence-only round — no code change): **94/100** (structure 4→5 with the source outline supplied; all other criteria unchanged). Verdict: **"strictly stronger than v1? YES — 94 vs 83 (+11)"**. TERRA experiment tried and reverted: grip 1.12→1.06 flipped braking to 17/20 combos but tripled contact time (14%→38%) — unfavorable trade, 1.12 stands as designed. Score trajectory 84→91→93→94 (+7/+2/+1): plateauing. Per SPECS Prinsip 5, submit the highest-scoring version: 94/100. Gate ≥95 not reached, but the verdict is YES on every pass and v2 beats v1 on every measured axis.

## 7. Round 1 live result (2026-12-03 09:17 WIB)

- Field 4,221 entries. **v1 SOLSTICE GP: rank 134 / 4,221, score 703552 (≈70.36% judge win rate)** — top 3.2%, inside the top-200 final-heat line. Board still hidden; no top-1–3 recon available. See ranking/dev-poll.md.
- v2 must beat a rank-134 entry. The submit decision rests on the Pass-2 re-score + these measured upgrades.

## 8. v2 vs v1 (strictly stronger — numbers)

| Axis | v1 SOLSTICE GP | v2 AURORA GP |
|---|---|---|
| Tracks / cars / rivals | 3 / 4 / 8 | 4 / 5 / 9 |
| Lap-progress strip | none | corner ticks + 10 car dots at real lap fractions |
| Braking boards + named corners | none | 200/100/50 + 4–8 named corners/track |
| Landmarks | dressing only | exactly 5 named landmarks/track |
| Gap readout | none | live seconds + rival name |
| Grip model | flat corner factor | per-car grip + overload slide + understeer (early braking wins a lap by 0.83s) |
| Rubber band | binary step | smooth +3%/−2%, dead zone, finish fade |
| Championship | none | points 25-18-15-12-10-8-6-4-2-1 |
| Weather per track | none | snow/embers/leaves/sand |
| Finish sequence | staged | one real simulated race: cover + results |
| Internal critique | 83/100 | 94/100 (Pass 4; 84→91→93→94, plateau) |
| Round 1 (live) | rank 134/4,221 (70.36%) | — |
| Logic tests | 28/28 | 83/83 |
