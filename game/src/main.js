// Boot and main loop for Ember Harvest.
//
// The loop runs on a fixed 1/60 s step, so a seeded shot scene replays
// exactly the same frames every time. Input, the world, the renderer and the
// shot driver are wired together here and nowhere else.

import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { installShotMode } from './shots.js';

const canvas = document.getElementById('game');
const input = new Input(canvas);
const sounds = new SoundBank();
const world = new World(sounds);
const renderer = new Renderer(canvas);
const shot = installShotMode(world, input);

// Exposed for the screenshot driver: it polls window.__emberState until the
// game-over screen appears.
window.__emberState = world.state;
window.__emberWorld = world;

const STEP = 1 / 60;
let accumulator = 0;
let lastTime = performance.now();

function handleKeys() {
  if (input.wasPressed('KeyM')) {
    sounds.toggleMute();
  }
  if (world.state === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('Space') || input.wasClicked()) {
      sounds.unlock();
      world.startGame();
    }
  } else if (world.state === 'over') {
    if (input.wasPressed('KeyR') || input.wasPressed('Enter') || input.wasClicked()) {
      sounds.unlock();
      world.startGame();
    }
  } else if (input.wasClicked()) {
    sounds.unlock();
  }
}

function frame(now) {
  const elapsedMs = Math.min(250, now - lastTime);
  lastTime = now;
  accumulator += elapsedMs / 1000;

  let steps = 0;
  while (accumulator >= STEP && steps < 5) {
    if (shot.driver) shot.driver(world.elapsed);
    handleKeys();
    world.update(STEP, input);
    input.endFrame();
    accumulator -= STEP;
    steps++;
  }
  if (steps === 5) accumulator = 0;

  window.__emberState = world.state;
  renderer.draw(world, now / 1000);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
