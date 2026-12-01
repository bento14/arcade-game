// The game world for Ember Harvest: falling embers, the basket, waves,
// combo scoring, hearts and the state machine. Rendering lives in render.js;
// this file only knows the rules.

import { SeededRandom, liveRandom } from './rng.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 692;
export const BASKET_Y = 648;
export const BASKET_WIDTH = 150;
export const BASKET_HEIGHT = 26;
export const MAX_HEARTS = 3;
export const MAX_MULTIPLIER = 5;

const EMBER_POINTS = 10;
const GOLDEN_POINTS = 50;
const NOVA_POINTS = 100;
// Catches needed to finish a wave, growing with the wave number.
const WAVE_QUOTA_BASE = 12;
const WAVE_QUOTA_STEP = 3;
// A miss shakes the screen briefly so the player feels the lost heart.
const SHAKE_SECONDS = 0.25;

export class World {
  constructor(sounds) {
    this.sounds = sounds;
    this.state = 'title'; // 'title' | 'playing' | 'over'
    this.rng = liveRandom();
    this.reset();
  }

  reset(seed) {
    this.rng = seed === undefined ? liveRandom() : new SeededRandom(seed);
    this.score = 0;
    this.wave = 1;
    this.hearts = MAX_HEARTS;
    this.streak = 0;
    this.multiplier = 1;
    this.bestMultiplier = 1;
    this.caught = 0;
    this.goldenCaught = 0;
    this.novasCaught = 0;
    this.missed = 0;
    this.caughtThisWave = 0;
    this.embers = [];
    this.sparks = [];
    this.floaters = [];
    this.basketX = WORLD_WIDTH / 2;
    this.basketTarget = null; // mouse target, null until the mouse moves
    this.spawnTimer = 0.6;
    this.banner = '';
    this.bannerTime = 0;
    this.shakeTime = 0;
    this.elapsed = 0;
    this.overAt = 0;
    this.state = 'title';
  }

  startGame(seed) {
    this.reset(seed);
    this.state = 'playing';
    this.showBanner(`WAVE ${this.wave}`);
    this.sounds.waveStart();
  }

  showBanner(text) {
    this.banner = text;
    this.bannerTime = 2.2;
  }

