// Deterministic screenshot scenes for Ember Harvest.
//
// ?shot=start&seed=1  — the title screen of a fresh world.
// ?shot=play&seed=1   — a sharp autopilot plays the real rules; the
//                        screenshot driver waits for a FEVER moment.
// ?shot=storm&seed=7  — the same autopilot, deeper in: the driver waits
//                        for a late wave, when the sky is at its busiest.
// ?shot=end&seed=1    — a sharp autopilot banks a real score for ~45 s,
//                        then parks the brazier at the edge until the hull
//                        is breached, so the game-over screen shows a run
//                        that actually happened.
//
// Every scene is driven by the seeded RNG in world.js, so the same seed
// always replays the same embers and the same frames. The autopilots steer
// by writing input.mouseX, exactly as a real mouse would, and dash by
// calling world.tryDash() when the target is far away.

import { GROUND_Y } from './world.js';

export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') || '1', 10);
  return { shot, seed: Number.isFinite(seed) ? seed : 1 };
}

// Pick the ember the autopilot should chase: the one that lands soonest
// wins — a golden ember a little higher up is worth a small detour, but an
// ember about to land always beats a prize still high in the sky. Bombs are
// never a target: the pilot lets them fall.
function landTime(world, ember) {
  const slow = world.slowTime > 0 ? 0.5 : 1;
  return (GROUND_Y - ember.y) / Math.max(1, ember.vy * slow);
}

function pickTarget(world, current) {
  let best = null;
  let bestTime = Infinity;
  for (const ember of world.embers) {
    if (ember.kind === 'bomb') continue;
    const bonus = ember.kind === 'gold' ? 0.35 : ember.kind === 'nova' ? 0.25 : ember.kind === 'heart' ? 0.2 : 0;
    const t = landTime(world, ember) - bonus;
    if (t < bestTime) {
      bestTime = t;
      best = ember;
    }
  }
  // Stick with the current target unless the new one lands clearly sooner:
  // flapping between two embers saves neither.
  if (current && world.embers.includes(current) && best && best !== current) {
    if (landTime(world, best) > landTime(world, current) - 0.35) return current;
  }
  return best;
}

// A sharp autopilot: it tracks the best ember, dashes for far ones, and
// gets there fast.
export function makeSharpAutopilot(world, input) {
  let current = null;
  return () => {
    current = pickTarget(world, current);
    if (!current) {
      input.mouseX = world.basketX;
      return;
    }
    const dx = current.x - world.basketX;
    if (Math.abs(dx) > 260 && world.dashCooldown <= 0) world.tryDash();
    input.mouseX = current.x;
  };
}

// Install one shot scene. Returns the per-frame driver (or null for the
// title scene), and starts the game where the scene needs it.
export function installShotMode(world, input) {
  const { shot, seed } = readShotParams();
  if (shot === 'play') {
    world.startGame(seed);
    return { mode: 'play', driver: makeSharpAutopilot(world, input), duration: 90 };
  }
  if (shot === 'storm') {
    world.startGame(seed);
    return { mode: 'storm', driver: makeSharpAutopilot(world, input), duration: 150 };
  }
  if (shot === 'end') {
    world.startGame(seed);
    const sharp = makeSharpAutopilot(world, input);
    // Bank a real score first, then park at the edge and let the hull breach.
    const driver = (now) => {
      if (now < 45) {
        sharp();
      } else {
        input.mouseX = 80;
      }
    };
    return { mode: 'end', driver, duration: 240 };
  }
  // 'start' and anything else: the title screen of a fresh seeded world.
  world.reset(seed);
  return { mode: 'start', driver: null, duration: 0 };
}
