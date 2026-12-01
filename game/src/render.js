// All canvas drawing for Ember Harvest. The renderer reads the world and
// paints it: night sky, the brazier basket, falling embers, the HUD and the
// title / game-over screens. Nothing here changes the rules.

import { BASKET_HEIGHT, BASKET_WIDTH, BASKET_Y, GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH } from './world.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    // A fixed star field, drawn once per frame from the same points.
    this.stars = [];
    let seed = 1234567;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 130; i++) {
      this.stars.push({
        x: next() * WORLD_WIDTH,
        y: next() * 460,
        r: 0.6 + next() * 1.6,
        twinkle: next() * Math.PI * 2,
      });
    }
  }

  clear() {
    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    sky.addColorStop(0, '#0b0714');
    sky.addColorStop(0.55, '#1a0f33');
    sky.addColorStop(1, '#3a1a2e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  drawStars(time) {
    const ctx = this.ctx;
    for (const star of this.stars) {
      const alpha = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 1.7 + star.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#fff7d6';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawMoon() {
    const ctx = this.ctx;
    ctx.save();
    ctx.shadowColor = '#ffe9a8';
    ctx.shadowBlur = 46;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(1120, 92, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f2d488';
    ctx.beginPath();
    ctx.arc(1106, 82, 8, 0, Math.PI * 2);
    ctx.arc(1132, 102, 6, 0, Math.PI * 2);
    ctx.arc(1116, 108, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHills() {
    const ctx = this.ctx;
    ctx.fillStyle = '#170d2b';
    ctx.beginPath();
    ctx.moveTo(0, 640);
    for (let x = 0; x <= WORLD_WIDTH; x += 40) {
      ctx.lineTo(x, 610 + Math.sin(x * 0.006) * 22 + Math.sin(x * 0.013 + 2) * 8);
    }
    ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    ctx.lineTo(0, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fill();
    // The scorched ground line.
    const ground = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_HEIGHT);
    ground.addColorStop(0, '#2a1420');
    ground.addColorStop(1, '#120a18');
    ctx.fillStyle = ground;
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);
    ctx.fillStyle = '#ff7a2f';
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 2);
    ctx.globalAlpha = 1;
  }

  drawEmber(ember, time) {
    const ctx = this.ctx;
    const flicker = 0.85 + 0.15 * Math.sin(time * 9 + ember.swayPhase * 3);
    let core;
    let glow;
    let radius = ember.radius;
    if (ember.kind === 'gold') {
      core = '#ffe066';
      glow = '#ffb700';
      radius = ember.radius * (1 + 0.08 * Math.sin(time * 6));
    } else if (ember.kind === 'nova') {
      core = '#bff3ff';
      glow = '#38b6ff';
    } else {
      core = '#ffb347';
      glow = '#ff5e1f';
    }
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 22 * flicker;
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, radius * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(ember.x, ember.y, radius * 0.62, 0, Math.PI * 2);
    ctx.fill();
    if (ember.kind === 'nova') {
      // A four-point star flare around the nova pickup.
      ctx.strokeStyle = '#eafcff';
      ctx.lineWidth = 2;
      const arm = radius * 1.9;
      ctx.beginPath();
      ctx.moveTo(ember.x - arm, ember.y);
      ctx.lineTo(ember.x + arm, ember.y);
      ctx.moveTo(ember.x, ember.y - arm);
      ctx.lineTo(ember.x, ember.y + arm);
      ctx.stroke();
    }
    ctx.restore();
    // A short tail above each falling ember.
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = glow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ember.x, ember.y - radius);
    ctx.lineTo(ember.x, ember.y - radius - 16 - ember.vy * 0.03);
    ctx.stroke();
    ctx.restore();
  }

  drawBasket(world, time) {
    const ctx = this.ctx;
    const x = world.basketX;
    const top = BASKET_Y;
    // The brazier: a wide copper bowl with a glowing coal bed.
    ctx.save();
    ctx.shadowColor = '#ff7a2f';
    ctx.shadowBlur = 26;
    const bowl = ctx.createLinearGradient(x - BASKET_WIDTH / 2, top, x + BASKET_WIDTH / 2, top);
    bowl.addColorStop(0, '#8a4b1f');
    bowl.addColorStop(0.5, '#e08a3c');
    bowl.addColorStop(1, '#8a4b1f');
    ctx.fillStyle = bowl;
    ctx.beginPath();
    ctx.moveTo(x - BASKET_WIDTH / 2, top);
    ctx.lineTo(x + BASKET_WIDTH / 2, top);
    ctx.lineTo(x + BASKET_WIDTH / 2 - 14, top + BASKET_HEIGHT);
    ctx.lineTo(x - BASKET_WIDTH / 2 + 14, top + BASKET_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Coal bed: three pulsing coals inside the bowl.
    for (let i = -1; i <= 1; i++) {
      const pulse = 0.75 + 0.25 * Math.sin(time * 5 + i * 1.9);
      ctx.save();
      ctx.shadowColor = '#ff5e1f';
      ctx.shadowBlur = 12 * pulse;
      ctx.fillStyle = i === 0 ? '#ffd94a' : '#ff8c2f';
      ctx.beginPath();
      ctx.arc(x + i * 34, top + 7, 9 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Rim and handle hints.
    ctx.fillStyle = '#5c2f12';
    ctx.fillRect(x - BASKET_WIDTH / 2, top - 3, BASKET_WIDTH, 5);
    ctx.fillStyle = '#ffd94a';
    ctx.fillRect(x - BASKET_WIDTH / 2, top - 3, BASKET_WIDTH, 2);
  }

  drawSparks(world) {
    const ctx = this.ctx;
    for (const spark of world.sparks) {
      ctx.globalAlpha = Math.max(0, spark.life / spark.maxLife);
      ctx.fillStyle = spark.colour;
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawFloaters(world) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px system-ui, sans-serif';
    for (const floater of world.floaters) {
      ctx.globalAlpha = Math.max(0, floater.life / floater.maxLife);
      ctx.fillStyle = floater.colour;
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.globalAlpha = 1;
  }

  drawHeart(x, y, filled) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.15, 1.15);
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-11, -3, -6, -11, 0, -5);
    ctx.bezierCurveTo(6, -11, 11, -3, 0, 7);
    ctx.closePath();
    ctx.fillStyle = filled ? '#ff4d6d' : '#3a2333';
    ctx.fill();
    if (filled) {
      ctx.shadowColor = '#ff4d6d';
      ctx.shadowBlur = 10;
      ctx.fill();
    }
    ctx.restore();
  }

  drawHud(world) {
    const ctx = this.ctx;
    // Hearts, top-left.
    ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
    ctx.fillRect(18, 14, 150, 44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.strokeRect(18, 14, 150, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('HULL', 30, 32);
    for (let i = 0; i < 3; i++) {
      this.drawHeart(96 + i * 26, 36, i < world.hearts);
    }
    // Score, top-centre.
    ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
    ctx.fillRect(WORLD_WIDTH / 2 - 130, 14, 260, 44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.strokeRect(WORLD_WIDTH / 2 - 130, 14, 260, 44);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(String(world.score), WORLD_WIDTH / 2, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('SCORE', WORLD_WIDTH / 2, 26);
    // Combo meter under the score.
    const comboWidth = 180;
    const comboX = WORLD_WIDTH / 2 - comboWidth / 2;
    const comboY = 66;
    ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
    ctx.fillRect(comboX, comboY, comboWidth, 16);
    const fill = world.multiplier / 5;
    const comboColour = world.multiplier >= 5 ? '#ffd94a' : world.multiplier >= 3 ? '#ff8c2f' : '#ff5e1f';
    ctx.fillStyle = comboColour;
    ctx.fillRect(comboX, comboY, comboWidth * fill, 16);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.strokeRect(comboX, comboY, comboWidth, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      world.streak > 0 ? `COMBO x${world.multiplier}  (${world.streak})` : 'COMBO x1',
      WORLD_WIDTH / 2,
      comboY + 30,
    );
    // Wave, top-right.
    ctx.fillStyle = 'rgba(10, 6, 18, 0.55)';
    ctx.fillRect(WORLD_WIDTH - 168, 14, 150, 44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.strokeRect(WORLD_WIDTH - 168, 14, 150, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`WAVE ${world.wave}`, WORLD_WIDTH - 30, 44);
    // Mute hint, bottom-right.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('M: sound', WORLD_WIDTH - 18, WORLD_HEIGHT - 14);
  }

  drawBanner(world) {
    if (world.bannerTime <= 0) return;
    const ctx = this.ctx;
    const alpha = Math.min(1, world.bannerTime);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff7a2f';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(world.banner, WORLD_WIDTH / 2, 300);
    ctx.restore();
  }

  drawTitle(world, time) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8, 4, 16, 0.62)';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    // A few decorative embers drifting behind the title.
    for (let i = 0; i < 7; i++) {
      const drift = (time * 24 + i * 97) % 760;
      const x = 120 + ((i * 173) % 1040);
      this.drawEmber({ kind: i === 3 ? 'gold' : 'ember', x, y: 700 - drift, radius: 12, swayPhase: i, vy: 60 }, time);
    }
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff7a2f';
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 92px system-ui, sans-serif';
    ctx.fillText('EMBER HARVEST', WORLD_WIDTH / 2, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Catch the falling embers. Mind the golden ones.', WORLD_WIDTH / 2, 306);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Move: mouse or ← → / A D      •      M: mute sound', WORLD_WIDTH / 2, 372);
    ctx.fillText('Ember 10 pts  •  Golden 50 pts  •  Nova +100 pts', WORLD_WIDTH / 2, 404);
    ctx.fillText('Chain catches to raise the combo up to x5. Three misses end the run.', WORLD_WIDTH / 2, 436);
    const blink = 0.55 + 0.45 * Math.sin(time * 3.2);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO START', WORLD_WIDTH / 2, 530);
    ctx.globalAlpha = 1;
  }

  drawGameOver(world) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8, 4, 16, 0.68)';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff2f4d';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#ff4d6d';
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('HULL BREACHED', WORLD_WIDTH / 2, 220);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('The last ember slipped past the brazier.', WORLD_WIDTH / 2, 268);
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText(`FINAL SCORE  ${world.score}`, WORLD_WIDTH / 2, 356);
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(`Wave reached: ${world.wave}`, WORLD_WIDTH / 2, 414);
    ctx.fillText(`Embers caught: ${world.caught}   •   Golden caught: ${world.goldenCaught}`, WORLD_WIDTH / 2, 452);
    ctx.fillText(`Novas caught: ${world.novasCaught}   •   Best combo: x${world.bestMultiplier}`, WORLD_WIDTH / 2, 490);
    const blink = 0.55 + 0.45 * Math.sin(world.elapsed * 3.2);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', WORLD_WIDTH / 2, 570);
    ctx.globalAlpha = 1;
  }

  draw(world, time) {
    const ctx = this.ctx;
    ctx.save();
    if (world.shakeTime > 0) {
      const mag = 7 * (world.shakeTime / 0.25);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    this.clear();
    this.drawStars(time);
    this.drawMoon();
    this.drawHills();
    for (const ember of world.embers) this.drawEmber(ember, time);
    this.drawSparks(world);
    this.drawFloaters(world);
    if (world.state !== 'title') this.drawBasket(world, time);
    this.drawHud(world);
    this.drawBanner(world);
    if (world.state === 'title') this.drawTitle(world, time);
    if (world.state === 'over') this.drawGameOver(world);
    ctx.restore();
  }
}
