import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Clapperboard,
  Focus,
  Gauge,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
  Zap,
} from 'lucide-react';

export type VideoTunerSceneId =
  | 'cinema_master'
  | 'ultra_responsive'
  | 'indoor_anti_blur'
  | 'crisp_portrait'
  | 'detail_text'
  | 'custom';

export type CinemaGradeMode = 'off' | 'master_4k' | 'hollywood_film' | 'imax_scope';

export interface VideoTunerState {
  sceneId: VideoTunerSceneId;
  width: number;
  height: number;
  frameRate: number;
  maxBitrate: number;
  degradationPreference: RTCDegradationPreference;
  contentHint: 'motion' | 'detail';
  playoutDelaySec: number;
  jitterBufferMs: number;
  clarityLevel: 0 | 1 | 2; // 0: off, 1: mild crisp, 2: strong crisp
  gpuSharpen: 0 | 1 | 2; // 0: off, 1: natural GPU unsharp-mask, 2: cinema master GPU sharpen
  cinemaGrade: CinemaGradeMode;
  brightnessBoost: number; // 0.92 | 1 | 1.1 | 1.2
  contrastBoost: number; // 1 | 1.08 | 1.16
  saturationBoost: number; // 1 | 1.08
}

export const DEFAULT_VIDEO_TUNER_STATE: VideoTunerState = {
  sceneId: 'indoor_anti_blur',
  width: 1280,
  height: 720,
  frameRate: 30,
  maxBitrate: 3_000_000,
  degradationPreference: 'balanced',
  contentHint: 'motion',
  playoutDelaySec: 0.03,
  jitterBufferMs: 30,
  clarityLevel: 0,
  gpuSharpen: 0,
  cinemaGrade: 'off',
  brightnessBoost: 1,
  contrastBoost: 1,
  saturationBoost: 1,
};

export const CINEMA_MASTER_PRESET_STATE: VideoTunerState = {
  sceneId: 'cinema_master',
  width: 2560,
  height: 1440,
  frameRate: 30,
  maxBitrate: 7_500_000,
  degradationPreference: 'maintain-resolution',
  contentHint: 'motion',
  playoutDelaySec: 0.04,
  jitterBufferMs: 40,
  clarityLevel: 2,
  gpuSharpen: 2,
  cinemaGrade: 'master_4k',
  brightnessBoost: 1.02,
  contrastBoost: 1.1,
  saturationBoost: 1.06,
};

export interface VideoTunerScenePreset {
  id: Exclude<VideoTunerSceneId, 'custom'>;
  label: string;
  tag: string;
  desc: string;
  patch: Omit<VideoTunerState, 'sceneId'>;
  hwSharpnessRatio?: number;
  hwExposureRatio?: number;
}

