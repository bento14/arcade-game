// Sound effects for Ember Harvest, made entirely with WebAudio oscillators.
// No audio files are loaded; every beep is synthesised at the moment it plays.

export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.master = null;
  }

  // The AudioContext is created lazily on the first user gesture, so the
  // browser never blocks it for autoplay. Shot scenes never gesture, so
  // they simply stay silent.
  ensureContext() {
    if (this.context) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.context = new Ctor();
    this.master = this.context.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.context.destination);
  }

  unlock() {
    this.ensureContext();
    if (this.context && this.context.state === 'suspended') {
      this.context.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // One oscillator blip: a frequency that slides to a second one.
  blip(freqFrom, freqTo, seconds, kind, when = 0) {
    if (this.muted || !this.context || !this.master) return;
    const now = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = kind;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + seconds);
    gain.gain.setValueAtTime(0.9, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  catchEmber() {
    this.blip(660, 990, 0.12, 'sine');
  }

  catchGolden() {
    this.blip(880, 1320, 0.14, 'triangle');
    this.blip(1320, 1760, 0.18, 'sine', 0.07);
  }

  catchNova() {
    this.blip(523, 784, 0.12, 'triangle');
    this.blip(784, 1046, 0.12, 'triangle', 0.09);
    this.blip(1046, 1568, 0.2, 'sine', 0.18);
  }

  missEmber() {
    this.blip(220, 110, 0.28, 'sawtooth');
  }

  // A dash whooshes upward in pitch.
  dash() {
    this.blip(300, 1200, 0.16, 'sine');
  }

  // A cinderbomb is a low thud with a noise-like sawtooth drop.
  bomb() {
    this.blip(160, 40, 0.4, 'sawtooth');
    this.blip(90, 30, 0.35, 'square', 0.02);
  }

  // Power-ups chime bright.
  powerUp() {
    this.blip(1046, 1046, 0.1, 'sine');
    this.blip(1318, 1318, 0.14, 'sine', 0.09);
  }

  // FEVER ignites with a rising fanfare.
  fever() {
    this.blip(523, 523, 0.1, 'square');
    this.blip(659, 659, 0.1, 'square', 0.09);
    this.blip(784, 784, 0.1, 'square', 0.18);
    this.blip(1046, 1568, 0.3, 'triangle', 0.27);
  }

  waveStart() {
    this.blip(392, 392, 0.1, 'square');
    this.blip(523, 523, 0.1, 'square', 0.11);
    this.blip(659, 659, 0.16, 'square', 0.22);
  }

  gameOver() {
    this.blip(392, 392, 0.18, 'triangle');
    this.blip(311, 311, 0.18, 'triangle', 0.2);
    this.blip(233, 116, 0.5, 'triangle', 0.4);
  }
}
