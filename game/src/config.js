// Starlight Salvage — every tuning number, colour and name in one place.
// The playfield is a fixed 4200 x 3000 logical star map; the camera follows the
// ship, so no rule below depends on the screen size.

export const WORLD = { width: 4200, height: 3000 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The mission clock, in seconds: recover the relics and get home before it runs out. */
export const MISSION_TIME = 480;

/** How many lost Beacon Relics the Reach hides. */
export const RELIC_COUNT = 5;

export const SHIP = {
  radius: 14,
  /** Acceleration while a thrust key is held, px/s^2. */
  thrust: 300,
  /** Top speed, px/s: drift is capped so the ship never outruns the camera. */
  maxSpeed: 430,
  /** Velocity kept per second when no key is held: drift, never a full stop. */
  drag: 0.995,
  /** Fuel burned per second of thrust. */
  fuelBurn: 7,
  /** Hull lost on an asteroid hit. */
  asteroidDamage: 18,
  /** Seconds of invulnerability after a hit. */
  invulnerable: 1.2,
};

export const FUEL = {
  max: 100,
  /** Starting fuel. */
  start: 100,
  /** Credits for a full refuel at Haven Ring. */
  refuelCost: 40,
  /** Hull repaired per docking, in credits. */
  repairCost: 20,
};

export const SCAN = {
  /** How far a scan reaches, in px. */
  range: 560,
  /** Seconds between scans. */
  cooldown: 1.5,
  /** Fuel a scan costs. */
  fuelCost: 2,
};

export const SALVAGE = {
  /** How close the ship must be to land and salvage, beyond the planet's radius. */
  landGap: 46,
  /** Credits a plain salvage cache pays. */
  cacheCredits: 120,
  /** Credits a rich salvage cache pays. */
  richCredits: 260,
  /** Fuel a fuel cache restores. */
  fuelCache: 45,
};

/** Credits the mission pays for each recovered relic, on top of the win bonus. */
export const RELIC_CREDITS = 150;
/** Credits paid when the ship docks home with every relic. */
export const WIN_BONUS = 400;

export const PALETTE = {
  space: '#05070f',
  nebulaA: '#1b2a52',
  nebulaB: '#3a1f4d',
  star: '#ffffff',
  text: '#e8eef7',
  muted: '#93a3bd',
  dim: '#5d6b84',
  fuel: '#ffb454',
  fuelLow: '#ff5d5d',
  credits: '#ffd94d',
  hull: '#4fd1a5',
  relic: '#c98cff',
  scan: '#6fd3ff',
  danger: '#ff6b5e',
  panel: 'rgba(8, 14, 28, 0.82)',
  panelBorder: 'rgba(140, 170, 220, 0.35)',
  nav: '#7ee2a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best';

/**
 * The bodies of the Veyra Reach. All names, colours and fiction are original.
 * `kind` decides what a scan finds there; `x`/`y` are fixed so the map is
 * learnable, while the asteroid field and starfield are seeded.
 */
export const BODIES = [
  {
    id: 'haven',
    name: 'Haven Ring',
    kind: 'station',
    x: 2100,
    y: 1500,
    radius: 58,
    color: '#8fb8ff',
    blurb: 'Home station. Dock (E) to refuel and repair.',
    detail: 'Haven Ring — your home. Dock here to refuel (40 cr) and patch the hull (20 cr). Bring all 5 Beacon Relics home to finish the mission.',
  },
  {
    id: 'emberfall',
    name: 'Emberfall',
    kind: 'relic',
    x: 640,
    y: 520,
    radius: 72,
    color: '#ff7a3c',
    blurb: 'A volcanic world, still warm.',
    detail: 'Emberfall — lava plains under a thin sky. The scanner picks up a Beacon Relic in the caldera ruins.',
  },
  {
    id: 'tideglass',
    name: 'Tideglass',
    kind: 'fuel',
    x: 3560,
    y: 620,
    radius: 66,
    color: '#3ec6e0',
    blurb: 'An ocean world, calm on the surface.',
    detail: 'Tideglass — a world of glassy seas. A crashed tanker left a fuel cache on the shore, 45 fuel, free for the taking.',
  },
  {
    id: 'rusthollow',
    name: 'Rusthollow',
    kind: 'rich',
    x: 3800,
    y: 2450,
    radius: 60,
    color: '#c98a4b',
    blurb: 'A derelict mining colony.',
    detail: 'Rusthollow — a dead mining colony. Its vaults still hold rich salvage: 260 credits if you land and strip them.',
  },
  {
    id: 'frostmere',
    name: 'Frostmere',
    kind: 'relic',
    x: 560,
    y: 2480,
    radius: 64,
    color: '#bfe6ff',
    blurb: 'An ice world that never thaws.',
    detail: 'Frostmere — glaciers over a buried city. A Beacon Relic sleeps under the ice, waiting for a warm ship.',
  },
  {
    id: 'thornvale',
    name: 'Thornvale',
    kind: 'relic',
    x: 3300,
    y: 1560,
    radius: 78,
    color: '#7ed491',
    blurb: 'A jungle world, thick and loud.',
    detail: 'Thornvale — canopy as far as the eye can see. The relic beacon pings from a clearing the vines never took.',
  },
  {
    id: 'quietmoon',
    name: 'Quietmoon',
    kind: 'cache',
    x: 1420,
    y: 780,
    radius: 42,
    color: '#c9cdd6',
    blurb: 'A silent moon, pocked with craters.',
    detail: 'Quietmoon — a quiet moon. An old supply pod waits in a crater: 120 credits of salvage.',
  },
  {
    id: 'duskspire',
    name: 'Duskspire',
    kind: 'relic',
    x: 2350,
    y: 2680,
    radius: 70,
    color: '#b48cff',
    blurb: 'A twilight world of tall stone spires.',
    detail: 'Duskspire — stone spires rise out of permanent dusk. The last Beacon Relic hums at their base.',
  },
  {
    id: 'veldrun',
    name: 'Veldrun',
    kind: 'relic',
    x: 1150,
    y: 1750,
    radius: 56,
    color: '#e0a53c',
    blurb: 'A desert world of golden dunes.',
    detail: 'Veldrun — golden dunes and dry riverbeds. A Beacon Relic glints in the sand, half-buried.',
  },
];

/** Asteroids drifting through the Cinder Belt, between Haven and the far worlds. */
export const ASTEROIDS = {
  count: 26,
  minRadius: 10,
  maxRadius: 26,
  minSpeed: 12,
  maxSpeed: 42,
  /** The belt's centre and spread, in world coordinates. */
  cx: 2100,
  cy: 1500,
  rx: 1500,
  ry: 1050,
};

/** Background stars, three parallax layers. */
export const STARS = { near: 90, mid: 130, far: 180 };