export const VIDEO_TUNER_SCENES: VideoTunerScenePreset[] = [
  {
    id: 'cinema_master',
    label: '電影母帶 2K/4K',
    tag: '劇院級畫質',
    desc: '自動爭取鏡頭最高 2K/4K 與 7.5M 超高碼率＋GPU 電影級光學銳化',
    patch: {
      width: 2560,
      height: 1440,
      frameRate: 30,
      maxBitrate: 7_500_000,
      degradationPreference: 'maintain-resolution',
      contentHint: 'motion',
      playoutDelaySec: 0.04,
      jitterBufferMs: 40,
      clarityLevel: 2,
      gpuSharpen: 2,
      cinemaGrade: 'master_4k',
      brightnessBoost: 1.02,
      contrastBoost: 1.1,
      saturationBoost: 1.06,
    },
    hwSharpnessRatio: 0.88,
  },
  {
    id: 'ultra_responsive',
    label: '極速跟手',
    tag: '最低延遲',
    desc: '鎖定高幀率與極短緩衝，手勢與說話動作最即時不拖影',
    patch: {
      width: 1280,
      height: 720,
      frameRate: 60,
      maxBitrate: 3_500_000,
      degradationPreference: 'maintain-framerate',
      contentHint: 'motion',
      playoutDelaySec: 0.02,
      jitterBufferMs: 20,
      clarityLevel: 1,
      gpuSharpen: 1,
      cinemaGrade: 'off',
      brightnessBoost: 1,
      contrastBoost: 1.06,
      saturationBoost: 1,
    },
    hwSharpnessRatio: 0.65,
  },
  {
    id: 'indoor_anti_blur',
    label: '室內防糊',
    tag: '推薦桌機',
    desc: '720p 30fps 保持高速快門，微提亮度對比＋自然銳化，救室內暗光',
    patch: {
      width: 1280,
      height: 720,
      frameRate: 30,
      maxBitrate: 3_200_000,
      degradationPreference: 'balanced',
      contentHint: 'motion',
      playoutDelaySec: 0.03,
      jitterBufferMs: 30,
      clarityLevel: 1,
      gpuSharpen: 1,
      cinemaGrade: 'off',
      brightnessBoost: 1.1,
      contrastBoost: 1.08,
      saturationBoost: 1.05,
    },
    hwSharpnessRatio: 0.72,
    hwExposureRatio: 0.62,
  },
  {
    id: 'crisp_portrait',
    label: '清晰銳利',
    tag: '補光高畫質',
    desc: '1080p 30fps 高碼率＋GPU 銳化，適合光線充足或外接高階鏡頭',
    patch: {
      width: 1920,
      height: 1080,
      frameRate: 30,
      maxBitrate: 4_800_000,
      degradationPreference: 'balanced',
      contentHint: 'motion',
      playoutDelaySec: 0.04,
      jitterBufferMs: 40,
      clarityLevel: 2,
      gpuSharpen: 2,
      cinemaGrade: 'master_4k',
      brightnessBoost: 1.04,
      contrastBoost: 1.1,
      saturationBoost: 1.05,
    },
    hwSharpnessRatio: 0.85,
  },
  {
    id: 'detail_text',
    label: '商品／文字',
    tag: '極致細節',
    desc: '鎖定 1080p 解析度與 5.5M 碼率，特寫商品紋理或簡報小字不糊',
    patch: {
      width: 1920,
      height: 1080,
      frameRate: 24,
      maxBitrate: 5_500_000,
      degradationPreference: 'maintain-resolution',
      contentHint: 'detail',
      playoutDelaySec: 0.06,
      jitterBufferMs: 55,
      clarityLevel: 2,
      gpuSharpen: 2,
      cinemaGrade: 'off',
      brightnessBoost: 1,
      contrastBoost: 1.14,
      saturationBoost: 1.04,
    },
    hwSharpnessRatio: 0.9,
  },
];

/**
 * Hidden zero-layout SVG filter definitions providing real GPU hardware-accelerated
 * 3x3 Unsharp-Mask convolution sharpening (runs in the browser compositor at 60fps
 * with zero JS/CPU overhead or frame delay).
 */
export const CinemaGpuFilterDefs: React.FC = () => (
  <svg
    aria-hidden="true"
    width="0"
    height="0"
    style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}
  >
    <defs>
      {/* Natural optical micro-contrast unsharp mask */}
      <filter id="cinema-gpu-sharpen-mild" colorInterpolationFilters="sRGB">
        <feConvolveMatrix
          order="3"
          kernelMatrix="0 -0.22 0 -0.22 1.88 -0.22 0 -0.22 0"
          preserveAlpha="true"
        />
      </filter>
      {/* Cinema 4K master lens edge crispening */}
      <filter id="cinema-gpu-sharpen-master" colorInterpolationFilters="sRGB">
        <feConvolveMatrix
          order="3"
          kernelMatrix="0 -0.38 0 -0.38 2.52 -0.38 0 -0.38 0"
          preserveAlpha="true"
        />
      </filter>
    </defs>
  </svg>
);

/**
 * Pure GPU visual overlay for the focused cinema stage: subtle optical lens vignette
 * and optional 2.39:1 Anamorphic Widescreen black cinema bars.
 */
export const CinemaStageVisualOverlay: React.FC<{
  active: boolean;
  grade: CinemaGradeMode;
}> = ({ active, grade }) => {
  if (!active && grade === 'off') return null;
  const isAnamorphic = grade === 'imax_scope';
  const isFilmWarm = grade === 'hollywood_film';
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[12] overflow-hidden rounded-xl"
    >
      {/* Subtle cinema prime-lens edge vignette focusing eye on center subject */}
      <div
        className="absolute inset-0"
        style={{
          background: isFilmWarm
            ? 'radial-gradient(ellipse at center, rgba(255,214,165,0.03) 48%, rgba(8,16,28,0.42) 100%)'
            : 'radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.34) 100%)',
        }}
      />
      {/* Optional 2.39:1 IMAX / Anamorphic cinema letterbox bars */}
      {isAnamorphic && (
        <>
          <div className="absolute top-0 inset-x-0 h-[8.5%] bg-black/95 border-b border-white/5" />
          <div className="absolute bottom-0 inset-x-0 h-[8.5%] bg-black/95 border-t border-white/5" />
        </>
      )}
    </div>
  );
};

