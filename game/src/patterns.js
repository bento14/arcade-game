// Wave patterns for Ember Harvest.
//
// Each wave is a named weather pattern over the brazier field. The pattern
// decides how fast embers fall, how many drop at once, whether the wind
// gusts sideways, and how often the dangerous kinds appear. The names are
// shown on the wave banner, so the player can read the escalation.
//
// Waves cycle through the pattern list, and every cycle the patterns get
// faster and denser. A pattern is pure data: world.js reads it, render.js
// never sees it.
export const PATTERNS = [
  {
    name: 'DRIZZLE',
    blurb: 'A gentle rain of embers.',
    interval: 0.85, // seconds between spawns
    multi: 0, // extra embers per spawn roll
    speed: 1.0,
    wind: 0, // gust strength, 0 = calm
    gold: 0.07,
    nova: 0.03,
    bomb: 0.0,
    power: 0.02,
  },
  {
    name: 'SHOWER',
    blurb: 'The rain picks up.',
    interval: 0.7,
    multi: 0.15,
    speed: 1.08,
    wind: 0,
    gold: 0.08,
    nova: 0.03,
    bomb: 0.05,
    power: 0.03,
  },
  {
    name: 'CROSSWIND',
    blurb: 'Gusts push the embers sideways!',
    interval: 0.62,
    multi: 0.2,
    speed: 1.12,
    wind: 1,
    gold: 0.09,
    nova: 0.04,
    bomb: 0.08,
    power: 0.03,
  },
  {
    name: 'GOLD RUSH',
    blurb: 'Golden embers everywhere — grab them!',
    interval: 0.55,
    multi: 0.3,
    speed: 1.15,
    wind: 0,
    gold: 0.22,
    nova: 0.05,
    bomb: 0.1,
    power: 0.04,
  },
  {
    name: 'METEOR SHOWER',
    blurb: 'The sky is falling. Dash!',
    interval: 0.42,
    multi: 0.55,
    speed: 1.25,
    wind: 0.5,
    gold: 0.1,
    nova: 0.06,
    bomb: 0.14,
    power: 0.05,
  },
  {
    name: 'EMBER STORM',
    blurb: 'Everything at once. Hold the line!',
    interval: 0.34,
    multi: 0.7,
    speed: 1.35,
    wind: 1,
    gold: 0.12,
    nova: 0.06,
    bomb: 0.18,
    power: 0.05,
  },
];

// The pattern for a wave number, scaled up each full cycle through the list.
export function patternFor(wave) {
  const cycle = Math.floor((wave - 1) / PATTERNS.length);
  const base = PATTERNS[(wave - 1) % PATTERNS.length];
  const boost = 1 + cycle * 0.12;
  return {
    name: base.name,
    blurb: base.blurb,
    interval: Math.max(0.22, base.interval / boost),
    multi: Math.min(0.9, base.multi + cycle * 0.1),
    speed: base.speed * boost,
    wind: base.wind,
    gold: base.gold,
    nova: base.nova,
    bomb: Math.min(0.24, base.bomb + cycle * 0.02),
    power: base.power,
  };
}

// Embers to catch before the wave is done. Grows, so later waves last longer.
export function waveQuota(wave) {
  return 12 + (wave - 1) * 3;
}
