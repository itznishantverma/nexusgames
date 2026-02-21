const MUTE_KEY = 'nexus-games-muted';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private lastPlayTime: Record<string, number> = {};

  constructor() {
    this.muted = localStorage.getItem(MUTE_KEY) === 'true';
  }

  private getContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  get isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem(MUTE_KEY, String(this.muted));
    return this.muted;
  }

  private throttled(key: string, minInterval: number): boolean {
    const now = performance.now();
    if (now - (this.lastPlayTime[key] || 0) < minInterval) return true;
    this.lastPlayTime[key] = now;
    return false;
  }

  private playTone(freq: number, startTime: number, duration: number, type: OscillatorType = 'sine', volume = 0.12) {
    if (this.muted) return;
    const ctx = this.getContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.05);
    gain.gain.linearRampToValueAtTime(0, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  playIntroMelody() {
    if (this.muted) return;
    const ctx = this.getContext();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50, 1318.51];
    const step = 0.18;
    notes.forEach((freq, i) => {
      this.playTone(freq, now + i * step, 0.3, 'triangle', 0.1);
    });
    const bassNotes = [130.81, 164.81, 196.00];
    bassNotes.forEach((freq, i) => {
      this.playTone(freq, now + i * 0.4, 0.6, 'sine', 0.08);
    });
  }

  playWhoosh() {
    if (this.muted) return;
    const ctx = this.getContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(2000, now + 0.3);
    osc.frequency.exponentialRampToValueAtTime(100, now + 0.6);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.1);
    gain.gain.linearRampToValueAtTime(0, now + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  playChime() {
    if (this.muted) return;
    const ctx = this.getContext();
    const now = ctx.currentTime;
    this.playTone(1200, now, 0.15, 'sine', 0.08);
    this.playTone(1800, now + 0.05, 0.12, 'sine', 0.05);
  }

  playClick() {
    if (this.muted) return;
    const ctx = this.getContext();
    const now = ctx.currentTime;
    this.playTone(800, now, 0.06, 'square', 0.04);
  }

  playScore() {
    if (this.muted) return;
    const ctx = this.getContext();
    const now = ctx.currentTime;
    this.playTone(880, now, 0.1, 'triangle', 0.1);
    this.playTone(1108.73, now + 0.08, 0.12, 'triangle', 0.08);
  }

  playGameOver() {
    if (this.muted) return;
    const ctx = this.getContext();
    const now = ctx.currentTime;
    const notes = [440, 370, 311, 261];
    notes.forEach((f, i) => {
      this.playTone(f, now + i * 0.2, 0.35, 'triangle', 0.1);
    });
  }

  playExplosion() {
    if (this.muted) return;
    if (this.throttled('explosion', 100)) return;
    const ctx = this.getContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.25);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);

    const bufferSize = ctx.sampleRate * 0.15;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.06, now);
    noiseGain.gain.linearRampToValueAtTime(0, now + 0.15);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.2);
  }

  playPowerUp() {
    if (this.muted) return;
    const ctx = this.getContext();
    const now = ctx.currentTime;
    this.playTone(660, now, 0.12, 'triangle', 0.09);
    this.playTone(880, now + 0.06, 0.12, 'triangle', 0.09);
    this.playTone(1320, now + 0.12, 0.15, 'triangle', 0.07);
  }

  playBossWarning() {
    if (this.muted) return;
    const ctx = this.getContext();
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const offset = i * 0.4;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(80, now + offset);
      gain.gain.setValueAtTime(0, now + offset);
      gain.gain.linearRampToValueAtTime(0.1, now + offset + 0.15);
      gain.gain.linearRampToValueAtTime(0, now + offset + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.4);
    }
  }

  playCombo(count: number) {
    if (this.muted) return;
    if (this.throttled('combo', 100)) return;
    const freq = Math.min(440 + count * 60, 1200);
    const ctx = this.getContext();
    const now = ctx.currentTime;
    this.playTone(freq, now, 0.08, 'triangle', 0.07);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audio = new AudioEngine();