export function buildTunerVideoFilter(state: VideoTunerState): string | undefined {
  const parts: string[] = [];

  // 1. Hardware GPU Unsharp-Mask convolution sharpening (real edge clarity, zero latency)
  if (state.gpuSharpen === 2) {
    parts.push('url(#cinema-gpu-sharpen-master)');
  } else if (state.gpuSharpen === 1) {
    parts.push('url(#cinema-gpu-sharpen-mild)');
  }

  // 2. Cinema color grade + optical contrast/brightness tuning
  let gradeContrast = 1;
  let gradeSat = 1;
  let gradeBright = 1;
  if (state.cinemaGrade === 'master_4k') {
    gradeContrast = 1.05;
    gradeSat = 1.04;
  } else if (state.cinemaGrade === 'hollywood_film') {
    gradeContrast = 1.09;
    gradeSat = 1.08;
    gradeBright = 0.99;
  } else if (state.cinemaGrade === 'imax_scope') {
    gradeContrast = 1.1;
    gradeSat = 1.05;
  }

  const clarityContrast =
    state.clarityLevel === 2 ? 1.06 : state.clarityLevel === 1 ? 1.03 : 1;
  const claritySat =
    state.clarityLevel === 2 ? 1.04 : state.clarityLevel === 1 ? 1.02 : 1;

  const finalBrightness = Number((state.brightnessBoost * gradeBright).toFixed(2));
  const finalContrast = Number((state.contrastBoost * clarityContrast * gradeContrast).toFixed(2));
  const finalSat = Number((state.saturationBoost * claritySat * gradeSat).toFixed(2));

  if (finalBrightness !== 1) parts.push(`brightness(${finalBrightness})`);
  if (finalContrast !== 1) parts.push(`contrast(${finalContrast})`);
  if (finalSat !== 1) parts.push(`saturate(${finalSat})`);
  if (state.cinemaGrade === 'hollywood_film') {
    parts.push('sepia(0.08)');
  }
  return parts.length > 0 ? parts.join(' ') : undefined;
}

/**
 * Filter suitable for remote speakers / hosts on the focused cinema stage:
 * applies only the GPU sharpen + cinema film look without double-applying local indoor brightness.
 */
export function buildCinemaStageRemoteFilter(
  cinemaStageActive: boolean,
  state: VideoTunerState
): string | undefined {
  if (!cinemaStageActive && state.cinemaGrade === 'off' && state.gpuSharpen === 0) {
    return undefined;
  }
  const parts: string[] = [];
  if (state.gpuSharpen === 2 || (cinemaStageActive && state.gpuSharpen === 0)) {
    parts.push('url(#cinema-gpu-sharpen-master)');
  } else if (state.gpuSharpen === 1) {
    parts.push('url(#cinema-gpu-sharpen-mild)');
  }
  if (state.cinemaGrade === 'hollywood_film') {
    parts.push('contrast(1.1)', 'saturate(1.08)', 'sepia(0.08)');
  } else if (state.cinemaGrade === 'imax_scope') {
    parts.push('contrast(1.11)', 'saturate(1.06)');
  } else if (state.cinemaGrade === 'master_4k' || cinemaStageActive) {
    parts.push('contrast(1.07)', 'saturate(1.04)');
  }
  return parts.length > 0 ? parts.join(' ') : undefined;
}

export function combineCssFilters(...filters: Array<string | undefined | null>): string | undefined {
  const valid = filters.map((f) => (f || '').trim()).filter(Boolean);
  return valid.length > 0 ? valid.join(' ') : undefined;
}

interface CapabilityRange {
  min: number;
  max: number;
  step?: number;
}

interface DetectedHardwareCaps {
  sharpness?: CapabilityRange;
  exposureCompensation?: CapabilityRange;
  brightness?: CapabilityRange;
  zoom?: CapabilityRange;
  focusModes?: string[];
  maxWidth?: number;
  maxHeight?: number;
  maxFrameRate?: number;
}

interface DetectedHardwareValues {
  actualWidth: number;
  actualHeight: number;
  actualFrameRate: number;
  deviceId: string;
  deviceLabel: string;
  sharpness?: number;
  exposureCompensation?: number;
  brightness?: number;
  zoom?: number;
  focusMode?: string;
}

export interface DesktopVideoTunerPanelProps {
  open: boolean;
  onClose: () => void;
  tunerState: VideoTunerState;
  localStream: MediaStream | null;
  accentTheme?: 'gold' | 'indigo';
  cinemaStageActive?: boolean;
  onToggleCinemaStage?: (enable: boolean) => Promise<void> | void;
  onApplyTuning: (next: VideoTunerState, notice?: string) => Promise<void> | void;
  onSwitchCameraDevice?: (deviceId: string, state: VideoTunerState) => Promise<void>;
  onResetCameraStream?: (state: VideoTunerState) => Promise<void>;
}

