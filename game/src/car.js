// AURORA GP — player car physics. One job: move the player's car.
// Grip model: each car has a lateral grip limit. In a corner the road's
// curvature demands lateral grip; above the limit the car scrubs speed
// (and drifts, with smoke) instead of holding pace. Braking early — before
// the corner, at the boards — keeps speed; braking late scrubs it.
// Pure logic, no DOM, Node-testable.
import {
  ROAD_HALF, OFFROAD_FACTOR, DRIFT_SCRUB, OVERLOAD_SCRUB, NITRO_DURATION, NITRO_POWER,
  SLIPSTREAM_BONUS, SLIPSTREAM_RANGE,
} from './config.js';
import { clamp } from './rng.js';

export function makePlayerCar(carDef, trackGrip) {
  return {
    def: carDef,
    trackGrip,
    // State
    distance: 0, // world distance along the track
    x: 0, // lateral offset from centreline (-1..1 in road-half units)
    speed: 0, // world units / second
    steer: 0, // smoothed steering input -1..1
    drifting: false,
    offroad: false,
    nitroCharges: 1,
    nitroTime: 0, // seconds of nitro left burning
    nitroUsedThisLap: false,
    slipstreaming: false,
    speedAtCornerEntry: 0,
    totalDistance: 0,
  };
}

// Current top speed: base, scaled by track grip, nitro, slipstream.
export function topSpeedOf(car) {
  let top = car.def.topSpeed * car.trackGrip;
  if (car.nitroTime > 0) top *= NITRO_POWER * car.def.nitro;
  if (car.slipstreaming) top *= 1 + SLIPSTREAM_BONUS;
  return top;
}

// Safe corner speed: the speed the car's tyres can actually carry through
// a corner of this curvature. Uses the UNBOOSTED top speed — nitro and
// slipstream add straight-line pace, never tyre grip.
export function safeCornerSpeed(car, curve) {
  const unboostedTop = car.def.topSpeed * car.trackGrip;
  return unboostedTop * cornerSpeedFactor(car, curve);
}

// Grip overload: what happens when the car enters a corner above its safe
// speed. Returns {deltaX, slip, excessLoad} for one step.
// - deltaX: outward slide in road half-widths (positive = toward the
//   outside of the turn). In this game a right turn (curve > 0) has its
//   inside at negative x, so outward is +sign(curve) — same sign as the
//   centrifugal push in updatePlayer and opposite the racing-line idealX.
// - slip: 0..1, how far past the grip limit the car is (drives smoke).
// - excessLoad: (speed/safe)^2 - 1, the lateral-force excess (0 when safe).
// The slide does NOT cut forward speed to the safe value: the game never
// brakes for the player. It only slides the car outward and scrubs the
// tyres; holding the line then costs steering + speed, running wide costs
// the off-road penalty. Braking early is the fast way through.
export function gripOverload({ speed, safeSpeed, curve, dt, gain = 30.0 }) {
  if (![speed, safeSpeed, curve, dt, gain].every(Number.isFinite)) {
    throw new TypeError('gripOverload requires finite numeric inputs');
  }
  // A negative dt is a clock quirk (virtual-time headless runs can hand
  // requestAnimationFrame a timestamp earlier than the previous one), not
  // a physics input — clamp it to zero instead of throwing and killing
  // the frame loop.
  if (dt < 0) dt = 0;
  if (speed < 0 || safeSpeed <= 0 || gain < 0) {
    throw new RangeError('Invalid gripOverload input range');
  }
  if (dt === 0 || Math.abs(curve) < 1e-9 || speed <= safeSpeed) {
    return { deltaX: 0, slip: 0, excessLoad: 0 };
  }
  const ratio = speed / safeSpeed;
  const excessLoad = ratio * ratio - 1;
  // The slide grows with the SQUARE of the excess load, not linearly:
  // 5% over the limit barely nudges the car, 10% over drifts it wide,
  // 20%+ over throws it off the road. A linear slide cannot tell a
  // slightly-late brake from a flat-out entry apart; the square can.
  const slip = Math.min(1, excessLoad);
  return {
    deltaX: Math.sign(curve) * gain * slip * slip * dt,
    slip,
    excessLoad,
  };
}
// The corner ahead demands lateral grip: |curve| * speed^2 scaled.
// Returns 0..1 — the fraction of top speed the car can carry through it.
export function cornerSpeedFactor(car, curve) {
  const demand = Math.abs(curve) / 6; // 0..1 for the sharpest corners
  const capacity = car.def.grip * car.trackGrip;
  // A grippy car (1.12) keeps ~full pace at demand 0.6; a loose car (0.88)
  // is already scrubbing. Below capacity the factor stays 1.
  const over = demand - capacity * 0.62;
  if (over <= 0) return 1;
  return clamp(1 - over * 1.15, 0.55, 1);
}

