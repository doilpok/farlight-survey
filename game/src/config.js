// Farlight Survey — shared constants: world size, seed, ship and mission numbers.
// Everything the game tunes lives here so the other modules stay small and named.

export const CONFIG = {
  // World
  WORLD_WIDTH: 3200,
  WORLD_HEIGHT: 1800,
  WORLD_SEED: 20261204,

  // Canvas the game draws into (screenshots are 1280x480)
  VIEW_WIDTH: 1280,
  VIEW_HEIGHT: 480,

  // Ship
  SHIP_RADIUS: 14,
  SHIP_THRUST: 260,          // acceleration units / s^2 while thrusting
  SHIP_MAX_SPEED: 340,
  SHIP_DRAG: 0.35,           // exponential damping per second
  SHIP_TURN_RATE: 4.4,       // radians / s with A/D or arrow keys
  SHIP_HULL_MAX: 100,
  SHIP_FUEL_MAX: 100,
  FUEL_BURN_PER_SECOND: 2.6, // fuel spent while thrusting
  FUEL_LOW_WARN: 25,

  // Mission
  MISSION_MINUTES: 12,
  TARGET_COUNT: 9,
  SCAN_RANGE: 520,           // scan pulse reveals bodies inside this radius
  SCAN_COOLDOWN_SECONDS: 2.5,
  SURVEY_RANGE: 90,          // must be this close (and slow) to survey a body
  SURVEY_MAX_SPEED: 55,
  SURVEY_SECONDS: 2.0,

  // Hazards
  ASTEROID_COUNT: 26,
  ASTEROID_HIT_DAMAGE: 8,
  ASTEROID_BOUNCE: 0.7,
  STAR_RADIUS: 150,          // red giant at the chart's far edge
  STAR_PULL: 140,            // gravity pull at its edge, falls off with distance
  STAR_PULL_RANGE: 450,      // pull reaches this far past the star's edge
  STAR_BURN_RANGE: 260,      // inside this, hull drains
  STAR_BURN_DPS: 6,
  FLARE_PERIOD_SECONDS: 75,  // a solar flare every 75 s
  FLARE_WARN_SECONDS: 6,
  FLARE_DURATION_SECONDS: 8,

  // Scoring
  SCORE_CHARTED: 100,        // per target charted by a scan
  SCORE_SURVEYED: 250,       // per target fully surveyed
  SCORE_RESOURCE: 4,         // per resource unit collected
  SCORE_FUEL_BONUS: 5,       // per fuel unit left at victory
  SCORE_TIME_BONUS: 2,       // per second left on the clock at victory

  // Resources
  RESOURCE_TYPES: ['Helium-3', 'Titanite Ore', 'Xenospores'],
};

// Survey targets: name, kind, resource, world position, radius and colour.
// Positions are hand-placed so the route fans out from home and rewards going far.
export const TARGETS = [
  { name: 'Verdant Prime',  kind: 'planet',   resource: 'Titanite Ore', x: 460,  y: 300,  radius: 64, color: '#4da86a', surface: '#2c6b44' },
  { name: 'Ember Hollow',   kind: 'planet',   resource: 'Helium-3',     x: 900,  y: 620,  radius: 52, color: '#d97b3f', surface: '#8a4423' },
  { name: 'Cinder Reach',   kind: 'planet',   resource: 'Titanite Ore', x: 1330, y: 260,  radius: 58, color: '#b5563c', surface: '#6e2f20' },
  { name: "Kepler's Lantern", kind: 'planet', resource: 'Helium-3',     x: 1750, y: 900,  radius: 70, color: '#e8c15a', surface: '#9a7a28' },
  { name: 'Tidepool',       kind: 'planet',   resource: 'Xenospores',   x: 2150, y: 420,  radius: 48, color: '#3f9db5', surface: '#1f5a6e' },
  { name: 'Marrow Deep',    kind: 'planet',   resource: 'Xenospores',   x: 2620, y: 1050, radius: 60, color: '#7a5fb0', surface: '#46336e' },
  { name: 'The Pale Choir', kind: 'anomaly',  resource: 'Helium-3',     x: 1150, y: 1330, radius: 44, color: '#cfe8ff', surface: '#7fa8c9' },
  { name: 'Hollow Signal',  kind: 'anomaly',  resource: 'Titanite Ore', x: 1980, y: 1500, radius: 40, color: '#ff9db0', surface: '#a34a63' },
  { name: 'Glass Drift',    kind: 'anomaly',  resource: 'Xenospores',   x: 2850, y: 560,  radius: 46, color: '#9df2d5', surface: '#3f8a6d' },
];

// Home station and the red giant sit at fixed chart positions.
export const HOME = { name: 'Farlight Station', x: 200, y: 900, radius: 34 };
export const RED_GIANT = { name: 'Ashen Star', x: 3050, y: 1560, radius: 150 };
