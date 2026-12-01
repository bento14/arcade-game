// Deterministic screenshot scenes for Ember Harvest.
//
// ?shot=start&seed=1  — the title screen of a fresh world.
// ?shot=play&seed=1   — an autopilot plays the real rules for ~26 seconds.
// ?shot=end&seed=1    — a lazy autopilot drifts until the hull is breached.
//
// Every scene is driven by the seeded RNG in world.js, so the same seed
// always replays the same embers and the same frames. The autopilots steer
// by writing input.mouseX, exactly as a real mouse would.

export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') || '1', 10);
  return { shot, seed: Number.isFinite(seed) ? seed : 1 };
}

// Pick the ember the autopilot should chase: the one closest to the ground
// wins — a golden ember a little higher up is worth a small detour, but an
// ember about to land always beats a prize still high in the sky.
function pickTarget(world) {
  let best = null;
  let bestScore = -Infinity;
  for (const ember of world.embers) {
    const bonus = ember.kind === 'gold' ? 120 : ember.kind === 'nova' ? 80 : 0;
    const score = ember.y + bonus;
    if (score > bestScore) {
      bestScore = score;
      best = ember;
    }
  }
  return best;
}

// A sharp autopilot: it tracks the best ember and gets there fast.
export function makeSharpAutopilot(world, input) {
  return () => {
    const target = pickTarget(world);
    if (target) input.mouseX = target.x;
    else input.mouseX = world.basketX;
  };
}

// A lazy autopilot: it notices a new target only now and then, and it
// ambles instead of sprinting. Half the time it aims well off the ember, so
// embers keep slipping past — but not every time, so a lazy run still banks
// a few catches before the hull is breached.
export function makeLazyAutopilot(world, input) {
  let retargetAt = 0;
  let lazyX = world.basketX;
  return (now) => {
    if (now >= retargetAt) {
      retargetAt = now + 0.9;
      const target = pickTarget(world);
      // Half the time it chases a spot well beside the ember; the other half
      // it aims near it, so some embers still land in the brazier.
      const offset = world.rng.chance(0.5) ? 160 : 25;
      const sign = world.rng.chance(0.5) ? 1 : -1;
      lazyX = target ? target.x + sign * offset : world.basketX;
    }
    const diff = lazyX - world.basketX;
    const step = 260 * (1 / 60);
    // input.mouseX is a position, so write the stepped position.
    input.mouseX = world.basketX + (Math.abs(diff) <= step ? diff : Math.sign(diff) * step);
  };
}

// Install one shot scene. Returns the per-frame driver (or null for the
// title scene), and starts the game where the scene needs it.
export function installShotMode(world, input) {
  const { shot, seed } = readShotParams();
  if (shot === 'play') {
    world.startGame(seed);
    return { mode: 'play', driver: makeSharpAutopilot(world, input), duration: 26 };
  }
  if (shot === 'end') {
    world.startGame(seed);
    return { mode: 'end', driver: makeLazyAutopilot(world, input), duration: 180 };
  }
  // 'start' and anything else: the title screen of a fresh seeded world.
  world.reset(seed);
  return { mode: 'start', driver: null, duration: 0 };
}