export function updatePlayer(car, input, dt, track, rivalsAhead) {
  const seg = track.segments[Math.floor(car.distance / 200) % track.segmentCount];
  const curve = seg ? seg.curve : 0;

  // --- Grip overload, computed BEFORE steering: past the safe speed the
  // tyres cannot answer the wheel (understeer) as well as sliding the car
  // outward. Steering authority falls with slip, so full lock cannot
  // rescue a flat-out corner entry — only braking early can.
  const safe = safeCornerSpeed(car, curve);
  const overload = gripOverload({ speed: car.speed, safeSpeed: safe, curve, dt });
  const steerEffect = 1 - overload.slip * 0.85;

  // --- Steering (smoothed, scaled by speed so low speed = lazy turn) ------
  const steerTarget = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 8);
  const speedRatio = clamp(car.speed / topSpeedOf(car), 0, 1);
  // Steering authority 3.0/s clearly beats the hardest push (1.3/s), so
  // holding the line is a skill check, not a coin flip — while the tyres
  // still have grip (steerEffect falls to 0.3 at full slip).
  car.x += car.steer * dt * 3.0 * car.def.steer * (0.35 + 0.65 * speedRatio) * steerEffect;
  // Centrifugal push: the road flings the car OUTWARD in corners (opposite
  // to the steering that holds the line). Max push at curve 6 is 1.3/s.
  car.x += dt * 0.22 * curve * speedRatio * (1.15 - car.def.grip * 0.15);

  // --- Slipstream: tucked behind a rival within range ---------------------
  car.slipstreaming = false;
  if (rivalsAhead) {
    for (const r of rivalsAhead) {
      const gap = r.distance - car.distance;
      if (gap > 0 && gap < SLIPSTREAM_RANGE && Math.abs(r.x - car.x) < 0.55) {
        car.slipstreaming = true;
        break;
      }
    }
  }

  // --- Longitudinal: throttle / brake / coast ------------------------------
  const top = topSpeedOf(car);
  if (input.up) {
    car.speed += car.def.accel * dt;
  } else if (input.down) {
    car.speed -= car.def.brake * dt;
  } else {
    car.speed -= top * 0.12 * dt; // coast drag
  }
  // Corner grip: above the safe speed the car slides OUTWARD and scrubs
  // its tyres — the game never brakes for the player (no auto-clamp).
  // A driver who brakes at the boards enters at the safe speed and holds
  // the line; a driver who arrives flat out slides wide and pays for it.
  // (overload was computed before steering, so the slide here reuses it.)
  if (overload.slip > 0) {
    car.x += overload.deltaX;
    car.drifting = overload.slip > 0.08 && Math.abs(car.steer) > 0.3;
    car.speed -= top * DRIFT_SCRUB * overload.slip * OVERLOAD_SCRUB * dt;
  } else {
    car.drifting = Math.abs(car.steer) > 0.85 && speedRatio > 0.55;
    if (car.drifting) car.speed -= top * DRIFT_SCRUB * 0.5 * dt;
  }
  // Top speed is a real limit: the throttle cannot push past it (nitro and
  // slipstream raise the limit itself, inside topSpeedOf). The old
  // 1.15x headroom let a flat-out driver cruise 15% above every rival's
  // pace and above the car's own stated top speed — free speed that made
  // braking irrelevant.
  car.speed = clamp(car.speed, 0, top);

  // --- Nitro ---------------------------------------------------------------
  if (car.nitroTime > 0) car.nitroTime = Math.max(0, car.nitroTime - dt);
  if (input.nitro && car.nitroCharges > 0 && car.nitroTime <= 0 && car.speed > top * 0.25) {
    car.nitroCharges -= 1;
    car.nitroTime = NITRO_DURATION;
    car.nitroUsedThisLap = true;
  }

  // --- Off-road: outside the road half-width -------------------------------
  // Gravel/snow kills speed fast (3.0/s decay to a 0.27x-top floor): a
  // wheel off the road is a real mistake, not a shortcut.
  car.offroad = Math.abs(car.x) > 1;
  if (car.offroad) {
    car.speed = Math.max(car.speed * (1 - dt * 3.0), top * OFFROAD_FACTOR * 0.6);
    car.x = clamp(car.x, -1.9, 1.9);
  } else {
    car.x = clamp(car.x, -1.9, 1.9);
  }

  car.distance += car.speed * dt;
  car.totalDistance += car.speed * dt;
  return car;
}

// Refill nitro at the lap line (exactly once per crossing — race.js owns the
// crossing detection; this is the refill itself).
export function refillNitro(car) {
  car.nitroCharges = 1;
  car.nitroUsedThisLap = false;
}
