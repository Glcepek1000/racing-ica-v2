// AURORA GP — race state machine. One job: laps, positions, gaps, finish.
// Phases: countdown -> racing -> finished. Lap counting is idempotent:
// only a start/finish-line crossing increments, guarded by a minimum lap
// time and a "crossed" latch so a single crossing can never count twice.
// Pure logic, no DOM, Node-testable.
import { LAPS, COUNTDOWN_SECONDS, CHAMP_POINTS, COLLISION_IMMUNITY } from './config.js';
import { clamp } from './rng.js';

export function makeRace(track, player, rivals) {
  return {
    track,
    phase: 'countdown', // countdown | racing | finished
    countdown: COUNTDOWN_SECONDS,
    time: 0, // race clock (runs only while racing)
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: null,
    position: 10,
    gapAhead: null, // seconds to the car ahead (null when P1)
    gapBehind: null, // seconds to the car behind (null when P10)
    player,
    rivals,
    finishOrder: [], // {name, color, time, isPlayer} in finish order
    playerFinished: false,
    playerFinishTime: null,
    results: null, // filled at finish: [{pos, name, color, time, gap, isPlayer}]
    message: '',
    messageTime: 0,
    collisionImmunity: 0,
    crossedLatch: false, // true while the player is past the line this lap
    lastLapLine: 0, // distance of the last lap-line crossing (for idempotency)
    standings: null, // championship table, filled by addChampionship()
  };
}

export function startRace(race) {
  race.phase = 'racing';
  race.time = 0;
  race.lap = 1;
  race.lapStartTime = 0;
  race.lapTimes = [];
  race.bestLap = null;
  race.finishOrder = [];
  race.playerFinished = false;
  race.playerFinishTime = null;
  race.results = null;
  race.crossedLatch = false;
}

// Total laps completed by a car (player or rival) from its distance.
export function lapsDone(distance, totalLength) {
  return Math.floor(distance / totalLength);
}

// Current race position of the player: 1 + rivals ahead by (laps, distance).
export function computePosition(race) {
  const pLaps = lapsDone(race.player.distance, race.track.totalLength);
  let pos = 1;
  for (const r of race.rivals) {
    if (r.finished) { pos += 1; continue; }
    const rLaps = lapsDone(r.distance, race.track.totalLength);
    if (rLaps > pLaps || (rLaps === pLaps && r.distance > race.player.distance)) pos += 1;
  }
  return pos;
}

// Live gaps in seconds, from speed-corrected distance deltas.
export function computeGaps(race) {
  const pLaps = lapsDone(race.player.distance, race.track.totalLength);
  const pTotal = race.player.distance;
  let ahead = null;
  let behind = null;
  for (const r of race.rivals) {
    if (r.finished) continue;
    const rLaps = lapsDone(r.distance, race.track.totalLength);
    const rTotal = r.distance;
    const dAhead = (rLaps - pLaps) * race.track.totalLength + (rTotal - pTotal);
    if (dAhead > 0 && (ahead === null || dAhead < ahead.dist)) ahead = { dist: dAhead, name: r.name };
    if (dAhead < 0 && (behind === null || -dAhead < behind.dist)) behind = { dist: -dAhead, name: r.name };
  }
  const speed = Math.max(race.player.speed, 1500);
  race.gapAhead = ahead ? { seconds: ahead.dist / speed, name: ahead.name } : null;
  race.gapBehind = behind ? { seconds: behind.dist / speed, name: behind.name } : null;
}

export function showMessage(race, text, seconds = 2.5) {
  race.message = text;
  race.messageTime = seconds;
}

