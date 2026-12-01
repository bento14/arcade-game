// Ember Harvest — everything the player sees, drawn on one canvas.
// The playfield is a fixed 1280x720 logical area; the canvas scales to fit
// the window, so the game looks the same at any window size.

import { DRONE, FIELD, LIVES, PALETTE } from './config.js';
import { KIND_EMBER, KIND_GOLDEN, KIND_NOVA, KIND_SHARD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.bezierCurveTo(0, 8, 0, 3, 4, 3);
  ctx.bezierCurveTo(6, 3, 8, 5, 8, 6);
  ctx.bezierCurveTo(8, 5, 10, 3, 12, 3);
  ctx.bezierCurveTo(16, 3, 16, 8, 8, 14);
  ctx.closePath();
  ctx.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
  ctx.fill();
  ctx.restore();
}

function drawShardShape(ctx, item) {
  ctx.save();
  ctx.translate(item.x + item.size / 2, item.y + item.size / 2);
  ctx.rotate(item.rot);
  const s = item.size / 2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.9, -s * 0.4);
  ctx.lineTo(-s * 0.2, -s);
  ctx.lineTo(s * 0.8, -s * 0.5);
  ctx.lineTo(s, s * 0.5);
  ctx.lineTo(s * 0.3, s);
  ctx.lineTo(-s * 0.7, s * 0.6);
  ctx.closePath();
  ctx.fillStyle = PALETTE.shard;
  ctx.fill();
  ctx.strokeStyle = PALETTE.shardDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.4, -s * 0.3);
  ctx.lineTo(s * 0.3, s * 0.2);
  ctx.lineTo(-s * 0.1, s * 0.55);
  ctx.closePath();
  ctx.fillStyle = PALETTE.shardDark;
  ctx.fill();
  ctx.restore();
}

function drawEmber(ctx, item, t) {
  const cx = item.x + item.size / 2;
  const cy = item.y + item.size / 2;
  const r = item.size / 2;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.1);
  glow.addColorStop(0, 'rgba(255, 159, 67, 0.55)');
  glow.addColorStop(1, 'rgba(255, 159, 67, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.emberCore;
  ctx.beginPath();
  ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  // A small flame tongue on top, flickering with time.
  ctx.fillStyle = 'rgba(255, 230, 109, 0.9)';
  ctx.beginPath();
  const flick = Math.sin(t * 9 + item.rot * 6) * r * 0.18;
  ctx.moveTo(cx - r * 0.4, cy - r * 0.7);
  ctx.quadraticCurveTo(cx + flick, cy - r * 1.7, cx + r * 0.4, cy - r * 0.7);
  ctx.closePath();
  ctx.fill();
}

