/**
 * Synthesized sound and music (Web Audio). No audio files, so nothing to license.
 *
 * Effects and music run through separate gain buses so each can be switched off. The music is
 * generative: a slow drone, a plucked lute pattern and a bamboo-flute melody on a pentatonic
 * scale, scheduled a little ahead of time so it never stutters. Free spins switch to a faster,
 * brighter theme with a frame drum.
 */

type Theme = 'base' | 'free';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
// D minor pentatonic for the base game, D major pentatonic for free spins
const SCALES: Record<Theme, number[]> = {
  base: [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74],
  free: [50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 74],
};
const BPM: Record<Theme, number> = { base: 76, free: 104 };

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  enabled = true;
  musicOn = true;

  private theme: Theme = 'base';
  private timer: number | null = null;
  private nextBeat = 0;
  private beat = 0;
  private melodyPos = 4;
  private drone: { stop(): void } | null = null;
  private reel: { stop(): void } | null = null;

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem('ls-audio') ?? '{}') as { sfx?: boolean; music?: boolean };
      if (typeof saved.sfx === 'boolean') this.enabled = saved.sfx;
      if (typeof saved.music === 'boolean') this.musicOn = saved.music;
    } catch { /* storage blocked: keep defaults */ }
  }

  private save() {
    try { localStorage.setItem('ls-audio', JSON.stringify({ sfx: this.enabled, music: this.musicOn })); } catch { /* ignore */ }
  }

  private ensure(): AudioContext | null {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = this.enabled ? 0.7 : 0;
      this.sfx.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicOn ? 0.32 : 0;
      // a touch of echo on the music so it sounds like it is played in the mountains
      const delay = this.ctx.createDelay(1);
      delay.delayTime.value = 0.36;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.32;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.35;
      this.musicBus.connect(this.master);
      this.musicBus.connect(delay);
      delay.connect(fb).connect(delay);
      delay.connect(wet).connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  unlock() { this.ensure(); }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.save();
    if (this.sfx && this.ctx) this.sfx.gain.setTargetAtTime(on ? 0.7 : 0, this.ctx.currentTime, 0.05);
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    this.save();
    if (!this.ctx) return;
    this.musicBus!.gain.setTargetAtTime(on ? 0.32 : 0, this.ctx.currentTime, 0.2);
    if (on) this.startMusic(); else this.stopMusic();
  }

  // ---------------------------------------------------------------- effects

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.5, delay = 0, slide = 0, bus?: GainNode | null) {
    const ctx = this.ensure();
    const out = bus ?? this.sfx;
    if (!ctx || !out) return;
    if (out === this.sfx && !this.enabled) return;
    const t = ctx.currentTime + delay;
    this.toneAt(t, freq, dur, type, vol, slide, out);
  }

  private toneAt(t: number, freq: number, dur: number, type: OscillatorType, vol: number, slide: number, out: AudioNode, attack = 0.01) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noiseBurst(dur: number, freq: number, vol: number, delay = 0, q = 1) {
    const ctx = this.ensure();
    if (!ctx || !this.sfx || !this.noise || !this.enabled) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  /** Bell-like chime made of inharmonic partials. */
  chime(base = 660, delay = 0, vol = 0.35) {
    this.tone(base, 1.2, 'sine', vol, delay);
    this.tone(base * 2.76, 0.6, 'sine', vol * 0.35, delay);
    this.tone(base * 5.4, 0.3, 'sine', vol * 0.15, delay);
  }

  spin() { this.tone(180, 0.18, 'triangle', 0.25, 0, 2.2); this.noiseBurst(0.25, 1800, 0.12); }

  /** A soft whirr while the reels run. Call the returned stop() when the last reel lands. */
  reelStart() {
    const ctx = this.ensure();
    if (!ctx || !this.sfx || !this.noise || !this.enabled) return;
    this.reelStop();
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 2.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 22;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.3);
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(); lfo.start();
    this.reel = {
      stop: () => {
        const t = ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0.0001, t, 0.08);
        src.stop(t + 0.4); lfo.stop(t + 0.4);
      },
    };
  }
  reelStop() { this.reel?.stop(); this.reel = null; }

  land(col: number) { this.tone(140 + col * 12, 0.09, 'triangle', 0.18); this.noiseBurst(0.06, 400, 0.08); }
  win(step: number) {
    const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319];
    this.chime(scale[Math.min(step, scale.length - 1)]);
  }
  pop() { this.tone(900, 0.12, 'square', 0.06, 0, 0.4); }
  lantern() { this.chime(988, 0, 0.3); this.chime(1319, 0.08, 0.2); }
  whoosh() { this.noiseBurst(0.45, 1200, 0.18, 0, 0.8); this.tone(300, 0.4, 'sine', 0.06, 0, 3); }
  collect(step = 0) { this.chime(1175 * Math.pow(1.06, step), 0, 0.28); this.tone(2349, 0.15, 'sine', 0.08, 0.02); }
  scatter() { this.chime(392, 0, 0.4); this.chime(523, 0.12, 0.35); this.chime(784, 0.24, 0.3); }
  ember() { this.tone(220, 0.5, 'sawtooth', 0.08, 0, 3); this.chime(1175, 0.2, 0.3); }
  bigWin() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.chime(f, i * 0.11, 0.3)); }
  tierUp(tier: number) {
    const root = [523, 587, 659, 784][Math.min(tier, 3)];
    [1, 1.25, 1.5, 2].forEach((m, i) => this.chime(root * m, i * 0.07, 0.32));
    this.tone(root / 4, 0.8, 'triangle', 0.25, 0, 0.5);
    this.noiseBurst(0.5, 3000, 0.15);
  }
  /** Coin tick for counters; pitch rises with progress 0..1. */
  tick(progress = 0) { this.tone(1400 + progress * 900, 0.05, 'triangle', 0.07); }
  coins() { for (let i = 0; i < 4; i++) this.tone(2000 + Math.random() * 1500, 0.08, 'triangle', 0.06, i * 0.05 + Math.random() * 0.03); }
  tease() { this.tone(260, 0.7, 'sine', 0.14, 0, 2); this.tone(390, 0.7, 'triangle', 0.06, 0.05, 2); }
  transition() {
    this.noiseBurst(1.4, 600, 0.2, 0, 0.6);
    this.tone(110, 1.6, 'sawtooth', 0.08, 0, 4);
    [392, 523, 659, 784, 1047].forEach((f, i) => this.chime(f, 0.3 + i * 0.12, 0.3));
  }
  click() { this.tone(1200, 0.04, 'square', 0.04); }

  // ---------------------------------------------------------------- music

  setTheme(theme: Theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    if (this.timer !== null) { this.stopMusic(); this.startMusic(); }
  }

  startMusic() {
    const ctx = this.ensure();
    if (!ctx || !this.musicOn || this.timer !== null) return;
    this.nextBeat = ctx.currentTime + 0.1;
    this.beat = 0;
    this.startDrone();
    this.timer = window.setInterval(() => this.schedule(), 80);
  }

  stopMusic() {
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
    this.drone?.stop(); this.drone = null;
  }

  private startDrone() {
    const ctx = this.ctx!;
    const bus = this.musicBus!;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(this.theme === 'free' ? 0.16 : 0.2, t + 2.5);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = this.theme === 'free' ? 900 : 520; f.Q.value = 0.7;
    // slow filter swell so the drone breathes
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lg = ctx.createGain(); lg.gain.value = 220;
    lfo.connect(lg).connect(f.frequency);
    const oscs = [midi(38), midi(38) * 1.004, midi(45), midi(50) * 0.998].map((fr, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? 'sawtooth' : 'triangle';
      o.frequency.value = fr;
      o.connect(f);
      o.start(t);
      return o;
    });
    f.connect(g).connect(bus);
    lfo.start(t);
    this.drone = {
      stop: () => {
        const n = ctx.currentTime;
        g.gain.cancelScheduledValues(n);
        g.gain.setTargetAtTime(0.0001, n, 0.4);
        oscs.forEach(o => o.stop(n + 2)); lfo.stop(n + 2);
      },
    };
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const spb = 60 / BPM[this.theme] / 2; // eighth notes
    while (this.nextBeat < ctx.currentTime + 0.3) {
      this.playBeat(this.nextBeat, this.beat, spb);
      this.nextBeat += spb;
      this.beat++;
    }
  }

  private playBeat(t: number, beat: number, spb: number) {
    const bus = this.musicBus!;
    const scale = SCALES[this.theme];
    const free = this.theme === 'free';
    const bar = Math.floor(beat / 8) % 8;
    const step = beat % 8;
    // chord roots cycle through a four-bar progression
    const roots = free ? [0, 0, 3, 4, 0, 2, 3, 4] : [0, 0, 2, 1, 0, 0, 3, 2];
    const root = roots[bar];

    // plucked lute: arpeggio on the chord
    const pattern = free ? [0, 2, 4, 2, 5, 4, 2, 4] : [0, 4, 2, 4, 0, 4, 2, 5];
    if (free || step % 2 === 0 || Math.random() < 0.35) {
      const n = scale[Math.min(scale.length - 1, root + pattern[step])] - 12;
      this.toneAt(t, midi(n), spb * 2.2, 'triangle', 0.09, 0, bus, 0.005);
      this.toneAt(t, midi(n) * 2, spb * 0.8, 'sine', 0.03, 0, bus, 0.005);
    }

    // frame drum in free spins, soft heartbeat in the base game
    if (free ? (step === 0 || step === 3 || step === 4 || step === 6) : (step === 0 && bar % 2 === 0)) {
      this.toneAt(t, free && step !== 0 ? 120 : 85, 0.35, 'sine', free ? 0.32 : 0.18, 0.45, bus, 0.004);
    }

    // bamboo flute: a slow wandering melody
    const every = free ? 2 : 4;
    if (step % every === 0 && Math.random() < (free ? 0.7 : 0.55)) {
      this.melodyPos = Math.max(3, Math.min(scale.length - 1, this.melodyPos + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      const fr = midi(scale[this.melodyPos] + 12);
      const dur = spb * every * (Math.random() < 0.3 ? 2 : 1.1);
      this.flute(t, fr, dur, bus);
    }

    // a singing bowl every few bars
    if (beat % 64 === 0) {
      const base = midi(scale[0] + 24);
      this.toneAt(t, base, 4, 'sine', 0.08, 0, bus, 0.02);
      this.toneAt(t, base * 2.71, 2.5, 'sine', 0.03, 0, bus, 0.02);
    }
  }

  private flute(t: number, fr: number, dur: number, bus: GainNode) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(fr * 0.985, t);
    o.frequency.exponentialRampToValueAtTime(fr, t + 0.08);
    const vib = ctx.createOscillator(); vib.frequency.value = 5.2;
    const vg = ctx.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(fr * 0.012, t + dur * 0.6);
    vib.connect(vg).connect(o.frequency);
    const h = ctx.createOscillator(); h.type = 'triangle'; h.frequency.value = fr * 2;
    const hg = ctx.createGain(); hg.gain.value = 0.15;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.09);
    g.gain.setValueAtTime(0.07, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); h.connect(hg).connect(g);
    g.connect(bus);
    [o, vib, h].forEach(x => { x.start(t); x.stop(t + dur + 0.05); });
  }
}