// One simulation step. input is the player's key state; onLap/onFinish are
// hooks the UI uses for sounds (may be null).
export function updateRace(race, input, dt, hooks) {
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      showMessage(race, 'GO!', 1.2);
      if (hooks && hooks.onGo) hooks.onGo();
    }
    return race;
  }
  if (race.phase !== 'racing') return race;

  race.time += dt;
  if (race.messageTime > 0) race.messageTime -= dt;
  if (race.collisionImmunity > 0) race.collisionImmunity -= dt;

  // --- Lap line crossing (idempotent) --------------------------------------
  const total = race.track.totalLength;
  const before = lapsDone(race.player.distance - race.player.speed * dt, total);
  const after = lapsDone(race.player.distance, total);
  if (after > before && !race.crossedLatch) {
    race.crossedLatch = true;
    const lapTime = race.time - race.lapStartTime;
    // Guard: a lap shorter than 5s cannot be real (no double-count on jitter).
    if (lapTime > 5 && race.lap <= LAPS) {
      race.lapTimes.push(lapTime);
      if (race.bestLap === null || lapTime < race.bestLap) race.bestLap = lapTime;
      race.lapStartTime = race.time;
      if (hooks && hooks.onLap) hooks.onLap(race.lap, lapTime);
      if (race.lap === LAPS) {
        finishPlayer(race, hooks);
      } else {
        race.lap += 1;
        showMessage(race, `LAP ${race.lap}/${LAPS}`, 1.6);
      }
    }
    race.lastLapLine = race.player.distance;
  }
  // Re-arm the latch once the player is well past the line.
  if (race.crossedLatch && (race.player.distance % total) > 800) {
    race.crossedLatch = false;
  }

  // --- Rival finishes --------------------------------------------------------
  for (const r of race.rivals) {
    if (!r.finished && lapsDone(r.distance, total) >= LAPS) {
      r.finished = true;
      r.finishTime = race.time + (r.distance - LAPS * total) / Math.max(r.speed, 1);
      race.finishOrder.push({ name: r.name, color: r.color, time: r.finishTime, isPlayer: false });
    }
  }

  race.position = computePosition(race);
  computeGaps(race);

  // --- Collisions (immunity window stops double penalties) ------------------
  if (race.collisionImmunity <= 0) {
    for (const r of race.rivals) {
      if (r.finished) continue;
      const gap = Math.abs(r.distance - race.player.distance);
      const lat = Math.abs(r.x - race.player.x);
      if (gap < 260 && lat < 0.42) {
        race.collisionImmunity = COLLISION_IMMUNITY;
        if (hooks && hooks.onCollision) hooks.onCollision(r);
        break;
      }
    }
  }

  // --- Race ends when the player finished AND every rival has too -----------
  if (race.playerFinished && race.finishOrder.length >= 10) {
    buildResults(race);
    race.phase = 'finished';
    if (hooks && hooks.onFinish) hooks.onFinish(race.results);
  }
  return race;
}

function finishPlayer(race, hooks) {
  race.playerFinished = true;
  race.playerFinishTime = race.time;
  race.finishOrder.push({ name: 'YOU', color: race.player.def.color, time: race.time, isPlayer: true });
  showMessage(race, 'FINISH!', 2.5);
  if (hooks && hooks.onPlayerFinish) hooks.onPlayerFinish(race.time);
}

function buildResults(race) {
  const order = [...race.finishOrder].sort((a, b) => a.time - b.time);
  const winner = order[0].time;
  race.results = order.map((e, i) => ({
    pos: i + 1,
    name: e.name,
    color: e.color,
    time: e.time,
    gap: i === 0 ? '—' : `+${(e.time - winner).toFixed(2)}s`,
    isPlayer: e.isPlayer,
  }));
}

// Championship: add this race's results to a standings table (points per
// CHAMP_POINTS by finish position). Returns the updated table.
export function addChampionship(standings, results) {
  const table = standings || {};
  for (const r of results) {
    const pts = CHAMP_POINTS[r.pos - 1] || 0;
    if (!table[r.name]) table[r.name] = { name: r.name, color: r.color, points: 0, wins: 0 };
    table[r.name].points += pts;
    if (r.pos === 1) table[r.name].wins += 1;
  }
  return Object.values(table).sort((a, b) => b.points - a.points || b.wins - a.wins);
}

export function formatTime(t) {
  if (t === null || t === undefined) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

export function resetRace(race, player, rivals) {
  player.distance = 0;
  player.x = 0;
  player.speed = 0;
  player.steer = 0;
  player.nitroCharges = 1;
  player.nitroTime = 0;
  player.nitroUsedThisLap = false;
  player.drifting = false;
  player.totalDistance = 0;
  rivals.forEach((r, i) => {
    r.distance = (i + 1) * 900;
    r.x = i % 2 === 0 ? -0.45 : 0.45;
    r.speed = 0;
    r.finished = false;
    r.finishTime = null;
  });
  race.phase = 'countdown';
  race.countdown = COUNTDOWN_SECONDS;
  race.time = 0;
  race.lap = 1;
  race.lapStartTime = 0;
  race.lapTimes = [];
  race.bestLap = null;
  race.position = 10;
  race.gapAhead = null;
  race.gapBehind = null;
  race.finishOrder = [];
  race.playerFinished = false;
  race.playerFinishTime = null;
  race.results = null;
  race.message = '';
  race.messageTime = 0;
  race.collisionImmunity = 0;
  race.crossedLatch = false;
}