function drawGolden(ctx, item, t) {
  // A golden ember: bigger, brighter, ringed — the risk is worth 50 points.
  const cx = item.x + item.size / 2;
  const cy = item.y + item.size / 2;
  const r = item.size / 2;
  const pulse = 1 + Math.sin(t * 7) * 0.1;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 3);
  glow.addColorStop(0, 'rgba(255, 243, 176, 0.7)');
  glow.addColorStop(1, 'rgba(255, 243, 176, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 1.2);
  ctx.strokeStyle = PALETTE.golden;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * r * 1.35 * pulse, Math.sin(a) * r * 1.35 * pulse);
    ctx.lineTo(Math.cos(a) * r * 1.7 * pulse, Math.sin(a) * r * 1.7 * pulse);
  }
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = PALETTE.golden;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.goldenCore;
  ctx.beginPath();
  ctx.arc(cx - r * 0.2, cy - r * 0.2, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawNova(ctx, item, t) {
  const cx = item.x + item.size / 2;
  const cy = item.y + item.size / 2;
  const r = item.size / 2;
  const pulse = 1 + Math.sin(t * 5) * 0.12;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 3);
  glow.addColorStop(0, 'rgba(199, 125, 255, 0.6)');
  glow.addColorStop(1, 'rgba(199, 125, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.8);
  ctx.fillStyle = PALETTE.nova;
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.7 * pulse);
    ctx.lineTo(r * 0.42, 0);
    ctx.lineTo(0, r * 1.7 * pulse);
    ctx.lineTo(-r * 0.42, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.novaCore;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

function drawDrone(ctx, state, t) {
  const p = state.player;
  if (p.invulnerable > 0 && Math.floor(t * 12) % 2 === 0) return; // blink while invulnerable
  const cx = p.x + p.width / 2;
  const cy = p.y + p.height / 2;
  const bob = Math.sin(t * 3.2) * 2;

  // Engine glow underneath.
  const glow = ctx.createRadialGradient(cx, cy + 16, 2, cx, cy + 16, 42);
  glow.addColorStop(0, 'rgba(127, 231, 255, 0.5)');
  glow.addColorStop(1, 'rgba(127, 231, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy + 16, 42, 0, Math.PI * 2);
  ctx.fill();

  // Magnet pulse ring.
  if (p.pulseTime > 0) {
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 260 * (1 - p.pulseTime / 0.6) + 40, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(cx, cy + bob);
  // Hull.
  ctx.fillStyle = PALETTE.droneBody;
  roundRect(ctx, -p.width / 2, -p.height / 2, p.width, p.height, 12);
  ctx.fill();
  ctx.strokeStyle = '#b97f1e';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Glass dome.
  ctx.fillStyle = PALETTE.droneGlass;
  ctx.beginPath();
  ctx.arc(0, -4, 13, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  // Harvest claw.
  ctx.fillStyle = '#8a5a12';
  ctx.fillRect(-p.width / 2 + 8, p.height / 2 - 4, 10, 10);
  ctx.fillRect(p.width / 2 - 18, p.height / 2 - 4, 10, 10);
  // Thruster flame.
  ctx.fillStyle = '#ff9f43';
  const flame = 8 + Math.sin(t * 22) * 4;
  ctx.beginPath();
  ctx.moveTo(-10, p.height / 2 + 2);
  ctx.lineTo(0, p.height / 2 + 2 + flame);
  ctx.lineTo(10, p.height / 2 + 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state) {
  const p = state.player;
  ctx.textBaseline = 'alphabetic';
  // Hull hearts, top left.
  for (let i = 0; i < LIVES; i += 1) {
    drawHeart(ctx, 28 + i * 34, 26, 22, i < state.lives);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HULL', 28, 62);

  // Score, top centre.
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(state.score), FIELD.width / 2, 52);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('SCORE', FIELD.width / 2, 74);
  // Combo meter under the score.
  if (state.combo >= 2) {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(`COMBO x${state.multiplier}  ·  ${state.combo} in a row`, FIELD.width / 2, 100);
  }

  // Wave, top right.
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 28, 48);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(`caught ${state.caught} · missed ${state.missed}`, FIELD.width - 28, 70);

  // Magnet pulse readiness, bottom left.
  ctx.textAlign = 'left';
  const ready = p.pulseCooldown <= 0;
  ctx.fillStyle = ready ? PALETTE.accent : PALETTE.muted;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(ready ? 'SPACE — magnet pulse ready' : `magnet pulse ${p.pulseCooldown.toFixed(1)}s`, 28, FIELD.height - 18);
  if (!ready) {
    ctx.fillStyle = '#2c3550';
    roundRect(ctx, 28, FIELD.height - 42, 180, 8, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
    roundRect(ctx, 28, FIELD.height - 42, 180 * (1 - p.pulseCooldown / 3), 8, 4);
    ctx.fill();
  }
}

function drawWaveBanner(ctx, state) {
  if (state.waveFlash <= 0 || state.wave <= 1) return;
  const alpha = Math.min(1, state.waveFlash);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, 210);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Faster fall · more shards', FIELD.width / 2, 244);
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(11, 14, 26, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.emberCore;
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText('EMBER HARVEST', FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('Catch the falling embers. Dodge the meteor shards.', FIELD.width / 2, 300);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('Arrows or WASD to fly · mouse to glide · SPACE for a magnet pulse', FIELD.width / 2, 340);
  ctx.fillText('Golden embers are worth 50. A nova clears every shard on screen.', FIELD.width / 2, 372);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to start', FIELD.width / 2, 440);
}

function drawOver(ctx, state, best) {
  ctx.fillStyle = 'rgba(11, 14, 26, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = '800 72px system-ui, sans-serif';
  ctx.fillText('HULL BREACHED', FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 56px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE  ${state.score}`, FIELD.width / 2, 340);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(`Wave ${state.wave}  ·  ${state.caught} embers caught  ·  ${state.goldenCaught} golden  ·  best ${Math.max(best, state.score)}`, FIELD.width / 2, 388);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to fly again', FIELD.width / 2, 452);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(11, 14, 26, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, 350);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('Press P to resume', FIELD.width / 2, 392);
}

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = FIELD.width * dpr;
  canvas.height = FIELD.height * dpr;
  ctx.scale(dpr, dpr);

  function draw(state, screen, best, t) {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake * 22, (Math.random() - 0.5) * state.shake * 22);
    }
    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(-30, -30, FIELD.width + 60, FIELD.height + 60);
    // Stars.
    for (const s of state.stars) {
      const a = 0.35 + 0.35 * Math.sin(t * 1.5 + s.tw);
      ctx.fillStyle = `rgba(223, 230, 255, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Floor.
    ctx.fillStyle = PALETTE.floor;
    ctx.fillRect(0, FIELD.floorY, FIELD.width, FIELD.height - FIELD.floorY);
    ctx.fillStyle = PALETTE.floorLine;
    ctx.fillRect(0, FIELD.floorY, FIELD.width, 3);

    // Falling things, embers under shards under the nova.
    for (const item of state.items) {
      if (!item.active || item.kind !== KIND_EMBER) continue;
      drawEmber(ctx, item, t);
    }
    for (const item of state.items) {
      if (!item.active || item.kind !== KIND_GOLDEN) continue;
      drawGolden(ctx, item, t);
    }
    for (const item of state.items) {
      if (!item.active || item.kind !== KIND_SHARD) continue;
      drawShardShape(ctx, item);
    }
    for (const item of state.items) {
      if (!item.active || item.kind !== KIND_NOVA) continue;
      drawNova(ctx, item, t);
    }
    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawDrone(ctx, state, t);
    drawHud(ctx, state);
    drawWaveBanner(ctx, state);

    if (screen === SCREEN_TITLE) drawTitle(ctx, state);
    else if (screen === SCREEN_OVER) drawOver(ctx, state, best);
    else if (screen === SCREEN_PAUSED) drawPaused(ctx);
    ctx.restore();
  }

  return { draw };
}
