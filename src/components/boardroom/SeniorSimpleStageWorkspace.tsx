import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Film,
  Hand,
  Maximize2,
  Menu,
  Mic,
  MicOff,
  Minimize2,
  MoveDiagonal2,
  PhoneOff,
  QrCode,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  combineVideoFilters,
  SeniorYouthPhotoModal,
  YOUTH_BEAUTY_ORDER,
  YOUTH_BEAUTY_PRESETS,
  type YouthBeautyPresetId,
} from './SeniorYouthBeautyStudio';
import { SessionRecordButton } from '../video/SessionRecordButton';
import { formatRecDuration } from '../../services/sessionRecordingStore';

export interface SeniorStageParticipant {
  peerId: string;
  displayName: string;
  title: string;
  department: string;
  role: 'host' | 'cohost' | 'executive' | 'guest';
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
}

export interface SeniorSimpleStageWorkspaceProps {
  roomId: string;
  participants: SeniorStageParticipant[];
  myPeerId: string;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  localVideoFilter?: string;
  remoteVideoFilter?: string;
  speakerVolume: number;
  micMuted: boolean;
  camOff: boolean;
  speakerMuted: boolean;
  isHost: boolean;
  cameraFacingMode?: 'user' | 'environment';
  switchingCamera?: boolean;
  cameraSwitchNotice?: string | null;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onToggleCameraFacing?: () => Promise<void> | void;
  onToggleSpeakerMuted: () => void;
  onOpenQrInvite: () => void;
  onSwitchToProMode: () => void;
  onLeaveOrEndRoom: () => Promise<void> | void;
  isRecording?: boolean;
  isRecordingPaused?: boolean;
  recordingSeconds?: number;
  recordingSaving?: boolean;
  recordingCount?: number;
  onStartRecording?: () => void;
  onPauseOrResumeRecording?: () => void;
  onStopRecording?: () => void;
  onOpenReplayCenter?: () => void;
}

type SeniorPanelSize = 'compact' | 'medium' | 'large' | 'full';

const PANEL_SIZE_ORDER: SeniorPanelSize[] = ['compact', 'medium', 'large', 'full'];

const PANEL_SIZE_META: Record<
  SeniorPanelSize,
  { label: string; frameClass: string; innerRadiusClass: string }
> = {
  compact: {
    label: '標準 6 吋',
    frameClass: 'w-[min(365px,94vw)] h-[min(56dvh,500px)] rounded-[28px]',
    innerRadiusClass: 'rounded-[23px]',
  },
  medium: {
    label: '放大 125%',
    frameClass: 'w-[min(560px,96vw)] h-[min(62dvh,560px)] rounded-[24px]',
    innerRadiusClass: 'rounded-[19px]',
  },
  large: {
    label: '超大 160%',
    frameClass: 'w-[min(820px,96vw)] h-[min(68dvh,640px)] rounded-[22px]',
    innerRadiusClass: 'rounded-[17px]',
  },
  full: {
    label: '滿版最大',
    frameClass: 'w-full h-[min(72dvh,700px)] rounded-[20px]',
    innerRadiusClass: 'rounded-[15px]',
  },
};

interface IndependentBoxDims {
  width: number;
  height: number;
  isFull: boolean;
}

const DEFAULT_PARTNER_DESKTOP_BOX: IndependentBoxDims = {
  width: 470,
  height: 500,
  isFull: false,
};

const DEFAULT_SELF_DESKTOP_BOX: IndependentBoxDims = {
  width: 420,
  height: 460,
  isFull: false,
};

const BOX_MIN_W = 260;
const BOX_MAX_W = 920;
const BOX_MIN_H = 240;
const BOX_MAX_H = 740;
const BOX_STEP_W = 70;
const BOX_STEP_H = 60;

