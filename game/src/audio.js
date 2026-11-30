// All sound is synthesized with WebAudio — no audio files. Short filtered-noise and
// oscillator voices for swings, hits, blocks and KOs, plus a low ember-rumble music loop
// of detuned saws through a slow filter. The context starts on the first key press,
// because browsers refuse audio before a user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  /** Create the context on first use; safe to call on every key press. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    this.ctx = new AudioContextClass();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startMusic();
  }

  tone(freqFrom, freqTo, seconds, type, volume) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  noise(seconds, filterFreq, volume) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
  }

  swing() { this.noise(0.09, 1800, 0.12); }
  whiff() { this.noise(0.07, 1200, 0.06); }
  hit(power) { this.noise(0.12, 500, 0.3); this.tone(160, 50, 0.14, 'square', 0.22 * power); }
  block() { this.tone(900, 620, 0.07, 'square', 0.12); this.noise(0.05, 2600, 0.1); }
  jump() { this.tone(280, 520, 0.12, 'sine', 0.08); }
  bolt() { this.tone(1200, 240, 0.22, 'sawtooth', 0.14); }
  dash() { this.noise(0.16, 900, 0.16); this.tone(90, 180, 0.18, 'sawtooth', 0.1); }
  ko() { this.tone(320, 40, 0.7, 'sawtooth', 0.3); this.noise(0.5, 300, 0.3); }
  bell() { this.tone(1244, 1240, 0.5, 'sine', 0.2); this.tone(1866, 1860, 0.4, 'sine', 0.08); }
  count() { this.tone(660, 660, 0.09, 'square', 0.12); }

  /** A slow minor-key bass pulse and pad, one bar scheduled at a time. */
  startMusic() {
    const roots = [55, 55, 65.41, 49]; // A1 A1 C2 G1
    const bar = () => {
      if (!this.ctx) return;
      const root = roots[this.musicStep % roots.length];
      this.tone(root, root, 1.6, 'sawtooth', 0.05);
      this.tone(root * 2, root * 2, 1.6, 'triangle', 0.04);
      this.tone(root * 3.01, root * 3, 1.6, 'sine', 0.02);
      this.musicStep += 1;
      this.musicTimer = window.setTimeout(bar, 1600);
    };
    bar();
  }
}
