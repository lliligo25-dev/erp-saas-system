import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Hand,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  QrCode,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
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
}) => {
  const [panelSize, setPanelSize] = useState<SeniorPanelSize>('medium');
  const [activeDialoguePeerId, setActiveDialoguePeerId] = useState<string | null>(null);
  // Strict default: unselected relatives/friends are muted (其他未邀請者為消音)
  const [muteUnselectedOthers, setMuteUnselectedOthers] = useState(true);
  const [youthBeautyPreset, setYouthBeautyPreset] = useState<YouthBeautyPresetId>('natural');
  const [applyBeautyToAll, setApplyBeautyToAll] = useState(true);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [confirmLeaveStep, setConfirmLeaveStep] = useState(false);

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
    if (canZoomIn) {
      setPanelSize(PANEL_SIZE_ORDER[currentSizeIndex + 1]);
    }
  };

  const handleZoomOut = () => {
    if (canZoomOut) {
      setPanelSize(PANEL_SIZE_ORDER[currentSizeIndex - 1]);
    }
  };

  const handleToggleFullSize = () => {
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
          </div>
        </div>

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
            <div className="w-full max-w-3xl rounded-2xl bg-emerald-950/55 border border-emerald-500/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm sm:text-base font-extrabold text-emerald-200">
                雙向對話中：{activeDialoguePeer.displayName} ⇄ {me?.displayName || '我'}
                {muteUnselectedOthers && remoteFriends.length > 1 && (
                  <span className="text-amber-200 font-bold ml-2">
                    （其餘 {remoteFriends.length - 1} 位未邀對話已消音）
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveDialoguePeerId(null)}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-400/50 text-white text-sm font-extrabold cursor-pointer whitespace-nowrap"
              >
                結束單獨對話
              </button>
            </div>
          )}

          {/* Adjustable Green-Framed Phone / Stage Container */}
          <div
            className={`${sizeSpec.frameClass} max-w-full border-2 border-emerald-400/90 p-[3px] bg-black shadow-[0_18px_50px_rgba(0,0,0,0.85)] transition-all duration-200`}
          >
            <div
              className={`relative w-full h-full ${sizeSpec.innerRadiusClass} border border-emerald-300/35 ring-1 ring-inset ring-white/20 overflow-hidden bg-black`}
            >
              {activeDialoguePeer ? (
                showSideBySideDialogue ? (
                  /* Desktop Enlarged Two-Way Dialogue: Crisp Side-by-Side Face-to-Face */
                  <div className="w-full h-full grid grid-cols-1 sm:grid-cols-2 gap-0.5 bg-slate-900">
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
                  /* Compact 6-inch Two-Way Dialogue: Full-Bleed Partner + Self Corner Window */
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
                      <div className="absolute top-3 right-3 z-20 w-24 h-32 sm:w-28 sm:h-36 rounded-2xl overflow-hidden border-2 border-emerald-400/90 shadow-xl bg-black">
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
                /* No Friend Selected Yet: Show Local Host/Self Full-Bleed Clearly */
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
                        ? '請點選右側親友卡片進入正中間雙向對話'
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
                )
              )}
            </div>
          </div>

          {/* VIDEO PANEL SIZE ADJUSTMENT BAR RIGHT BELOW VIDEO (放大 / 縮小按鈕可調) */}
          <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/95 p-2 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={!canZoomOut}
              onClick={handleZoomOut}
              className="min-h-[48px] px-4 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-35 border border-slate-700 text-white text-base font-extrabold inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
            >
              <ZoomOut className="w-5 h-5 text-sky-400 shrink-0" />
              <span>縮小畫面</span>
            </button>

            <span className="px-3 text-sm sm:text-base font-extrabold text-emerald-300 tabular-nums whitespace-nowrap">
              {sizeSpec.label}
            </span>

            <button
              type="button"
              disabled={!canZoomIn}
              onClick={handleZoomIn}
              className="min-h-[48px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 text-slate-950 text-base font-extrabold inline-flex items-center gap-2 cursor-pointer shadow active:scale-95 transition-transform"
            >
              <ZoomIn className="w-5 h-5 shrink-0" />
              <span>放大畫面</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFullSize}
              className="min-h-[48px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-base font-extrabold inline-flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
            >
              {panelSize === 'full' ? (
                <>
                  <Minimize2 className="w-5 h-5 shrink-0" />
                  <span>恢復 6 吋</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-5 h-5 shrink-0" />
                  <span>滿版最大</span>
                </>
              )}
            </button>
          </div>

          {/* LIVE YOUTH BEAUTY FILTER & FREE REJUVENATION PHOTO BAR */}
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
        </div>

        {/* Always-Visible Thumb Zone: Rear Shopping Camera + Photo + 4 Giant Bottom Controls */}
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
