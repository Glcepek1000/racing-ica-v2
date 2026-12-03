// AURORA GP — all tuning data: tracks, cars, rivals, race rules.
// One job: data. No logic here beyond the piece lists the track builder expands.
// Track pieces: [segments, curve, hill] — curve -6..6 (negative = left), hill -4..4.
// A "corner" is any sustained run with |curve| >= 3; the builder names it and
// plants 200/100/50 braking boards ahead of it (criterion 2, readable in frame).

export const SEG_LEN = 200; // world units per segment
export const ROAD_HALF = 2000; // half-width of the road in world units
export const LAPS = 3;
export const NITRO_PER_LAP = 1;
export const SLIPSTREAM_BONUS = 0.09; // +9% top speed tucked behind a rival
export const SLIPSTREAM_RANGE = 700; // world units
export const RUBBER_DEAD_ZONE = 400; // inside this gap: no assistance at all
export const RUBBER_FULL_AT = 1600; // gap where assistance reaches full strength
export const RUBBER_MAX_BOOST = 0.03; // trailing rival pushes at most +3%
export const RUBBER_MAX_SLOW = 0.02; // leading rival eases at most -2%
export const RUBBER_FADE_LAPS = 0.25; // assistance fades over the final quarter-lap
export const CHAMP_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

export const TRACKS = [
  {
    id: 'aurora',
    name: 'AURORA PASS',
    sub: 'Night snow pass under the lights',
    grip: 0.97,
    weather: 'snow',
    sky: { top: '#050914', mid: '#0d1f3c', horizon: '#2c4a6e', glow: '#7fe7c8' },
    ground: '#0e1626',
    road: '#3a4152',
    lane: '#dfe8f2',
    edge: '#8ef2c9',
    fog: 'rgba(13,31,60,0.55)',
    corners: ['AURORA HAIRPIN', 'LIGHTS SWEEP', 'GLACIER KINK', 'POLAR DROP'],
    landmarks: [
      { at: 0.12, kind: 'arch', side: 1, label: 'AURORA ARCH' },
      { at: 0.38, kind: 'pines', side: -1, label: '' },
      { at: 0.55, kind: 'lodge', side: 1, label: 'NORTH LODGE' },
      { at: 0.78, kind: 'pines', side: 1, label: '' },
      { at: 0.92, kind: 'arch', side: -1, label: 'AURORA ARCH' },
    ],
    pieces: [
      [50, 0, 0], [30, 2, 1], [24, 4, 0], [18, 0, -1], [26, -3, 1],
      [20, -5, 0], [16, 0, 2], [30, 3, -1], [22, 5, 0], [20, 0, 0],
      [28, -2, -2], [24, -4, 1], [18, 0, 0], [26, 2, 2], [30, 4, -1],
      [20, 0, 0], [24, -5, 0], [18, -2, 1], [26, 3, -1],
      [26, -3, 1], [20, -5, 0], [24, 3, -1], [28, 5, 0], [22, 0, 2],
      [26, -4, -1], [20, -2, 1], [24, 4, 0],
      [40, 0, 0],
    ],
  },
  {
    id: 'ember',
    name: 'EMBER RIDGE',
    sub: 'Volcanic ridge at dusk, lava below',
    grip: 0.95,
    weather: 'embers',
    sky: { top: '#160608', mid: '#3d0f14', horizon: '#c65a1e', glow: '#ff7a2a' },
    ground: '#1c0d0a',
    road: '#41302c',
    lane: '#ffd9a0',
    edge: '#ff5a2a',
    fog: 'rgba(61,15,20,0.5)',
    corners: ['LAVA DROP', 'CRATER SWITCH', 'ASH HAIRPIN', 'MAGMA S'],
    landmarks: [
      { at: 0.10, kind: 'torches', side: -1, label: '' },
      { at: 0.30, kind: 'lavafall', side: 1, label: 'LAVA FALL' },
      { at: 0.52, kind: 'rocks', side: -1, label: '' },
      { at: 0.70, kind: 'torches', side: 1, label: '' },
      { at: 0.88, kind: 'lavafall', side: -1, label: 'LAVA FALL' },
    ],
    pieces: [
      [46, 0, 0], [26, -3, 2], [20, -5, 0], [18, 0, -2], [24, 4, 1],
      [22, 5, 0], [16, 0, 1], [28, -4, -1], [24, -2, 2], [20, 0, 0],
      [26, 3, -2], [22, 5, 1], [18, 0, 0], [28, -5, 0], [24, -3, -1],
      [20, 0, 2], [26, 4, -1], [18, 2, 0], [24, -4, 1],
      [24, 4, -1], [20, 5, 0], [26, -3, 2], [22, -5, 0], [24, 2, -1],
      [28, -4, 1], [20, 0, 0], [22, 3, -2],
      [44, 0, 0],
    ],
  },
  {
    id: 'jungle',
    name: 'JUNGLE RUINS',
    sub: 'Temple chicanes under the canopy',
    grip: 0.98,
    weather: 'leaves',
    sky: { top: '#07130c', mid: '#12351f', horizon: '#7fae5a', glow: '#c9f27a' },
    ground: '#0d1f12',
    road: '#3d3a2c',
    lane: '#e8f2c9',
    edge: '#9fe870',
    fog: 'rgba(18,53,31,0.5)',
    corners: ['TEMPLE GATE', 'VINE CHICANE', 'IDOL HAIRPIN', 'CANOPY S'],
    landmarks: [
      { at: 0.14, kind: 'gate', side: 1, label: 'TEMPLE GATE' },
      { at: 0.33, kind: 'ruins', side: -1, label: '' },
      { at: 0.50, kind: 'idol', side: 1, label: 'STONE IDOL' },
      { at: 0.71, kind: 'ruins', side: 1, label: '' },
      { at: 0.90, kind: 'gate', side: -1, label: 'TEMPLE GATE' },
    ],
    pieces: [
      [48, 0, 0], [24, 3, 0], [18, 5, 1], [20, -3, 0], [16, -5, -1],
      [22, 0, 1], [26, 4, 0], [20, 2, -1], [18, -4, 1], [24, 0, 0],
      [28, -3, 0], [20, -5, -1], [16, 0, 1], [26, 5, 0], [22, 3, 1],
      [18, 0, -1], [24, -4, 0], [20, -2, 1], [26, 4, -1],
      [22, -4, 0], [20, -5, 1], [24, 3, 0], [26, 5, -1], [20, 0, 1],
      [24, -3, 0], [22, -2, -1], [24, 4, 1],
      [42, 0, 0],
    ],
  },
  {
    id: 'dune',
    name: 'DUNE MIRAGE',
    sub: 'Desert sunset, long sweepers',
    grip: 0.93,
    weather: 'sand',
    sky: { top: '#1c0f2e', mid: '#6e2f3a', horizon: '#ff9a3d', glow: '#ffc46b' },
    ground: '#241207',
    road: '#4a3626',
    lane: '#ffe9b8',
    edge: '#ffb03d',
    fog: 'rgba(110,47,58,0.5)',
    corners: ['MIRAGE SWEEP', 'OASIS HAIRPIN', 'DUNE DROP', 'SUNSET KINK'],
    landmarks: [
      { at: 0.11, kind: 'cacti', side: 1, label: '' },
      { at: 0.29, kind: 'oasis', side: -1, label: 'OASIS' },
      { at: 0.51, kind: 'dunes', side: 1, label: '' },
      { at: 0.69, kind: 'cacti', side: -1, label: '' },
      { at: 0.86, kind: 'oasis', side: 1, label: 'OASIS' },
    ],
    pieces: [
      [60, 0, 0], [34, 2, 0], [28, 3, 1], [24, 0, -1], [30, -2, 0],
      [26, -3, 1], [22, 0, 0], [34, 4, -1], [28, 2, 0], [24, 0, 1],
      [30, -4, 0], [26, -2, -1], [22, 0, 0], [32, 3, 1], [28, 5, 0],
      [24, 0, -1], [30, -3, 1], [26, -5, 0], [22, 0, 0],
      [28, 3, 0], [24, 4, 1], [26, -2, 0], [22, -4, -1], [24, 0, 1],
      [28, 5, 0], [26, -3, 1],
      [52, 0, 0],
    ],
  },
];

