// audio.js — tiny procedural sound effects for Tumbleworks, made with the
// Web Audio API. No sound files, no network: every effect is a short burst
// of oscillator or filtered noise, and the player can mute them all.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.enabled = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.enabled = true;
      } catch {
        this.enabled = false;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // A short filtered-noise thud, pitch falling with impact strength.
  thud(strength) {
    if (!this.enabled || this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = 0.12;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(60, 220 - strength * 8), t);
    osc.frequency.exponentialRampToValueAtTime(45, t + dur);
    gain.gain.setValueAtTime(Math.min(0.4, 0.05 + strength * 0.012), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  // A sharp wooden snap when a beam breaks.
  snap() {
    if (!this.enabled || this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.08, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
  }

  // A soft pop when a part is placed.
  pop() {
    if (!this.enabled || this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.07);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  // A little rising chime when a challenge is won.
  win() {
    if (!this.enabled || this.muted || !this.ctx) return;
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      const t = this.ctx.currentTime + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }
}
