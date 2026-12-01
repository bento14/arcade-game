// Ember Harvest — the simulation. One fixed step, one seeded generator, no
// dependence on the display: the same seed and the same inputs always give
// the same run. The renderer only reads `state`.

import { DRONE, EMBER, FIELD, GOLDEN, LIVES, NOVA, POOL_SIZE, SHARD, WAVE } from './config.js';
import { makeRandom, range } from './random.js';

export const KIND_EMBER = 'ember';
export const KIND_GOLDEN = 'golden';
export const KIND_SHARD = 'shard';
export const KIND_NOVA = 'nova';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_HIT = 2;
export const EVENT_COLLECT = 4;
export const EVENT_NOVA = 8;
export const EVENT_WAVE = 16;
export const EVENT_GOLDEN = 32;

function freshPlayer() {
  return {
    x: FIELD.width / 2 - DRONE.width / 2,
    y: DRONE.maxY,
    width: DRONE.width,
    height: DRONE.height,
    invulnerable: 0,
    pulseCooldown: 0,
    pulseTime: 0,
  };
}

export function makeWorld(seed) {
  let rng = makeRandom(seed);
  const state = {
    seed,
    elapsed: 0,
    score: 0,
    combo: 0,
    multiplier: 1,
    lives: LIVES,
    wave: 1,
    waveFlash: 0,
    player: freshPlayer(),
    items: [],
    particles: [],
    stars: [],
    emberTimer: 0.4,
    shardTimer: 1.2,
    novaTimer: NOVA.interval,
    shake: 0,
    flashes: 0,
    caught: 0,
    goldenCaught: 0,
    missed: 0,
  };
  for (let i = 0; i < POOL_SIZE; i += 1) {
    state.items.push({ active: false, kind: KIND_EMBER, x: 0, y: 0, size: 0, speed: 0, vx: 0, spin: 0, rot: 0 });
  }

  function reset(nextSeed) {
    rng = makeRandom(nextSeed === undefined ? seed : nextSeed);
    state.seed = nextSeed === undefined ? seed : nextSeed;
    state.elapsed = 0;
    state.score = 0;
    state.combo = 0;
    state.multiplier = 1;
    state.lives = LIVES;
    state.wave = 1;
    state.waveFlash = 0;
    state.player = freshPlayer();
    state.particles = [];
    state.emberTimer = 0.4;
    state.shardTimer = 1.2;
    state.novaTimer = NOVA.interval;
    state.shake = 0;
    state.flashes = 0;
    state.caught = 0;
    state.goldenCaught = 0;
    state.missed = 0;
    for (const item of state.items) item.active = false;
    state.stars = [];
    for (let i = 0; i < 90; i += 1) {
      state.stars.push({
        x: rng() * FIELD.width,
        y: rng() * FIELD.height * 0.7,
        r: 0.6 + rng() * 1.7,
        tw: rng() * Math.PI * 2,
      });
    }
  }

  function spawn(kind) {
    for (const item of state.items) {
      if (item.active) continue;
      const waveScale = 1 + (state.wave - 1) * 0.09;
      item.active = true;
      item.kind = kind;
      item.rot = 0;
      item.vx = 0;
      if (kind === KIND_EMBER) {
        item.size = range(rng, EMBER.minSize, EMBER.maxSize);
        item.speed = (EMBER.speed + (state.wave - 1) * EMBER.speedPerWave + range(rng, -EMBER.speedJitter, EMBER.speedJitter)) * waveScale * 0.9;
        item.spin = range(rng, -1.2, 1.2);
      } else if (kind === KIND_GOLDEN) {
        item.size = GOLDEN.size;
        item.speed = GOLDEN.speed * waveScale;
        item.spin = range(rng, -1.5, 1.5);
      } else if (kind === KIND_SHARD) {
        item.size = range(rng, SHARD.minSize, SHARD.maxSize);
        item.speed = (SHARD.speed + (state.wave - 1) * SHARD.speedPerWave + range(rng, -SHARD.speedJitter, SHARD.speedJitter)) * waveScale * 0.9;
        item.spin = range(rng, -2.2, 2.2);
      } else {
        item.size = NOVA.size;
        item.speed = NOVA.speed;
        item.spin = 0.8;
      }
      item.x = range(rng, 20, FIELD.width - 20 - item.size);
      item.y = -item.size - range(rng, 0, 60);
      return;
    }
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = rng() * Math.PI * 2;
      const v = range(rng, speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 40,
        life: range(rng, 0.35, 0.7),
        maxLife: 0.7,
        color,
        size: range(rng, 2, 5),
      });
    }
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
  }

  function hitDrone(item) {
    const p = state.player;
    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2;
    return cx > p.x - item.size / 2 && cx < p.x + p.width + item.size / 2
      && cy > p.y - item.size / 2 && cy < p.y + p.height + item.size / 2;
  }

  /** Advance one fixed step. `input` is {x, y, pulse, mouseX}; returns an event mask. */
  function step(dt, input) {
    let events = EVENT_NONE;
    const p = state.player;
    state.elapsed += dt;

    const wave = Math.min(WAVE.max, Math.floor(state.elapsed / WAVE.seconds) + 1);
    if (wave !== state.wave) {
      state.wave = wave;
      state.waveFlash = 2.0;
      events |= EVENT_WAVE;
    }
    if (state.waveFlash > 0) state.waveFlash -= dt;
    if (p.invulnerable > 0) p.invulnerable -= dt;
    if (p.pulseCooldown > 0) p.pulseCooldown -= dt;
    if (p.pulseTime > 0) p.pulseTime -= dt;
    if (state.shake > 0) state.shake -= dt;

    // Steering: keys win; otherwise glide toward the pointer.
    let mx = input.x;
    let my = input.y;
    if (mx === 0 && input.mouseX !== null && input.mouseX !== undefined) {
      const centre = p.x + p.width / 2;
      mx = input.mouseX > centre + 6 ? 1 : input.mouseX < centre - 6 ? -1 : 0;
    }
    p.x = Math.min(FIELD.width - p.width, Math.max(0, p.x + mx * DRONE.speedX * dt));
    p.y = Math.min(DRONE.maxY, Math.max(DRONE.minY, p.y + my * DRONE.speedY * dt));

    if (input.pulse && p.pulseCooldown <= 0) {
      p.pulseTime = DRONE.pulseTime;
      p.pulseCooldown = DRONE.pulseCooldown;
      state.flashes = 0.25;
    }
    if (state.flashes > 0) state.flashes -= dt;

    // Spawning.
    state.emberTimer -= dt;
    if (state.emberTimer <= 0) {
      // A small chance the falling ember is golden: worth 50, falls fast.
      spawn(rng() < GOLDEN.chance ? KIND_GOLDEN : KIND_EMBER);
      const gap = Math.max(EMBER.minInterval, EMBER.interval * Math.pow(EMBER.intervalScale, state.wave - 1));
      state.emberTimer = gap * range(rng, 0.75, 1.25);
    }
    state.shardTimer -= dt;
    if (state.shardTimer <= 0) {
      spawn(KIND_SHARD);
      const gap = Math.max(SHARD.minInterval, SHARD.interval * Math.pow(SHARD.intervalScale, state.wave - 1));
      state.shardTimer = gap * range(rng, 0.8, 1.2);
    }
    state.novaTimer -= dt;
    if (state.novaTimer <= 0) {
      spawn(KIND_NOVA);
      state.novaTimer = NOVA.interval;
    }

    // Falling things.
    for (const item of state.items) {
      if (!item.active) continue;
      item.rot += item.spin * dt;
      if (p.pulseTime > 0 && (item.kind === KIND_EMBER || item.kind === KIND_GOLDEN)) {
        const dx = p.x + p.width / 2 - (item.x + item.size / 2);
        const dy = p.y - (item.y + item.size / 2);
        const d = Math.hypot(dx, dy);
        if (d < DRONE.pulseRadius && d > 1) {
          item.x += (dx / d) * 430 * dt;
          item.y += (dy / d) * 430 * dt;
        }
      }
      item.x += item.vx * dt;
      item.y += item.speed * dt;

      if (hitDrone(item)) {
        item.active = false;
        if (item.kind === KIND_EMBER) {
          state.caught += 1;
          state.combo += 1;
          state.multiplier = Math.min(EMBER.maxMultiplier, 1 + Math.floor(state.combo / EMBER.comboStep));
          state.score += EMBER.points * state.multiplier;
          burst(item.x + item.size / 2, item.y + item.size / 2, '#ffe66d', 10, 160);
          events |= EVENT_COLLECT;
        } else if (item.kind === KIND_GOLDEN) {
          state.caught += 1;
          state.goldenCaught += 1;
          state.combo += 1;
          state.multiplier = Math.min(EMBER.maxMultiplier, 1 + Math.floor(state.combo / EMBER.comboStep));
          state.score += GOLDEN.points * state.multiplier;
          burst(item.x + item.size / 2, item.y + item.size / 2, '#fff3b0', 22, 260);
          events |= EVENT_COLLECT | EVENT_GOLDEN;
        } else if (item.kind === KIND_NOVA) {
          state.score += NOVA.clearPoints;
          for (const other of state.items) {
            if (other.active && other.kind === KIND_SHARD) {
              burst(other.x + other.size / 2, other.y + other.size / 2, '#c77dff', 6, 200);
              other.active = false;
            }
          }
          burst(item.x + item.size / 2, item.y + item.size / 2, '#f1e4ff', 22, 260);
          events |= EVENT_NOVA;
        } else if (p.invulnerable <= 0) {
          state.lives -= 1;
          state.combo = 0;
          state.multiplier = 1;
          p.invulnerable = DRONE.invulnerable;
          state.shake = 0.45;
          burst(p.x + p.width / 2, p.y + p.height / 2, '#ff5d73', 18, 240);
          events |= EVENT_HIT;
          if (state.lives <= 0) events |= EVENT_OVER;
        } else {
          // A shard through an invulnerable drone still bursts, harmlessly.
          burst(item.x + item.size / 2, item.y + item.size / 2, '#b8c0d8', 6, 140);
        }
        continue;
      }

      if (item.y > FIELD.floorY + 30) {
        item.active = false;
        if (item.kind === KIND_EMBER || item.kind === KIND_GOLDEN) {
          state.missed += 1;
          state.combo = 0;
          state.multiplier = 1;
        }
      }
    }

    // Particles.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
    }

    return events;
  }

  reset(seed);
  return { state, reset, step };
}
