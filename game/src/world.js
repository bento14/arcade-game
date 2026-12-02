// The game world for Ember Harvest: falling embers, the brazier, waves,
// combo scoring, hearts and the state machine. Rendering lives in render.js;
// this file only knows the rules.
//
// What a run looks like: embers rain from the night sky and the player
// slides the brazier underneath them. Golden embers pay more, novas pay
// the most, and three kinds of trouble keep it honest — cinderbombs that
// cost a heart when caught, crosswind gusts that shove everything sideways,
// and a combo meter that drains if the player stops catching. Three
// power-ups fall rarely: frost slows the rain, a magnet pulls embers toward
// the brazier, and a heart mends the hull. Twelve catches in a row without
// a miss ignites FEVER: eight seconds of triple points. A dash (Space,
// Shift or right-click) bursts the brazier sideways on a short cooldown,
// and an ember caught at the last instant before the ground pays a
// CLOSE CALL bonus — the scoring system pays for risk.

import { SeededRandom, liveRandom } from './rng.js';
import { patternFor, waveQuota } from './patterns.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 692;
export const BASKET_Y = 648;
export const BASKET_WIDTH = 150;
export const BASKET_HEIGHT = 26;
export const MAX_HEARTS = 3;
export const MAX_MULTIPLIER = 8;
export const FEVER_STREAK = 12;
export const FEVER_SECONDS = 8;
export const DASH_SECONDS = 0.18;
export const DASH_COOLDOWN = 2.5;
export const COMBO_SECONDS = 4;

const EMBER_POINTS = 10;
const GOLDEN_POINTS = 50;
const NOVA_POINTS = 100;
const POWER_POINTS = 25;
const CLOSE_CALL_POINTS = 25;
// A miss shakes the screen briefly so the player feels the lost heart.
const SHAKE_SECONDS = 0.25;

export class World {
  constructor(sounds) {
    this.sounds = sounds;
    this.state = 'title'; // 'title' | 'playing' | 'over'
    this.rng = liveRandom();
    this.best = 0;
    try {
      this.best = Number(window.localStorage.getItem('ember-harvest-best') || 0) || 0;
    } catch { /* storage unavailable: best stays 0 */ }
    this.reset();
  }

  reset(seed) {
    this.rng = seed === undefined ? liveRandom() : new SeededRandom(seed);
    this.score = 0;
    this.wave = 1;
    this.pattern = patternFor(1);
    this.hearts = MAX_HEARTS;
    this.streak = 0;
    this.multiplier = 1;
    this.bestMultiplier = 1;
    this.comboTime = 0;
    this.caught = 0;
    this.goldenCaught = 0;
    this.novasCaught = 0;
    this.powersCaught = 0;
    this.bombsHit = 0;
    this.closeCalls = 0;
    this.feverCount = 0;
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
    // Dash, fever and power-up timers.
    this.dashTime = 0;
    this.dashCooldown = 0;
    this.feverTime = 0;
    this.slowTime = 0;
    this.magnetTime = 0;
    // Wind gusts: calm stretches alternate with gusts in windy patterns.
    this.gustActive = false;
    this.windDir = 1;
    this.gustTimer = 3;
    this.newBest = false;
    this.state = 'title';
  }

  startGame(seed) {
    this.reset(seed);
    this.state = 'playing';
    this.showBanner(`WAVE ${this.wave} — ${this.pattern.name}`);
    this.sounds.waveStart();
  }

  showBanner(text) {
    this.banner = text;
    this.bannerTime = 2.2;
  }

