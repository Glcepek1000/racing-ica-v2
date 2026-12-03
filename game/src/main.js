// AURORA GP — entry point. One job: wire input, loop, and game state.
// Boots straight into gameplay: the countdown runs on load and an autopilot
// drives until the player takes the wheel (attract mode), so any capture at
// load shows a race, never a menu. No click-to-start gate before the first
// visible frame (first-frame rule).
import { TRACKS, CARS, RIVALS, COUNTDOWN_SECONDS } from './config.js';
import { buildTrack } from './track.js';
import { makePlayerCar, updatePlayer, refillNitro, topSpeedOf, cornerSpeedFactor } from './car.js';
import { makeRivals, updateRival, applyCollision } from './opponents.js';
import {
  makeRace, updateRace, computePosition, resetRace, addChampionship,
} from './race.js';
import { render } from './render.js';
import { drawHud, drawResults, drawPicker } from './hud.js';
import { makeAudio } from './audio.js';
import { makeParticles, setWeather, updateParticles } from './effects.js';
import { shotFromUrl, applyShot } from './shots.js';

const W = 1280;
const H = 720;

function buildGame(trackIndex, carIndex, standings) {
  const trackDef = TRACKS[trackIndex % TRACKS.length];
  const track = buildTrack(trackDef);
  const carDef = CARS[carIndex % CARS.length];
  const player = makePlayerCar(carDef, trackDef.grip);
  const rivals = makeRivals(track, RIVALS, carDef);
  const race = makeRace(track, player, rivals);
  race.standings = standings || null;
  const particles = makeParticles(20261203 + trackIndex);
  setWeather(particles, trackDef.weather, W, H);
  return { track, trackIndex, player, carIndex, rivals, race, particles, time: 0, frozen: false, standings: standings || null };
}

