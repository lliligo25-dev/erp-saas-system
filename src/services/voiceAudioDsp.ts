/**
 * Real-time Web Audio Voice Noise-Reduction & Anti-Echo DSP Pipeline.
 *
 * Eliminates the 3 biggest real-world causes of desktop/live-room mic noise & echo ("回叩"):
 * 1. Aggressive browser AGC pumping room hiss & speaker bleed during silence.
 * 2. Low-frequency fan/AC/60Hz hum (< 100Hz) and high-frequency static hiss (> 6.5kHz).
 * 3. Open-mic acoustic feedback loops when speaking over desktop speakers (solved via a
 *    smooth real-time RMS noise gate + broadcast limiter that closes the mic within ~200ms
 *    when the user stops speaking).
 */

export type VoiceDspMode = 'standard' | 'anti_echo' | 'natural';

export type VoiceGateSensitivity = 'sensitive' | 'balanced' | 'strict';

export interface VoiceDspConfig {
  mode: VoiceDspMode;
  sensitivity: VoiceGateSensitivity;
  speakerVolume: number; // 0.0 .. 1.0 (default 0.72; anti_echo defaults to 0.52)
  deviceId?: string;
}

export const DEFAULT_VOICE_DSP_CONFIG: VoiceDspConfig = {
  mode: 'standard',
  sensitivity: 'balanced',
  speakerVolume: 0.72,
};

export interface VoiceDspTelemetry {
  rmsDb: number; // -80 .. 0
  levelPct: number; // 0 .. 100
  gateOpen: boolean;
}

export function buildCleanAudioConstraints(
  mode: VoiceDspMode,
  deviceId?: string
): MediaTrackConstraints {
  const base: MediaTrackConstraints = {
    echoCancellation: { ideal: true },
    noiseSuppression: { ideal: mode !== 'natural' },
    // Disable aggressive AGC in anti_echo mode so silent gaps NEVER ramp up +24dB
    // and suck in laptop fans or speaker echo ("回叩").
    autoGainControl: { ideal: mode === 'standard' },
    channelCount: { ideal: 1 },
    sampleRate: { ideal: 48000 },
  };
  if (deviceId) {
    base.deviceId = { exact: deviceId };
  }
  return base;
}

function getGateParams(mode: VoiceDspMode, sensitivity: VoiceGateSensitivity) {
  if (mode === 'natural') {
    return {
      enabled: false,
      openThresholdDb: -80,
      closeThresholdDb: -85,
      closedGain: 1,
      inputGain: 1,
      highpassHz: 70,
      lowpassHz: 14000,
      presenceGainDb: 0,
      holdMs: 260,
    };
  }
  const sensOffset =
    sensitivity === 'sensitive' ? -6 : sensitivity === 'strict' ? 6 : 0;

  if (mode === 'anti_echo') {
    return {
      enabled: true,
      openThresholdDb: -34 + sensOffset,
      closeThresholdDb: -39 + sensOffset,
      closedGain: 0.015, // ~ -36 dB suppression when silent -> stops speaker echo loops!
      inputGain: 0.88,
      highpassHz: 130,
      lowpassHz: 6200,
      presenceGainDb: 2.8,
      holdMs: 185,
    };
  }

  // 'standard'
  return {
    enabled: true,
    openThresholdDb: -44 + sensOffset,
    closeThresholdDb: -49 + sensOffset,
    closedGain: 0.1, // ~ -20 dB smooth background attenuation
    inputGain: 1.0,
    highpassHz: 95,
    lowpassHz: 7600,
    presenceGainDb: 2.0,
    holdMs: 240,
  };
}

export class VoiceCleanDspSession {
  private ctx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private inputGainNode: GainNode | null = null;
  private highpassNode: BiquadFilterNode | null = null;
  private presenceNode: BiquadFilterNode | null = null;
  private lowpassNode: BiquadFilterNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private gateGainNode: GainNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private destNode: MediaStreamAudioDestinationNode | null = null;
  private timerId: number | null = null;
  private rawTrack: MediaStreamTrack;
  private processedTrack: MediaStreamTrack;
  private config: VoiceDspConfig;
  private gateOpen = true;
  private lastAboveMs = 0;
  private lastRmsDb = -70;
  private disposed = false;

