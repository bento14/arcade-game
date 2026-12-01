// Seeded random numbers for Ember Harvest.
//
// Every run that matters (the ?shot= scenes) is driven by one of these, so the
// same seed always replays the same embers, the same sway and the same wave
// timing. Live play seeds from the clock instead.

export class SeededRandom {
  constructor(seed) {
    // mulberry32: small, fast, and good enough for spawn tables.
    this.state = (seed >>> 0) || 0x9e3779b9;
  }

  // Next float in [0, 1).
  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Next float in [min, max).
  range(min, max) {
    return min + this.next() * (max - min);
  }

  // Next integer in [min, max] inclusive.
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  // True with probability p (0..1).
  chance(p) {
    return this.next() < p;
  }

  // Pick one element of an array.
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }
}

// A fresh random source for live play, seeded from the clock and a little
// entropy so two back-to-back games do not open identically.
export function liveRandom() {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  return new SeededRandom(seed);
}
