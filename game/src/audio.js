// Tiny synthesised sound effects through WebAudio: no audio files to ship.
// The context is created on the first user gesture only, so a headless
// screenshot run stays silent and never blocks.

export function makeAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  /** A short blip: a sine that slides from `from` Hz to `to` Hz. */
  function blip(from, to, seconds, gainValue, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    collect(combo) {
      const base = 520 + Math.min(combo, 24) * 18;
      blip(base, base * 1.6, 0.09, 0.12);
    },
    golden() {
      blip(880, 1760, 0.22, 0.16);
      blip(1320, 2340, 0.22, 0.08, 0.06);
    },
    nova() {
      blip(320, 1240, 0.28, 0.14);
      blip(640, 1860, 0.28, 0.08, 0.07);
    },
    hit() {
      blip(180, 55, 0.3, 0.2);
    },
    wave() {
      blip(440, 660, 0.12, 0.1);
      blip(660, 880, 0.12, 0.1, 0.1);
    },
    over() {
      blip(392, 392, 0.18, 0.12);
      blip(311, 311, 0.18, 0.12, 0.16);
      blip(233, 220, 0.34, 0.12, 0.32);
    },
  };
}