  // Combo multiplier: every 4 catches without a miss raises it, up to x5.
  comboMultiplier() {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor(this.streak / 4));
  }

  waveQuota() {
    return WAVE_QUOTA_BASE + (this.wave - 1) * WAVE_QUOTA_STEP;
  }

  spawnInterval() {
    return Math.max(0.3, 0.95 - this.wave * 0.07);
  }

  fallSpeed(kind) {
    const base = 175 + this.wave * 16 + this.rng.range(0, 70);
    if (kind === 'gold') return base * 1.45;
    if (kind === 'nova') return base * 0.8;
    return base;
  }

  spawnEmber() {
    const roll = this.rng.next();
    let kind = 'ember';
    if (roll < 0.07) kind = 'gold';
    else if (roll < 0.1) kind = 'nova';
    const ember = {
      kind,
      x: this.rng.range(50, WORLD_WIDTH - 50),
      y: -24,
      vy: this.fallSpeed(kind),
      swayAmp: this.rng.range(12, 46),
      swaySpeed: this.rng.range(0.9, 2.1),
      swayPhase: this.rng.range(0, Math.PI * 2),
      radius: kind === 'gold' ? 15 : kind === 'nova' ? 17 : 12,
      born: this.elapsed,
    };
    this.embers.push(ember);
  }

  burst(x, y, colour, count) {
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(60, 260);
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: this.rng.range(0.3, 0.7),
        maxLife: 0.7,
        colour,
        size: this.rng.range(2, 5),
      });
    }
  }

  floatText(x, y, text, colour) {
    this.floaters.push({ x, y, text, colour, life: 1.1, maxLife: 1.1 });
  }

  catchEmber(ember) {
    this.caught++;
    this.caughtThisWave++;
    this.streak++;
    this.multiplier = this.comboMultiplier();
    this.bestMultiplier = Math.max(this.bestMultiplier, this.multiplier);
    let points;
    let colour = '#ffb347';
    if (ember.kind === 'gold') {
      this.goldenCaught++;
      points = GOLDEN_POINTS * this.multiplier;
      colour = '#ffd94a';
      this.sounds.catchGolden();
    } else if (ember.kind === 'nova') {
      this.novasCaught++;
      points = NOVA_POINTS;
      colour = '#8be9ff';
      this.sounds.catchNova();
    } else {
      points = EMBER_POINTS * this.multiplier;
      this.sounds.catchEmber();
    }
    this.score += points;
    this.burst(ember.x, BASKET_Y, colour, ember.kind === 'ember' ? 10 : 18);
    this.floatText(ember.x, BASKET_Y - 30, `+${points}`, colour);
    if (this.caughtThisWave >= this.waveQuota()) this.advanceWave();
  }

  advanceWave() {
    this.wave++;
    this.caughtThisWave = 0;
    // Clear the sky between waves so the next wave starts clean.
    this.embers = [];
    this.showBanner(`WAVE ${this.wave}`);
    this.sounds.waveStart();
  }

  missEmber(ember) {
    this.missed++;
    this.streak = 0;
    this.multiplier = 1;
    this.hearts--;
    this.shakeTime = SHAKE_SECONDS;
    this.sounds.missEmber();
    this.floatText(ember.x, GROUND_Y - 24, 'MISS', '#ff6b6b');
    if (this.hearts <= 0) {
      this.hearts = 0;
      this.state = 'over';
      this.overAt = this.elapsed;
      this.sounds.gameOver();
    }
  }

  // Move the basket: the mouse sets a target, the keys nudge it directly.
  moveBasket(dt, input) {
    const speed = 620;
    if (input.leftHeld) {
      this.basketX -= speed * dt;
      this.basketTarget = null;
    }
    if (input.rightHeld) {
      this.basketX += speed * dt;
      this.basketTarget = null;
    }
    if (input.mouseX !== null && !input.leftHeld && !input.rightHeld) {
      this.basketTarget = input.mouseX;
    }
    if (this.basketTarget !== null) {
      const diff = this.basketTarget - this.basketX;
      const step = 1400 * dt;
      this.basketX += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
    }
    const half = BASKET_WIDTH / 2;
    this.basketX = Math.max(half, Math.min(WORLD_WIDTH - half, this.basketX));
  }

  // One simulation step. Returns nothing; the renderer reads the fields.
  update(dt, input) {
    this.elapsed += dt;
    if (this.bannerTime > 0) this.bannerTime -= dt;
    if (this.shakeTime > 0) this.shakeTime -= dt;

    for (const spark of this.sparks) {
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 320 * dt;
      spark.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const floater of this.floaters) {
      floater.y -= 42 * dt;
      floater.life -= dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);

    if (this.state !== 'playing') return;

    this.moveBasket(dt, input);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnEmber();
      this.spawnTimer = this.spawnInterval();
      // Later waves sometimes drop two at once.
      if (this.wave >= 3 && this.rng.chance(0.35)) this.spawnEmber();
    }

    const left = this.basketX - BASKET_WIDTH / 2;
    const right = this.basketX + BASKET_WIDTH / 2;
    const survivors = [];
    for (const ember of this.embers) {
      ember.y += ember.vy * dt;
      ember.x += Math.sin(this.elapsed * ember.swaySpeed + ember.swayPhase) * ember.swayAmp * dt;
      const caught = ember.y >= BASKET_Y - 8 && ember.y <= BASKET_Y + BASKET_HEIGHT
        && ember.x >= left - ember.radius && ember.x <= right + ember.radius;
      if (caught) {
        this.catchEmber(ember);
        if (this.state !== 'playing') break;
        continue;
      }
      if (ember.y >= GROUND_Y) {
        this.missEmber(ember);
        if (this.state !== 'playing') break;
        continue;
      }
      survivors.push(ember);
    }
    this.embers = survivors;
  }
}