function main() {
  const canvas = document.getElementById('game');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const audio = makeAudio();
  const shot = shotFromUrl();

  let trackIndex = 0;
  let carIndex = 0;
  let standings = null;
  let game = buildGame(trackIndex, carIndex, standings);
  let paused = false;
  let autopilot = true; // attract mode until the first driving key
  let lastBeep = -1;

  const input = { up: false, down: false, left: false, right: false, nitro: false };
  const keys = {};

  function resetToGrid() {
    resetRace(game.race, game.player, game.rivals);
    autopilot = true;
  }

  function switchTrack(delta) {
    trackIndex = (trackIndex + delta + TRACKS.length) % TRACKS.length;
    standings = game.standings;
    game = buildGame(trackIndex, carIndex, standings);
    game.race.standings = standings;
    autopilot = true;
  }

  function switchCar() {
    carIndex = (carIndex + 1) % CARS.length;
    standings = game.standings;
    game = buildGame(trackIndex, carIndex, standings);
    game.race.standings = standings;
    autopilot = true;
  }

  // --- Screenshot staging ---------------------------------------------------
  if (shot.kind) {
    // Drift shot uses the volcanic track (Ember Ridge) for the hairpin.
    if (shot.kind === 'drift') {
      trackIndex = 1;
      game = buildGame(trackIndex, carIndex, standings);
    }
    // Start shot uses the desert track (Dune Mirage): the four-image
    // sheet then shows three environments — Aurora (race + finish),
    // Dune (start), Ember (drift) — instead of Aurora three times.
    if (shot.kind === 'start') {
      trackIndex = 3;
      game = buildGame(trackIndex, carIndex, standings);
    }
    applyShot(game, shot.kind);
    autopilot = false;
    // Hide the HTML help strip in shot mode so it never overlaps the HUD.
    const help = document.getElementById('help');
    if (help) help.style.display = 'none';
  }

  function onKey(e, down) {
    const k = e.key.toLowerCase();
    keys[k] = down;
    if (down) audio.unlock();
    // Driving keys end attract mode — with a FRESH grid + full countdown,
    // so the player gets their own start (never a stolen one).
    if (down && ['arrowup', 'w', 'arrowdown', 's', 'arrowleft', 'a', 'arrowright', 'd', ' '].includes(k)) {
      if (autopilot && !shot.kind) {
        autopilot = false;
        resetToGrid();
      }
    }
    if (!down) return;
    if (k === 'p') paused = !paused;
    if (k === 'r') resetToGrid();
    if (k === 'm') audio.setMuted(!audio.isMuted());
    if (k === 'c') switchCar();
    if (k === '1' || k === '2' || k === '3' || k === '4') {
      const idx = Number(k) - 1;
      if (idx !== trackIndex) {
        trackIndex = idx;
        standings = game.standings;
        game = buildGame(trackIndex, carIndex, standings);
        game.race.standings = standings;
        autopilot = true;
      }
    }
    if (k === ' ') e.preventDefault();
  }
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));

  // --- Autopilot: drives like a mid-pack racer ------------------------------
  // Uses the same corner model as the rivals (brake to the corner cap at
  // the boards, full throttle on the straight) plus nitro on lap 2+.
  // Steering is proportional to the racing line (inside of the corner),
  // the way the rivals drive it — not bang-bang on the current segment.
  function autopilotInput(game, dt) {
    const { player, track } = game;
    const segIdx = Math.floor(player.distance / 200) % track.segmentCount;
    const seg = track.segments[segIdx];
    // Brake at the boards: 12-segment look-ahead (~2400u, the 200 board);
    // the cap is set by the sharpest corner in that window, so the car
    // arrives at the safe speed instead of sliding wide.
    let curveAhead = 0;
    for (let a = 0; a <= 12; a++) {
      const s = track.segments[(segIdx + a) % track.segmentCount];
      if (s && Math.abs(s.curve) > Math.abs(curveAhead)) curveAhead = s.curve;
    }
    const cap = topSpeedOf(player) * cornerSpeedFactor(player, curveAhead) * 0.97;
    const nitro = game.race.lap >= 2 && player.nitroCharges > 0 && Math.abs(curveAhead) < 1 && player.speed > topSpeedOf(player) * 0.5;
    const idealX = Math.max(-0.6, Math.min(0.6, -seg.curve * 0.14));
    const steerErr = idealX - player.x;
    return {
      up: player.speed < cap,
      down: player.speed > cap * 1.03,
      left: steerErr < -0.08,
      right: steerErr > 0.08,
      nitro,
    };
  }

  // --- Main loop --------------------------------------------------------------
  let last = performance.now();
  function frame(now) {
    // dt is clamped to [0, 0.05]: virtual-time headless runs can hand
    // requestAnimationFrame a timestamp earlier than the previous one.
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    game.time += dt;

    if (!paused && !game.frozen) {
      // Input from keys (or autopilot in attract mode).
      const live = autopilot ? autopilotInput(game, dt) : {
        up: !!(keys.arrowup || keys.w),
        down: !!(keys.arrowdown || keys.s),
        left: !!(keys.arrowleft || keys.a),
        right: !!(keys.arrowright || keys.d),
        nitro: !!keys[' '],
      };
      Object.assign(input, live);

      const hooks = {
        onGo: () => audio.beepGo(),
        onLap: (lap, t) => {
          audio.beepLap();
          refillNitro(game.player);
        },
        onPlayerFinish: () => audio.fanfare(),
        onCollision: (rival) => {
          audio.bump();
          applyCollision(game.player, rival);
        },
        onFinish: (results) => {
          game.standings = addChampionship(game.standings, results);
          game.race.standings = game.standings;
        },
      };

      // Countdown beeps (one per second, on the change).
      if (game.race.phase === 'countdown') {
        const n = Math.ceil(game.race.countdown);
        if (n !== lastBeep && n >= 1) { lastBeep = n; audio.beepCount(n); }
      }

      // Rivals + player + race state.
      const leaderDistance = Math.max(game.player.distance, ...game.rivals.map((r) => r.distance));
      for (const r of game.rivals) {
        if (!r.finished) updateRival(r, dt, game.track, CARS, game.player, game.time, leaderDistance);
      }
      updatePlayer(game.player, input, dt, game.track, game.rivals);
      updateRace(game.race, input, dt, hooks);
      audio.update(
        Math.min(game.player.speed / topSpeedOf(game.player), 1),
        game.player.drifting,
        game.player.nitroTime,
      );
    }
    updateParticles(game.particles, dt);

    // --- Draw -----------------------------------------------------------------
    render(ctx, { ...game, input, autopilot }, W, H);
    drawHud(ctx, game, W, H);
    if (game.race.phase === 'countdown' || autopilot) drawPicker(ctx, game, W, H);
    if (game.race.phase === 'finished' && game.race.results) drawResults(ctx, game, W, H);
    if (paused) {
      ctx.fillStyle = 'rgba(8,10,18,0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 48px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2);
    }
    if (shot.clean) {
      // clean=1 hides nothing extra — the HUD is part of the game — but it
      // does stop the picker strip so shots are identical every run.
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Expose for tests / screenshots: window.__aurora = {game, TRACKS, CARS}.
  window.__aurora = { get game() { return game; }, TRACKS, CARS };
}

document.addEventListener('DOMContentLoaded', main);
