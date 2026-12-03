// AURORA GP — rival AI. One job: drive the 9 rivals.
// Rivals brake early for named corners (at the 100 board), hold a racing
// line that drifts wide on exit, and rubber-band inside a window so the
// field stays close for the whole race (criterion 2). Pure logic, no DOM.
import {
  ROAD_HALF, RUBBER_DEAD_ZONE, RUBBER_FULL_AT, RUBBER_MAX_BOOST,
  RUBBER_MAX_SLOW, RUBBER_FADE_LAPS, LAPS,
} from './config.js';
import { clamp, makeRng, hashSeed } from './rng.js';
import { cornerSpeedFactor } from './car.js';

export function makeRivals(track, rivalsDef, playerCarDef) {
  const rng = makeRng(hashSeed('aurora-rivals-' + track.def.id));
  return rivalsDef.map((def, i) => {
    const car = { ...def, topSpeed: 0, accel: 0, brake: 0, grip: 0, steer: 0, nitro: 0 };
    // Rivals drive the car from CARS by index; pace scales with skill.
    return {
      def,
      carDefIndex: def.car,
      name: def.name,
      color: def.color,
      skill: def.skill,
      distance: (i + 1) * 900, // staggered grid AHEAD of the player (P10)
      x: (i % 2 === 0 ? -0.45 : 0.45) + rng.range(-0.1, 0.1),
      speed: 0,
      targetX: 0,
      lineOffset: (rng.next() - 0.5) * 0.7, // preferred line across the road:
      // rivals do NOT all sit on the identical racing line. A spread of
      // ±0.35 half-widths means the pack fans out — overtakes need a real
      // gap, and the player is not constantly overlapping someone (which
      // made every autopilot race a 90-collision demolition derby).
      braking: false,
      finished: false,
      finishTime: null,
      lapTimes: [],
      seed: rng.next() * 1000,
    };
  });
}

// Resolve rival car stats from the CARS table (kept here so opponents.js
// owns rival pace and car.js owns the player's).
export function rivalStats(rival, cars, trackGrip) {
  const c = cars[rival.carDefIndex];
  return {
    topSpeed: c.topSpeed * trackGrip * rival.skill,
    accel: c.accel * rival.skill,
    grip: c.grip,
    steer: c.steer,
  };
}

// Smooth catch-up assistance. A rival's pace multiplier, from its unwrapped
// race distance vs the player's (both accumulate across laps, so the start
// line can never flip the meaning of ahead/behind):
// - inside a dead zone (400u): no help at all — close racing is organic;
// - beyond it the correction ramps smoothly to at most +3% (trailing) or
//   -2% (leading), so there is no step the player can feel or exploit;
// - it fades out over the final quarter-lap of the leader's race, so the
//   system never decides the finish. A clean sector still builds a lasting
//   gap: the correction is small and the player keeps what they earn.
export function paceMultiplier(rivalDistance, playerDistance, leaderDistance, trackLength) {
  const raceDistance = trackLength * LAPS;
  if (leaderDistance >= raceDistance || rivalDistance >= raceDistance || playerDistance >= raceDistance) return 1;
  const gap = playerDistance - rivalDistance; // > 0: this rival trails
  const smooth01 = (v) => {
    const t = Math.max(0, Math.min(1, v));
    return t * t * (3 - 2 * t);
  };
  const strength = smooth01((Math.abs(gap) - RUBBER_DEAD_ZONE) / (RUBBER_FULL_AT - RUBBER_DEAD_ZONE));
  const remaining = Math.max(0, raceDistance - leaderDistance);
  const finishStrength = smooth01(remaining / (trackLength * RUBBER_FADE_LAPS));
  const correction = gap > 0 ? RUBBER_MAX_BOOST : -RUBBER_MAX_SLOW;
  return 1 + correction * strength * finishStrength;
}