// Cars: topSpeed in world units/s, accel in units/s^2, brake in units/s^2,
// grip = lateral grip limit (higher holds more speed through corners),
// steer = steering authority, nitro = nitro power multiplier, shape = silhouette.
export const CARS = [
  { id: 'halo', name: 'HALO S', color: '#7fe7c8', dark: '#1d7a5c', topSpeed: 8300, accel: 5200, brake: 9800, grip: 1.0, steer: 1.0, nitro: 1.0, shape: 'coupe', blurb: 'Balanced — the safe pick' },
  { id: 'vortex', name: 'VORTEX GT', color: '#ff5a6e', dark: '#8f1d2c', topSpeed: 9100, accel: 4900, brake: 9000, grip: 0.88, steer: 0.92, nitro: 1.08, shape: 'gt', blurb: 'Fastest straight, loosest tail' },
  { id: 'terra', name: 'TERRA RALLY', color: '#ffc46b', dark: '#8a5a10', topSpeed: 7900, accel: 5600, brake: 10200, grip: 1.12, steer: 1.08, nitro: 0.95, shape: 'rally', blurb: 'Grippiest — brakes latest' },
  { id: 'zephyr', name: 'ZEPHYR S', color: '#8ab8ff', dark: '#2456a8', topSpeed: 8400, accel: 6100, brake: 9500, grip: 0.97, steer: 1.02, nitro: 1.0, shape: 'open', blurb: 'Best launch off the line' },
  { id: 'obsidian', name: 'OBSIDIAN X', color: '#c9a7ff', dark: '#5a2ea8', topSpeed: 8600, accel: 5000, brake: 11500, grip: 1.05, steer: 0.96, nitro: 1.12, shape: 'wedge', blurb: 'Hardest brakes, strongest nitro' },
];