  constructor(rawAudioTrack: MediaStreamTrack, initialConfig: VoiceDspConfig) {
    this.rawTrack = rawAudioTrack;
    this.config = { ...initialConfig };
    this.processedTrack = rawAudioTrack;

    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.ctx = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const rawStream = new MediaStream([rawAudioTrack]);
      const source = ctx.createMediaStreamSource(rawStream);
      const inputGain = ctx.createGain();
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.Q.value = 0.707;

      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2800;
      presence.Q.value = 1.1;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.Q.value = 0.707;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.35;

      const gateGain = ctx.createGain();
      gateGain.gain.value = 1;

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 12;
      limiter.ratio.value = 10;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.14;

      const dest = ctx.createMediaStreamDestination();

      source.connect(inputGain);
      inputGain.connect(highpass);
      highpass.connect(presence);
      presence.connect(lowpass);
      lowpass.connect(analyser);
      lowpass.connect(gateGain);
      gateGain.connect(limiter);
      limiter.connect(dest);

      this.sourceNode = source;
      this.inputGainNode = inputGain;
      this.highpassNode = highpass;
      this.presenceNode = presence;
      this.lowpassNode = lowpass;
      this.analyserNode = analyser;
      this.gateGainNode = gateGain;
      this.limiterNode = limiter;
      this.destNode = dest;

      const outTrack = dest.stream.getAudioTracks()[0];
      if (outTrack) {
        outTrack.enabled = rawAudioTrack.enabled;
        this.processedTrack = outTrack;
      }

      this.applyNodeParameters();
      this.startGateLoop();
    } catch {
      // Fallback safely to the raw hardware track if AudioContext creation fails
      this.processedTrack = rawAudioTrack;
    }
  }

  get outputTrack(): MediaStreamTrack {
    return this.processedTrack;
  }

  get sourceTrack(): MediaStreamTrack {
    return this.rawTrack;
  }

  setEnabled(enabled: boolean): void {
    this.rawTrack.enabled = enabled;
    if (this.processedTrack !== this.rawTrack) {
      this.processedTrack.enabled = enabled;
    }
  }

  updateConfig(next: VoiceDspConfig): void {
    this.config = { ...next };
    this.applyNodeParameters();
    // Also update live hardware constraints where supported (e.g. toggling autoGainControl)
    if (typeof this.rawTrack.applyConstraints === 'function') {
      void this.rawTrack
        .applyConstraints({
          echoCancellation: true,
          noiseSuppression: next.mode !== 'natural',
          autoGainControl: next.mode === 'standard',
        })
        .catch(() => {});
    }
  }

  getTelemetry(): VoiceDspTelemetry {
    const clampedDb = Math.max(-75, Math.min(0, this.lastRmsDb));
    const levelPct = Math.round(((clampedDb + 75) / 75) * 100);
    return {
      rmsDb: Math.round(clampedDb),
      levelPct: Math.max(0, Math.min(100, levelPct)),
      gateOpen: this.gateOpen,
    };
  }

  private applyNodeParameters(): void {
    if (!this.ctx) return;
    const p = getGateParams(this.config.mode, this.config.sensitivity);
    const now = this.ctx.currentTime;
    if (this.inputGainNode) {
      this.inputGainNode.gain.setTargetAtTime(p.inputGain, now, 0.02);
    }
    if (this.highpassNode) {
      this.highpassNode.frequency.setTargetAtTime(p.highpassHz, now, 0.02);
    }
    if (this.lowpassNode) {
      this.lowpassNode.frequency.setTargetAtTime(p.lowpassHz, now, 0.02);
    }
    if (this.presenceNode) {
      this.presenceNode.gain.setTargetAtTime(p.presenceGainDb, now, 0.02);
    }
    if (!p.enabled && this.gateGainNode) {
      this.gateOpen = true;
      this.gateGainNode.gain.setTargetAtTime(1, now, 0.02);
    }
  }

  private startGateLoop(): void {
    if (!this.analyserNode || !this.gateGainNode || !this.ctx) return;
    const buffer = new Float32Array(this.analyserNode.fftSize);
    this.timerId = window.setInterval(() => {
      if (this.disposed || !this.analyserNode || !this.gateGainNode || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }

      this.analyserNode.getFloatTimeDomainData(buffer);
      let sumSq = 0;
      for (let i = 0; i < buffer.length; i += 1) {
        const v = buffer[i];
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / buffer.length);
      const db = rms > 0.00001 ? 20 * Math.log10(rms) : -80;
      this.lastRmsDb = db;

      const p = getGateParams(this.config.mode, this.config.sensitivity);
      const nowMs = performance.now();
      const nowCtx = this.ctx.currentTime;

      if (!p.enabled) {
        this.gateOpen = true;
        this.gateGainNode.gain.setTargetAtTime(1, nowCtx, 0.02);
        return;
      }

      if (db >= p.openThresholdDb) {
        this.lastAboveMs = nowMs;
        if (!this.gateOpen) {
          this.gateOpen = true;
          this.gateGainNode.gain.setTargetAtTime(1, nowCtx, 0.012);
        }
      } else if (this.gateOpen && db < p.closeThresholdDb && nowMs - this.lastAboveMs >= p.holdMs) {
        this.gateOpen = false;
        this.gateGainNode.gain.setTargetAtTime(p.closedGain, nowCtx, 0.06);
      }
    }, 30);
  }

  dispose(stopRawTrack = true): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    try {
      this.sourceNode?.disconnect();
      this.inputGainNode?.disconnect();
      this.highpassNode?.disconnect();
      this.presenceNode?.disconnect();
      this.lowpassNode?.disconnect();
      this.analyserNode?.disconnect();
      this.gateGainNode?.disconnect();
      this.limiterNode?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    if (this.processedTrack && this.processedTrack !== this.rawTrack) {
      try {
        this.processedTrack.stop();
      } catch {
        // ignore
      }
    }
    if (stopRawTrack) {
      try {
        this.rawTrack.stop();
      } catch {
        // ignore
      }
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
