// Tiny synthesized sound effects. No audio files, so nothing to fetch and
// nothing for a site's CSP to block.

export class Sound {
  private ctx: AudioContext | null = null;
  muted = false;

  private audio(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new Ctx();
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private env(ctx: AudioContext, peak: number, attack: number, decay: number): GainNode {
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(ctx.destination);
    return g;
  }

  /** A short "mrrrow". Two detuned saws through a moving band-pass filter. */
  meow(pitch = 1): void {
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.42 + Math.random() * 0.2;
    const out = this.env(ctx, 0.12, 0.04, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(700 * pitch, t);
    filter.frequency.linearRampToValueAtTime(1500 * pitch, t + dur * 0.35);
    filter.frequency.linearRampToValueAtTime(600 * pitch, t + dur);
    filter.connect(out);
    for (const detune of [-8, 8]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.detune.value = detune;
      osc.frequency.setValueAtTime(420 * pitch, t);
      osc.frequency.linearRampToValueAtTime(620 * pitch, t + dur * 0.3);
      osc.frequency.linearRampToValueAtTime(380 * pitch, t + dur);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  pop(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.env(ctx, 0.15, 0.005, 0.12);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.12);
    osc.connect(out);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  /** Filtered noise burst, for crashes and impacts. */
  thud(strength = 1): void {
    const ctx = this.audio();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 500 + 900 * strength;
    const out = this.env(ctx, 0.25 * strength, 0.003, 0.25);
    src.connect(filter);
    filter.connect(out);
    src.start();
  }

  /** Low rumble for the earthquake, returns a stop function. */
  rumble(seconds: number): void {
    const ctx = this.audio();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.985 + (Math.random() * 2 - 1) * 0.015;
      const fade = Math.min(1, i / (ctx.sampleRate * 0.3)) * Math.min(1, (len - i) / (ctx.sampleRate * 0.8));
      data[i] = last * 9 * fade;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 0.9;
    src.connect(g);
    g.connect(ctx.destination);
    src.start();
  }

  /** Rising whoosh for the black hole. */
  whoosh(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.env(ctx, 0.1, 0.4, 1.8);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(60, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 2.2);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 12;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(out);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 2.3);
    lfo.stop(t + 2.3);
  }

  /** Bright little chime. */
  chime(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    [880, 1318.5, 1760].forEach((f, i) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.07, t + i * 0.07 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.5);
      g.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = f;
      osc.connect(g);
      osc.start(t + i * 0.07);
      osc.stop(t + i * 0.07 + 0.55);
    });
  }

  dispose(): void {
    void this.ctx?.close();
    this.ctx = null;
  }
}
