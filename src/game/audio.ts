import type { SimEvent } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const jitter = 0.94 + Math.random() * 0.12;

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart * jitter), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd * jitter), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, volume: number, delay = 0): void {
    if (this.muted || !this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  public handleEvents(events: SimEvent[]): void {
    if (this.muted || !this.ctx) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'footstep':
          this.playNoise(0.045, 780, 0.045);
          this.playTone(105, 52, 0.04, 'sine', 0.04);
          break;
        case 'jump':
          this.playTone(210, 560, 0.14, 'triangle', 0.12);
          this.playNoise(0.09, 1200, 0.07);
          break;
        case 'land':
          this.playTone(135, 55, 0.09, 'sine', 0.11);
          this.playNoise(0.06, 420, 0.06);
          break;
        case 'orb_pickup':
          this.playTone(620, 1080, 0.12, 'sine', 0.11);
          break;
        case 'lightning_cast':
          this.playTone(980, 220, 0.14, 'sawtooth', 0.1);
          this.playNoise(0.11, 2400, 0.09);
          break;
        case 'enemy_hit':
          this.playTone(320, 110, 0.11, 'square', 0.12);
          this.playNoise(0.08, 1500, 0.08);
          break;
        case 'enemy_ko':
          this.playTone(280, 62, 0.24, 'sawtooth', 0.18);
          this.playTone(540, 180, 0.18, 'triangle', 0.12, 0.03);
          this.playNoise(0.18, 900, 0.14);
          break;
        case 'phase_start':
          this.playTone(240, 760, 0.22, 'sine', 0.13);
          this.playNoise(0.16, 1800, 0.06);
          break;
        case 'rift_shift':
          this.playTone(ev.heavy ? 220 : 320, ev.heavy ? 880 : 960, ev.heavy ? 0.34 : 0.2, 'triangle', 0.15);
          this.playTone(440, 1320, 0.22, 'sine', 0.11, 0.05);
          this.playNoise(0.18, 2200, 0.09);
          break;
        case 'player_hurt':
          this.playTone(180, 55, 0.28, 'sawtooth', 0.2);
          this.playNoise(0.15, 500, 0.14);
          break;
        case 'victory':
          this.playTone(440, 440, 0.14, 'triangle', 0.15, 0);
          this.playTone(554, 554, 0.14, 'triangle', 0.15, 0.12);
          this.playTone(659, 880, 0.35, 'triangle', 0.18, 0.24);
          break;
        case 'defeat':
          this.playTone(300, 180, 0.22, 'sawtooth', 0.16, 0);
          this.playTone(180, 85, 0.38, 'sawtooth', 0.18, 0.2);
          break;
      }
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