// 9 rivals: name, livery colour, car index into CARS, skill (pace multiplier).
// Top skill 1.01: the fastest rival is genuinely quicker on a straight, but
// beatable with slipstream + nitro + clean cornering (criterion 2).
export const RIVALS = [
  { name: 'NOVA', color: '#ff2e4d', car: 1, skill: 1.01 },
  { name: 'ORION', color: '#ffb02e', car: 0, skill: 0.99 },
  { name: 'LYRA', color: '#2eff8f', car: 2, skill: 0.985 },
  { name: 'VEGA', color: '#2eb8ff', car: 3, skill: 0.975 },
  { name: 'ATLAS', color: '#f2f2f2', car: 4, skill: 0.97 },
  { name: 'JUNO', color: '#ff7ad9', car: 0, skill: 0.965 },
  { name: 'SABLE', color: '#8a6b4d', car: 2, skill: 0.96 },
  { name: 'ONYX', color: '#3d3d5c', car: 1, skill: 0.955 },
  { name: 'FROST', color: '#bfefff', car: 3, skill: 0.95 },
];

export const PLAYER_START_POS = 10; // P10 of 10 on the grid
export const COUNTDOWN_SECONDS = 3;
export const OFFROAD_FACTOR = 0.45; // speed retained off the road
export const DRIFT_SCRUB = 0.10; // drift costs 10% of top speed per second
export const OVERLOAD_SCRUB = 2.0; // tyre scrub when past the grip limit:
// deliberately MILD (20% of top speed per second at full slip, less than
// full-throttle acceleration) — the scrub alone must not save a flat-out
// driver by bleeding speed before the slide pushes them wide. The slide
// + off-road penalty is the punishment; the scrub is only the tyre cost.
export const COLLISION_IMMUNITY = 0.35; // seconds between collision penalties
export const NITRO_DURATION = 2.2; // seconds of boost per charge
export const NITRO_POWER = 1.35; // top-speed multiplier while nitro burns