  // Combo multiplier: every 4 catches without a miss raises it, up to x8.
  comboMultiplier() {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor(this.streak / 4));
  }

  // A short burst of speed. Costs nothing but its cooldown, so the player
  // spends it on the ember that matters — the one about to land far away.
  tryDash() {
    if (this.state !== 'playing' || this.dashCooldown > 0) return;
    this.dashTime = DASH_SECONDS;
    this.dashCooldown = DASH_COOLDOWN;
    this.sounds.dash();
    this.burst(this.basketX, BASKET_Y + 10, '#8be9ff', 8);
  }

  fallSpeed(kind) {
    const base = (160 + this.wave * 14 + this.rng.range(0, 60)) * this.pattern.speed;
    if (kind === 'gold') return base * 1.45;
    if (kind === 'nova') return base * 0.8;
    if (kind === 'bomb') return base * 1.1;
    if (kind === 'frost' || kind === 'magnet' || kind === 'heart') return base * 0.7;
    return base;
  }

  spawnEmber() {
    const roll = this.rng.next();
    let kind = 'ember';
    if (roll < this.pattern.bomb) kind = 'bomb';
    else if (roll < this.pattern.bomb + this.pattern.power) {
      kind = this.rng.pick(['frost', 'magnet', 'heart']);
    } else if (roll < this.pattern.bomb + this.pattern.power + this.pattern.gold) kind = 'gold';
    else if (roll < this.pattern.bomb + this.pattern.power + this.pattern.gold + this.pattern.nova) kind = 'nova';
    const radius = kind === 'gold' ? 15 : kind === 'nova' ? 17 : kind === 'bomb' ? 16 : kind === 'heart' ? 14 : 13;
    this.embers.push({
      kind,
      x: this.rng.range(50, WORLD_WIDTH - 50),
      y: -24,
      vx: 0,
      vy: this.fallSpeed(kind),
      swayAmp: this.rng.range(12, 46),
      swaySpeed: this.rng.range(0.9, 2.1),
      swayPhase: this.rng.range(0, Math.PI * 2),
      radius,
      born: this.elapsed,
    });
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

  // Points for a catch, before the close-call bonus: base times the combo
  // multiplier, tripled while FEVER burns.
  scoredPoints(base) {
    return base * this.multiplier * (this.feverTime > 0 ? 3 : 1);
  }

  catchEmber(ember) {
    // A cinderbomb in the brazier costs a heart and the whole combo.
    if (ember.kind === 'bomb') {
      this.bombsHit++;
      this.streak = 0;
      this.multiplier = 1;
      this.comboTime = 0;
      this.hearts--;
      this.shakeTime = 0.4;
      this.sounds.bomb();
      this.burst(ember.x, BASKET_Y, '#ff4d4d', 26);
      this.floatText(ember.x, BASKET_Y - 30, 'BOOM!', '#ff6b6b');
      if (this.hearts <= 0) this.endGame();
      return;
    }

    this.caught++;
    this.caughtThisWave++;
    this.streak++;
    this.multiplier = this.comboMultiplier();
    this.bestMultiplier = Math.max(this.bestMultiplier, this.multiplier);
    this.comboTime = COMBO_SECONDS;

    let points = 0;
    let colour = '#ffb347';
    if (ember.kind === 'gold') {
      this.goldenCaught++;
      points = this.scoredPoints(GOLDEN_POINTS);
      colour = '#ffd94a';
      this.sounds.catchGolden();
    } else if (ember.kind === 'nova') {
      this.novasCaught++;
      points = this.scoredPoints(NOVA_POINTS);
      colour = '#8be9ff';
      this.sounds.catchNova();
    } else if (ember.kind === 'frost') {
      this.powersCaught++;
      this.slowTime = 6;
      points = this.scoredPoints(POWER_POINTS);
      colour = '#7dd7ff';
      this.sounds.powerUp();
      this.floatText(ember.x, BASKET_Y - 58, 'FROST — RAIN SLOWS!', colour);
    } else if (ember.kind === 'magnet') {
      this.powersCaught++;
      this.magnetTime = 6;
      points = this.scoredPoints(POWER_POINTS);
      colour = '#c99aff';
      this.sounds.powerUp();
      this.floatText(ember.x, BASKET_Y - 58, 'MAGNET!', colour);
    } else if (ember.kind === 'heart') {
      this.powersCaught++;
      this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
      points = this.scoredPoints(POWER_POINTS);
      colour = '#ff7fa5';
      this.sounds.powerUp();
      this.floatText(ember.x, BASKET_Y - 58, '+1 HULL', colour);
    } else {
      points = this.scoredPoints(EMBER_POINTS);
      this.sounds.catchEmber();
    }

    // Caught at the last instant before the ground: the game pays for risk.
    if (ember.y > GROUND_Y - 46) {
      this.closeCalls++;
      points += CLOSE_CALL_POINTS * (this.feverTime > 0 ? 3 : 1);
      this.floatText(ember.x, BASKET_Y - 58, 'CLOSE CALL!', '#ffe66d');
    }

    this.score += points;
    this.burst(ember.x, BASKET_Y, colour, ember.kind === 'ember' ? 10 : 18);
    this.floatText(ember.x, BASKET_Y - 30, `+${points}`, colour);

    // Twelve in a row without a miss ignites FEVER.
    if (this.streak >= FEVER_STREAK && this.feverTime <= 0) {
      this.feverTime = FEVER_SECONDS;
      this.feverCount++;
      this.showBanner('FEVER!  TRIPLE POINTS!');
      this.sounds.fever();
    }

    if (this.caughtThisWave >= waveQuota(this.wave)) this.advanceWave();
  }

  advanceWave() {
    this.wave++;
    this.pattern = patternFor(this.wave);
    this.caughtThisWave = 0;
    // Clear the sky between waves so the next wave starts clean.
    this.embers = [];
    this.showBanner(`WAVE ${this.wave} — ${this.pattern.name}`);
    this.sounds.waveStart();
  }

  missEmber(ember) {
    this.missed++;
    this.streak = 0;
    this.multiplier = 1;
    this.comboTime = 0;
    this.hearts--;
    this.shakeTime = SHAKE_SECONDS;
    this.sounds.missEmber();
    this.floatText(ember.x, GROUND_Y - 24, 'MISS', '#ff6b6b');
    if (this.hearts <= 0) this.endGame();
  }

  endGame() {
    this.hearts = 0;
    this.state = 'over';
    this.overAt = this.elapsed;
    this.newBest = this.score > this.best;
    if (this.newBest) {
      this.best = this.score;
      try { window.localStorage.setItem('ember-harvest-best', String(this.best)); } catch { /* ignore */ }
    }
    this.sounds.gameOver();
  }

  // Move the brazier: the mouse sets a target, the keys nudge it directly,
  // and a dash multiplies the speed for a blink. The brazier is quick —
  // the challenge is choosing which ember to save, not wrestling the controls.
  moveBasket(dt, input) {
    const dashing = this.dashTime > 0;
    const speed = dashing ? 780 * 3.2 : 780;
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
      const step = (dashing ? 5200 : 2000) * dt;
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
    if (this.dashTime > 0) this.dashTime -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.feverTime > 0) this.feverTime -= dt;
    if (this.slowTime > 0) this.slowTime -= dt;
    if (this.magnetTime > 0) this.magnetTime -= dt;
    if (this.comboTime > 0) {
      this.comboTime -= dt;
      if (this.comboTime <= 0) {
        this.streak = 0;
        this.multiplier = 1;
      }
    }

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

    // Wind gusts in windy patterns: calm stretches alternate with gusts
    // that shove every falling ember sideways.
    if (this.pattern.wind > 0) {
      this.gustTimer -= dt;
      if (this.gustTimer <= 0) {
        this.gustActive = !this.gustActive;
        if (this.gustActive) {
          this.windDir = this.rng.chance(0.5) ? 1 : -1;
          this.gustTimer = 2.2;
        } else {
          this.gustTimer = this.rng.range(2.5, 4);
        }
      }
    } else {
      this.gustActive = false;
    }

    this.moveBasket(dt, input);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnEmber();
      // Later patterns sometimes drop two or three at once.
      if (this.rng.chance(this.pattern.multi)) this.spawnEmber();
      if (this.rng.chance(this.pattern.multi * 0.5)) this.spawnEmber();
      this.spawnTimer = this.spawnInterval();
    }

    const slow = this.slowTime > 0 ? 0.5 : 1;
    const left = this.basketX - BASKET_WIDTH / 2;
    const right = this.basketX + BASKET_WIDTH / 2;
    const survivors = [];
    for (const ember of this.embers) {
      ember.y += ember.vy * slow * dt;
      ember.x += Math.sin(this.elapsed * ember.swaySpeed + ember.swayPhase) * ember.swayAmp * dt;
      if (this.gustActive) ember.vx += this.windDir * 150 * this.pattern.wind * dt;
      ember.vx *= Math.max(0, 1 - 1.6 * dt);
      ember.x += ember.vx * dt;
      // The magnet pulls nearby embers toward the brazier.
      if (this.magnetTime > 0 && ember.kind !== 'bomb') {
        const dx = this.basketX - ember.x;
        if (Math.abs(dx) < 300) ember.x += Math.sign(dx) * 300 * dt;
      }
      ember.x = Math.max(20, Math.min(WORLD_WIDTH - 20, ember.x));
      const caught = ember.y >= BASKET_Y - 8 && ember.y <= BASKET_Y + BASKET_HEIGHT
        && ember.x >= left - ember.radius && ember.x <= right + ember.radius;
      if (caught) {
        this.catchEmber(ember);
        if (this.state !== 'playing') break;
        continue;
      }
      if (ember.y >= GROUND_Y) {
        // Bombs and power-ups fizzle harmlessly on the ground; only a
        // missed ember costs a heart.
        if (ember.kind === 'ember' || ember.kind === 'gold' || ember.kind === 'nova') {
          this.missEmber(ember);
        } else {
          this.burst(ember.x, GROUND_Y - 6, ember.kind === 'bomb' ? '#ff4d4d' : '#8888aa', 6);
        }
        if (this.state !== 'playing') break;
        continue;
      }
      survivors.push(ember);
    }
    this.embers = survivors;
  }

  spawnInterval() {
    return Math.max(0.22, this.pattern.interval);
  }
}