const RES_OPTIONS = [
  { id: '720p30', label: '720p 30fps', sub: '室內防糊', width: 1280, height: 720, frameRate: 30 },
  { id: '720p60', label: '720p 60fps', sub: '極速零拖影', width: 1280, height: 720, frameRate: 60 },
  { id: '1080p30', label: '1080p 30fps', sub: 'Full HD 銳利', width: 1920, height: 1080, frameRate: 30 },
  { id: '2k30', label: '2K / 4K 電影', sub: '鏡頭最高畫質', width: 3840, height: 2160, frameRate: 30 },
] as const;

const BITRATE_OPTIONS = [
  { label: '標準 2.8M', value: 2_800_000 },
  { label: '高清 4.5M', value: 4_500_000 },
  { label: '電影 7.5M', value: 7_500_000 },
] as const;

const CINEMA_GRADE_OPTIONS: Array<{ id: CinemaGradeMode; label: string }> = [
  { id: 'off', label: '原色' },
  { id: 'master_4k', label: '4K 母帶' },
  { id: 'hollywood_film', label: '好萊塢膠片' },
  { id: 'imax_scope', label: '2.39:1 寬銀幕' },
];

export const DesktopVideoTunerPanel: React.FC<DesktopVideoTunerPanelProps> = ({
  open,
  onClose,
  tunerState,
  localStream,
  accentTheme = 'gold',
  cinemaStageActive = false,
  onToggleCinemaStage,
  onApplyTuning,
  onSwitchCameraDevice,
  onResetCameraStream,
}) => {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [caps, setCaps] = useState<DetectedHardwareCaps>({});
  const [vals, setVals] = useState<DetectedHardwareValues>({
    actualWidth: 0,
    actualHeight: 0,
    actualFrameRate: 0,
    deviceId: '',
    deviceLabel: '',
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isGold = accentTheme === 'gold';
  const activeBtnCls = isGold
    ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E] font-extrabold'
    : 'bg-indigo-500 border-indigo-400 text-white font-bold';
  const idleBtnCls =
    'bg-[#0B0C0E] border-[#2A3140] text-slate-200 hover:border-slate-500 hover:text-white';
  const accentTextCls = isGold ? 'text-[#E5A93B]' : 'text-indigo-400';

  const readTrackDiagnostics = useCallback(() => {
    const track = localStream?.getVideoTracks()?.[0];
    if (!track) {
      setCaps({});
      setVals({
        actualWidth: 0,
        actualHeight: 0,
        actualFrameRate: 0,
        deviceId: '',
        deviceLabel: '尚未開啟攝影機',
      });
      return;
    }

    const settings = (typeof track.getSettings === 'function' ? track.getSettings() : {}) as Record<
      string,
      unknown
    >;
    setVals({
      actualWidth: typeof settings.width === 'number' ? settings.width : 0,
      actualHeight: typeof settings.height === 'number' ? settings.height : 0,
      actualFrameRate:
        typeof settings.frameRate === 'number' ? Math.round(settings.frameRate) : 0,
      deviceId: typeof settings.deviceId === 'string' ? settings.deviceId : '',
      deviceLabel: track.label || '系統預設攝影機',
      sharpness: typeof settings.sharpness === 'number' ? settings.sharpness : undefined,
      exposureCompensation:
        typeof settings.exposureCompensation === 'number'
          ? settings.exposureCompensation
          : undefined,
      brightness: typeof settings.brightness === 'number' ? settings.brightness : undefined,
      zoom: typeof settings.zoom === 'number' ? settings.zoom : undefined,
      focusMode: typeof settings.focusMode === 'string' ? settings.focusMode : undefined,
    });

    if (typeof track.getCapabilities === 'function') {
      try {
        const raw = track.getCapabilities() as Record<string, unknown>;
        const nextCaps: DetectedHardwareCaps = {};
        const pickRange = (key: string): CapabilityRange | undefined => {
          const entry = raw[key] as Record<string, unknown> | undefined;
          if (entry && typeof entry.min === 'number' && typeof entry.max === 'number' && entry.max > entry.min) {
            return {
              min: entry.min,
              max: entry.max,
              step: typeof entry.step === 'number' && entry.step > 0 ? entry.step : undefined,
            };
          }
          return undefined;
        };
        nextCaps.sharpness = pickRange('sharpness');
        nextCaps.exposureCompensation = pickRange('exposureCompensation');
        nextCaps.brightness = pickRange('brightness');
        nextCaps.zoom = pickRange('zoom');
        if (Array.isArray(raw.focusMode)) {
          nextCaps.focusModes = raw.focusMode.filter((m): m is string => typeof m === 'string');
        }
        const wCap = pickRange('width');
        const hCap = pickRange('height');
        const fpsCap = pickRange('frameRate');
        if (wCap) nextCaps.maxWidth = wCap.max;
        if (hCap) nextCaps.maxHeight = hCap.max;
        if (fpsCap) nextCaps.maxFrameRate = Math.round(fpsCap.max);
        setCaps(nextCaps);
      } catch {
        setCaps({});
      }
    }
  }, [localStream]);

  useEffect(() => {
    if (!open) return;
    readTrackDiagnostics();
    const timer = window.setInterval(readTrackDiagnostics, 1500);
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          setDevices(list.filter((d) => d.kind === 'videoinput'));
        })
        .catch(() => {});
    }
    return () => window.clearInterval(timer);
  }, [open, readTrackDiagnostics]);

  const showHint = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const applyHardwareConstraint = async (
    constraint: Record<string, unknown>,
    successMsg: string
  ) => {
    const track = localStream?.getVideoTracks()?.[0];
    if (!track || typeof track.applyConstraints !== 'function') {
      showHint('目前無作用中的實體攝影機可調校');
      return;
    }
    setBusy(true);
    try {
      await track.applyConstraints({
        advanced: [constraint as MediaTrackConstraintSet],
      });
      readTrackDiagnostics();
      showHint(successMsg);
    } catch {
      showHint('此攝影機驅動不支援該項硬體參數，已保留目前設定');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectScene = async (scene: VideoTunerScenePreset) => {
    const nextState: VideoTunerState = {
      sceneId: scene.id,
      ...scene.patch,
    };
    setBusy(true);
    try {
      await onApplyTuning(nextState, `已套用「${scene.label}」影像最佳化`);
      if (scene.id === 'cinema_master' && onToggleCinemaStage && !cinemaStageActive) {
        await onToggleCinemaStage(true);
      }
      const track = localStream?.getVideoTracks()?.[0];
      if (track && typeof track.applyConstraints === 'function') {
        const adv: Record<string, unknown> = {};
        if (caps.sharpness && typeof scene.hwSharpnessRatio === 'number') {
          const v =
            caps.sharpness.min +
            (caps.sharpness.max - caps.sharpness.min) * scene.hwSharpnessRatio;
          adv.sharpness = Number(v.toFixed(2));
        }
        if (caps.exposureCompensation && typeof scene.hwExposureRatio === 'number') {
          const v =
            caps.exposureCompensation.min +
            (caps.exposureCompensation.max - caps.exposureCompensation.min) * scene.hwExposureRatio;
          adv.exposureCompensation = Number(v.toFixed(2));
        }
        if (caps.focusModes?.includes('continuous')) {
          adv.focusMode = 'continuous';
        }
        if (Object.keys(adv).length > 0) {
          try {
            await track.applyConstraints({ advanced: [adv as MediaTrackConstraintSet] });
          } catch {
            // ignore unsupported optional hardware tweaks
          }
        }
      }
      window.setTimeout(readTrackDiagnostics, 350);
      showHint(`已套用「${scene.label}」模式`);
    } finally {
      setBusy(false);
    }
  };

  const handlePatch = async (patch: Partial<VideoTunerState>, label: string) => {
    const nextState: VideoTunerState = {
      ...tunerState,
      ...patch,
      sceneId: 'custom',
    };
    setBusy(true);
    try {
      await onApplyTuning(nextState, label);
      window.setTimeout(readTrackDiagnostics, 350);
      showHint(label);
    } finally {
      setBusy(false);
    }
  };

  const handleStepHardwareRange = async (
    key: 'sharpness' | 'exposureCompensation' | 'brightness' | 'zoom',
    range: CapabilityRange,
    currentVal: number | undefined,
    direction: -1 | 0 | 1,
    label: string
  ) => {
    const mid = (range.min + range.max) / 2;
    const step = range.step || (range.max - range.min) / 8;
    const base = typeof currentVal === 'number' ? currentVal : mid;
    const next =
      direction === 0
        ? mid
        : Math.max(range.min, Math.min(range.max, base + direction * step * 1.5));
    await applyHardwareConstraint({ [key]: Number(next.toFixed(2)) }, `已調整硬體${label}`);
  };

  const handleDevicePick = async (deviceId: string, label: string) => {
    if (!onSwitchCameraDevice) return;
    setBusy(true);
    try {
      await onSwitchCameraDevice(deviceId, tunerState);
      window.setTimeout(readTrackDiagnostics, 450);
      showHint(`已切換鏡頭：${label || '外接攝影機'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleResetStream = async () => {
    if (!onResetCameraStream) return;
    setBusy(true);
    try {
      await onResetCameraStream(tunerState);
      window.setTimeout(readTrackDiagnostics, 450);
      showHint('已重新對焦並重整攝影機影像流');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefaults = async () => {
    setBusy(true);
    try {
      if (onToggleCinemaStage && cinemaStageActive) {
        await onToggleCinemaStage(false);
      }
      await onApplyTuning({ ...DEFAULT_VIDEO_TUNER_STATE }, '已還原桌機推薦防糊設定');
      window.setTimeout(readTrackDiagnostics, 350);
      showHint('已還原預設值');
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const hasHardwareSliders = Boolean(
    caps.sharpness ||
      caps.exposureCompensation ||
      caps.brightness ||
      caps.zoom ||
      (caps.focusModes && caps.focusModes.length > 0)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="桌機影像清晰與電影大銀幕調校"
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-[#131722] border border-slate-700/90 shadow-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-800 bg-[#0D1018] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className={`w-4 h-4 shrink-0 ${accentTextCls}`} />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-white truncate">
                桌機影像調校（電影劇院級解析度・零延遲）
              </h3>
              <p className="text-[11px] text-slate-400 truncate font-mono">
                鏡頭：{vals.deviceLabel || '偵測中'}
                {vals.actualWidth > 0
                  ? ` · 實測 ${vals.actualWidth}×${vals.actualHeight} @ ${vals.actualFrameRate || '--'}fps`
                  : ''}
                {caps.maxWidth ? `（鏡頭上限 ${caps.maxWidth}×${caps.maxHeight}）` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {feedback && (
            <div className="px-3 py-2 rounded-xl bg-emerald-950/75 border border-emerald-500/60 text-emerald-200 text-xs font-semibold flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* 0. Cinema Theater Hero Banner Switch */}
          {onToggleCinemaStage && (
            <section className="p-3.5 rounded-xl bg-gradient-to-r from-[#1A1612] via-[#171A26] to-[#121826] border border-[#E5A93B]/45 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                  <Clapperboard className="w-4 h-4 text-[#E5A93B] shrink-0" />
                  <span>聚焦大舞台・電影劇院大銀幕模式</span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  自動收合側邊欄擴大主畫面至 100% 劇院寬度，同步開啟 2K/4K 高碼率與 GPU 光學銳化濾鏡。
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onToggleCinemaStage(!cinemaStageActive)}
                className={`h-10 px-4 rounded-xl text-xs font-extrabold cursor-pointer transition-all shrink-0 ${
                  cinemaStageActive
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E]'
                }`}
              >
                {cinemaStageActive ? '✓ 電影大銀幕：已開啟' : '一鍵開啟電影大銀幕'}
              </button>
            </section>
          )}

          {/* 1. One-Click Scene Presets */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Sparkles className={`w-3.5 h-3.5 ${accentTextCls}`} />
                一鍵場景最佳化
              </span>
              <span className="text-[11px] text-slate-400">點一下立即生效，不斷線</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {VIDEO_TUNER_SCENES.map((scene) => {
                const active = tunerState.sceneId === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSelectScene(scene)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                      active ? activeBtnCls : idleBtnCls
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold">{scene.label}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                          active ? 'bg-black/20 text-current' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {scene.tag}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-[10px] leading-snug ${
                        active ? 'opacity-85' : 'text-slate-400'
                      }`}
                    >
                      {scene.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Camera Selector */}
          {onSwitchCameraDevice && devices.length > 0 && (
            <section className="space-y-2">
              <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Camera className={`w-3.5 h-3.5 ${accentTextCls}`} />
                選擇攝影機鏡頭（外接 2K/4K USB 鏡頭或單眼擷取卡可釋放完整電影解析度）
              </div>
              <div className="flex flex-wrap gap-2">
                {devices.map((dev, idx) => {
                  const active = vals.deviceId && dev.deviceId === vals.deviceId;
                  const label = dev.label || `攝影機 #${idx + 1}`;
                  return (
                    <button
                      key={dev.deviceId || idx}
                      type="button"
                      disabled={busy || Boolean(active)}
                      onClick={() => void handleDevicePick(dev.deviceId, label)}
                      className={`h-9 px-3 rounded-xl border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-75 ${
                        active ? activeBtnCls : idleBtnCls
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate max-w-[240px]">{label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Resolution / FPS + Latency Priority + Bitrate */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#0D1018] border border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Gauge className={`w-3.5 h-3.5 ${accentTextCls}`} />
                解析度與幀率
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {RES_OPTIONS.map((opt) => {
                  const active =
                    (opt.id === '2k30'
                      ? tunerState.width >= 2560
                      : tunerState.width === opt.width && tunerState.height === opt.height) &&
                    tunerState.frameRate === opt.frameRate;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handlePatch(
                          {
                            width: opt.width,
                            height: opt.height,
                            frameRate: opt.frameRate,
                            ...(opt.id === '2k30' ? { maxBitrate: 7_500_000 } : {}),
                          },
                          `已切換為 ${opt.label}`
                        )
                      }
                      className={`px-2.5 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                        active ? activeBtnCls : idleBtnCls
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className={`text-[10px] ${active ? 'opacity-80' : 'text-slate-400'}`}>
                        {opt.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0D1018] border border-slate-800 space-y-3">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Zap className={`w-3.5 h-3.5 ${accentTextCls}`} />
                  流暢 vs 清晰權重
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: 'maintain-framerate',
                        label: '動作零延遲',
                        hint: 'motion' as const,
                        delay: 0.02,
                        jitter: 20,
                      },
                      {
                        id: 'balanced',
                        label: '均衡推薦',
                        hint: 'motion' as const,
                        delay: 0.03,
                        jitter: 30,
                      },
                      {
                        id: 'maintain-resolution',
                        label: '電影鎖畫質',
                        hint: 'motion' as const,
                        delay: 0.04,
                        jitter: 40,
                      },
                    ] as const
                  ).map((mode) => {
                    const active = tunerState.degradationPreference === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handlePatch(
                            {
                              degradationPreference: mode.id,
                              contentHint: mode.hint,
                              playoutDelaySec: mode.delay,
                              jitterBufferMs: mode.jitter,
                            },
                            `已切換為「${mode.label}」編碼策略`
                          )
                        }
                        className={`h-9 px-2 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                          active ? activeBtnCls : idleBtnCls
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-300">影像傳輸碼率</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {BITRATE_OPTIONS.map((b) => {
                    const active = Math.abs(tunerState.maxBitrate - b.value) <= 600_000;
                    return (
                      <button
                        key={b.value}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handlePatch(
                            { maxBitrate: b.value },
                            `已將影像碼率調為 ${b.label}`
                          )
                        }
                        className={`h-9 px-2 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                          active ? activeBtnCls : idleBtnCls
                        }`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 4. GPU Optical Sharpening + Cinema Film Grade + Indoor Lighting */}
          <section className="p-3 rounded-xl bg-[#0D1018] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Sun className={`w-3.5 h-3.5 ${accentTextCls}`} />
                GPU 電影光學銳化・色調風格與室內補光（零延遲）
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="text-[11px] text-slate-400">GPU 光學銳化（消除鏡頭發軟）</div>
                <div className="grid grid-cols-3 gap-1">
                  {([0, 1, 2] as const).map((lvl) => {
                    const labels = ['關閉', '自然微銳', '電影超銳'];
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() =>
                          void handlePatch(
                            { gpuSharpen: lvl },
                            `GPU 光學銳化：${labels[lvl]}`
                          )
                        }
                        className={`h-8 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          tunerState.gpuSharpen === lvl ? activeBtnCls : idleBtnCls
                        }`}
                      >
                        {labels[lvl]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] text-slate-400">電影銀幕色調與比例</div>
                <div className="grid grid-cols-4 gap-1">
                  {CINEMA_GRADE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        void handlePatch(
                          {
                            cinemaGrade: opt.id,
                            ...(opt.id !== 'off' && tunerState.gpuSharpen === 0
                              ? { gpuSharpen: 2 }
                              : {}),
                          },
                          `銀幕風格：${opt.label}`
                        )
                      }
                      className={`h-8 px-1 rounded-lg border text-[10px] font-bold cursor-pointer truncate ${
                        tunerState.cinemaGrade === opt.id ? activeBtnCls : idleBtnCls
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="text-[11px] text-slate-400">室內提亮</div>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { v: 0.92, l: '暗' },
                    { v: 1, l: '標準' },
                    { v: 1.1, l: '+10%' },
                    { v: 1.2, l: '+20%' },
                  ].map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() =>
                        void handlePatch(
                          { brightnessBoost: opt.v },
                          `室內亮度：${opt.l}`
                        )
                      }
                      className={`h-8 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        Math.abs(tunerState.brightnessBoost - opt.v) < 0.03
                          ? activeBtnCls
                          : idleBtnCls
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] text-slate-400">立體對比</div>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { v: 1, l: '標準' },
                    { v: 1.08, l: '+8%' },
                    { v: 1.16, l: '+16%' },
                  ].map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() =>
                        void handlePatch(
                          { contrastBoost: opt.v },
                          `立體對比：${opt.l}`
                        )
                      }
                      className={`h-8 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        Math.abs(tunerState.contrastBoost - opt.v) < 0.03
                          ? activeBtnCls
                          : idleBtnCls
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 5. Hardware Lens Capabilities */}
          {hasHardwareSliders && (
            <section className="p-3 rounded-xl bg-[#0D1018] border border-slate-800 space-y-2.5">
              <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Focus className={`w-3.5 h-3.5 ${accentTextCls}`} />
                偵測到鏡頭實體硬體調校
              </div>
              <div className="flex flex-wrap gap-2">
                {caps.focusModes?.includes('single-shot') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyHardwareConstraint(
                        { focusMode: 'single-shot' },
                        '已觸發鏡頭單次對焦'
                      )
                    }
                    className={`h-9 px-3 rounded-lg border text-xs font-bold cursor-pointer ${idleBtnCls}`}
                  >
                    立即單次對焦
                  </button>
                )}
                {caps.focusModes?.includes('continuous') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void applyHardwareConstraint(
                        { focusMode: 'continuous' },
                        '已開啟連續自動對焦'
                      )
                    }
                    className={`h-9 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                      vals.focusMode === 'continuous' ? activeBtnCls : idleBtnCls
                    }`}
                  >
                    連續自動對焦
                  </button>
                )}
                {caps.sharpness && (
                  <div className="inline-flex items-center gap-1 bg-[#0B0C0E] border border-slate-800 rounded-lg px-2 py-1">
                    <span className="text-[11px] text-slate-400 mr-1">硬體銳利</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleStepHardwareRange(
                          'sharpness',
                          caps.sharpness!,
                          vals.sharpness,
                          -1,
                          '銳利度'
                        )
                      }
                      className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleStepHardwareRange(
                          'sharpness',
                          caps.sharpness!,
                          vals.sharpness,
                          0,
                          '銳利度'
                        )
                      }
                      className="px-2 h-7 rounded bg-slate-800 hover:bg-slate-700 text-[11px] cursor-pointer"
                    >
                      中
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleStepHardwareRange(
                          'sharpness',
                          caps.sharpness!,
                          vals.sharpness,
                          1,
                          '銳利度'
                        )
                      }
                      className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                )}
                {caps.exposureCompensation && (
                  <div className="inline-flex items-center gap-1 bg-[#0B0C0E] border border-slate-800 rounded-lg px-2 py-1">
                    <span className="text-[11px] text-slate-400 mr-1">硬體曝光</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleStepHardwareRange(
                          'exposureCompensation',
                          caps.exposureCompensation!,
                          vals.exposureCompensation,
                          -1,
                          '曝光'
                        )
                      }
                      className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleStepHardwareRange(
                          'exposureCompensation',
                          caps.exposureCompensation!,
                          vals.exposureCompensation,
                          0,
                          '曝光'
                        )
                      }
                      className="px-2 h-7 rounded bg-slate-800 hover:bg-slate-700 text-[11px] cursor-pointer"
                    >
                      自動
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleStepHardwareRange(
                          'exposureCompensation',
                          caps.exposureCompensation!,
                          vals.exposureCompensation,
                          1,
                          '曝光'
                        )
                      }
                      className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                )}
                {caps.zoom && (
                  <div className="inline-flex items-center gap-1 bg-[#0B0C0E] border border-slate-800 rounded-lg px-2 py-1">
                    <span className="text-[11px] text-slate-400 mr-1">鏡頭變焦</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleStepHardwareRange('zoom', caps.zoom!, vals.zoom, -1, '變焦')
                      }
                      className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleStepHardwareRange('zoom', caps.zoom!, vals.zoom, 0, '變焦')
                      }
                      className="px-2 h-7 rounded bg-slate-800 hover:bg-slate-700 text-[11px] cursor-pointer"
                    >
                      1×
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleStepHardwareRange('zoom', caps.zoom!, vals.zoom, 1, '變焦')
                      }
                      className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Footer quick repair actions */}
        <div className="px-4 py-3 border-t border-slate-800 bg-[#0D1018] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {onResetCameraStream && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleResetStream()}
                className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                <span>重整鏡頭防糊</span>
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResetDefaults()}
              className="h-9 px-3 rounded-xl bg-transparent hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>還原預設</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`h-9 px-4 rounded-xl text-xs font-extrabold cursor-pointer ${activeBtnCls}`}
          >
            完成套用
          </button>
        </div>
      </div>
    </div>
  );
};
