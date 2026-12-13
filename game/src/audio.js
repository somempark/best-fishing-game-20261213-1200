// Tiny WebAudio synth: no audio files, everything is oscillators and filtered noise.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambient = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain = 0.15, filterFreq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = filterFreq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  startAmbient() {
    // Slow lapping waves: looping noise through a wandering lowpass.
    const len = this.ctx.sampleRate * 4;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const g = this.ctx.createGain(); g.gain.value = 0.16;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(filter.frequency);
    src.connect(filter).connect(g).connect(this.master);
    src.start(); lfo.start();
    this.ambient = src;
  }

  cast() { this.noise(0.35, 0.1, 2600); this.tone(700, 0.3, 'sine', 0.05, 240); }
  splash(big = false) { this.noise(big ? 0.5 : 0.28, big ? 0.3 : 0.18, 900); this.tone(220, 0.18, 'sine', 0.08, 90); }
  nibble() { this.tone(980, 0.07, 'triangle', 0.08); }
  bite() { this.tone(1320, 0.12, 'triangle', 0.16); this.tone(1760, 0.16, 'triangle', 0.14, null, 0.09); this.splash(false); }
  hook() { this.noise(0.15, 0.14, 2000); this.tone(520, 0.14, 'triangle', 0.12, 880); }
  reelTick() { this.tone(2400, 0.03, 'square', 0.025); }
  strain() { this.tone(140, 0.2, 'sawtooth', 0.05, 110); }
  snap() { this.noise(0.12, 0.25, 4000); this.tone(1800, 0.25, 'sawtooth', 0.1, 200); }
  escape() { this.splash(true); this.tone(440, 0.4, 'sine', 0.1, 220); }
  caught(rarity = 0) {
    const base = [523, 587, 659, 784, 1047][Math.min(4, rarity)];
    [0, 4, 7, 12].forEach((semi, i) => {
      this.tone(base * Math.pow(2, semi / 12), 0.34, 'triangle', 0.16, null, i * 0.11);
    });
    this.splash(true);
  }
  coin() { this.tone(1568, 0.09, 'square', 0.06); this.tone(2093, 0.18, 'square', 0.06, null, 0.07); }
  buy() { this.coin(); this.tone(1047, 0.22, 'triangle', 0.12, null, 0.14); }
  denied() { this.tone(196, 0.18, 'square', 0.07); this.tone(165, 0.22, 'square', 0.07, null, 0.12); }
  dayEnd() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.12, null, i * 0.16)); }
}
