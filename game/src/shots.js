// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_EMBER, KIND_GOLDEN, KIND_SHARD } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks a move: the play scene's
 * pilot looks well ahead and keeps all its lives; the end scene's looks
 * only a moment ahead, so it is caught out once the shards speed up, as a
 * hurried player is.
 */
const HORIZON_PLAY = 0.7;
const HORIZON_END = 0.22;
const SAMPLE = 1 / 30;
/** The nine ways the drone can move: stay, or one step in each direction. */
const MOVES = [
  { x: 0, y: 0 }, { x: -1, y: 0 }, { x: 1, y: 0 },
  { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: -1 },
  { x: -1, y: 1 }, { x: 1, y: -1 }, { x: 1, y: 1 },
];
const MARGIN = 14;

/** Would the drone, moving this way for `t` seconds, meet a shard? */
function hitsShard(state, move, t) {
  const p = state.player;
  const x = Math.min(FIELD.width - p.width, Math.max(0, p.x + move.x * 640 * t));
  const y = Math.min(640, Math.max(520, p.y + move.y * 420 * t));
  for (const item of state.items) {
    if (!item.active || item.kind !== KIND_SHARD) continue;
    const iy = item.y + item.speed * t;
    const ix = item.x + item.size / 2;
    const iyC = iy + item.size / 2;
    if (iyC > y - item.size / 2 && iyC < y + p.height + item.size / 2
      && ix > x - MARGIN && ix < x + p.width + MARGIN) return true;
  }
  return false;
}

/** Seconds until `move` runs into a shard; Infinity when it never does. */
function timeToHit(state, move, horizon) {
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    if (hitsShard(state, move, t)) return t;
  }
  return Infinity;
}

/** The lowest ember below the drone, golden ones first, or null. */
function lowestEmber(state) {
  let best = null;
  for (const item of state.items) {
    if (!item.active || (item.kind !== KIND_EMBER && item.kind !== KIND_GOLDEN)) continue;
    if (item.kind === KIND_GOLDEN) {
      if (best === null || best.kind !== KIND_GOLDEN || item.y > best.y) best = item;
      continue;
    }
    if (best === null || item.y > best.y) best = item;
  }
  return best;
}

/** Of the safe moves, the one toward the lowest ember; else the safest one. */
function autopilot(state, horizon) {
  const p = state.player;
  const ember = lowestEmber(state);
  const targetX = ember === null ? FIELD.width / 2 : ember.x + ember.size / 2;
  const centre = p.x + p.width / 2;
  const wanted = {
    x: targetX > centre + 10 ? 1 : targetX < centre - 10 ? -1 : 0,
    y: 0,
  };
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (const move of MOVES) {
    if (move.x === wanted.x && move.y === wanted.y) continue;
    const time = timeToHit(state, move, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = move;
    }
    if (bestTime === Infinity) break;
  }
  return best;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0, pulse: false, mouseX: null });
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  for (let i = 0; i < limit / STEP; i += 1) {
    const move = autopilot(world.state, horizon);
    const events = world.step(STEP, { x: move.x, y: move.y, pulse: false, mouseX: null });
    if (events & EVENT_OVER) break;
  }
  return { screen: world.state.lives === 0 ? SCREEN_OVER : SCREEN_PLAY };
}
