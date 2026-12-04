import type { Cube200ColorId } from '../types';

const COLOR_AUDIO_PROFILE: Record<Cube200ColorId, { freq: number; wave: OscillatorType }> = {
  gold: { freq: 523.25, wave: 'triangle' },
  cyan: { freq: 587.33, wave: 'sine' },
  crimson: { freq: 440.0, wave: 'sawtooth' },
  emerald: { freq: 659.25, wave: 'triangle' },
  violet: { freq: 698.46, wave: 'sine' },
  amber: { freq: 493.88, wave: 'triangle' },
  cobalt: { freq: 783.99, wave: 'sine' },
  rose: { freq: 880.0, wave: 'triangle' },
};

class Cube200AudioEngine {
  private ctx: AudioContext | null = null;
  private isMuted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.isMuted = localStorage.getItem('king_cube200_muted') === '1';
      } catch {}
    }
  }

  private getContext(): AudioContext | null {
    if (this.isMuted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('king_cube200_muted', this.isMuted ? '1' : '0');
      } catch {}
    }
    return this.isMuted;
  }

  public playSelect(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {}
  }

  public playShot(color?: Cube200ColorId): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const profile = color ? COLOR_AUDIO_PROFILE[color] : null;
      const startFreq = profile ? profile.freq * 1.35 : 720;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(180, startFreq * 0.42), now + 0.07);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch {}
  }

  public playCubeBreak(color?: Cube200ColorId, destroyed = true): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const profile = color ? COLOR_AUDIO_PROFILE[color] : { freq: 523.25, wave: 'triangle' as OscillatorType };
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = profile.wave;
      osc.frequency.setValueAtTime(profile.freq, now);
      osc.frequency.exponentialRampToValueAtTime(
        destroyed ? profile.freq * 1.55 : profile.freq * 1.25,
        now + 0.085
      );
      gain.gain.setValueAtTime(profile.wave === 'sawtooth' ? 0.055 : 0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.115);

      if (destroyed) {
        const chime = ctx.createOscillator();
        const chimeGain = ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(profile.freq * 2, now + 0.015);
        chimeGain.gain.setValueAtTime(0.04, now + 0.015);
        chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        chime.connect(chimeGain);
        chimeGain.connect(ctx.destination);
        chime.start(now + 0.015);
        chime.stop(now + 0.115);
      }
    } catch {}
  }

  public playPop(color?: Cube200ColorId): void {
    this.playCubeBreak(color, true);
  }

  public playVictory(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = ctx.currentTime + idx * 0.08;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.11, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.27);
      });
    } catch {}
  }
}

export const cube200Audio = new Cube200AudioEngine();
