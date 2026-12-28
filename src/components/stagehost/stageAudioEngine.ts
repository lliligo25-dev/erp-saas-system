/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type StageSfxId =
  | 'applause'
  | 'cheer'
  | 'wedding_chime'
  | 'fanfare'
  | 'memorial_bell'
  | 'drum_roll'
  | 'jackpot'
  | 'gong'
  | 'countdown_beep'
  | 'countdown_done';

class StageAudioEngine {
  private ctx: AudioContext | null = null;
  private masterVolume = 0.85;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGain: GainNode | null = null;
  private micDelay: DelayNode | null = null;
  private micFeedback: GainNode | null = null;
  private micActive = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, gainPeak * this.masterVolume), startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    bandFreq: number,
    q: number,
    gainPeak: number
  ): void {
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(2, frameCount, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < frameCount; i++) {
        // Modulate amplitude slightly for natural clap texture
        const env = Math.sin((i / frameCount) * Math.PI);
        const ripple = 0.65 + 0.35 * Math.sin(i * 0.008 + ch * 1.4);
        data[i] = (Math.random() * 2 - 1) * env * ripple;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(bandFreq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak * this.masterVolume, startTime + Math.min(0.18, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.04);
  }

  public playSfx(id: StageSfxId): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;

    switch (id) {
      case 'applause': {
        this.playNoiseBurst(ctx, now, 2.2, 1300, 0.85, 0.36);
        this.playNoiseBurst(ctx, now + 0.12, 2.0, 2200, 1.1, 0.24);
        break;
      }
      case 'cheer': {
        this.playNoiseBurst(ctx, now, 2.4, 950, 1.3, 0.34);
        this.playTone(ctx, 523.25, now, 0.45, 'triangle', 0.14);
        this.playTone(ctx, 659.25, now + 0.08, 0.5, 'triangle', 0.14);
        this.playTone(ctx, 783.99, now + 0.16, 0.65, 'triangle', 0.16);
        this.playTone(ctx, 1046.5, now + 0.24, 0.9, 'sine', 0.18);
        break;
      }
      case 'wedding_chime': {
        const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
        notes.forEach((n, i) => {
          this.playTone(ctx, n, now + i * 0.22, 1.1, 'sine', 0.22);
          this.playTone(ctx, n * 2, now + i * 0.22, 0.6, 'triangle', 0.07);
        });
        break;
      }
      case 'fanfare': {
        const seq = [
          { f: 392.0, t: 0, d: 0.22 },
          { f: 523.25, t: 0.2, d: 0.22 },
          { f: 659.25, t: 0.4, d: 0.24 },
          { f: 783.99, t: 0.62, d: 0.85 },
        ];
        seq.forEach((s) => {
          this.playTone(ctx, s.f, now + s.t, s.d, 'sawtooth', 0.13);
          this.playTone(ctx, s.f * 0.5, now + s.t, s.d, 'triangle', 0.12);
        });
        break;
      }
      case 'memorial_bell': {
        // Solemn dignified temple chime / singing bowl with gentle decay
        this.playTone(ctx, 220.0, now, 3.6, 'sine', 0.26);
        this.playTone(ctx, 440.0, now, 2.8, 'sine', 0.1);
        this.playTone(ctx, 659.25, now, 2.0, 'sine', 0.04);
        break;
      }
      case 'drum_roll': {
        for (let i = 0; i < 20; i++) {
          const t = now + i * 0.075;
          const ramp = 0.12 + (i / 20) * 0.24;
          this.playNoiseBurst(ctx, t, 0.07, 420 + i * 18, 1.4, ramp);
        }
        break;
      }
      case 'jackpot': {
        const arp = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
        arp.forEach((f, idx) => {
          this.playTone(ctx, f, now + idx * 0.08, 0.85, 'triangle', 0.18);
          this.playTone(ctx, f * 0.5, now + idx * 0.08, 0.65, 'sine', 0.12);
        });
        this.playNoiseBurst(ctx, now + 0.32, 1.8, 1600, 0.9, 0.28);
        break;
      }
      case 'gong': {
        this.playTone(ctx, 130.81, now, 2.8, 'sawtooth', 0.15);
        this.playTone(ctx, 196.0, now, 2.4, 'triangle', 0.14);
        this.playTone(ctx, 277.18, now, 1.9, 'sine', 0.09);
        this.playNoiseBurst(ctx, now, 0.35, 700, 1.1, 0.28);
        break;
      }
      case 'countdown_beep': {
        this.playTone(ctx, 880, now, 0.14, 'sine', 0.22);
        break;
      }
      case 'countdown_done': {
        this.playTone(ctx, 1046.5, now, 0.55, 'triangle', 0.26);
        this.playTone(ctx, 1318.5, now + 0.08, 0.65, 'sine', 0.2);
        break;
      }
    }
  }

  public async toggleKtvMicEcho(enable: boolean, echoAmount = 0.28): Promise<{ ok: boolean; active: boolean; error?: string }> {
    if (!enable) {
      this.stopKtvMic();
      return { ok: true, active: false };
    }
    if (this.micActive) {
      if (this.micFeedback) {
        this.micFeedback.gain.value = Math.max(0, Math.min(0.45, echoAmount));
      }
      return { ok: true, active: true };
    }
    const ctx = this.ensureContext();
    if (!ctx || !navigator.mediaDevices?.getUserMedia) {
      return { ok: false, active: false, error: '目前瀏覽器不支援現場麥克風收音' };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false,
        },
        video: false,
      });
      const source = ctx.createMediaStreamSource(stream);
      const gain = ctx.createGain();
      gain.gain.value = 0.85;

      const delay = ctx.createDelay(0.6);
      delay.delayTime.value = 0.19;

      const feedback = ctx.createGain();
      feedback.gain.value = Math.max(0, Math.min(0.45, echoAmount));

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.38;

      source.connect(gain);
      gain.connect(ctx.destination);
      gain.connect(delay);
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(wetGain);
      wetGain.connect(ctx.destination);

      this.micStream = stream;
      this.micSource = source;
      this.micGain = gain;
      this.micDelay = delay;
      this.micFeedback = feedback;
      this.micActive = true;
      return { ok: true, active: true };
    } catch {
      return { ok: false, active: false, error: '未取得麥克風權限，請於瀏覽器允許存取麥克風' };
    }
  }

  public updateKtvMicEcho(echoAmount: number, micLevel = 0.85): void {
    if (this.micFeedback) {
      this.micFeedback.gain.value = Math.max(0, Math.min(0.45, echoAmount));
    }
    if (this.micGain) {
      this.micGain.gain.value = Math.max(0, Math.min(1.3, micLevel));
    }
  }

  public stopKtvMic(): void {
    try {
      this.micSource?.disconnect();
      this.micGain?.disconnect();
      this.micDelay?.disconnect();
      this.micFeedback?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
    }
    this.micStream = null;
    this.micSource = null;
    this.micGain = null;
    this.micDelay = null;
    this.micFeedback = null;
    this.micActive = false;
  }
}

export const stageAudioEngine = new StageAudioEngine();
