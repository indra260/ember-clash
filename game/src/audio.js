// Ember Clash — all sound is synthesised with WebAudio. No audio files,
// no network, nothing to load: every effect is an oscillator or a noise
// burst shaped in code, and the music is a tiny bass-and-hat loop.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicOn = false;
    this.musicTimer = 0;
    this.musicStep = 0;
    // A slow dusk groove: root notes in A minor, one bar of eight steps.
    this.bassLine = [55, 0, 55, 65.41, 49, 0, 58.27, 65.41];
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // A short oscillator blip with a pitch slide and an exponential fade.
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // Filtered white noise: the thump of a hit, the rush of a whoosh.
  noise(dur, vol, cutoff, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  swing() { this.noise(0.12, 0.16, 1800, 300); }
  hit(light) {
    this.noise(light ? 0.09 : 0.16, light ? 0.5 : 0.8, 2400, 180);
    this.tone(light ? 190 : 130, light ? 0.08 : 0.14, 'sine', 0.55, 55);
  }
  block() { this.tone(520, 0.07, 'square', 0.16, 340); this.noise(0.05, 0.2, 4200, 2000); }
  jump() { this.tone(280, 0.14, 'sine', 0.2, 560); }
  land() { this.noise(0.07, 0.22, 500, 120); }
  special() {
    this.tone(220, 0.3, 'sawtooth', 0.22, 880);
    this.noise(0.3, 0.25, 3200, 500);
  }
  ko() {
    this.noise(0.5, 0.9, 1400, 60);
    this.tone(90, 0.55, 'sine', 0.8, 32);
    this.tone(440, 0.35, 'triangle', 0.25, 110);
  }
  bell() { this.tone(1180, 0.5, 'triangle', 0.32, 1160); this.tone(1760, 0.4, 'sine', 0.16, 1740); }
  select() { this.tone(660, 0.07, 'triangle', 0.25, 660); this.tone(990, 0.09, 'triangle', 0.2, 990); }
  roundWin() {
    [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.28, f), i * 110));
  }

  // Called every frame while a fight runs: steps the bass line forward.
  updateMusic(dt, fighting) {
    if (!this.ctx || this.muted) return;
    if (!fighting) { this.musicTimer = 0; return; }
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.21;
    const note = this.bassLine[this.musicStep % this.bassLine.length];
    this.musicStep++;
    if (note) this.tone(note, 0.19, 'triangle', 0.16, note);
    if (this.musicStep % 2 === 0) this.noise(0.03, 0.05, 8000, 6000);
  }
}
