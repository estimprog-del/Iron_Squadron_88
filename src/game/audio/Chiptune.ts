import { loadSave, persist } from '../save';

export type SfxName =
  | 'shoot'
  | 'hit'
  | 'explosion'
  | 'explosionBig'
  | 'powerup'
  | 'bomb'
  | 'loop'
  | 'alarm'
  | 'ui'
  | 'gameover'
  | 'extraLife'
  | 'bossDown'
  | 'wave';

type Bus = 'music' | 'sfx';

const BPM = 138;
const STEP_DURATION = 60 / BPM / 4; // one 16th note
const LOOP_STEPS = 64;
const CHORDS = [57, 57, 60, 60, 55, 55, 53, 53]; // A A C C G G F F (MIDI roots)
const ARPEGGIO = [0, 7, 12, 7, 15, 12, 7, 4];

function midiToFreq(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

/**
 * Tiny chiptune synth built on the Web Audio API. No audio files, no external
 * dependencies: every blip, explosion and the looping military march are
 * generated with oscillators and filtered noise.
 */
class Chiptune {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private nextNoteTime = 0;
  private muted = loadSave().muted;

  get isMuted(): boolean {
    return this.muted;
  }

  get isReady(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** Must be called from a user gesture at least once (mobile requirement). */
  init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }

    const Ctor =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;

    const ctx = new Ctor();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.2;
    this.musicBus.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.4;
    this.sfxBus.connect(this.master);

    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;

    this.startMusic();
    void ctx.resume();
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    persist({ muted });
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.02);
    }
  }

  private bus(name: Bus): GainNode | null {
    return name === 'music' ? this.musicBus : this.sfxBus;
  }

  private tone(
    freq: number,
    when: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    bus: Bus,
    slideTo?: number,
  ): void {
    if (!this.ctx) return;
    const target = this.bus(bus);
    if (!target) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), when);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), when + duration);
    }
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(env);
    env.connect(target);
    osc.start(when);
    osc.stop(when + duration + 0.03);
  }

  private noise(
    when: number,
    duration: number,
    gain: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    bus: Bus,
    slideTo?: number,
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const target = this.bus(bus);
    if (!target) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, when);
    if (slideTo !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), when + duration);
    }
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(Math.max(0.0002, gain), when);
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    src.connect(filter);
    filter.connect(env);
    env.connect(target);
    src.start(when);
    src.stop(when + duration + 0.02);
  }

  private startMusic(): void {
    if (!this.ctx || this.musicTimer !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.12;
    this.step = 0;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 60);
  }

  private scheduleMusic(): void {
    if (!this.ctx) return;
    while (this.nextNoteTime < this.ctx.currentTime + 0.18) {
      this.playMusicStep(this.step, this.nextNoteTime);
      this.nextNoteTime += STEP_DURATION;
      this.step = (this.step + 1) % LOOP_STEPS;
    }
  }

  private playMusicStep(step: number, when: number): void {
    const bar = Math.floor(step / 16) % 8;
    const root = CHORDS[bar];
    const s = step % 16;

    if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) {
      this.tone(midiToFreq(root - 24), when, 0.16, 'triangle', 0.22, 'music');
    }
    if (s === 0 || s === 8) {
      this.tone(midiToFreq(root - 12), when, 0.2, 'square', 0.06, 'music');
    }
    if (s % 2 === 0) {
      const note = root + 12 + ARPEGGIO[(step >> 1) % ARPEGGIO.length];
      this.tone(midiToFreq(note), when, 0.075, 'square', 0.032, 'music');
    }

    // March drums.
    if (s === 0 || s === 8) this.noise(when, 0.09, 0.16, 180, 'lowpass', 'music', 60);
    if (s === 4 || s === 12) this.noise(when, 0.07, 0.1, 1900, 'highpass', 'music');
    if (s % 2 === 0) this.noise(when, 0.02, 0.03, 7000, 'highpass', 'music');
  }

  playSfx(name: SfxName): void {
    if (!this.ctx || !this.sfxBus) return;
    const t = this.ctx.currentTime;

    switch (name) {
      case 'shoot':
        this.tone(920, t, 0.05, 'square', 0.08, 'sfx', 420);
        this.tone(1500, t, 0.03, 'square', 0.035, 'sfx', 800);
        break;
      case 'hit':
        this.noise(t, 0.05, 0.14, 3200, 'highpass', 'sfx');
        this.tone(220, t, 0.05, 'square', 0.05, 'sfx', 120);
        break;
      case 'explosion':
        this.noise(t, 0.42, 0.5, 1600, 'lowpass', 'sfx', 80);
        this.tone(90, t, 0.35, 'sine', 0.3, 'sfx', 38);
        break;
      case 'explosionBig':
        this.noise(t, 0.8, 0.7, 2200, 'lowpass', 'sfx', 60);
        this.tone(70, t, 0.7, 'sine', 0.45, 'sfx', 24);
        this.noise(t + 0.12, 0.5, 0.3, 900, 'lowpass', 'sfx', 50);
        break;
      case 'powerup':
        [523, 659, 784, 1046].forEach((f, i) =>
          this.tone(f, t + i * 0.055, 0.09, 'square', 0.09, 'sfx'),
        );
        break;
      case 'bomb':
        this.noise(t, 0.9, 0.8, 5000, 'lowpass', 'sfx', 60);
        this.tone(420, t, 0.8, 'sawtooth', 0.16, 'sfx', 35);
        this.tone(90, t + 0.08, 0.6, 'sine', 0.4, 'sfx', 25);
        break;
      case 'loop':
        this.noise(t, 0.32, 0.22, 400, 'bandpass', 'sfx', 3200);
        this.tone(300, t, 0.3, 'triangle', 0.08, 'sfx', 900);
        break;
      case 'alarm':
        for (let i = 0; i < 4; i += 1) {
          this.tone(i % 2 === 0 ? 740 : 520, t + i * 0.22, 0.19, 'square', 0.1, 'sfx');
        }
        break;
      case 'ui':
        this.tone(660, t, 0.045, 'square', 0.05, 'sfx', 880);
        break;
      case 'wave':
        [392, 523, 659].forEach((f, i) =>
          this.tone(f, t + i * 0.08, 0.12, 'triangle', 0.08, 'sfx'),
        );
        break;
      case 'extraLife':
        [523, 659, 784, 1046, 1318].forEach((f, i) =>
          this.tone(f, t + i * 0.07, 0.12, 'square', 0.08, 'sfx'),
        );
        break;
      case 'bossDown':
        this.noise(t, 1.2, 0.7, 2400, 'lowpass', 'sfx', 50);
        [220, 196, 165, 110].forEach((f, i) =>
          this.tone(f, t + i * 0.16, 0.22, 'sawtooth', 0.12, 'sfx', f * 0.6),
        );
        break;
      case 'gameover':
        [440, 392, 330, 262, 196].forEach((f, i) =>
          this.tone(f, t + i * 0.16, 0.28, 'triangle', 0.12, 'sfx'),
        );
        break;
      default:
        break;
    }
  }
}

export const audio = new Chiptune();