function clampBoxNumber(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function useIsDesktopViewport(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia('(min-width: 768px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

const ResizableSeniorVideoBox: React.FC<{
  boxTitle: string;
  accent: 'emerald' | 'sky';
  dims: IndependentBoxDims;
  onChangeDims: React.Dispatch<React.SetStateAction<IndependentBoxDims>>;
  children: React.ReactNode;
}> = ({ boxTitle, accent, dims, onChangeDims, children }) => {
  const dragStartRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  const canShrink = dims.isFull || dims.width > BOX_MIN_W || dims.height > BOX_MIN_H;
  const canGrow = !dims.isFull && (dims.width < BOX_MAX_W || dims.height < BOX_MAX_H);

  const handleShrink = () => {
    onChangeDims((prev) => ({
      width: clampBoxNumber((prev.isFull ? 640 : prev.width) - BOX_STEP_W, BOX_MIN_W, BOX_MAX_W),
      height: clampBoxNumber(prev.height - BOX_STEP_H, BOX_MIN_H, BOX_MAX_H),
      isFull: false,
    }));
  };

  const handleGrow = () => {
    onChangeDims((prev) => ({
      width: clampBoxNumber(prev.width + BOX_STEP_W, BOX_MIN_W, BOX_MAX_W),
      height: clampBoxNumber(prev.height + BOX_STEP_H, BOX_MIN_H, BOX_MAX_H),
      isFull: false,
    }));
  };

  const handleToggleFull = () => {
    onChangeDims((prev) => ({
      ...prev,
      isFull: !prev.isFull,
      height: !prev.isFull ? Math.max(prev.height, 560) : prev.height,
    }));
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const parentEl = target.closest('[data-resizable-box]') as HTMLElement | null;
    const measuredW = parentEl ? parentEl.getBoundingClientRect().width : dims.width;
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startW: measuredW,
      startH: dims.height,
    };
    setDragging(true);
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    onChangeDims({
      width: clampBoxNumber(drag.startW + dx, BOX_MIN_W, BOX_MAX_W),
      height: clampBoxNumber(drag.startH + dy, BOX_MIN_H, BOX_MAX_H),
      isFull: false,
    });
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    dragStartRef.current = null;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const borderOuter =
    accent === 'emerald' ? 'border-emerald-400/90' : 'border-sky-400/90';
  const borderInner =
    accent === 'emerald' ? 'border-emerald-300/35' : 'border-sky-300/35';
  const headerAccent =
    accent === 'emerald' ? 'text-emerald-300' : 'text-sky-300';
  const growBtnAccent =
    accent === 'emerald'
      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
      : 'bg-sky-500 hover:bg-sky-400 text-slate-950';

  return (
    <div
      data-resizable-box
      style={{
        width: dims.isFull ? '100%' : `${dims.width}px`,
        maxWidth: '100%',
      }}
      className={`flex flex-col gap-2 shrink-0 ${dragging ? 'select-none' : ''}`}
    >
      {/* Independent Box Top Label */}
      <div className="flex items-center justify-between gap-2 px-1">
        <span className={`text-sm font-extrabold truncate ${headerAccent}`}>
          {boxTitle}
        </span>
        <span className="text-xs font-bold text-slate-400 tabular-nums whitespace-nowrap">
          {dims.isFull ? '滿寬模式' : `${dims.width} × ${dims.height}`} · 可拖拉右下角
        </span>
      </div>

      {/* Independent Video Frame */}
      <div
        style={{ height: `${dims.height}px` }}
        className={`relative w-full border-2 ${borderOuter} rounded-[24px] p-[3px] bg-black shadow-[0_16px_42px_rgba(0,0,0,0.8)] ${
          dragging ? '' : 'transition-[width,height] duration-150'
        }`}
      >
        <div
          className={`relative w-full h-full rounded-[19px] border ${borderInner} ring-1 ring-inset ring-white/20 overflow-hidden bg-black`}
        >
          {children}
        </div>

        {/* Desktop Corner Drag-to-Resize Handle */}
        <div
          role="slider"
          aria-label={`拖拉調整${boxTitle}大小`}
          aria-valuemin={BOX_MIN_W}
          aria-valuemax={BOX_MAX_W}
          aria-valuenow={dims.width}
          title="按住拖拉調整此對話框大小"
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerUp}
          onPointerCancel={handleResizePointerUp}
          className="absolute bottom-1.5 right-1.5 z-30 w-9 h-9 rounded-xl bg-black/75 hover:bg-emerald-500/90 border border-white/40 text-white hover:text-slate-950 flex items-center justify-center cursor-nwse-resize shadow-lg transition-colors touch-none"
        >
          <MoveDiagonal2 className="w-4 h-4" />
        </div>
      </div>

      {/* Independent Per-Box Size Buttons */}
      <div className="w-full rounded-xl border border-slate-800 bg-slate-900/95 p-1.5 flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          disabled={!canShrink}
          onClick={handleShrink}
          className="min-h-[42px] px-3 rounded-lg bg-slate-950 hover:bg-slate-800 disabled:opacity-35 border border-slate-700 text-white text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
        >
          <ZoomOut className="w-4 h-4 text-sky-400 shrink-0" />
          <span>縮小</span>
        </button>

        <button
          type="button"
          disabled={!canGrow}
          onClick={handleGrow}
          className={`min-h-[42px] px-3 rounded-lg disabled:opacity-35 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow active:scale-95 transition-transform whitespace-nowrap ${growBtnAccent}`}
        >
          <ZoomIn className="w-4 h-4 shrink-0" />
          <span>放大</span>
        </button>

        <button
          type="button"
          onClick={handleToggleFull}
          className="min-h-[42px] px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
        >
          {dims.isFull ? (
            <>
              <Minimize2 className="w-4 h-4 shrink-0" />
              <span>還原</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-4 h-4 shrink-0" />
              <span>最大</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

const SeniorVideoSurface: React.FC<{
  stream: MediaStream | null;
  muted: boolean;
  speakerVolume: number;
  displayName: string;
  subtitle?: string;
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  isLocal?: boolean;
  videoFilter?: string;
  beautyPreset?: YouthBeautyPresetId;
  compactCard?: boolean;
  silencedBadge?: string | null;
}> = ({
  stream,
  muted,
  speakerVolume,
  displayName,
  subtitle,
  micMuted,
  camOff,
  screenSharing,
  handRaised,
  isLocal,
  videoFilter,
  beautyPreset = 'off',
  compactCard,
  silencedBadge,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const softVideoRef = useRef<HTMLVideoElement | null>(null);
  const [hasLiveVideo, setHasLiveVideo] = useState(false);

  const beautySpec = YOUTH_BEAUTY_PRESETS[beautyPreset] || YOUTH_BEAUTY_PRESETS.off;
  const combinedFilter = combineVideoFilters(videoFilter, beautyPreset);
  const enableSoftSkinLayer =
    !compactCard && !screenSharing && hasLiveVideo && beautySpec.softLayerOpacity > 0;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (!stream) {
      el.srcObject = null;
      setHasLiveVideo(false);
      return;
    }

    const syncLive = () => {
      const vt = stream.getVideoTracks()[0];
      const ok = Boolean(vt && vt.readyState === 'live' && vt.enabled && (!camOff || screenSharing));
      setHasLiveVideo(ok);
    };

    el.srcObject = stream;
    el.muted = muted;
    el.volume = muted ? 0 : Math.max(0, Math.min(1, speakerVolume));
    syncLive();

    const tryPlay = () => {
      el.play().catch(() => {});
    };
    tryPlay();

    const vt = stream.getVideoTracks()[0];
    if (vt) {
      vt.addEventListener('unmute', syncLive);
      vt.addEventListener('mute', syncLive);
      vt.addEventListener('ended', syncLive);
    }
    stream.addEventListener('addtrack', syncLive);
    stream.addEventListener('removetrack', syncLive);

    return () => {
      if (vt) {
        vt.removeEventListener('unmute', syncLive);
        vt.removeEventListener('mute', syncLive);
        vt.removeEventListener('ended', syncLive);
      }
      stream.removeEventListener('addtrack', syncLive);
      stream.removeEventListener('removetrack', syncLive);
    };
  }, [stream, muted, speakerVolume, camOff, screenSharing]);

  useEffect(() => {
    const softEl = softVideoRef.current;
    if (!softEl) return;
    if (!enableSoftSkinLayer || !stream) {
      softEl.srcObject = null;
      return;
    }
    softEl.srcObject = stream;
    softEl.muted = true;
    softEl.play().catch(() => {});
  }, [enableSoftSkinLayer, stream]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-black">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        style={combinedFilter && !screenSharing ? { filter: combinedFilter } : undefined}
        className={`absolute inset-0 w-full h-full transform-gpu ${
          screenSharing ? 'object-contain object-center bg-black' : 'object-cover object-center'
        } ${hasLiveVideo ? 'opacity-100' : 'opacity-0'}`}
      />

      {/* Real-time dual-layer frequency-separation soft-skin smoothing layer */}
      {enableSoftSkinLayer && (
        <video
          ref={softVideoRef}
          autoPlay
          playsInline
          muted
          aria-hidden="true"
          style={{
            filter: `blur(${beautySpec.softLayerBlurPx}px) brightness(1.08) saturate(1.12)`,
            opacity: beautySpec.softLayerOpacity,
          }}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center mix-blend-soft-light transform-gpu"
        />
      )}

      {/* Subtle warm rosy complexion studio fill-light */}
      {!screenSharing && hasLiveVideo && beautySpec.warmGlowOpacity > 0 && (
        <div
          aria-hidden="true"
          style={{
            opacity: beautySpec.warmGlowOpacity,
            background:
              'radial-gradient(ellipse 68% 60% at 50% 42%, rgba(255, 224, 210, 0.72) 0%, rgba(255, 236, 222, 0.25) 55%, rgba(255, 255, 255, 0) 100%)',
          }}
          className="pointer-events-none absolute inset-0 mix-blend-screen"
        />
      )}

      {!hasLiveVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center bg-slate-950">
          <div
            className={`${
              compactCard ? 'w-12 h-12 text-lg' : 'w-20 h-20 text-3xl'
            } rounded-full bg-white/15 flex items-center justify-center font-extrabold text-white`}
          >
            {displayName.slice(0, 1)}
          </div>
          {!compactCard && (
            <div className="text-base font-bold text-white/80">
              {camOff ? '鏡頭已關閉' : '等待畫面中...'}
            </div>
          )}
        </div>
      )}

      {/* Optional Silent/Active corner indicator for right-hand cards */}
      {silencedBadge && (
        <div className="pointer-events-none absolute top-2 left-2 z-10 px-2.5 py-1 rounded-lg bg-black/75 text-white text-xs font-extrabold inline-flex items-center gap-1 drop-shadow">
          <VolumeX className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>{silencedBadge}</span>
        </div>
      )}

      {/* Pure reversed-white frameless bottom nameplate */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-end justify-between gap-2 ${
          compactCard ? 'px-2.5 pt-6 pb-2' : 'px-4 pt-10 pb-3.5'
        }`}
      >
        <div className="min-w-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
          <div
            className={`${
              compactCard ? 'text-sm font-extrabold' : 'text-lg sm:text-xl font-extrabold'
            } text-white tracking-tight truncate`}
          >
            {displayName}
            {isLocal ? '（我）' : ''}
          </div>
          {!compactCard && (
            <div className="text-sm font-semibold text-white/95 truncate mt-0.5">
              {subtitle || (micMuted ? '已靜音' : '說話收音中')}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
          {handRaised && <Hand className={compactCard ? 'w-4 h-4' : 'w-5 h-5'} />}
          {micMuted ? (
            <MicOff className={`${compactCard ? 'w-4 h-4' : 'w-5 h-5'} text-rose-300`} />
          ) : (
            <Mic className={`${compactCard ? 'w-4 h-4' : 'w-5 h-5'} text-emerald-300`} />
          )}
          {camOff && !screenSharing && (
            <VideoOff className={`${compactCard ? 'w-4 h-4' : 'w-5 h-5'} text-white/85`} />
          )}
        </div>
      </div>
    </div>
  );
};

export const SeniorSimpleStageWorkspace: React.FC<SeniorSimpleStageWorkspaceProps> = ({
  roomId,
  participants,
  myPeerId,
  localStream,
  remoteStreams,
  localVideoFilter,
  remoteVideoFilter,
  speakerVolume,
  micMuted,
  camOff,
  speakerMuted,
  cameraFacingMode = 'user',
  switchingCamera = false,
  cameraSwitchNotice = null,
  onToggleMic,
  onToggleCam,
  onToggleCameraFacing,
  onToggleSpeakerMuted,
  onOpenQrInvite,
  onSwitchToProMode,
  onLeaveOrEndRoom,
  isRecording = false,
  isRecordingPaused = false,
  recordingSeconds = 0,
  recordingSaving = false,
  recordingCount = 0,
  onStartRecording,
  onPauseOrResumeRecording,
  onStopRecording,
  onOpenReplayCenter,
}) => {
  const isDesktopViewport = useIsDesktopViewport();
  const [panelSize, setPanelSize] = useState<SeniorPanelSize>('medium');
  const [partnerBoxDims, setPartnerBoxDims] = useState<IndependentBoxDims>(
    DEFAULT_PARTNER_DESKTOP_BOX
  );
  const [selfBoxDims, setSelfBoxDims] = useState<IndependentBoxDims>(
    DEFAULT_SELF_DESKTOP_BOX
  );
  const [activeDialoguePeerId, setActiveDialoguePeerId] = useState<string | null>(null);
  // Strict default: unselected relatives/friends are muted (其他未邀請者為消音)
  const [muteUnselectedOthers, setMuteUnselectedOthers] = useState(true);
  const [youthBeautyPreset, setYouthBeautyPreset] = useState<YouthBeautyPresetId>('natural');
  const [applyBeautyToAll, setApplyBeautyToAll] = useState(true);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileCustomDims, setMobileCustomDims] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [mobileDragging, setMobileDragging] = useState(false);
  const mobileDragStartRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);
  const [confirmLeaveStep, setConfirmLeaveStep] = useState(false);

  const handleResetDesktopBoxes = () => {
    setPartnerBoxDims(DEFAULT_PARTNER_DESKTOP_BOX);
    setSelfBoxDims(DEFAULT_SELF_DESKTOP_BOX);
  };

  const handleMobileResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const frameEl = target.closest('[data-mobile-video-box]') as HTMLElement | null;
    const rect = frameEl ? frameEl.getBoundingClientRect() : null;
    mobileDragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startW: rect ? rect.width : 340,
      startH: rect ? rect.height : 460,
    };
    setMobileDragging(true);
  };

  const handleMobileResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = mobileDragStartRef.current;
    if (!drag) return;
    const maxW = typeof window !== 'undefined' ? Math.max(280, window.innerWidth - 20) : 420;
    const maxH = typeof window !== 'undefined' ? Math.max(360, Math.round(window.innerHeight * 0.8)) : 680;
    const nextW = clampBoxNumber(drag.startW + (e.clientX - drag.startX), 240, maxW);
    const nextH = clampBoxNumber(drag.startH + (e.clientY - drag.startY), 240, maxH);
    setMobileCustomDims({ width: nextW, height: nextH });
  };

  const handleMobileResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mobileDragStartRef.current) return;
    mobileDragStartRef.current = null;
    setMobileDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const isRearCamera = cameraFacingMode === 'environment';
  // Rear shopping camera keeps products & price labels 100% razor-sharp (auto-bypass soft skin blur)
  const localEffectiveBeauty: YouthBeautyPresetId = isRearCamera ? 'off' : youthBeautyPreset;
  const remoteBeautyPreset: YouthBeautyPresetId = applyBeautyToAll ? youthBeautyPreset : 'off';

  useEffect(() => {
    if (!confirmLeaveStep) return;
    const t = window.setTimeout(() => setConfirmLeaveStep(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmLeaveStep]);

  const me = useMemo(
    () => participants.find((p) => p.peerId === myPeerId) || null,
    [participants, myPeerId]
  );

  const remoteFriends = useMemo(
    () => participants.filter((p) => p.peerId !== myPeerId),
    [participants, myPeerId]
  );

  // Clear active dialogue peer if they leave the room
  useEffect(() => {
    if (
      activeDialoguePeerId &&
      !remoteFriends.some((p) => p.peerId === activeDialoguePeerId)
    ) {
      setActiveDialoguePeerId(null);
    }
  }, [activeDialoguePeerId, remoteFriends]);

  const activeDialoguePeer = useMemo(
    () => remoteFriends.find((p) => p.peerId === activeDialoguePeerId) || null,
    [remoteFriends, activeDialoguePeerId]
  );

  const currentSizeIndex = PANEL_SIZE_ORDER.indexOf(panelSize);
  const canZoomOut = currentSizeIndex > 0;
  const canZoomIn = currentSizeIndex < PANEL_SIZE_ORDER.length - 1;
  const sizeSpec = PANEL_SIZE_META[panelSize];

  const handleZoomIn = () => {
    setMobileCustomDims(null);
    if (canZoomIn) {
      setPanelSize(PANEL_SIZE_ORDER[currentSizeIndex + 1]);
    }
  };

  const handleZoomOut = () => {
    setMobileCustomDims(null);
    if (canZoomOut) {
      setPanelSize(PANEL_SIZE_ORDER[currentSizeIndex - 1]);
    }
  };

  const handleToggleFullSize = () => {
    setMobileCustomDims(null);
    setPanelSize((prev) => (prev === 'full' ? 'compact' : 'full'));
  };

  const showSideBySideDialogue = Boolean(activeDialoguePeer) && panelSize !== 'compact';

  return (
    <div className="flex-1 w-full max-w-full overflow-x-clip grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100dvh-3.5rem)] bg-slate-950">
      {/* ==================== LEFT / CENTER MAIN VIDEO STAGE ==================== */}
      <section className="lg:col-span-8 xl:col-span-9 min-w-0 max-w-full overflow-x-clip flex flex-col justify-between bg-slate-950">
        {/* Top Clean Status Header */}
        <div className="w-full px-3 sm:px-5 pt-2.5 pb-2 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm sm:text-base font-extrabold text-white">
            <span className="font-mono text-emerald-300">{roomId}</span>
            <span className="text-slate-500">·</span>
            <span className="tabular-nums">{participants.length} / 12 人在線</span>
            {activeDialoguePeer ? (
              <>
                <span className="text-slate-500">·</span>
                <span className="text-emerald-300">
                  正與「{activeDialoguePeer.displayName}」雙向對話
                </span>
              </>
            ) : (
              remoteFriends.length > 0 && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="text-amber-300 text-sm">
                    請點右側親友卡片移至中間對話
                  </span>
                </>
              )
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isDesktopViewport ? (
              <>
                {onOpenReplayCenter && (
                  <button
                    type="button"
                    onClick={onOpenReplayCenter}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Film className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      錄影回放{recordingCount > 0 ? ` (${recordingCount})` : ''}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenQrInvite}
                  className="min-h-[44px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm sm:text-base font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span>邀請親友</span>
                </button>
                <button
                  type="button"
                  onClick={onSwitchToProMode}
                  className="min-h-[44px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>專業版</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="開啟功能與調整大小選單"
                className="min-h-[44px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow whitespace-nowrap active:scale-95 transition-transform"
              >
                <Menu className="w-5 h-5 shrink-0" />
                <span>功能選單</span>
              </button>
            )}
          </div>
        </div>

        {/* Unmissable Active Recording Strip (visible on both Desktop & Mobile while recording) */}
        {isRecording && onStopRecording && (
          <div className="px-3 sm:px-5 py-2 bg-rose-950/90 border-b border-rose-500/70 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm sm:text-base font-extrabold text-rose-100">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isRecordingPaused ? 'bg-amber-400' : 'bg-rose-500 animate-pulse'
                }`}
              />
              <span className="font-mono tabular-nums">
                {isRecordingPaused ? '已暫停錄影' : '現場錄影中'} {formatRecDuration(recordingSeconds)}
              </span>
            </div>
            <button
              type="button"
              onClick={onStopRecording}
              className="min-h-[38px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-extrabold cursor-pointer whitespace-nowrap"
            >
              停止並存入回放
            </button>
          </div>
        )}

        {/* Center Adjustable Video Stage Frame */}
        <div className="flex-1 w-full min-w-0 flex flex-col items-center justify-center px-2.5 sm:px-5 py-3 gap-3">
          {/* Active Rear-Camera Shopping Mode Banner */}
          {isRearCamera && (
            <div className="w-full max-w-3xl rounded-2xl bg-sky-950/75 border border-sky-400/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm sm:text-base font-extrabold text-sky-100 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-amber-300 shrink-0" />
                <span>
                  後鏡頭幫家人購物直播中 · 商品字樣與價格自動保持最高清晰度
                </span>
              </div>
              {onToggleCameraFacing && (
                <button
                  type="button"
                  disabled={switchingCamera}
                  onClick={() => void onToggleCameraFacing()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-extrabold cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  切回自拍鏡頭
                </button>
              )}
            </div>
          )}

          {/* Camera Switch Inline Feedback (e.g., single-webcam notice or switched toast) */}
          {cameraSwitchNotice && !isRearCamera && (
            <div className="w-full max-w-3xl rounded-2xl bg-slate-900 border border-amber-400/50 px-4 py-2 text-sm font-bold text-amber-200 text-center">
              {cameraSwitchNotice}
            </div>
          )}

          {/* Active 2-way Dialogue Banner (only when talking 1-on-1 with a selected relative/friend) */}
          {activeDialoguePeer && (
            <div className="w-full max-w-4xl rounded-2xl bg-emerald-950/55 border border-emerald-500/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm sm:text-base font-extrabold text-emerald-200">
                雙向對話中：{activeDialoguePeer.displayName} ⇄ {me?.displayName || '我'}
                {muteUnselectedOthers && remoteFriends.length > 1 && (
                  <span className="text-amber-200 font-bold ml-2">
                    （其餘 {remoteFriends.length - 1} 位未邀對話已消音）
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isDesktopViewport && (
                  <button
                    type="button"
                    onClick={handleResetDesktopBoxes}
                    className="min-h-[40px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-600 text-slate-100 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>兩框恢復並排</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveDialoguePeerId(null)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-400/50 text-white text-sm font-extrabold cursor-pointer whitespace-nowrap"
                >
                  結束單獨對話
                </button>
              </div>
            </div>
          )}

          {isDesktopViewport ? (
            /* ==================== DESKTOP MODE: SEPARATE INDEPENDENT RESIZABLE BOXES ==================== */
            <div className="w-full max-w-full flex flex-wrap items-start justify-center gap-5">
              {activeDialoguePeer && (
                <ResizableSeniorVideoBox
                  boxTitle={`親友獨立對話框 · ${activeDialoguePeer.displayName}`}
                  accent="emerald"
                  dims={partnerBoxDims}
                  onChangeDims={setPartnerBoxDims}
                >
                  <SeniorVideoSurface
                    stream={remoteStreams[activeDialoguePeer.peerId] || null}
                    muted={speakerMuted}
                    speakerVolume={speakerVolume}
                    displayName={activeDialoguePeer.displayName}
                    subtitle={
                      speakerMuted
                        ? '您已關閉喇叭聲音'
                        : activeDialoguePeer.micMuted
                        ? '對方已靜音'
                        : '雙向對話收音中'
                    }
                    micMuted={activeDialoguePeer.micMuted}
                    camOff={activeDialoguePeer.camOff}
                    screenSharing={activeDialoguePeer.screenSharing}
                    handRaised={activeDialoguePeer.handRaised}
                    videoFilter={remoteVideoFilter}
                    beautyPreset={remoteBeautyPreset}
                  />
                </ResizableSeniorVideoBox>
              )}

              {me && (
                <ResizableSeniorVideoBox
                  boxTitle={
                    isRearCamera
                      ? `我的後鏡頭購物框 · ${me.displayName}`
                      : `我的獨立對話框 · ${me.displayName}`
                  }
                  accent={activeDialoguePeer ? 'sky' : 'emerald'}
                  dims={selfBoxDims}
                  onChangeDims={setSelfBoxDims}
                >
                  <SeniorVideoSurface
                    stream={localStream}
                    muted
                    speakerVolume={speakerVolume}
                    displayName={me.displayName}
                    subtitle={
                      isRearCamera
                        ? '後鏡頭拍商品中（供家人即時挑選）'
                        : activeDialoguePeer
                        ? micMuted
                          ? '我的麥克風已靜音'
                          : '我正在雙向對話'
                        : remoteFriends.length > 0
                        ? '請點選右側親友卡片開啟獨立雙向對話框'
                        : '等待親友掃碼或輸入房號加入'
                    }
                    micMuted={micMuted}
                    camOff={camOff}
                    screenSharing={me.screenSharing}
                    handRaised={me.handRaised}
                    isLocal
                    videoFilter={localVideoFilter}
                    beautyPreset={localEffectiveBeauty}
                  />
                </ResizableSeniorVideoBox>
              )}
            </div>
          ) : (
            /* ==================== MOBILE MODE: ULTRA-CLEAN RESIZABLE BOX (ALL BUTTONS IN ☰ DIALOG) ==================== */
            <div className="w-full max-w-full flex flex-col items-center gap-2">
              <div
                data-mobile-video-box
                style={
                  mobileCustomDims
                    ? {
                        width: `${mobileCustomDims.width}px`,
                        height: `${mobileCustomDims.height}px`,
                        maxWidth: '100%',
                      }
                    : undefined
                }
                className={`${
                  mobileCustomDims ? 'rounded-[24px]' : sizeSpec.frameClass
                } relative max-w-full border-2 border-emerald-400/90 p-[3px] bg-black shadow-[0_18px_50px_rgba(0,0,0,0.85)] ${
                  mobileDragging ? 'select-none' : 'transition-all duration-200'
                }`}
              >
                <div
                  className={`relative w-full h-full ${
                    mobileCustomDims ? 'rounded-[19px]' : sizeSpec.innerRadiusClass
                  } border border-emerald-300/35 ring-1 ring-inset ring-white/20 overflow-hidden bg-black`}
                >
                  {activeDialoguePeer ? (
                    showSideBySideDialogue ? (
                      <div className="w-full h-full grid grid-cols-1 gap-0.5 bg-slate-900">
                        <SeniorVideoSurface
                          stream={remoteStreams[activeDialoguePeer.peerId] || null}
                          muted={speakerMuted}
                          speakerVolume={speakerVolume}
                          displayName={activeDialoguePeer.displayName}
                          subtitle={
                            speakerMuted
                              ? '您已關閉喇叭聲音'
                              : activeDialoguePeer.micMuted
                              ? '對方已靜音'
                              : '雙向對話收音中'
                          }
                          micMuted={activeDialoguePeer.micMuted}
                          camOff={activeDialoguePeer.camOff}
                          screenSharing={activeDialoguePeer.screenSharing}
                          handRaised={activeDialoguePeer.handRaised}
                          videoFilter={remoteVideoFilter}
                          beautyPreset={remoteBeautyPreset}
                        />
                        {me && (
                          <SeniorVideoSurface
                            stream={localStream}
                            muted
                            speakerVolume={speakerVolume}
                            displayName={me.displayName}
                            subtitle={
                              isRearCamera
                                ? '後鏡頭拍商品中（供家人即時挑選）'
                                : micMuted
                                ? '我的麥克風已靜音'
                                : '我正在雙向對話'
                            }
                            micMuted={micMuted}
                            camOff={camOff}
                            screenSharing={me.screenSharing}
                            handRaised={me.handRaised}
                            isLocal
                            videoFilter={localVideoFilter}
                            beautyPreset={localEffectiveBeauty}
                          />
                        )}
                      </div>
                    ) : (
                      <div className="relative w-full h-full">
                        <SeniorVideoSurface
                          stream={remoteStreams[activeDialoguePeer.peerId] || null}
                          muted={speakerMuted}
                          speakerVolume={speakerVolume}
                          displayName={activeDialoguePeer.displayName}
                          subtitle={
                            speakerMuted
                              ? '您已關閉喇叭聲音'
                              : activeDialoguePeer.micMuted
                              ? '對方已靜音'
                              : '雙向對話收音中'
                          }
                          micMuted={activeDialoguePeer.micMuted}
                          camOff={activeDialoguePeer.camOff}
                          screenSharing={activeDialoguePeer.screenSharing}
                          handRaised={activeDialoguePeer.handRaised}
                          videoFilter={remoteVideoFilter}
                          beautyPreset={remoteBeautyPreset}
                        />
                        {me && (
                          <div className="absolute top-3 right-3 z-20 w-24 h-32 rounded-2xl overflow-hidden border-2 border-emerald-400/90 shadow-xl bg-black">
                            <SeniorVideoSurface
                              stream={localStream}
                              muted
                              speakerVolume={speakerVolume}
                              displayName={me.displayName}
                              micMuted={micMuted}
                              camOff={camOff}
                              screenSharing={me.screenSharing}
                              handRaised={me.handRaised}
                              isLocal
                              videoFilter={localVideoFilter}
                              beautyPreset={localEffectiveBeauty}
                              compactCard
                            />
                          </div>
                        )}
                      </div>
                    )
                  ) : (
                    me && (
                      <SeniorVideoSurface
                        stream={localStream}
                        muted
                        speakerVolume={speakerVolume}
                        displayName={me.displayName}
                        subtitle={
                          isRearCamera
                            ? '後鏡頭拍商品直播中（請家人看畫面挑選）'
                            : remoteFriends.length > 0
                            ? '請滑到下方點選親友卡片開始雙向對話'
                            : '點右上「☰ 功能選單」邀請親友或調整畫面'
                        }
                        micMuted={micMuted}
                        camOff={camOff}
                        screenSharing={me.screenSharing}
                        handRaised={me.handRaised}
                        isLocal
                        videoFilter={localVideoFilter}
                        beautyPreset={localEffectiveBeauty}
                      />
                    )
                  )}
                </div>

                {/* Mobile Touch-Drag Corner Resize Handle */}
                <div
                  role="slider"
                  aria-label="按住拖拉調整手機對話框大小"
                  aria-valuemin={240}
                  aria-valuemax={680}
                  aria-valuenow={mobileCustomDims?.height ?? 480}
                  title="按住拖拉調整對話框大小"
                  onPointerDown={handleMobileResizePointerDown}
                  onPointerMove={handleMobileResizePointerMove}
                  onPointerUp={handleMobileResizePointerUp}
                  onPointerCancel={handleMobileResizePointerUp}
                  className="absolute bottom-1.5 right-1.5 z-30 w-10 h-10 rounded-xl bg-black/75 active:bg-emerald-500 border border-white/45 text-white active:text-slate-950 flex items-center justify-center shadow-lg touch-none"
                >
                  <MoveDiagonal2 className="w-5 h-5" />
                </div>
              </div>

              <div className="text-xs font-bold text-slate-400 text-center">
                可拖拉右下角調框大小 · 所有按鈕請點右上「☰ 功能選單」
              </div>
            </div>
          )}

          {/* DESKTOP ONLY: LIVE YOUTH BEAUTY FILTER BAR */}
          {isDesktopViewport && (
            <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/95 p-2 flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-2 text-sm sm:text-base font-extrabold text-amber-300 whitespace-nowrap">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>回春美顏</span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {YOUTH_BEAUTY_ORDER.map((presetId) => {
                  const preset = YOUTH_BEAUTY_PRESETS[presetId];
                  const active = youthBeautyPreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => setYouthBeautyPreset(presetId)}
                      className={`min-h-[44px] px-3 rounded-xl border text-sm sm:text-base font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-amber-400 border-amber-200 text-slate-950 shadow'
                          : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-200'
                      }`}
                    >
                      {preset.shortLabel}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setApplyBeautyToAll((v) => !v)}
                className="min-h-[44px] px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-bold cursor-pointer whitespace-nowrap"
              >
                {applyBeautyToAll ? '套用：雙方美顏' : '套用：僅我自己'}
              </button>
            </div>
          )}
        </div>

        {/* DESKTOP ONLY: Always-Visible Bottom Thumb Zone (Hidden on Mobile inside ☰ Dialog) */}
        {isDesktopViewport && (
          <div className="w-full max-w-2xl mx-auto px-2.5 pt-2 pb-3 bg-slate-950 border-t border-slate-800/90 space-y-2">
            {/* Primary Camera Action Row: Rear Shopping Camera Switch + Instant Photo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {onToggleCameraFacing && (
                <button
                  type="button"
                  disabled={switchingCamera}
                  onClick={() => void onToggleCameraFacing()}
                  className={`min-h-[54px] px-4 py-2 rounded-2xl border-2 text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-[0.98] transition-all disabled:opacity-60 ${
                    isRearCamera
                      ? 'bg-amber-400 hover:bg-amber-300 border-amber-200 text-slate-950'
                      : 'bg-sky-600 hover:bg-sky-500 border-sky-400 text-white'
                  }`}
                >
                  <SwitchCamera className="w-5 h-5 shrink-0" />
                  <span className="truncate">
                    {switchingCamera
                      ? '正在切換鏡頭...'
                      : isRearCamera
                      ? '後鏡頭購物中 · 點此切回自拍'
                      : '切換後鏡頭（幫家人購物直播）'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setPhotoModalOpen(true)}
                className="min-h-[54px] px-4 py-2 rounded-2xl border-2 border-rose-400 bg-rose-600 hover:bg-rose-500 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-[0.98] transition-all"
              >
                <Camera className="w-5 h-5 shrink-0" />
                <span className="truncate">
                  {isRearCamera ? '拍商品清晰照給家人' : '拍回春美照（免費存相簿）'}
                </span>
              </button>
            </div>

            {onStartRecording && onStopRecording && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-900/80 border border-slate-800 px-3 py-2">
                <SessionRecordButton
                  isRecording={isRecording}
                  isPaused={isRecordingPaused}
                  elapsedSec={recordingSeconds}
                  saving={recordingSaving}
                  variant="senior"
                  onStart={onStartRecording}
                  onPauseOrResume={onPauseOrResumeRecording}
                  onStop={onStopRecording}
                />
                {onOpenReplayCenter && (
                  <button
                    type="button"
                    onClick={onOpenReplayCenter}
                    className="min-h-[52px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-base font-extrabold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Film className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span>
                      看錄影回放{recordingCount > 0 ? ` (${recordingCount})` : ''}
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={onToggleMic}
                className={`min-h-[66px] px-1.5 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                  micMuted
                    ? 'bg-rose-600 border-rose-400 text-white shadow-lg'
                    : 'bg-slate-900 hover:bg-slate-800 border-emerald-500/70 text-white'
                }`}
              >
                {micMuted ? (
                  <MicOff className="w-6 h-6 shrink-0" />
                ) : (
                  <Mic className="w-6 h-6 text-emerald-400 shrink-0" />
                )}
                <span className="text-sm sm:text-base font-extrabold leading-none whitespace-nowrap">
                  {micMuted ? '已靜音' : '說話中'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleCam}
                className={`min-h-[66px] px-1.5 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                  camOff
                    ? 'bg-rose-600 border-rose-400 text-white shadow-lg'
                    : 'bg-slate-900 hover:bg-slate-800 border-emerald-500/70 text-white'
                }`}
              >
                {camOff ? (
                  <VideoOff className="w-6 h-6 shrink-0" />
                ) : (
                  <Video className="w-6 h-6 text-emerald-400 shrink-0" />
                )}
                <span className="text-sm sm:text-base font-extrabold leading-none whitespace-nowrap">
                  {camOff ? '鏡頭關' : '鏡頭開'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleSpeakerMuted}
                className={`min-h-[66px] px-1.5 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                  speakerMuted
                    ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-lg'
                    : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-white'
                }`}
              >
                {speakerMuted ? (
                  <VolumeX className="w-6 h-6 shrink-0" />
                ) : (
                  <Volume2 className="w-6 h-6 text-sky-400 shrink-0" />
                )}
                <span className="text-sm sm:text-base font-extrabold leading-none whitespace-nowrap">
                  {speakerMuted ? '無聲音' : '聽得到'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!confirmLeaveStep) {
                    setConfirmLeaveStep(true);
                    return;
                  }
                  setConfirmLeaveStep(false);
                  void onLeaveOrEndRoom();
                }}
                className={`min-h-[66px] px-1.5 py-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform shadow-lg ${
                  confirmLeaveStep
                    ? 'bg-amber-400 border-amber-200 text-slate-950'
                    : 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white'
                }`}
              >
                <PhoneOff className="w-6 h-6 shrink-0" />
                <span className="text-sm sm:text-base font-extrabold leading-none whitespace-nowrap">
                  {confirmLeaveStep ? '再按離開' : '掛斷'}
                </span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ==================== RIGHT COLUMN: INVITED FRIENDS & FAMILY CARD LIST ==================== */}
      <aside className="lg:col-span-4 xl:col-span-3 min-w-0 max-w-full overflow-x-clip border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-900/95 flex flex-col lg:max-h-[calc(100dvh-3.5rem)]">
        {/* Right Rail Header */}
        <div className="p-3.5 sm:p-4 border-b border-slate-800 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-white inline-flex items-center gap-2 min-w-0">
              <Users className="w-5 h-5 text-emerald-400 shrink-0" />
              <span className="truncate">親朋好友清單 ({remoteFriends.length})</span>
            </h2>
            <button
              type="button"
              onClick={onOpenQrInvite}
              className="min-h-[40px] px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-300 text-sm font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
            >
              ＋ 邀人
            </button>
          </div>

          <p className="text-sm text-slate-300 leading-snug">
            點選任一位親友卡片，立即請到正中間進行雙向對話；未選中者自動消音不吵雜。
          </p>

          {/* Clear Mute-Others Control */}
          <button
            type="button"
            onClick={() => setMuteUnselectedOthers((v) => !v)}
            className={`w-full min-h-[44px] px-3 rounded-xl border text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              muteUnselectedOthers
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            {muteUnselectedOthers ? (
              <>
                <VolumeX className="w-4 h-4 shrink-0" />
                <span>未邀對話者：自動消音中</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>目前全員出聲（點此改自動消音）</span>
              </>
            )}
          </button>
        </div>

        {/* Scrollable Cards of Invited Friends & Relatives */}
        <div className="bf-card-scroll-area bf-scroll-y flex-1 p-3 space-y-3 max-h-[55dvh] lg:max-h-none">
          {remoteFriends.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/70 p-5 text-center space-y-3">
              <div className="text-base font-extrabold text-white">
                目前還沒有親友進來
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                按下「邀請親友」讓家人掃碼或傳 LINE，進來後就會排在右邊清單，點誰就能和誰一對一清楚聊天！
              </p>
              <button
                type="button"
                onClick={onOpenQrInvite}
                className="w-full min-h-[50px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow"
              >
                <QrCode className="w-5 h-5 shrink-0" />
                <span>顯示掃碼邀請親友</span>
              </button>
            </div>
          ) : (
            remoteFriends.map((friend) => {
              const isSelected = friend.peerId === activeDialoguePeerId;
              // Audio routing rule:
              // - If selected: audio plays in the CENTER stage, so thumbnail MUST stay muted (no echo!)
              // - If NOT selected: muted when muteUnselectedOthers is true (其他未邀請者為消音);
              //   only plays if user explicitly turned off auto-mute AND speaker is not muted.
              const cardMuted = isSelected || muteUnselectedOthers || speakerMuted;

              return (
                <div
                  key={friend.peerId}
                  className={`rounded-2xl border-2 overflow-hidden transition-all min-w-0 max-w-full ${
                    isSelected
                      ? 'border-emerald-400 bg-emerald-950/35 shadow-lg'
                      : 'border-slate-800 bg-slate-950 hover:border-emerald-500/60'
                  }`}
                >
                  {/* Clickable Thumbnail */}
                  <button
                    type="button"
                    onClick={() =>
                      setActiveDialoguePeerId((prev) =>
                        prev === friend.peerId ? null : friend.peerId
                      )
                    }
                    className="w-full text-left cursor-pointer block"
                  >
                    <div className="relative w-full aspect-[16/10] bg-black overflow-hidden">
                      <SeniorVideoSurface
                        stream={remoteStreams[friend.peerId] || null}
                        muted={cardMuted}
                        speakerVolume={speakerVolume}
                        displayName={friend.displayName}
                        micMuted={friend.micMuted}
                        camOff={friend.camOff}
                        screenSharing={friend.screenSharing}
                        handRaised={friend.handRaised}
                        videoFilter={remoteVideoFilter}
                        beautyPreset={remoteBeautyPreset}
                        compactCard
                        silencedBadge={
                          !isSelected && muteUnselectedOthers ? '未邀對話 · 已消音' : null
                        }
                      />
                    </div>
                  </button>

                  {/* Card Footer Action */}
                  <div className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <div className="text-base font-extrabold text-white truncate">
                          {friend.displayName}
                        </div>
                        <div
                          className={`text-sm font-bold mt-0.5 ${
                            isSelected
                              ? 'text-emerald-300'
                              : muteUnselectedOthers
                              ? 'text-amber-300'
                              : 'text-slate-300'
                          }`}
                        >
                          {isSelected
                            ? '正中間雙向對話中'
                            : muteUnselectedOthers
                            ? '未邀對話 · 已消音'
                            : '旁聽出聲中'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setActiveDialoguePeerId((prev) =>
                          prev === friend.peerId ? null : friend.peerId
                        )
                      }
                      className={`w-full min-h-[48px] px-3 rounded-xl text-base font-extrabold cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-slate-800 hover:bg-slate-700 border border-emerald-400/60 text-emerald-200'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow'
                      }`}
                    >
                      {isSelected ? '移回右側（結束對話）' : '請到正中間雙向對話'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* MOBILE HAMBURGER (☰) CONTROLS & RESIZE DIALOG */}
      {!isDesktopViewport && mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="手機功能與調整對話框大小選單"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center p-2"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[86dvh]"
          >
            {/* Dialog Header */}
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-lg font-extrabold text-white">
                <Menu className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>功能選單與調整大小</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="關閉功能選單"
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* 1. Video Box Size Controls */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-extrabold text-white">對話框大小調整</span>
                  <span className="text-sm font-extrabold text-emerald-300 tabular-nums">
                    {mobileCustomDims
                      ? `自訂 ${mobileCustomDims.width} × ${mobileCustomDims.height}`
                      : sizeSpec.label}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={!mobileCustomDims && !canZoomOut}
                    onClick={handleZoomOut}
                    className="min-h-[48px] px-2 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-35 border border-slate-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>縮小畫面</span>
                  </button>
                  <button
                    type="button"
                    disabled={!mobileCustomDims && !canZoomIn}
                    onClick={handleZoomIn}
                    className="min-h-[48px] px-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-slate-950 text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow"
                  >
                    <ZoomIn className="w-4 h-4 shrink-0" />
                    <span>放大畫面</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleFullSize}
                    className="min-h-[48px] px-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {panelSize === 'full' && !mobileCustomDims ? (
                      <>
                        <Minimize2 className="w-4 h-4 shrink-0" />
                        <span>恢復 6 吋</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-4 h-4 shrink-0" />
                        <span>滿版最大</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 2. Call Controls */}
              <div className="space-y-2.5 pt-3 border-t border-slate-800">
                <div className="text-base font-extrabold text-white">通話控制</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleMic}
                    className={`min-h-[54px] px-3 rounded-2xl border-2 text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${
                      micMuted
                        ? 'bg-rose-600 border-rose-400 text-white'
                        : 'bg-slate-950 border-emerald-500/70 text-white'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-emerald-400" />}
                    <span>{micMuted ? '已靜音（點此開麥）' : '說話中（點此靜音）'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleCam}
                    className={`min-h-[54px] px-3 rounded-2xl border-2 text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${
                      camOff
                        ? 'bg-rose-600 border-rose-400 text-white'
                        : 'bg-slate-950 border-emerald-500/70 text-white'
                    }`}
                  >
                    {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5 text-emerald-400" />}
                    <span>{camOff ? '鏡頭已關' : '鏡頭開啟中'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleSpeakerMuted}
                    className={`min-h-[54px] px-3 rounded-2xl border-2 text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${
                      speakerMuted
                        ? 'bg-amber-500 border-amber-300 text-slate-950'
                        : 'bg-slate-950 border-slate-700 text-white'
                    }`}
                  >
                    {speakerMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5 text-sky-400" />}
                    <span>{speakerMuted ? '喇叭已靜音' : '喇叭聽得到'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmLeaveStep) {
                        setConfirmLeaveStep(true);
                        return;
                      }
                      setConfirmLeaveStep(false);
                      setMobileMenuOpen(false);
                      void onLeaveOrEndRoom();
                    }}
                    className={`min-h-[54px] px-3 rounded-2xl border-2 text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${
                      confirmLeaveStep
                        ? 'bg-amber-400 border-amber-200 text-slate-950'
                        : 'bg-rose-600 border-rose-400 text-white'
                    }`}
                  >
                    <PhoneOff className="w-5 h-5" />
                    <span>{confirmLeaveStep ? '再按一次離開' : '掛斷離開'}</span>
                  </button>
                </div>
              </div>

              {/* 3. Shopping Rear Camera & Photo */}
              <div className="space-y-2.5 pt-3 border-t border-slate-800">
                <div className="text-base font-extrabold text-white">購物鏡頭與拍照</div>
                <div className="grid grid-cols-1 gap-2">
                  {onToggleCameraFacing && (
                    <button
                      type="button"
                      disabled={switchingCamera}
                      onClick={() => {
                        void onToggleCameraFacing();
                        setMobileMenuOpen(false);
                      }}
                      className={`min-h-[52px] px-4 rounded-2xl border-2 text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                        isRearCamera
                          ? 'bg-amber-400 border-amber-200 text-slate-950'
                          : 'bg-sky-600 border-sky-400 text-white'
                      }`}
                    >
                      <SwitchCamera className="w-5 h-5 shrink-0" />
                      <span>
                        {switchingCamera
                          ? '正在切換鏡頭...'
                          : isRearCamera
                          ? '後鏡頭購物中 · 點此切回自拍'
                          : '切換後鏡頭（幫家人購物直播）'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setPhotoModalOpen(true);
                    }}
                    className="min-h-[52px] px-4 rounded-2xl border-2 border-rose-400 bg-rose-600 hover:bg-rose-500 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-5 h-5 shrink-0" />
                    <span>
                      {isRearCamera ? '拍商品清晰照給家人' : '拍回春美照（免費存相簿）'}
                    </span>
                  </button>

                  {onStartRecording && onStopRecording && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <SessionRecordButton
                        isRecording={isRecording}
                        isPaused={isRecordingPaused}
                        elapsedSec={recordingSeconds}
                        saving={recordingSaving}
                        variant="senior"
                        onStart={() => {
                          onStartRecording();
                          setMobileMenuOpen(false);
                        }}
                        onPauseOrResume={onPauseOrResumeRecording}
                        onStop={() => {
                          onStopRecording();
                          setMobileMenuOpen(false);
                        }}
                      />
                      {onOpenReplayCenter && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            onOpenReplayCenter();
                          }}
                          className="min-h-[52px] flex-1 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          <Film className="w-5 h-5 text-emerald-400 shrink-0" />
                          <span>
                            看回放{recordingCount > 0 ? ` (${recordingCount})` : ''}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 4. Live Rejuvenation Beauty Filter */}
              <div className="space-y-2.5 pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>即時回春美顏</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setApplyBeautyToAll((v) => !v)}
                    className="min-h-[38px] px-3 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    {applyBeautyToAll ? '套用：雙方美顏' : '套用：僅我自己'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {YOUTH_BEAUTY_ORDER.map((presetId) => {
                    const preset = YOUTH_BEAUTY_PRESETS[presetId];
                    const active = youthBeautyPreset === presetId;
                    return (
                      <button
                        key={presetId}
                        type="button"
                        onClick={() => setYouthBeautyPreset(presetId)}
                        className={`min-h-[46px] px-3 rounded-xl border text-base font-extrabold cursor-pointer ${
                          active
                            ? 'bg-amber-400 border-amber-200 text-slate-950 shadow'
                            : 'bg-slate-950 border-slate-700 text-slate-200'
                        }`}
                      >
                        {preset.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Invite & Mode Switch */}
              <div className="space-y-2.5 pt-3 border-t border-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenQrInvite();
                    }}
                    className="min-h-[48px] px-3 rounded-xl bg-emerald-500 text-slate-950 text-base font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-5 h-5 shrink-0" />
                    <span>邀請親友</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onSwitchToProMode();
                    }}
                    className="min-h-[48px] px-3 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-base font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>切換專業版</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Footer Close CTA */}
            <div className="p-3 border-t border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full min-h-[50px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-white text-base font-extrabold cursor-pointer"
              >
                完成並回到視訊畫面
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Free Local Multi-Pass Portrait Rejuvenation / Product Confirmation Photo Modal */}
      <SeniorYouthPhotoModal
        open={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        localStream={localStream}
        myName={me?.displayName || '我'}
        partnerStream={
          activeDialoguePeer ? remoteStreams[activeDialoguePeer.peerId] || null : null
        }
        partnerName={activeDialoguePeer?.displayName || null}
        isRearShoppingCamera={isRearCamera}
      />
    </div>
  );
};
