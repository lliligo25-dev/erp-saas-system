/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type MobileVideoLayoutMode = 'pip' | 'split' | 'focus_remote';
export type SplitRatioPreset = '50_50' | '70_30' | '30_70';
export type PipSizePreset = 'sm' | 'md' | 'lg';
export type ChatFontSizePreset = 'sm' | 'md' | 'lg';
export type ChatOpacityPreset = 'light' | 'medium' | 'solid';

export interface BeautyLightSettings {
  beautySoftness: number; // 0..100
  fillBrightness: number; // -20..45 (%)
  fillWarmth: number; // 0..100
  screenRingLight: boolean; // Soft luminous border around phone viewport for dark-room selfies
}

export const DEFAULT_BEAUTY_LIGHT: BeautyLightSettings = {
  beautySoftness: 0,
  fillBrightness: 0,
  fillWarmth: 0,
  screenRingLight: false,
};

export function buildBeautyVideoFilter(settings: BeautyLightSettings): string | undefined {
  const { beautySoftness, fillBrightness, fillWarmth } = settings;
  if (beautySoftness === 0 && fillBrightness === 0 && fillWarmth === 0) {
    return undefined;
  }
  const brightness = Number((1 + fillBrightness / 100 + beautySoftness * 0.0012).toFixed(3));
  const contrast = Number((1 - beautySoftness * 0.001 + fillBrightness * 0.0008).toFixed(3));
  const saturate = Number((1 + beautySoftness * 0.0015 + fillWarmth * 0.0012).toFixed(3));
  const sepia = Number((fillWarmth * 0.0016).toFixed(3));
  const parts = [
    `brightness(${Math.max(0.75, Math.min(1.55, brightness))})`,
    `contrast(${Math.max(0.86, Math.min(1.18, contrast))})`,
    `saturate(${Math.max(0.85, Math.min(1.3, saturate))})`,
  ];
  if (sepia > 0.005) {
    parts.push(`sepia(${Math.min(0.22, sepia)})`);
  }
  return parts.join(' ');
}

export interface SignalQualityInfo {
  bars: 0 | 1 | 2 | 3 | 4;
  label: string;
  colorClass: string;
}

export function getSignalQuality(
  rttMs: number | null,
  wsStatus: 'connected' | 'reconnecting' | 'offline'
): SignalQualityInfo {
  if (wsStatus !== 'connected') {
    return { bars: 0, label: '重連中', colorClass: 'text-rose-400' };
  }
  if (rttMs === null) {
    return { bars: 4, label: '已連線', colorClass: 'text-emerald-400' };
  }
  if (rttMs <= 80) {
    return { bars: 4, label: '極佳', colorClass: 'text-emerald-400' };
  }
  if (rttMs <= 160) {
    return { bars: 3, label: '良好', colorClass: 'text-emerald-300' };
  }
  if (rttMs <= 320) {
    return { bars: 2, label: '普通', colorClass: 'text-amber-400' };
  }
  return { bars: 1, label: '偏慢', colorClass: 'text-rose-400' };
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Synthesizes a clean, pleasant acoustic chime via Web Audio API without any external audio assets.
 */
export function playLiveChime(kind: 'join' | 'request' | 'reconnect'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes: Array<{ freq: number; delay: number; duration: number; gain: number }> =
    kind === 'request'
      ? [
          { freq: 587.33, delay: 0, duration: 0.14, gain: 0.11 },
          { freq: 880, delay: 0.12, duration: 0.22, gain: 0.13 },
        ]
      : kind === 'reconnect'
      ? [
          { freq: 440, delay: 0, duration: 0.11, gain: 0.08 },
          { freq: 554.37, delay: 0.09, duration: 0.16, gain: 0.09 },
        ]
      : [
          { freq: 523.25, delay: 0, duration: 0.12, gain: 0.09 },
          { freq: 659.25, delay: 0.1, duration: 0.18, gain: 0.1 },
        ];

  const now = ctx.currentTime;
  for (const n of notes) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      gain.gain.setValueAtTime(0.0001, now + n.delay);
      gain.gain.exponentialRampToValueAtTime(n.gain, now + n.delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.duration + 0.02);
    } catch {
      // ignore autoplay restrictions
    }
  }
}

export function getPipDimensions(size: PipSizePreset): { width: number; height: number } {
  if (size === 'sm') return { width: 88, height: 118 };
  if (size === 'lg') return { width: 136, height: 182 };
  return { width: 108, height: 144 };
}

export function getSplitGridRowsStyle(ratio: SplitRatioPreset): string {
  if (ratio === '70_30') return '7fr 3fr';
  if (ratio === '30_70') return '3fr 7fr';
  return '1fr 1fr';
}
