// Ember Harvest — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, floorY: 668 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const DRONE = {
  width: 64,
  height: 38,
  speedX: 640,
  speedY: 420,
  minY: 520,
  maxY: 640,
  invulnerable: 1.6,
  /** Magnet pulse: cooldown, pull radius, pull duration. */
  pulseCooldown: 3.0,
  pulseRadius: 280,
  pulseTime: 0.6,
};

export const LIVES = 3;

/** A wave lasts this long; wave number grows the spawn rate and fall speeds. */
export const WAVE = { seconds: 15, max: 12 };

export const EMBER = {
  minSize: 15,
  maxSize: 23,
  speed: 200,
  speedPerWave: 16,
  speedJitter: 80,
  /** Spawn gap in seconds at wave 1; multiplied by 0.92 each wave. */
  interval: 0.62,
  intervalScale: 0.92,
  minInterval: 0.2,
  points: 10,
  /** Every 8 catches in a row raises the multiplier by one, up to this. */
  comboStep: 8,
  maxMultiplier: 5,
};

/** A rare golden ember: worth far more, but it falls fast and vanishes quickly. */
export const GOLDEN = {
  size: 24,
  speed: 330,
  /** Chance that a freshly spawned ember is golden instead. */
  chance: 0.06,
  points: 50,
};

export const SHARD = {
  minSize: 26,
  maxSize: 46,
  speed: 280,
  speedPerWave: 22,
  speedJitter: 90,
  interval: 1.15,
  intervalScale: 0.9,
  minInterval: 0.42,
};

export const NOVA = {
  size: 26,
  speed: 150,
  /** Seconds between nova spawns, from the start of the run. */
  interval: 24,
  clearPoints: 50,
};

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 72;

export const PALETTE = {
  backdrop: '#0b0e1a',
  skyTop: '#131a33',
  skyBottom: '#1d1440',
  floor: '#241a33',
  floorLine: '#3a2d55',
  droneBody: '#ffd166',
  droneGlass: '#7fe7ff',
  droneGlow: '#ffb347',
  ember: '#ff9f43',
  emberCore: '#ffe66d',
  golden: '#fff3b0',
  goldenCore: '#ffffff',
  shard: '#b8c0d8',
  shardDark: '#6e7891',
  nova: '#c77dff',
  novaCore: '#f1e4ff',
  heart: '#ff5d73',
  heartEmpty: '#3a4157',
  text: '#f4f1e8',
  muted: '#9aa3c0',
  accent: '#7fe7ff',
  danger: '#ff5d73',
  star: '#dfe6ff',
};