export function updateRival(rival, dt, track, cars, player, raceTime, leaderDistance = null, bandEnabled = true) {
  const stats = rivalStats(rival, cars, track.def.grip);
  const segIdx = Math.floor(rival.distance / 200) % track.segmentCount;
  const seg = track.segments[segIdx];
  const curve = seg ? seg.curve : 0;

  // --- Corner braking: look 12 segments ahead (~2400u, a real braking
  // zone); if a named corner is coming and we are above its corner cap,
  // brake toward it — visibly, at the boards. -------------------------------
  let cornerCap = stats.topSpeed;
  for (let ahead = 0; ahead <= 12; ahead++) {
    const s = track.segments[(segIdx + ahead) % track.segmentCount];
    if (s && s.corner) {
      const fake = { def: { grip: stats.grip }, trackGrip: track.def.grip };
      cornerCap = Math.min(cornerCap, stats.topSpeed * cornerSpeedFactor(fake, s.curve));
    }
  }
  // Board braking: a rival at the 100 board of a corner brakes decisively.
  rival.braking = false;
  if (seg && seg.board === 100 && cornerCap < stats.topSpeed * 0.92) {
    rival.braking = true;
  }

  // --- Rubber banding: smooth, bounded, gone at the finish --------------
  // bandEnabled exists so tests can quantify the band's own contribution
  // (run the same race with it off and compare the gaps): the game
  // always runs with it on.
  const leader = leaderDistance !== null ? leaderDistance : Math.max(rival.distance, player ? player.distance : 0);
  const band = player && bandEnabled ? paceMultiplier(rival.distance, player.distance, leader, track.totalLength) : 1;
  const target = Math.min(cornerCap, stats.topSpeed) * band;

  // --- Longitudinal: accelerate to the target, BRAKE hard above it ---------
  // (Braking at ~1.1-1.6x top speed per second: a real braking zone, not a
  // coast. The old 0.1x coast let rivals carry 91% pace through hairpins.)
  if (rival.speed > target) {
    const brakeRate = stats.topSpeed * (rival.braking ? 1.6 : 1.1);
    rival.speed = Math.max(rival.speed - brakeRate * dt, target);
  } else {
    rival.speed = Math.min(rival.speed + stats.accel * dt, target);
  }
  rival.speed = clamp(rival.speed, 0, stats.topSpeed * 1.08);

  // --- Racing line: drift toward the inside of the corner -----------------
  // Each rival holds its own line offset, so the pack fans out across
  // the road instead of queuing on one line.
  const idealX = clamp(-curve * 0.14 + (rival.lineOffset || 0), -0.6, 0.6);
  // --- Avoid contact: a rival closing on the player steers off-line ------
  // rather than driving through them. This is what makes overtakes clean:
  // without it the pack's 0.01s gaps meant 28% of the race was spent in
  // contact (57 episodes). The offset is small (0.3) and only applies
  // when the rival is within ~500u of the player and laterally close.
  let avoid = 0;
  if (player) {
    const gap = rival.distance - player.distance;
    const lat = player.x - rival.x;
    if (Math.abs(gap) < 500 && Math.abs(lat) < 0.5) {
      avoid = lat > 0 ? -0.3 : 0.3; // steer away from the player
    }
  }
  rival.targetX = clamp(idealX + Math.sin(raceTime * 0.7 + rival.seed) * 0.08 + avoid, -0.95, 0.95);
  rival.x += (rival.targetX - rival.x) * Math.min(1, dt * 1.6);
  rival.x = clamp(rival.x, -0.95, 0.95);

  rival.distance += rival.speed * dt;
  return rival;
}

// Simple collision: player overlapping a rival loses speed, rival is nudged.
// Returns true when a hit landed (race.js applies the immunity window).
export function checkCollision(player, rival) {
  const gap = Math.abs(rival.distance - player.distance);
  const lat = Math.abs(rival.x - player.x);
  return gap < 260 && lat < 0.42;
}

export function applyCollision(player, rival) {
  player.speed *= 0.82;
  rival.speed *= 0.97;
  // Nudge apart laterally so one contact cannot chain forever.
  const dir = player.x >= rival.x ? 1 : -1;
  player.x = clamp(player.x + dir * 0.18, -1.9, 1.9);
  rival.x = clamp(rival.x - dir * 0.18, -0.95, 0.95);
}
