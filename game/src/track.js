// AURORA GP — track builder. Turns a TRACKS def into raceable segments.
// One job: geometry. No rendering, no input, no DOM. Pure logic, Node-testable.
import { SEG_LEN, ROAD_HALF } from './config.js';
import { clamp, easeInOut, hashSeed, makeRng } from './rng.js';

// A segment is one slice of road: p1/p2 world y, curve (lateral bend) and
// the sprite slots the renderer dresses (trees, boards, landmarks).
export function buildTrack(def) {
  const rng = makeRng(hashSeed('aurora-track-' + def.id));
  const segments = [];
  let totalCurve = 0;
  let y = 0;
  let prevCurve = 0;

  for (const [count, curve, hill] of def.pieces) {
    for (let n = 0; n < count; n++) {
      const t = count === 1 ? 1 : n / (count - 1);
      // Ease FROM the previous piece's curve TO this piece's curve, so a
      // piece holds its target value (a sustained corner) instead of
      // ramping 0 -> curve and resetting. Transitions stay smooth.
      const segCurve = prevCurve + (curve - prevCurve) * easeInOut(clamp(t, 0, 1));
      const segHill = hill;
      const prev = segments.length ? segments[segments.length - 1] : null;
      const p1y = prev ? prev.p2y : 0;
      // Hills accumulate gently; y is world height for projection.
      y = p1y + segHill * 6;
      segments.push({
        index: segments.length,
        curve: segCurve,
        p1y,
        p2y: y,
        sprites: [], // {kind, side, offset, label}
        corner: null, // named corner this segment belongs to (if any)
        board: 0, // braking-board distance (200/100/50) or 0
        landmark: null,
      });
      totalCurve += segCurve;
    }
    prevCurve = curve;
  }

  const totalLength = segments.length * SEG_LEN;

  // --- Height closure: the hills must return to 0 at the lap line, or
  // the road steps at the start/finish (the projection then calls the
  // lap-line segment degenerate and skips it — taking the checkered
  // strip and the gantry with it). Spread any net drift evenly back
  // across the lap so the last segment ends exactly where the first
  // begins. (Measured pre-fix drift on Aurora: +372 world units.)
  const drift = segments.length ? segments[segments.length - 1].p2y : 0;
  if (drift !== 0) {
    for (let i = 0; i < segments.length; i++) {
      segments[i].p1y -= (drift * i) / segments.length;
      segments[i].p2y -= (drift * (i + 1)) / segments.length;
    }
  }

  // --- Named corners: sustained runs of |curve| >= 3 ----------------------
  const corners = [];
  let runStart = -1;
  let runSign = 0;
  const flushRun = (end) => {
    if (runStart < 0) return;
    const len = end - runStart;
    if (len >= 8) {
      const name = def.corners[corners.length % def.corners.length];
      const corner = { name, start: runStart, end, peak: 0, dir: runSign };
      for (let i = runStart; i < end; i++) {
        segments[i].corner = name;
        corner.peak = Math.max(corner.peak, Math.abs(segments[i].curve));
      }
      corners.push(corner);
      // Braking boards: 200 / 100 / 50 units ahead of the corner entry,
      // i.e. 20 / 10 / 5 segments back (SEG_LEN 200 => 1 segment = 100u...
      // boards sit at segment offsets so the renderer can draw them).
      const boardAt = (distUnits, label) => {
        const back = Math.round(distUnits / SEG_LEN);
        const idx = runStart - back;
        if (idx >= 0) segments[idx].board = label;
      };
      boardAt(2000, 200);
      boardAt(1000, 100);
      boardAt(500, 50);
    }
    runStart = -1;
  };
  for (let i = 0; i < segments.length; i++) {
    const c = segments[i].curve;
    const sign = c >= 3 ? 1 : c <= -3 ? -1 : 0;
    if (sign !== 0 && (runStart < 0 || sign !== runSign)) {
      flushRun(i);
      runStart = i;
      runSign = sign;
    } else if (sign === 0 && runStart >= 0) {
      flushRun(i);
    }
  }
  flushRun(segments.length);

  // --- Landmarks: one per def entry, at its fraction of the lap ------------
  for (const lm of def.landmarks) {
    const idx = Math.floor(lm.at * segments.length) % segments.length;
    segments[idx].landmark = { kind: lm.kind, side: lm.side, label: lm.label };
  }

  // --- Roadside dressing: deterministic scatter, denser near corners ------
  const dressKinds = {
    snow: ['pine', 'pine', 'pine', 'lamp', 'rock'],
    embers: ['torch', 'rock', 'rock', 'torch', 'crag'],
    leaves: ['palm', 'ruin', 'palm', 'fern', 'ruin'],
    sand: ['cactus', 'dune', 'cactus', 'rock', 'dune'],
  }[def.weather] || ['pine', 'rock'];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.landmark) continue;
    const density = seg.corner ? 0.55 : 0.3;
    if (rng.next() < density) {
      seg.sprites.push({
        kind: rng.pick(dressKinds),
        side: rng.chance(0.5) ? -1 : 1,
        offset: 1.25 + rng.next() * 2.2,
      });
    }
  }

  return {
    def,
    segments,
    totalLength,
    corners,
    segmentCount: segments.length,
  };
}

// Segment index for a world distance (wraps the lap).
export function segmentAt(track, distance) {
  const d = ((distance % track.totalLength) + track.totalLength) % track.totalLength;
  return Math.floor(d / SEG_LEN) % track.segmentCount;
}

// Interpolated road height at a world distance (for sprite grounding).
export function roadYAt(track, distance) {
  const idx = segmentAt(track, distance);
  const seg = track.segments[idx];
  const t = (distance - idx * SEG_LEN) / SEG_LEN;
  return seg.p1y + (seg.p2y - seg.p1y) * t;
}

export { ROAD_HALF };
