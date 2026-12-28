/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  AudioLines,
  Baby,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Cloud,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Film,
  Gauge,
  Globe,
  Heart,
  HeartHandshake,
  LayoutGrid,
  Maximize2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Pin,
  QrCode,
  Radio,
  RefreshCw,
  Send,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Store,
  Sun,
  SwitchCamera,
  Tv,
  UserCheck,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LightBoxMediaItem } from '../../services/lightBoxMediaStore';
import { renderVirtualStudioSource } from '../../services/lightBoxCanvasEngine';
import { OFFICIAL_SHARED_APP_URL } from '../../services/rolePortalUrlService';
import {
  buildBeautyVideoFilter,
  DEFAULT_BEAUTY_LIGHT,
  getPipDimensions,
  getSignalQuality,
  getSplitGridRowsStyle,
  playLiveChime,
  type BeautyLightSettings,
  type ChatFontSizePreset,
  type ChatOpacityPreset,
  type MobileVideoLayoutMode,
  type PipSizePreset,
  type SplitRatioPreset,
} from './liveRoomAudioAndHelpers';
import { LiveStudioPreferencesSheet } from './LiveStudioPreferencesSheet';
import {
  buildCinemaStageRemoteFilter,
  buildTunerVideoFilter,
  CINEMA_MASTER_PRESET_STATE,
  CinemaGpuFilterDefs,
  CinemaStageVisualOverlay,
  combineCssFilters,
  DEFAULT_VIDEO_TUNER_STATE,
  DesktopVideoTunerPanel,
  type CinemaGradeMode,
  type VideoTunerState,
} from '../video/DesktopVideoTunerPanel';
import { AudioAntiEchoPanel } from '../video/AudioAntiEchoPanel';
import {
  PosStyleDrawersAndModals,
  PosStyleEditBanner,
  PosStyleTopBar,
  useStudioPosState,
  type PosStyleExtraAction,
  type PosStyleTabItem,
} from '../video/PosStyleStudioChrome';
import {
  buildCleanAudioConstraints,
  DEFAULT_VOICE_DSP_CONFIG,
  VoiceCleanDspSession,
  type VoiceDspConfig,
} from '../../services/voiceAudioDsp';
import {
  LiveTutorialAcademyModal,
  type TutorialAcademyTab,
} from '../tutorials/LiveTutorialAcademyModal';
import { SessionRecordButton } from '../video/SessionRecordButton';
import { SessionReplayCenter } from '../video/SessionReplayCenter';
import { PersonalMonthlyBundleModal } from '../video/PersonalMonthlyBundleModal';
import {
  formatRecDuration,
  listSessionRecordings,
  subscribeSessionRecordings,
  useSessionRecorder,
  type RecordingVideoSource,
} from '../../services/sessionRecordingStore';
import type { TutorialLessonId } from '../tutorials/tutorialCurriculum';
import {
  CloudflareRealtimeSfuTransport,
  fetchSfuProvidersStatus,
  LiveKitSfuTransport,
  type CloudflarePeerTrackBundle,
  type LiveSfuEngine,
  type LiveSfuEnginePreference,
  type SfuProvidersStatus,
  type UnifiedSfuTransport,
} from '../../services/liveSfuClient';
import { buildAuthHeaders } from '../../services/confidentialApiClient';
import {
  LightBoxSubscriptionCard,
  type LightBoxSubscriptionSnapshot,
} from './LightBoxSubscriptionCard';
import {
  LiveCommerceCardWall,
  type StageCardOrderPayload,
  type StageCardUpdatePayload,
} from './LiveCommerceCardWall';
import {
  EVENT_THEATER_PRESETS,
  extractYoutubeVideoId,
  YoutubeTheaterStage,
} from './YoutubeTheaterStage';

export type LiveRoomScenario =
  | 'live_commerce'
  | 'elder_care'
  | 'baby_watch'
  | 'personal_shop'
  | 'meeting'
  | 'event_theater';

export type LiveParticipantRole = 'host' | 'cohost' | 'viewer';

interface LiveRoomParticipant {
  peerId: string;
  displayName: string;
  role: LiveParticipantRole;
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
  cameraLabel?: string;
  featuredItemTitle?: string;
  featuredItemPrice?: number;
  featuredItemStock?: string;
  referralCode?: string;
  cardOrderCount?: number;
}

interface LiveChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  role: LiveParticipantRole | 'system';
  text: string;
  isOrderPlusOne?: boolean;
  productTitle?: string;
  createdAt: string;
}

interface LivePinnedProduct {
  id: string;
  title: string;
  price: number;
  note: string;
  imageUrl?: string;
  orderCount: number;
  updatedAt: string;
}

interface LiveCohostRequest {
  peerId: string;
  displayName: string;
  mediaKind: 'video' | 'audio';
  requestedAt: string;
}

interface PublicLiveRoomSnapshot {
  roomId: string;
  title: string;
  scenario: LiveRoomScenario;
  hostPeerId: string;
  hostName: string;
  autoApproveCohost: boolean;
  createdAt: string;
  participants: LiveRoomParticipant[];
  cohostRequests: LiveCohostRequest[];
  pinnedProduct: LivePinnedProduct | null;
  chat: LiveChatMessage[];
  likeCount?: number;
  sfuEngine?: LiveSfuEngine;
  cloudflareTracks?: Record<string, CloudflarePeerTrackBundle>;
  broadcastMode?: 'webrtc' | 'youtube_theater';
  youtubeVideoId?: string | null;
  eventTypeLabel?: string;
  disableCohost?: boolean;
  checkedInUsers?: Array<{ peerId: string; displayName: string; checkedInAt: string }>;
}

export interface LightBoxLiveRoomViewProps {
  /** If provided (e.g. from ?portal=live&room=LIVE-XXXXXX), opens directly in viewer join mode */
  initialRoomId?: string;
  /** Fixed room ID for a Department Mall Counter host (e.g. MALL-B101) */
  presetRoomId?: string;
  presetTitle?: string;
  presetScenario?: LiveRoomScenario;
  presetProduct?: {
    title: string;
    price: number;
    note: string;
    imageUrl?: string;
  } | null;
  defaultDisplayName?: string;
  /** Independent member / operator key for LightBox NT$200/500 subscription & 100GB quota metering */
  accountKey?: string;
  /** True when HQ supervisor enters a live Mall booth in silent patrol mode */
  supervisorMode?: boolean;
  /** Optional Starlight Mall booth ID so orders inside the live room also sync into ERP booth orders */
  mallBoothId?: string;
  /** Optional Starlight Mall booth owner/referrer code */
  mallOwnerCode?: string;
  latestItem?: LightBoxMediaItem | null;
  /** Optional callback to grab the live optical LightBox canvas+mic stream when embedded in LightBox */
  getLightBoxHostStream?: () => MediaStream | null;
  onExit?: () => void;
  onPhaseChange?: (phase: 'lobby' | 'connecting' | 'live') => void;
  exitLabel?: string;
  isSenior?: boolean;
}

const SCENARIO_PRESETS: Array<{
  id: LiveRoomScenario;
  label: string;
  shortLabel: string;
  defaultTitle: string;
  desc: string;
  autoApproveDefault: boolean;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'live_commerce',
    label: '直播帶貨／團購喊單',
    shortLabel: '直播帶貨',
    defaultTitle: '光匣精選直播帶貨間',
    desc: '即時掛載精選商品卡、+1 喊單統計，也能邀客人上麥試看實品',
    autoApproveDefault: false,
    icon: ShoppingBag,
  },
  {
    id: 'elder_care',
    label: '長者日常關懷視訊',
    shortLabel: '長者關懷',
    defaultTitle: '家人日常關懷視訊間',
    desc: '超大字體＋免複雜設定，掃 QR Code 一按立刻與長輩面對面視訊聊天',
    autoApproveDefault: true,
    icon: HeartHandshake,
  },
  {
    id: 'baby_watch',
    label: '看嬰兒／居家守護',
    shortLabel: '看嬰兒守護',
    defaultTitle: '寶寶即時守護視訊間',
    desc: '全天候即時觀看寶寶與居家動態，支援一鍵雙向語音安撫',
    autoApproveDefault: true,
    icon: Baby,
  },
  {
    id: 'personal_shop',
    label: '1 對 1 視訊採買看貨',
    shortLabel: '1對1採買',
    defaultTitle: '1 對 1 專人視訊採買間',
    desc: '專人帶逛實拍挑貨，雙方開鏡頭即時對話確認規格再下單',
    autoApproveDefault: true,
    icon: Store,
  },
  {
    id: 'meeting',
    label: '家庭／團隊線上開會',
    shortLabel: '線上開會',
    defaultTitle: '團隊與家庭線上會議室',
    desc: '支援最多 4 人同時開鏡頭視訊對話、40 人在線旁聽與留言討論',
    autoApproveDefault: true,
    icon: Briefcase,
  },
  {
    id: 'event_theater',
    label: '大型活動／比賽劇院轉播（YouTube 4K）',
    shortLabel: '4K 劇院轉播',
    defaultTitle: '年度賽事・4K 劇院實況轉播',
    desc: '比賽轉播、會員大會、公司交接典禮專用！貼上 YouTube 直播或錄影網址，一鍵純單向 4K 轉播＋免費雲端留檔＋線上簽到',
    autoApproveDefault: false,
    icon: Tv,
  },
];

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
};

export type LiveQualityPreset = 'ultra_low' | 'hd_balanced' | 'uhd_1080p';

interface QualityPresetConfig {
  id: LiveQualityPreset;
  label: string;
  shortLabel: string;
  specLabel: string;
  desc: string;
  width: number;
  height: number;
  frameRate: number;
  maxBitrate: number;
  degradationPreference: RTCDegradationPreference;
  contentHint: 'motion' | 'detail';
  playoutDelaySec: number;
  jitterBufferMs: number;
}

const QUALITY_PRESET_CONFIG: Record<LiveQualityPreset, QualityPresetConfig> = {
  ultra_low: {
    id: 'ultra_low',
    label: '極速零延遲',
    shortLabel: '極速',
    specLabel: '720p · 30fps · 2.0M',
    desc: '將緩衝壓至 30ms 並優先維持流暢 30fps，最適合雙向視訊通話、長輩照護與即時對話。',
    width: 1280,
    height: 720,
    frameRate: 30,
    maxBitrate: 2_000_000,
    degradationPreference: 'maintain-framerate',
    contentHint: 'motion',
    playoutDelaySec: 0.03,
    jitterBufferMs: 30,
  },
  hd_balanced: {
    id: 'hd_balanced',
    label: '高清流暢 720p（推薦）',
    shortLabel: '高清',
    specLabel: '720p · 30fps · 2.8M',
    desc: '兼顧清晰度與零殘影 30fps 動作流暢度，桌機與手機室內鏡頭最穩最清晰。',
    width: 1280,
    height: 720,
    frameRate: 30,
    maxBitrate: 2_800_000,
    degradationPreference: 'balanced',
    contentHint: 'motion',
    playoutDelaySec: 0.04,
    jitterBufferMs: 40,
  },
  uhd_1080p: {
    id: 'uhd_1080p',
    label: '超清 1080p',
    shortLabel: '1080p',
    specLabel: '1080p · 30fps · 4.0M',
    desc: '適合光線充足之高階鏡頭與商品細節特寫帶貨，兼顧 1080p 銳利度與流暢動態。',
    width: 1920,
    height: 1080,
    frameRate: 30,
    maxBitrate: 4_000_000,
    degradationPreference: 'balanced',
    contentHint: 'motion',
    playoutDelaySec: 0.05,
    jitterBufferMs: 50,
  },
};

const QUALITY_PRESET_ORDER: LiveQualityPreset[] = ['ultra_low', 'hd_balanced', 'uhd_1080p'];

function getDefaultQualityForScenario(sc: LiveRoomScenario): LiveQualityPreset {
  return sc === 'live_commerce' || sc === 'personal_shop' ? 'hd_balanced' : 'ultra_low';
}

function applyTrackContentHints(stream: MediaStream, preset: LiveQualityPreset): void {
  const cfg = QUALITY_PRESET_CONFIG[preset];
  stream.getVideoTracks().forEach((track) => {
    try {
      if ('contentHint' in track) {
        (track as MediaStreamTrack & { contentHint: string }).contentHint = cfg.contentHint;
      }
    } catch {
      // ignore unsupported browsers
    }
  });
  stream.getAudioTracks().forEach((track) => {
    try {
      if ('contentHint' in track) {
        (track as MediaStreamTrack & { contentHint: string }).contentHint = 'speech';
      }
    } catch {
      // ignore unsupported browsers
    }
  });
}

function preferHardwareLowLatencyCodec(pc: RTCPeerConnection): void {
  try {
    if (
      typeof RTCRtpSender === 'undefined' ||
      typeof RTCRtpSender.getCapabilities !== 'function'
    ) {
      return;
    }
    const caps = RTCRtpSender.getCapabilities('video');
    if (!caps?.codecs || caps.codecs.length === 0) return;
    const h264 = caps.codecs.filter((c) => c.mimeType.toLowerCase() === 'video/h264');
    const vp8 = caps.codecs.filter((c) => c.mimeType.toLowerCase() === 'video/vp8');
    const rest = caps.codecs.filter(
      (c) =>
        c.mimeType.toLowerCase() !== 'video/h264' &&
        c.mimeType.toLowerCase() !== 'video/vp8'
    );
    const prioritized = [...h264, ...vp8, ...rest];
    pc.getTransceivers().forEach((transceiver) => {
      const kind = transceiver.sender?.track?.kind || transceiver.receiver?.track?.kind;
      if (kind === 'video' && typeof transceiver.setCodecPreferences === 'function') {
        try {
          transceiver.setCodecPreferences(prioritized);
        } catch {
          // ignore codec preference restrictions on specific browsers
        }
      }
    });
  } catch {
    // ignore unsupported browsers
  }
}

async function applySenderQualityParameters(
  pc: RTCPeerConnection,
  preset: LiveQualityPreset
): Promise<void> {
  const cfg = QUALITY_PRESET_CONFIG[preset];
  const senders = pc.getSenders();
  for (const sender of senders) {
    if (!sender.track || sender.track.kind !== 'video') continue;
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      params.degradationPreference = cfg.degradationPreference;
      params.encodings[0] = {
        ...params.encodings[0],
        maxBitrate: cfg.maxBitrate,
        maxFramerate: cfg.frameRate,
        scaleResolutionDownBy: 1,
        priority: 'high',
        networkPriority: 'high',
      };
      await sender.setParameters(params);
    } catch {
      // ignore transient setParameters rejections while negotiating
    }
  }
}

function applyLowLatencyReceiverHints(
  receiver: RTCRtpReceiver | null | undefined,
  preset: LiveQualityPreset
): void {
  if (!receiver) return;
  const cfg = QUALITY_PRESET_CONFIG[preset];
  const ext = receiver as RTCRtpReceiver & {
    playoutDelayHint?: number;
    jitterBufferTarget?: number;
  };
  try {
    if ('playoutDelayHint' in ext) {
      ext.playoutDelayHint = cfg.playoutDelaySec;
    }
  } catch {
    // ignore
  }
  try {
    if ('jitterBufferTarget' in ext) {
      ext.jitterBufferTarget = cfg.jitterBufferMs;
    }
  } catch {
    // ignore
  }
}

const LIVE_PUBLIC_ORIGIN_STORAGE_KEY = 'erp_lightbox_live_public_origin_v1';

function isPrivateAiStudioDevHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return /^ais-dev-/.test(host) || host === 'localhost' || host === '127.0.0.1';
}

function normalizeLiveOrigin(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.hostname.toLowerCase().includes('script.google.com')) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function loadSavedPublicLiveOrigin(): string {
  try {
    const saved = localStorage.getItem(LIVE_PUBLIC_ORIGIN_STORAGE_KEY);
    if (saved) {
      const normalized = normalizeLiveOrigin(saved);
      if (normalized && !/ais-dev-/i.test(normalized)) return normalized;
    }
  } catch {
    // ignore storage errors
  }
  return OFFICIAL_SHARED_APP_URL;
}

function getLiveWebSocketUrl(baseOrigin?: string): string {
  const targetOrigin =
    baseOrigin && normalizeLiveOrigin(baseOrigin)
      ? normalizeLiveOrigin(baseOrigin)!
      : window.location.origin;
  const parsed = new URL(targetOrigin);
  const protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${parsed.host}/ws/live`;
}

function formatElapsed(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

type TileNameplatePosition = 'top-left' | 'bottom-left' | 'beside-pip';

function getNameplatePositionClass(pos: TileNameplatePosition, compact: boolean): string {
  if (compact) return 'bottom-1.5 left-1.5 right-1.5';
  if (pos === 'bottom-left') return 'bottom-2.5 left-2.5 max-w-[78%]';
  if (pos === 'beside-pip') return 'top-[68px] left-[124px] max-w-[48%]';
  return 'top-2.5 left-2.5 max-w-[78%]';
}

interface SignalStrengthBarsProps {
  bars: 0 | 1 | 2 | 3 | 4;
  colorClass: string;
  label?: string;
}

const SignalStrengthBars: React.FC<SignalStrengthBarsProps> = ({ bars, colorClass, label }) => {
  const heights = ['h-1.5', 'h-2', 'h-2.5', 'h-3'];
  return (
    <span
      className={`inline-flex items-end gap-[2px] ${colorClass}`}
      title={label ? `訊號狀態：${label}` : undefined}
      aria-label={label ? `訊號狀態 ${label}` : '連線訊號'}
    >
      {heights.map((h, idx) => (
        <span
          key={h}
          className={`w-[2.5px] rounded-full ${h} ${
            idx < bars ? 'bg-current' : 'bg-white/25'
          }`}
        />
      ))}
    </span>
  );
};

interface RemoteVideoTileProps {
  stream: MediaStream;
  label: string;
  badge: string;
  isMutedAudio: boolean;
  isPrimary?: boolean;
  remoteCamOff?: boolean;
  remoteMicMuted?: boolean;
  canRevoke?: boolean;
  onRevoke?: () => void;
  fullBleed?: boolean;
  compact?: boolean;
  compactHint?: string;
  showNameplate?: boolean;
  hideOverlayText?: boolean;
  nameplatePosition?: TileNameplatePosition;
  videoFilter?: string;
  speakerVolume?: number;
  onClick?: () => void;
}

const RemoteVideoTile: React.FC<RemoteVideoTileProps> = ({
  stream,
  label,
  badge,
  isMutedAudio,
  isPrimary = false,
  remoteCamOff = false,
  remoteMicMuted = false,
  canRevoke = false,
  onRevoke,
  fullBleed = false,
  compact = false,
  compactHint,
  showNameplate = false,
  hideOverlayText = false,
  nameplatePosition = 'top-left',
  videoFilter,
  speakerVolume = 0.72,
  onClick,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasLiveVideo, setHasLiveVideo] = useState<boolean>(() => {
    const tracks = stream.getVideoTracks();
    return tracks.some((t) => t.readyState === 'live' && t.enabled && !t.muted);
  });

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    let cancelled = false;
    el.muted = isMutedAudio;
    el.volume = Math.max(0, Math.min(1, speakerVolume));
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    const tryPlay = () => {
      if (cancelled) return;
      el.muted = isMutedAudio;
      el.volume = Math.max(0, Math.min(1, speakerVolume));
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (cancelled) return;
          if (!el.muted) {
            el.muted = true;
            el.play().catch(() => {});
          }
        });
      }
    };
    const onReady = () => {
      if (el.videoWidth > 0 && !remoteCamOff) {
        setHasLiveVideo(true);
      }
      tryPlay();
    };
    el.addEventListener('loadedmetadata', onReady);
    el.addEventListener('canplay', onReady);
    tryPlay();
    const rafId = window.requestAnimationFrame(tryPlay);
    const retryId = window.setTimeout(tryPlay, 180);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(retryId);
      el.removeEventListener('loadedmetadata', onReady);
      el.removeEventListener('canplay', onReady);
      try {
        el.pause();
      } catch {
        // ignore
      }
      el.srcObject = null;
    };
  }, [stream, isMutedAudio, speakerVolume, remoteCamOff]);

  useEffect(() => {
    const checkTracks = () => {
      const tracks = stream.getVideoTracks();
      setHasLiveVideo(tracks.some((t) => t.readyState === 'live' && t.enabled && !t.muted));
    };
    checkTracks();
    const tracks = stream.getVideoTracks();
    tracks.forEach((t) => {
      t.addEventListener('mute', checkTracks);
      t.addEventListener('unmute', checkTracks);
      t.addEventListener('ended', checkTracks);
    });
    stream.addEventListener('addtrack', checkTracks);
    stream.addEventListener('removetrack', checkTracks);
    const pollId = window.setInterval(checkTracks, 900);
    return () => {
      window.clearInterval(pollId);
      tracks.forEach((t) => {
        t.removeEventListener('mute', checkTracks);
        t.removeEventListener('unmute', checkTracks);
        t.removeEventListener('ended', checkTracks);
      });
      stream.removeEventListener('addtrack', checkTracks);
      stream.removeEventListener('removetrack', checkTracks);
    };
  }, [stream]);

  const showAudioFallback = remoteCamOff || !hasLiveVideo;
  const shouldRenderNameplate = !hideOverlayText && (!fullBleed || showNameplate);
  const shouldRenderKick = canRevoke && onRevoke && !hideOverlayText && (!fullBleed || showNameplate);
  const posClass = getNameplatePositionClass(nameplatePosition, compact);

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden bg-[#050608] ${
        fullBleed
          ? 'w-full h-full'
          : compact
          ? 'w-full h-full rounded-2xl border-2 border-[#E5A93B]/85 shadow-2xl'
          : `rounded-xl border ${
              isPrimary ? 'border-[#E5A93B]/60' : 'border-[#262B36]'
            } min-h-[200px] sm:min-h-[260px]`
      } ${onClick ? 'cursor-pointer' : ''}`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isMutedAudio}
        style={videoFilter ? { filter: videoFilter } : undefined}
        className={`absolute inset-0 w-full h-full object-cover object-center transform-gpu ${showAudioFallback ? 'opacity-0' : 'opacity-100'}`}
      />

      {showAudioFallback && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center bg-gradient-to-b from-[#131823] to-[#080A0F]">
          <div
            className={`${
              compact ? 'w-10 h-10' : 'w-16 h-16'
            } rounded-full bg-[#E5A93B]/15 border border-[#E5A93B]/65 text-[#E5A93B] flex items-center justify-center shadow-inner`}
          >
            <PhoneCall className={compact ? 'w-4 h-4 animate-pulse' : 'w-7 h-7 animate-pulse'} />
          </div>
          {!compact && (
            <>
              <div className="text-sm font-extrabold text-white truncate max-w-[85%]">{label}</div>
              <div className="text-[11px] font-semibold text-emerald-300">
                語音通話連線中（未開啟鏡頭）
              </div>
            </>
          )}
        </div>
      )}

      {compact && compactHint && (
        <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-bold text-white/90 pointer-events-none">
          {compactHint}
        </div>
      )}

      {compact && canRevoke && onRevoke && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRevoke();
          }}
          className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-rose-600/95 hover:bg-rose-500 text-white text-[9px] font-extrabold cursor-pointer shadow"
        >
          下麥
        </button>
      )}

      {shouldRenderNameplate && (
        <div
          className={`absolute ${posClass} ${
            compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
          } inline-flex items-center gap-1.5 rounded-lg bg-black/70 backdrop-blur-sm border border-white/15 font-bold text-white`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          {!compact && <span className="shrink-0 text-white/85">{badge}</span>}
          <span className="text-[#E5A93B] truncate">{label}</span>
          {remoteMicMuted && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-600/90 text-[9px] text-white shrink-0">
              <MicOff className="w-2.5 h-2.5" />
              {!compact && <span>對方靜音</span>}
            </span>
          )}
          {shouldRenderKick && !compact && fullBleed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRevoke();
              }}
              className="ml-1 px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-extrabold cursor-pointer shrink-0"
            >
              請下麥
            </button>
          )}
        </div>
      )}

      {remoteMicMuted && !shouldRenderNameplate && !hideOverlayText && (
        <div
          className={`absolute ${
            compact ? 'bottom-1.5 right-1.5 p-1' : 'bottom-3 left-3 px-2.5 py-1'
          } rounded-lg bg-rose-600/90 backdrop-blur-sm border border-rose-300/40 text-white text-[11px] font-bold inline-flex items-center gap-1 shadow-md`}
        >
          <MicOff className="w-3.5 h-3.5" />
          {!compact && <span>對方已靜音</span>}
        </div>
      )}

      {canRevoke && onRevoke && !compact && !fullBleed && !hideOverlayText && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRevoke();
          }}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
        >
          請下麥
        </button>
      )}
    </div>
  );
};

interface LocalVideoSurfaceProps {
  stream: MediaStream | null;
  mirrored: boolean;
  camOff: boolean;
  micMuted: boolean;
  roleLabel: string;
  displayName: string;
  isVirtualFallback: boolean;
  videoFilter?: string;
  fullBleed?: boolean;
  compact?: boolean;
  compactHint?: string;
  showNameplate?: boolean;
  hideOverlayText?: boolean;
  nameplatePosition?: TileNameplatePosition;
  onClick?: () => void;
}

const LocalVideoSurface: React.FC<LocalVideoSurfaceProps> = ({
  stream,
  mirrored,
  camOff,
  micMuted,
  roleLabel,
  displayName,
  isVirtualFallback,
  videoFilter,
  fullBleed = false,
  compact = false,
  compactHint,
  showNameplate = false,
  hideOverlayText = false,
  nameplatePosition = 'top-left',
  onClick,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    let cancelled = false;
    el.muted = true;
    if (!stream) {
      el.srcObject = null;
      return;
    }
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    const tryPlay = () => {
      if (cancelled) return;
      el.muted = true;
      void el.play().catch(() => {});
    };
    el.addEventListener('loadedmetadata', tryPlay);
    el.addEventListener('canplay', tryPlay);
    tryPlay();
    const rafId = window.requestAnimationFrame(tryPlay);
    const retryId = window.setTimeout(tryPlay, 180);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(retryId);
      el.removeEventListener('loadedmetadata', tryPlay);
      el.removeEventListener('canplay', tryPlay);
      try {
        el.pause();
      } catch {
        // ignore
      }
      el.srcObject = null;
    };
  }, [stream, camOff]);

  const shouldRenderNameplate = !hideOverlayText && (!fullBleed || showNameplate);
  const posClass = getNameplatePositionClass(nameplatePosition, compact);

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden bg-[#050608] ${
        fullBleed
          ? 'w-full h-full'
          : compact
          ? 'w-full h-full rounded-2xl border-2 border-[#E5A93B]/85 shadow-2xl'
          : 'rounded-xl border-2 border-[#E5A93B]/80 min-h-[220px] sm:min-h-[280px]'
      } ${onClick ? 'cursor-pointer' : ''}`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={videoFilter ? { filter: videoFilter } : undefined}
        className={`absolute inset-0 w-full h-full object-cover object-center transform-gpu ${mirrored ? '-scale-x-100' : ''} ${
          camOff ? 'opacity-20' : ''
        }`}
      />
      {camOff && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-3 text-center text-[#9CA3AF]">
          <VideoOff className={compact ? 'w-6 h-6' : 'w-10 h-10'} />
          <span className={`${compact ? 'text-[10px]' : 'text-sm'} font-bold text-white`}>
            {compact ? '鏡頭已關' : '目前僅語音通話（鏡頭已關閉）'}
          </span>
        </div>
      )}
      {compact && compactHint && (
        <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-bold text-white/90 pointer-events-none">
          {compactHint}
        </div>
      )}
      {shouldRenderNameplate && (
        <div
          className={`absolute ${posClass} ${
            compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
          } inline-flex items-center gap-1.5 rounded-lg bg-black/75 backdrop-blur-sm border border-[#E5A93B]/60 font-bold text-white`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
          {!compact && <span className="shrink-0">{roleLabel}</span>}
          <span className="text-[#E5A93B] truncate">{displayName}</span>
          {!compact && isVirtualFallback && (
            <span className="text-[10px] text-amber-300 shrink-0">· 虛擬棚</span>
          )}
          {micMuted && fullBleed && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-600/90 text-[9px] text-white shrink-0">
              <MicOff className="w-2.5 h-2.5" />
              <span>靜音</span>
            </span>
          )}
        </div>
      )}
      {micMuted && !fullBleed && !hideOverlayText && (
        <div
          className={`absolute ${
            compact ? 'top-1.5 right-1.5 p-1' : 'bottom-2.5 right-2.5 px-2 py-1'
          } rounded-md bg-rose-600/90 text-white text-[11px] font-bold inline-flex items-center gap-1`}
        >
          <MicOff className="w-3.5 h-3.5" />
          {!compact && <span>已靜音</span>}
        </div>
      )}
    </div>
  );
};

export const LightBoxLiveRoomView: React.FC<LightBoxLiveRoomViewProps> = ({
  initialRoomId = '',
  presetRoomId = '',
  presetTitle = '',
  presetScenario,
  presetProduct = null,
  defaultDisplayName = '',
  accountKey = '',
  supervisorMode = false,
  mallBoothId = '',
  mallOwnerCode = '',
  latestItem = null,
  getLightBoxHostStream,
  onExit,
  onPhaseChange,
  exitLabel = '返回',
  isSenior = false,
}) => {
  const cleanInitialRoomId = initialRoomId.trim().toUpperCase();
  const cleanPresetRoomId = presetRoomId.trim().toUpperCase();
  const isMallBoothMode = cleanPresetRoomId.startsWith('MALL-');
  const resolvedAccountKey = useMemo(() => {
    if (accountKey.trim()) return accountKey.trim();
    if (typeof window !== 'undefined') {
      const storageKey = 'lightbox_independent_live_account_v1';
      try {
        const saved = window.localStorage.getItem(storageKey);
        if (saved && saved.trim()) return saved.trim();
        const generated = `MEM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
        window.localStorage.setItem(storageKey, generated);
        return generated;
      } catch {
        return 'MEMBER-GUEST';
      }
    }
    return 'MEMBER-GUEST';
  }, [accountKey]);
  const initialScenarioMeta =
    SCENARIO_PRESETS.find((s) => s.id === presetScenario) || SCENARIO_PRESETS[0];

  // Lobby / Setup State
  const [phase, setPhase] = useState<'lobby' | 'connecting' | 'live'>('lobby');
  const [scenario, setScenario] = useState<LiveRoomScenario>(initialScenarioMeta.id);
  const [roomTitleInput, setRoomTitleInput] = useState(
    presetTitle.trim() || initialScenarioMeta.defaultTitle
  );
  const [displayName, setDisplayName] = useState(
    defaultDisplayName.trim() || (cleanInitialRoomId ? '訪客家人' : '主播')
  );
  const [joinRoomIdInput, setJoinRoomIdInput] = useState(cleanInitialRoomId);
  const [autoApproveCohost, setAutoApproveCohost] = useState(initialScenarioMeta.autoApproveDefault);
  const [theaterYoutubeUrl, setTheaterYoutubeUrl] = useState('');
  const [theaterEventType, setTheaterEventType] = useState<string>('比賽轉播');
  const [theaterDisableCohost, setTheaterDisableCohost] = useState(true);
  const [theaterSidebarHidden, setTheaterSidebarHidden] = useState(false);
  const broadcastModeRef = useRef<'webrtc' | 'youtube_theater'>('webrtc');
  const [roomPreviewInfo, setRoomPreviewInfo] = useState<{
    exists: boolean;
    title?: string;
    hostName?: string;
    scenario?: LiveRoomScenario;
    participantCount?: number;
  } | null>(null);

  // Live Session State
  const [roomState, setRoomState] = useState<PublicLiveRoomSnapshot | null>(null);
  const [myPeerId, setMyPeerId] = useState<string>('');
  const [myRole, setMyRole] = useState<LiveParticipantRole>('viewer');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [stageDisplayMode, setStageDisplayMode] = useState<'stage' | 'catalog'>('stage');
  const [focusedStagePeerId, setFocusedStagePeerId] = useState<string | null>(null);
  const [isDesktopStage, setIsDesktopStage] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Local Media & Call Controls
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [qualityPreset, setQualityPreset] = useState<LiveQualityPreset>(() =>
    getDefaultQualityForScenario(initialScenarioMeta.id)
  );
  const [switchingQuality, setSwitchingQuality] = useState(false);
  const [liveStats, setLiveStats] = useState<{
    width: number;
    height: number;
    fps: number;
    rttMs: number | null;
  } | null>(null);
  const [sfuProviders, setSfuProviders] = useState<SfuProvidersStatus | null>(null);
  const [sfuPreference, setSfuPreference] = useState<LiveSfuEnginePreference>('auto');
  const [subscription, setSubscription] = useState<LightBoxSubscriptionSnapshot | null>(null);
  const [isHqAdmin, setIsHqAdmin] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialLesson, setTutorialLesson] = useState<TutorialLessonId>('tri_engine');
  const [tutorialTab, setTutorialTab] = useState<TutorialAcademyTab>('interactive');
  const [hqWarningBanner, setHqWarningBanner] = useState<{
    message: string;
    issuerName: string;
    issuedAt: string;
    warningCount: number;
  } | null>(null);
  const autoJoinedSupervisorRef = useRef(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [isUsingVirtualFallback, setIsUsingVirtualFallback] = useState(false);
  const [cohostPending, setCohostPending] = useState(false);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  // Mobile Live Studio HUD & Slide-Up Sheet State
  const [cleanMode, setCleanMode] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<
    null | 'chat' | 'people' | 'product' | 'prefs' | 'endConfirm'
  >(null);
  const [prefsInitialTab, setPrefsInitialTab] = useState<
    'layout' | 'light' | 'interact' | 'quality'
  >('layout');
  const [desktopPrefsOpen, setDesktopPrefsOpen] = useState(false);
  const [mobileVideoLayout, setMobileVideoLayout] = useState<MobileVideoLayoutMode>('pip');
  const [splitRatio, setSplitRatio] = useState<SplitRatioPreset>('50_50');
  const [pipSize, setPipSize] = useState<PipSizePreset>('md');
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null);
  const [mobilePipSwapped, setMobilePipSwapped] = useState(false);

  // Simplicity, Elder Mode, Auto-Hide, Chat & Product Customization
  const [elderSimpleMode, setElderSimpleMode] = useState<boolean>(Boolean(isSenior));
  const [autoHideControls, setAutoHideControls] = useState(false);
  const [hudAutoHidden, setHudAutoHidden] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [chatFontSize, setChatFontSize] = useState<ChatFontSizePreset>('md');
  const [chatOpacity, setChatOpacity] = useState<ChatOpacityPreset>('medium');
  const [productCollapsed, setProductCollapsed] = useState(false);
  const [beautyLight, setBeautyLight] = useState<BeautyLightSettings>(() => ({
    ...DEFAULT_BEAUTY_LIGHT,
  }));
  const [videoTunerOpen, setVideoTunerOpen] = useState(false);
  const [videoTunerState, setVideoTunerState] = useState<VideoTunerState>(() => ({
    ...DEFAULT_VIDEO_TUNER_STATE,
  }));
  const [cinemaStageMode, setCinemaStageMode] = useState(false);
  const [cinemaShowSidebar, setCinemaShowSidebar] = useState(false);
  const [compactSixInchMode, setCompactSixInchMode] = useState(true);
  const [compactOrientation, setCompactOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [stageTextExpanded, setStageTextExpanded] = useState(false);
  const [stageSidebarOpen, setStageSidebarOpen] = useState(false);
  // Mobile & Desktop 4-edge three-line (☰) collapsible drawers: Top / Bottom / Left / Right (default all collapsed for pure crisp video)
  const [mobileEdgeTop, setMobileEdgeTop] = useState(false);
  const [mobileEdgeBottom, setMobileEdgeBottom] = useState(false);
  const [mobileEdgeLeft, setMobileEdgeLeft] = useState(false);
  const [mobileEdgeRight, setMobileEdgeRight] = useState(false);
  const [desktopEdgeTop, setDesktopEdgeTop] = useState(false);
  const [desktopEdgeBottom, setDesktopEdgeBottom] = useState(false);
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const [voiceDspConfig, setVoiceDspConfig] = useState<VoiceDspConfig>(() => ({
    ...DEFAULT_VOICE_DSP_CONFIG,
  }));

  // Connection Health, Reconnect & Floating Like Hearts
  const [wsStatus, setWsStatus] = useState<'connected' | 'reconnecting' | 'offline'>('connected');
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [floatingHearts, setFloatingHearts] = useState<
    Array<{ id: string; color: string; drift: number; rightOffset: number; size: number }>
  >([]);

  // Share QR, Public Live Server & Side Panel State (default to official public Render / custom domain for mobile)
  const isPrivateDevHost = useMemo(() => isPrivateAiStudioDevHost(), []);
  const [liveServerMode, setLiveServerMode] = useState<'current' | 'public'>('public');
  const [publicOriginInput, setPublicOriginInput] = useState<string>(() => loadSavedPublicLiveOrigin());
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [sideTab, setSideTab] = useState<'chat' | 'people'>('chat');
  const [chatInput, setChatInput] = useState('');

  // Breakfast POS-style UI state (24 themes, large text, passcode Page Edit Mode)
  const livePos = useStudioPosState(
    'lightbox_live_pos',
    {
      systemTitle: '光匣互動直播・雙向視訊對話間',
      subtitle: '大字順手介面 · 24 色主題 · 6吋清晰舞台 · 掃 QR Code 免安裝即刻連線',
      defaultRoomTitle: initialScenarioMeta.defaultTitle,
      tabLabels: {
        setup: '開播設定',
        join: '房號進入',
        theater: '4K劇院',
        tutorial: '互動教學',
        stage: '6吋舞台',
        catalog: '櫥窗牆',
        chat: '留言單',
        qr: '分享QR',
      },
    },
    'midnight'
  );
  const joinSectionRef = useRef<HTMLElement | null>(null);
  const setupSectionRef = useRef<HTMLElement | null>(null);

  const effectiveLiveOrigin = useMemo(() => {
    if (typeof window === 'undefined') return '';
    if (!isPrivateDevHost || liveServerMode === 'current') {
      return window.location.origin;
    }
    return normalizeLiveOrigin(publicOriginInput) || OFFICIAL_SHARED_APP_URL;
  }, [isPrivateDevHost, liveServerMode, publicOriginInput]);

  useEffect(() => {
    const normalized = normalizeLiveOrigin(publicOriginInput);
    if (normalized && !/ais-dev-/i.test(normalized)) {
      try {
        localStorage.setItem(LIVE_PUBLIC_ORIGIN_STORAGE_KEY, normalized);
      } catch {
        // ignore storage errors
      }
    }
  }, [publicOriginInput]);

  // Host Product Pin Form
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinTitle, setPinTitle] = useState(presetProduct?.title || '');
  const [pinPrice, setPinPrice] = useState(
    presetProduct ? String(presetProduct.price) : '390'
  );
  const [pinNote, setPinNote] = useState(
    presetProduct?.note || '直播間限定優惠，點「我要 +1」立即保留'
  );
  const [pinImageUrl, setPinImageUrl] = useState<string>(presetProduct?.imageUrl || '');

  // Refs for WebSocket, WebRTC, local media & virtual fallback animation
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mobileStageRef = useRef<HTMLDivElement | null>(null);
  const manualMobileLayoutRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const sfuTransportRef = useRef<UnifiedSfuTransport | null>(null);
  const activeSfuEngineRef = useRef<LiveSfuEngine>('mesh');
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamsRef = useRef<Record<string, MediaStream>>({});
  const voiceDspRef = useRef<VoiceCleanDspSession | null>(null);
  const voiceDspConfigRef = useRef<VoiceDspConfig>(voiceDspConfig);
  const ownsLocalStreamRef = useRef<boolean>(false);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const virtualRafRef = useRef<number | null>(null);
  const myPeerIdRef = useRef<string>('');
  const myRoleRef = useRef<LiveParticipantRole>('viewer');
  const roomStateRef = useRef<PublicLiveRoomSnapshot | null>(null);
  const [replayModalOpen, setReplayModalOpen] = useState(false);
  const [replayInitialId, setReplayInitialId] = useState<string | null>(null);
  const [personalBundleOpen, setPersonalBundleOpen] = useState(false);
  const [recordingCount, setRecordingCount] = useState(0);

  useEffect(() => {
    remoteStreamsRef.current = remoteStreams;
  }, [remoteStreams]);

  useEffect(() => {
    const refreshCount = () => {
      void listSessionRecordings().then((rows) => setRecordingCount(rows.length));
    };
    refreshCount();
    return subscribeSessionRecordings(refreshCount);
  }, []);

  const getLiveRecordingSources = useCallback((): RecordingVideoSource[] => {
    const sources: RecordingVideoSource[] = [];
    const snap = roomStateRef.current;
    const role = myRoleRef.current;
    const remotes = remoteStreamsRef.current;

    if (localStreamRef.current && (role === 'host' || role === 'cohost')) {
      sources.push({
        id: 'live-local',
        label:
          role === 'host'
            ? `${snap?.hostName || displayName || '主播'} (主播)`
            : `${displayName || '連麥來賓'} (我)`,
        stream: localStreamRef.current,
        mirror: cameraFacing === 'user',
        isPrimary: role === 'host',
      });
    }

    for (const [peerId, stream] of Object.entries(remotes)) {
      if (!stream) continue;
      const participant = snap?.participants.find((u) => u.peerId === peerId);
      const isHostTile = peerId === snap?.hostPeerId;
      sources.push({
        id: `live-remote-${peerId}`,
        label: participant?.displayName || (isHostTile ? snap?.hostName || '主播現場' : '連麥來賓'),
        stream,
        mirror: false,
        isPrimary: isHostTile,
      });
    }

    return sources;
  }, [displayName, cameraFacing]);

  const liveRecorder = useSessionRecorder(getLiveRecordingSources);
  const liveRecorderRef = useRef(liveRecorder);
  liveRecorderRef.current = liveRecorder;

  const handleStartLiveRecording = useCallback(() => {
    const snap = roomStateRef.current;
    const participants = snap
      ? snap.participants.map((p) => p.displayName).filter(Boolean)
      : [displayName || '主播'];
    const isShoppingRoom = Boolean(mallBoothId) || (snap?.scenario || scenario) === 'live_commerce';
    void liveRecorder.startRecording({
      title: snap?.title || roomTitleInput || (isShoppingRoom ? '購物直播間存檔' : '現場直播存檔'),
      sourceType: isShoppingRoom ? 'shopping_live' : 'live_room',
      roomId: snap?.roomId || 'LIVE',
      hostName: snap?.hostName || displayName || '主播',
      participantNames: participants,
    });
  }, [liveRecorder, roomTitleInput, displayName, mallBoothId, scenario]);
  const phaseRef = useRef<'lobby' | 'connecting' | 'live'>(phase);
  const hostTokenRef = useRef<string>('');
  const activeRoomIdRef = useRef<string>('');
  const intentionalCloseRef = useRef<boolean>(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const chimeEnabledRef = useRef<boolean>(true);
  const prevPendingCountRef = useRef<number>(0);
  const autoHideTimerRef = useRef<number | null>(null);
  const pipDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const qualityPresetRef = useRef<LiveQualityPreset>(
    getDefaultQualityForScenario(initialScenarioMeta.id)
  );
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
    onPhaseChange?.(phase);
  }, [onPhaseChange, phase]);

  // Match CSS `@container lbx-live (min-width: 1024px)` so only ONE stage mounts `<video>` elements
  useEffect(() => {
    const syncStage = (width: number) => {
      if (width > 0) {
        setIsDesktopStage(width >= 1024);
      }
    };
    const el = rootRef.current;
    if (el) {
      syncStage(el.clientWidth || el.getBoundingClientRect().width);
    } else if (typeof window !== 'undefined') {
      syncStage(window.innerWidth);
    }

    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          syncStage(entry.contentRect.width);
        }
      });
      ro.observe(el);
    }

    const handleWindowResize = () => {
      const target = rootRef.current;
      syncStage(target ? target.clientWidth : window.innerWidth);
    };
    window.addEventListener('resize', handleWindowResize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', handleWindowResize);
    };
  }, [phase]);

  useEffect(() => {
    chimeEnabledRef.current = chimeEnabled;
  }, [chimeEnabled]);

  useEffect(() => {
    myPeerIdRef.current = myPeerId;
  }, [myPeerId]);

  useEffect(() => {
    myRoleRef.current = myRole;
  }, [myRole]);

  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  useEffect(() => {
    qualityPresetRef.current = qualityPreset;
  }, [qualityPreset]);

  // Fetch room metadata if landing via QR link (?portal=live&room=...)
  useEffect(() => {
    if (!cleanInitialRoomId) return;
    let alive = true;
    fetch(`/api/live/rooms/${encodeURIComponent(cleanInitialRoomId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!alive) return;
        setRoomPreviewInfo(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [cleanInitialRoomId]);

  // Fetch server-side SFU provider readiness (Cloudflare Realtime / LiveKit Cloud / Built-in P2P)
  useEffect(() => {
    let alive = true;
    void fetchSfuProvidersStatus(effectiveLiveOrigin).then((status) => {
      if (alive && status) {
        setSfuProviders(status);
      }
    });
    return () => {
      alive = false;
    };
  }, [effectiveLiveOrigin]);

  // Fetch independent LightBox member subscription (30d trial / NT$200 / NT$500 + 100GB cap)
  useEffect(() => {
    if (isMallBoothMode || cleanInitialRoomId) return;
    let alive = true;
    const base = effectiveLiveOrigin ? effectiveLiveOrigin.replace(/\/+$/, '') : '';
    const params = new URLSearchParams({
      accountKey: resolvedAccountKey,
      displayName: defaultDisplayName.trim() || '光匣主播',
    });
    fetch(`${base}/api/live/subscription/me?${params.toString()}`, {
      credentials: 'include',
      headers: buildAuthHeaders(),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data?.ok || !data.snapshot) return;
        setSubscription(data.snapshot as LightBoxSubscriptionSnapshot);
        setIsHqAdmin(Boolean(data.isHqAdmin));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [cleanInitialRoomId, defaultDisplayName, effectiveLiveOrigin, isMallBoothMode, resolvedAccountKey]);

  // Live elapsed clock
  useEffect(() => {
    if (phase !== 'live') {
      setElapsedSec(0);
      setLiveStats(null);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Real-time WebRTC resolution, FPS & round-trip latency (RTT ms) telemetry via pc.getStats()
  useEffect(() => {
    if (phase !== 'live') return;
    let alive = true;
    const pollStats = async () => {
      let width = 0;
      let height = 0;
      let fps = 0;
      let bestRttMs: number | null = null;

      const localVideoTrack = localStreamRef.current?.getVideoTracks()[0];
      if (localVideoTrack && typeof localVideoTrack.getSettings === 'function') {
        const settings = localVideoTrack.getSettings();
        if (typeof settings.width === 'number') width = settings.width;
        if (typeof settings.height === 'number') height = settings.height;
        if (typeof settings.frameRate === 'number') fps = Math.round(settings.frameRate);
      }

      const pcs = Array.from(pcsRef.current.values());
      for (const pc of pcs) {
        if (pc.connectionState === 'closed') continue;
        try {
          const stats = await pc.getStats();
          stats.forEach((report) => {
            if (
              report.type === 'candidate-pair' &&
              (report as { state?: string; nominated?: boolean; currentRoundTripTime?: number }).state === 'succeeded' &&
              typeof (report as { currentRoundTripTime?: number }).currentRoundTripTime === 'number'
            ) {
              const rtt = Math.round(
                ((report as { currentRoundTripTime: number }).currentRoundTripTime) * 1000
              );
              if (bestRttMs === null || rtt < bestRttMs) {
                bestRttMs = rtt;
              }
            }
            if (
              (report.type === 'outbound-rtp' || report.type === 'inbound-rtp') &&
              (report as { kind?: string }).kind === 'video'
            ) {
              const r = report as {
                frameWidth?: number;
                frameHeight?: number;
                framesPerSecond?: number;
              };
              if (!width && typeof r.frameWidth === 'number' && r.frameWidth > 0) {
                width = r.frameWidth;
              }
              if (!height && typeof r.frameHeight === 'number' && r.frameHeight > 0) {
                height = r.frameHeight;
              }
              if (typeof r.framesPerSecond === 'number' && r.framesPerSecond > 0) {
                fps = Math.round(r.framesPerSecond);
              }
            }
          });
        } catch {
          // ignore transient stats error
        }
      }

      if (sfuTransportRef.current) {
        try {
          const sfuStats = await sfuTransportRef.current.getLiveStats();
          if (sfuStats.rttMs !== null) {
            bestRttMs = bestRttMs === null ? sfuStats.rttMs : Math.min(bestRttMs, sfuStats.rttMs);
          }
          if (!width && sfuStats.resolution) {
            const match = sfuStats.resolution.match(/(\d+)×(\d+)(?:\s*·\s*(\d+)fps)?/);
            if (match) {
              width = Number(match[1]) || 0;
              height = Number(match[2]) || 0;
              if (match[3]) fps = Number(match[3]) || fps;
            }
          }
        } catch {
          // ignore transient SFU stats failures
        }
      }

      if (alive && (width > 0 || bestRttMs !== null)) {
        setLiveStats({ width, height, fps, rttMs: bestRttMs });
      }
    };

    void pollStats();
    const timer = window.setInterval(() => {
      void pollStats();
    }, 2500);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [phase]);

  // Auto-scroll chat to newest message
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [roomState?.chat.length]);

  // Generate QR Code whenever roomId or live server origin changes (append openExternalBrowser=1 for LINE)
  const shareUrl = useMemo(() => {
    if (!roomState?.roomId || !effectiveLiveOrigin) return '';
    return `${effectiveLiveOrigin}/?portal=live&room=${encodeURIComponent(roomState.roomId)}&openExternalBrowser=1`;
  }, [effectiveLiveOrigin, roomState?.roomId]);

  useEffect(() => {
    if (!shareUrl) {
      setQrDataUrl('');
      return;
    }
    let alive = true;
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0B0C0E', light: '#FFFFFF' },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [shareUrl]);

  const stopLocalMedia = useCallback(() => {
    if (virtualRafRef.current !== null) {
      window.cancelAnimationFrame(virtualRafRef.current);
      virtualRafRef.current = null;
    }
    if (voiceDspRef.current) {
      voiceDspRef.current.dispose(true);
      voiceDspRef.current = null;
    }
    if (localStreamRef.current && ownsLocalStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
    }
    localStreamRef.current = null;
    ownsLocalStreamRef.current = false;
    setLocalStream(null);
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    setIsUsingVirtualFallback(false);
  }, []);

  const closeAllPeerConnections = useCallback(() => {
    pcsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    pcsRef.current.clear();
    if (sfuTransportRef.current) {
      void sfuTransportRef.current.close().catch(() => {});
      sfuTransportRef.current = null;
    }
    activeSfuEngineRef.current = 'mesh';
    setRemoteStreams({});
  }, []);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const cleanupSession = useCallback(() => {
    intentionalCloseRef.current = true;
    clearReconnectTimer();
    reconnectAttemptRef.current = 0;
    setReconnectAttempt(0);
    setWsStatus('connected');
    hostTokenRef.current = '';
    activeRoomIdRef.current = '';
    closeAllPeerConnections();
    stopLocalMedia();
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setCohostPending(false);
    setMobileSheet(null);
    setDesktopPrefsOpen(false);
    setCleanMode(false);
    setHudAutoHidden(false);
    setFloatingHearts([]);
  }, [clearReconnectTimer, closeAllPeerConnections, stopLocalMedia]);

  useEffect(() => {
    return () => {
      cleanupSession();
    };
  }, [cleanupSession]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const startSfuTransport = useCallback(
    async (snapshot: PublicLiveRoomSnapshot, peerId: string, role: LiveParticipantRole) => {
      const engine: LiveSfuEngine = snapshot.sfuEngine || 'mesh';
      activeSfuEngineRef.current = engine;
      if (engine === 'mesh') return;

      if (sfuTransportRef.current) {
        await sfuTransportRef.current.close().catch(() => {});
        sfuTransportRef.current = null;
      }

      const streamToPublish =
        role === 'host' || role === 'cohost' ? localStreamRef.current : null;

      const activeCfg = QUALITY_PRESET_CONFIG[qualityPresetRef.current];
      const initialEncodingProfile = {
        maxBitrate: activeCfg.maxBitrate,
        maxFramerate: activeCfg.frameRate,
        degradationPreference: activeCfg.degradationPreference,
        contentHint: activeCfg.contentHint,
      };

      try {
        if (engine === 'cloudflare') {
          const cf = new CloudflareRealtimeSfuTransport({
            apiOrigin: effectiveLiveOrigin,
            roomId: snapshot.roomId,
            peerId,
            initialEncodingProfile,
            onRemoteStreamsChange: (streams) => setRemoteStreams(streams),
            onPublishedTracks: (sessionId, tracks) => {
              sendWs({ type: 'sfu:cf:announce', sessionId, tracks });
            },
            onError: (msg) => setStatusNotice(msg),
          });
          sfuTransportRef.current = cf;
          await cf.connect(streamToPublish);
          if (snapshot.cloudflareTracks) {
            cf.syncCloudflareTracks(snapshot.cloudflareTracks, peerId);
          }
        } else if (engine === 'livekit') {
          const lk = new LiveKitSfuTransport({
            apiOrigin: effectiveLiveOrigin,
            roomId: snapshot.roomId,
            peerId,
            initialEncodingProfile,
            onRemoteStreamsChange: (streams) => setRemoteStreams(streams),
            onError: (msg) => setStatusNotice(msg),
          });
          sfuTransportRef.current = lk;
          await lk.connect(streamToPublish);
        }
      } catch (err) {
        setStatusNotice(
          err instanceof Error
            ? `雲端 SFU 連線異常（${err.message}），請確認網路或環境變數設定`
            : '雲端 SFU 連線異常，請檢查網路狀態'
        );
      }
    },
    [effectiveLiveOrigin, sendWs]
  );

  /**
   * Acquires local camera + mic stream (or LightBox optical canvas stream for host,
   * with automatic Virtual Studio fallback canvas if no physical camera exists).
   */
  const acquirePublishStream = useCallback(
    async (
      mode: 'host' | 'cohost-video' | 'cohost-audio',
      facingOverride?: 'user' | 'environment'
    ): Promise<MediaStream> => {
      stopLocalMedia();
      const targetFacing = facingOverride || cameraFacing;
      const activePreset = qualityPresetRef.current;
      const presetCfg = QUALITY_PRESET_CONFIG[activePreset];

      // 1. If Host inside LightBox studio, try grabbing the live graded + watermarked LightBox stream
      if (mode === 'host' && getLightBoxHostStream) {
        const lbxStream = getLightBoxHostStream();
        if (lbxStream && lbxStream.getTracks().length > 0) {
          applyTrackContentHints(lbxStream, activePreset);
          localStreamRef.current = lbxStream;
          ownsLocalStreamRef.current = false;
          setLocalStream(lbxStream);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = lbxStream;
            void localVideoRef.current.play().catch(() => {});
          }
          setMicMuted(false);
          setCamOff(false);
          setIsUsingVirtualFallback(false);
          return lbxStream;
        }
      }

      // 2. Try physical camera & microphone with 1080p / Ultra-Low-Latency profile
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video:
              mode === 'cohost-audio'
                ? false
                : {
                    width: { ideal: presetCfg.width },
                    height: { ideal: presetCfg.height },
                    frameRate: { ideal: presetCfg.frameRate, max: presetCfg.frameRate },
                    facingMode: { ideal: targetFacing },
                  },
            audio: buildCleanAudioConstraints(
              voiceDspConfigRef.current.mode,
              voiceDspConfigRef.current.deviceId
            ),
          });
          // Route microphone audio through WebAudio Noise-Reduction & Anti-Echo DSP
          let outboundStream = stream;
          const rawAudio = stream.getAudioTracks()[0];
          if (rawAudio) {
            const dsp = new VoiceCleanDspSession(rawAudio, voiceDspConfigRef.current);
            voiceDspRef.current = dsp;
            const processedTracks = [
              ...stream.getVideoTracks(),
              dsp.outputTrack,
            ];
            outboundStream = new MediaStream(processedTracks);
          }
          applyTrackContentHints(outboundStream, activePreset);
          localStreamRef.current = outboundStream;
          ownsLocalStreamRef.current = true;
          setLocalStream(outboundStream);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = outboundStream;
            void localVideoRef.current.play().catch(() => {});
          }
          setMicMuted(false);
          setCamOff(mode === 'cohost-audio');
          setIsUsingVirtualFallback(false);
          return outboundStream;
        } catch {
          // Fall through to audio-only or virtual studio fallback
          if (mode === 'cohost-audio') {
            setStatusNotice('未偵測到麥克風權限，請於瀏覽器允許麥克風存取');
          }
        }
      }

      // 3. Fallback: Live Virtual Studio Canvas stream so live room stays testable without hardware cam
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = activePreset === 'uhd_1080p' ? 1280 : 960;
      fallbackCanvas.height = activePreset === 'uhd_1080p' ? 720 : 540;
      const drawLoop = (nowMs: number) => {
        const ctx = fallbackCanvas.getContext('2d');
        if (ctx) {
          renderVirtualStudioSource(ctx, fallbackCanvas.width, fallbackCanvas.height, nowMs);
        }
        virtualRafRef.current = window.requestAnimationFrame(drawLoop);
      };
      virtualRafRef.current = window.requestAnimationFrame(drawLoop);

      const fallbackStream = fallbackCanvas.captureStream(presetCfg.frameRate);
      applyTrackContentHints(fallbackStream, activePreset);
      localStreamRef.current = fallbackStream;
      ownsLocalStreamRef.current = true;
      setLocalStream(fallbackStream);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = fallbackStream;
        void localVideoRef.current.play().catch(() => {});
      }
      setIsUsingVirtualFallback(true);
      setStatusNotice('未偵測到實體鏡頭，已自動改以光匣虛擬攝影棚畫面直播');
      return fallbackStream;
    },
    [cameraFacing, getLightBoxHostStream, stopLocalMedia]
  );

  // Attach local video element whenever phase transitions to 'live'
  useEffect(() => {
    if (phase === 'live' && localVideoRef.current && localStreamRef.current) {
      if (localVideoRef.current.srcObject !== localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      void localVideoRef.current.play().catch(() => {});
    }
  }, [phase, myRole, camOff]);

  const attachLocalTracksToPc = useCallback((pc: RTCPeerConnection) => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const existingSenders = pc.getSenders();
    stream.getTracks().forEach((track) => {
      const alreadyAdded = existingSenders.some((s) => s.track && s.track.id === track.id);
      if (!alreadyAdded) {
        pc.addTrack(track, stream);
      }
    });
    preferHardwareLowLatencyCodec(pc);
    void applySenderQualityParameters(pc, qualityPresetRef.current);
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (remotePeerId: string): RTCPeerConnection => {
      const existing = pcsRef.current.get(remotePeerId);
      if (existing && existing.signalingState !== 'closed') {
        return existing;
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendWs({
            type: 'webrtc:signal',
            targetPeerId: remotePeerId,
            signal: { kind: 'ice', candidate: ev.candidate.toJSON() },
          });
        }
      };

      pc.ontrack = (ev) => {
        applyLowLatencyReceiverHints(ev.receiver, qualityPresetRef.current);
        setRemoteStreams((prev) => {
          if (ev.streams[0]) {
            return { ...prev, [remotePeerId]: ev.streams[0] };
          }
          const existing = prev[remotePeerId];
          const merged = existing
            ? new MediaStream([...existing.getTracks().filter((t) => t.id !== ev.track.id), ev.track])
            : new MediaStream([ev.track]);
          return { ...prev, [remotePeerId]: merged };
        });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          void applySenderQualityParameters(pc, qualityPresetRef.current);
          pc.getReceivers().forEach((r) =>
            applyLowLatencyReceiverHints(r, qualityPresetRef.current)
          );
        }
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          setRemoteStreams((prev) => {
            if (!prev[remotePeerId]) return prev;
            const next = { ...prev };
            delete next[remotePeerId];
            return next;
          });
        }
      };

      // If we are currently publishing (Host or active Co-host), attach our tracks immediately
      if (myRoleRef.current === 'host' || myRoleRef.current === 'cohost') {
        attachLocalTracksToPc(pc);
      }

      pcsRef.current.set(remotePeerId, pc);
      return pc;
    },
    [attachLocalTracksToPc, sendWs]
  );

  const sendOfferToPeer = useCallback(
    async (remotePeerId: string) => {
      if (!remotePeerId || remotePeerId === myPeerIdRef.current) return;
      try {
        const pc = getOrCreatePeerConnection(remotePeerId);
        attachLocalTracksToPc(pc);
        preferHardwareLowLatencyCodec(pc);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        void applySenderQualityParameters(pc, qualityPresetRef.current);
        sendWs({
          type: 'webrtc:signal',
          targetPeerId: remotePeerId,
          signal: { kind: 'offer', sdp: pc.localDescription },
        });
      } catch {
        // ignore transient negotiation errors
      }
    },
    [attachLocalTracksToPc, getOrCreatePeerConnection, sendWs]
  );

  const handleIncomingSignal = useCallback(
    async (fromPeerId: string, signal: Record<string, unknown>) => {
      if (!fromPeerId || fromPeerId === myPeerIdRef.current) return;
      const pc = getOrCreatePeerConnection(fromPeerId);
      const kind = signal.kind;

      try {
        if (kind === 'offer' && signal.sdp) {
          const polite = myPeerIdRef.current < fromPeerId;
          if (pc.signalingState !== 'stable') {
            if (!polite) return;
            await pc.setLocalDescription({ type: 'rollback' });
          }
          await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit));
          if (myRoleRef.current === 'host' || myRoleRef.current === 'cohost') {
            attachLocalTracksToPc(pc);
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendWs({
            type: 'webrtc:signal',
            targetPeerId: fromPeerId,
            signal: { kind: 'answer', sdp: pc.localDescription },
          });
        } else if (kind === 'answer' && signal.sdp) {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit));
          }
        } else if (kind === 'ice' && signal.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate as RTCIceCandidateInit));
        }
      } catch {
        // ignore out-of-order ICE / rollback noise
      }
    },
    [attachLocalTracksToPc, getOrCreatePeerConnection, sendWs]
  );

  const spawnFloatingHearts = useCallback((count = 1) => {
    const palette = ['#FB7185', '#F43F5E', '#E5A93B', '#FBBF24', '#F472B6'];
    const batch = Math.max(1, Math.min(5, count));
    const created = Array.from({ length: batch }).map((_, idx) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${idx}`,
      color: palette[Math.floor(Math.random() * palette.length)],
      drift: Math.round((Math.random() - 0.5) * 44),
      rightOffset: 16 + Math.round(Math.random() * 44),
      size: 20 + Math.round(Math.random() * 10),
    }));
    setFloatingHearts((prev) => [...prev.slice(-24), ...created]);
    window.setTimeout(() => {
      const ids = new Set(created.map((c) => c.id));
      setFloatingHearts((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 1850);
  }, []);

  const handleSendLike = useCallback(() => {
    spawnFloatingHearts(2);
    sendWs({ type: 'like:burst', count: 1 });
  }, [sendWs, spawnFloatingHearts]);

  const openLiveSocket = useCallback(
    (mode: 'create' | 'join', targetRoomId: string | undefined, isReconnect: boolean) => {
      clearReconnectTimer();
      intentionalCloseRef.current = false;

      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.onerror = null;
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }

      const wsUrl = getLiveWebSocketUrl(effectiveLiveOrigin);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus('connected');
        reconnectAttemptRef.current = 0;
        setReconnectAttempt(0);

        if (mode === 'create' && !isReconnect) {
          const isCreatingTheater = scenario === 'event_theater';
          ws.send(
            JSON.stringify({
              type: 'room:create',
              roomId: cleanPresetRoomId || undefined,
              title: roomTitleInput.trim() || '光匣即時直播與視訊對話間',
              scenario,
              displayName: displayName.trim() || '主播',
              autoApproveCohost: isCreatingTheater ? false : autoApproveCohost,
              sfuEngine: isCreatingTheater ? 'mesh' : sfuPreference,
              accountKey: resolvedAccountKey,
              broadcastMode: isCreatingTheater ? 'youtube_theater' : 'webrtc',
              youtubeUrl: isCreatingTheater ? theaterYoutubeUrl.trim() : undefined,
              eventTypeLabel: isCreatingTheater ? theaterEventType : undefined,
              disableCohost: isCreatingTheater ? theaterDisableCohost : false,
            })
          );
        } else {
          const roomCode = (targetRoomId || activeRoomIdRef.current || joinRoomIdInput)
            .trim()
            .toUpperCase();
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomId: roomCode,
              displayName: displayName.trim() || (hostTokenRef.current ? '主播' : '訪客'),
              hostToken: hostTokenRef.current || undefined,
              supervisorMode: Boolean(supervisorMode),
            })
          );
        }
      };

      ws.onmessage = async (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(event.data || '{}')) as Record<string, unknown>;
        } catch {
          return;
        }

        const type = data.type;

        if (type === 'error') {
          const errMsg = typeof data.message === 'string' ? data.message : '連線失敗';
          setErrorNotice(errMsg);
          if (phaseRef.current !== 'live') {
            setPhase('lobby');
          } else {
            setStatusNotice(errMsg);
          }
          return;
        }

        if (type === 'room:created') {
          const pid = String(data.peerId || '');
          const token = typeof data.hostToken === 'string' ? data.hostToken : '';
          const snapshot = data.room as PublicLiveRoomSnapshot;
          const resolvedEngine: LiveSfuEngine = snapshot.sfuEngine || 'mesh';
          const isTheater = snapshot.broadcastMode === 'youtube_theater';
          broadcastModeRef.current = isTheater ? 'youtube_theater' : 'webrtc';
          myPeerIdRef.current = pid;
          myRoleRef.current = 'host';
          hostTokenRef.current = token;
          activeRoomIdRef.current = snapshot.roomId;
          activeSfuEngineRef.current = resolvedEngine;
          setMyPeerId(pid);
          setMyRole('host');
          setRoomState(snapshot);
          setPhase('live');

          if (!isTheater && resolvedEngine !== 'mesh') {
            void startSfuTransport(snapshot, pid, 'host');
          }

          const stageWidth =
            rootRef.current?.clientWidth ||
            (typeof window !== 'undefined' ? window.innerWidth : 1024);
          const policyNotice =
            typeof data.policyNotice === 'string' && data.policyNotice.trim()
              ? data.policyNotice.trim()
              : '';
          if (isTheater) {
            setStatusNotice(
              snapshot.youtubeVideoId
                ? '已開啟 4K 劇院單向轉播廳（未佔用本機鏡頭，可安心用 OBS 推流）！點擊「分享 QR Code」即可邀全場入場。'
                : '已開啟 4K 劇院轉播廳！請貼上您的 YouTube 直播或錄影網址即可同步全場放映。'
            );
          } else if (policyNotice) {
            setStatusNotice(policyNotice);
          } else if (stageWidth >= 1024) {
            setQrModalOpen(true);
          } else if (
            (sfuPreference === 'cloudflare' || sfuPreference === 'livekit') &&
            resolvedEngine === 'mesh'
          ) {
            setStatusNotice('雲端 SFU 尚未填入伺服器金鑰，已自動改用內建 P2P 極速直連開播！');
          } else if (resolvedEngine === 'cloudflare') {
            setStatusNotice('已啟用 Cloudflare Realtime SFU（1TB 免費流量）開播！');
          } else if (resolvedEngine === 'livekit') {
            setStatusNotice('已啟用 LiveKit Cloud SFU（支援百人同時觀看）開播！');
          } else {
            setStatusNotice('已正式開播！點右上或右側「掃碼」即可分享 QR Code 給觀眾');
          }
          return;
        }

        if (type === 'room:joined') {
          const pid = String(data.peerId || '');
          const role = (data.role as LiveParticipantRole) || 'viewer';
          const snapshot = data.room as PublicLiveRoomSnapshot;
          const resolvedEngine: LiveSfuEngine = snapshot.sfuEngine || 'mesh';
          const isTheater = snapshot.broadcastMode === 'youtube_theater';
          broadcastModeRef.current = isTheater ? 'youtube_theater' : 'webrtc';
          myPeerIdRef.current = pid;
          myRoleRef.current = role;
          activeRoomIdRef.current = snapshot.roomId;
          activeSfuEngineRef.current = resolvedEngine;
          setMyPeerId(pid);
          setMyRole(role);
          setRoomState(snapshot);
          setPhase('live');

          if (!isTheater && resolvedEngine !== 'mesh') {
            void startSfuTransport(snapshot, pid, role);
          }

          if (isReconnect) {
            setStatusNotice('網路已恢復，已自動重新連線至直播間');
            if (chimeEnabledRef.current) {
              playLiveChime('reconnect');
            }
            if (
              !isTheater &&
              resolvedEngine === 'mesh' &&
              (role === 'host' || role === 'cohost') &&
              localStreamRef.current
            ) {
              for (const p of snapshot.participants) {
                if (p.peerId !== pid) {
                  void sendOfferToPeer(p.peerId);
                }
              }
            }
          }
          return;
        }

        if (type === 'room:state' && data.room) {
          const snapshot = data.room as PublicLiveRoomSnapshot;
          const nextPending = snapshot.cohostRequests.length;
          if (
            myRoleRef.current === 'host' &&
            nextPending > prevPendingCountRef.current &&
            chimeEnabledRef.current
          ) {
            playLiveChime('request');
          }
          prevPendingCountRef.current = nextPending;
          setRoomState(snapshot);
          const me = snapshot.participants.find((p) => p.peerId === myPeerIdRef.current);
          if (me) {
            myRoleRef.current = me.role;
            setMyRole(me.role);
          }
          if (
            snapshot.sfuEngine === 'cloudflare' &&
            sfuTransportRef.current?.engine === 'cloudflare' &&
            snapshot.cloudflareTracks
          ) {
            sfuTransportRef.current.syncCloudflareTracks?.(
              snapshot.cloudflareTracks,
              myPeerIdRef.current
            );
          }
          return;
        }

        if (type === 'like:burst') {
          const senderPeerId = String(data.peerId || '');
          const totalLikes = typeof data.totalLikes === 'number' ? data.totalLikes : undefined;
          const burstCount = typeof data.count === 'number' ? data.count : 1;
          if (senderPeerId !== myPeerIdRef.current) {
            spawnFloatingHearts(burstCount);
          }
          if (typeof totalLikes === 'number') {
            setRoomState((prev) => (prev ? { ...prev, likeCount: totalLikes } : prev));
          }
          return;
        }

        if (type === 'chat:message' && data.message) {
          const incoming = data.message as LiveChatMessage;
          setRoomState((prev) => {
            if (!prev) return prev;
            if (prev.chat.some((m) => m.id === incoming.id)) return prev;
            return { ...prev, chat: [...prev.chat.slice(-119), incoming] };
          });
          return;
        }

        if (type === 'product:pinned') {
          setRoomState((prev) =>
            prev ? { ...prev, pinnedProduct: (data.product as LivePinnedProduct | null) || null } : prev
          );
          return;
        }

        if (type === 'peer:joined' && data.participant) {
          const newcomer = data.participant as LiveRoomParticipant;
          const isSilentSupervisor = Boolean(data.silentSupervisor);
          if (
            newcomer.peerId !== myPeerIdRef.current &&
            chimeEnabledRef.current &&
            !isSilentSupervisor
          ) {
            playLiveChime('join');
          }
          if (
            broadcastModeRef.current !== 'youtube_theater' &&
            activeSfuEngineRef.current === 'mesh' &&
            (myRoleRef.current === 'host' || myRoleRef.current === 'cohost') &&
            localStreamRef.current &&
            newcomer.peerId !== myPeerIdRef.current
          ) {
            void sendOfferToPeer(newcomer.peerId);
          }
          return;
        }

        if (type === 'peer:left') {
          const leftId = String(data.peerId || '');
          const pc = pcsRef.current.get(leftId);
          if (pc) {
            try {
              pc.close();
            } catch {
              // ignore
            }
            pcsRef.current.delete(leftId);
          }
          setRemoteStreams((prev) => {
            if (!prev[leftId]) return prev;
            const next = { ...prev };
            delete next[leftId];
            return next;
          });
          return;
        }

        if (type === 'cohost:approved') {
          const mediaKind = data.mediaKind === 'audio' ? 'cohost-audio' : 'cohost-video';
          myRoleRef.current = 'cohost';
          setMyRole('cohost');
          setCohostPending(false);
          setStatusNotice('已接通上麥！您現在可以與主播雙向視訊／語音即時對話');
          if (chimeEnabledRef.current) {
            playLiveChime('join');
          }
          const stream = await acquirePublishStream(mediaKind);
          if (activeSfuEngineRef.current !== 'mesh' && sfuTransportRef.current) {
            void sfuTransportRef.current.publishLocalStream(stream).catch((err) => {
              setStatusNotice(
                err instanceof Error ? `上麥推流失敗：${err.message}` : '上麥推流失敗'
              );
            });
          } else {
            const peers = roomStateRef.current?.participants || [];
            for (const p of peers) {
              if (p.peerId !== myPeerIdRef.current) {
                void sendOfferToPeer(p.peerId);
              }
            }
          }
          return;
        }

        if (type === 'cohost:rejected') {
          setCohostPending(false);
          setStatusNotice('主播目前忙碌中，稍後可再次申請連麥');
          return;
        }

        if (type === 'cohost:revoked') {
          myRoleRef.current = 'viewer';
          setMyRole('viewer');
          setCohostPending(false);
          stopLocalMedia();
          setStatusNotice('已結束連麥，回到觀看席');
          if (activeSfuEngineRef.current !== 'mesh' && sfuTransportRef.current) {
            void sfuTransportRef.current.unpublishLocalStream().catch(() => {});
          } else {
            pcsRef.current.forEach((pc, peerId) => {
              pc.getSenders().forEach((sender) => {
                if (sender.track) {
                  try {
                    pc.removeTrack(sender);
                  } catch {
                    // ignore
                  }
                }
              });
              void sendOfferToPeer(peerId);
            });
          }
          return;
        }

        if (type === 'cohost:ended') {
          const endedPeerId = String(data.peerId || '');
          if (endedPeerId && endedPeerId !== roomStateRef.current?.hostPeerId) {
            setRemoteStreams((prev) => {
              if (!prev[endedPeerId]) return prev;
              const next = { ...prev };
              delete next[endedPeerId];
              return next;
            });
          }
          return;
        }

        if (type === 'webrtc:signal' && data.signal) {
          if (activeSfuEngineRef.current !== 'mesh') return;
          const fromPeerId = String(data.fromPeerId || '');
          void handleIncomingSignal(fromPeerId, data.signal as Record<string, unknown>);
          return;
        }

        if (type === 'hq:warning') {
          const warningMsg =
            typeof data.message === 'string' && data.message.trim()
              ? data.message.trim()
              : '請注意直播內容規範，避免涉及誇大療效或不實承諾。';
          setHqWarningBanner({
            message: warningMsg,
            issuerName: typeof data.issuerName === 'string' ? data.issuerName : '總部督導人員',
            issuedAt: typeof data.issuedAt === 'string' ? data.issuedAt : new Date().toISOString(),
            warningCount: typeof data.warningCount === 'number' ? data.warningCount : 1,
          });
          if (chimeEnabledRef.current) {
            playLiveChime('request');
          }
          return;
        }

        if (type === 'room:ended') {
          intentionalCloseRef.current = true;
          const endReason =
            typeof data.reason === 'string' && data.reason.trim()
              ? data.reason.trim()
              : '主播已結束本次直播與視訊對話';
          if (Boolean(data.forcedByHq)) {
            setErrorNotice(endReason);
          } else {
            setStatusNotice(endReason);
          }
          setHqWarningBanner(null);
          manualMobileLayoutRef.current = false;
          cleanupSession();
          setRoomState(null);
          setPhase('lobby');
        }
      };

      ws.onerror = () => {
        if (phaseRef.current !== 'live') {
          const isRemotePublic =
            isPrivateDevHost &&
            liveServerMode === 'public' &&
            effectiveLiveOrigin !== window.location.origin;
          setErrorNotice(
            isRemotePublic
              ? `無法連線至公開主機 (${effectiveLiveOrigin}) 的直播服務：請先確認公開主機已部署最新伺服器後再重新開播！`
              : '無法連線至即時直播伺服器，請確認網路狀態後重試'
          );
          setPhase('lobby');
        }
      };

      ws.onclose = () => {
        if (intentionalCloseRef.current) return;
        if (phaseRef.current !== 'live' || !activeRoomIdRef.current) return;
        const attempt = reconnectAttemptRef.current;
        const delays = [1500, 3000, 5000, 8000, 10000];
        if (attempt < delays.length) {
          reconnectAttemptRef.current = attempt + 1;
          setReconnectAttempt(attempt + 1);
          setWsStatus('reconnecting');
          reconnectTimerRef.current = window.setTimeout(() => {
            openLiveSocket('join', activeRoomIdRef.current, true);
          }, delays[attempt]);
        } else {
          setWsStatus('offline');
        }
      };
    },
    [
      acquirePublishStream,
      autoApproveCohost,
      cleanPresetRoomId,
      cleanupSession,
      clearReconnectTimer,
      displayName,
      effectiveLiveOrigin,
      handleIncomingSignal,
      isPrivateDevHost,
      joinRoomIdInput,
      liveServerMode,
      resolvedAccountKey,
      roomTitleInput,
      scenario,
      sendOfferToPeer,
      sfuPreference,
      spawnFloatingHearts,
      startSfuTransport,
      stopLocalMedia,
      supervisorMode,
      theaterDisableCohost,
      theaterEventType,
      theaterYoutubeUrl,
    ]
  );

  const connectAndEnterRoom = useCallback(
    async (mode: 'create' | 'join', targetRoomId?: string) => {
      cleanupSession();
      setErrorNotice(null);
      setStatusNotice(null);
      setPhase('connecting');

      // Skip capturing webcam/mic when launching a YouTube 4K Theater room so OBS keeps exclusive camera access
      if (mode === 'create' && scenario !== 'event_theater') {
        await acquirePublishStream('host');
      }

      openLiveSocket(mode, targetRoomId, false);
    },
    [acquirePublishStream, cleanupSession, openLiveSocket, scenario]
  );

  // Auto-enter live room silently when launched from HQ Supervision Console
  useEffect(() => {
    if (!supervisorMode || !cleanInitialRoomId || autoJoinedSupervisorRef.current) return;
    autoJoinedSupervisorRef.current = true;
    void connectAndEnterRoom('join', cleanInitialRoomId);
  }, [cleanInitialRoomId, connectAndEnterRoom, supervisorMode]);

  const handleManualReconnect = useCallback(() => {
    if (!activeRoomIdRef.current) return;
    reconnectAttemptRef.current = 0;
    setReconnectAttempt(1);
    setWsStatus('reconnecting');
    openLiveSocket('join', activeRoomIdRef.current, true);
  }, [openLiveSocket]);

  const handleToggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    if (voiceDspRef.current) {
      voiceDspRef.current.setEnabled(!next);
    }
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((tr) => {
        tr.enabled = !next;
      });
    }
    sendWs({ type: 'media:state', micMuted: next });
  };

  const handleToggleCam = () => {
    const next = !camOff;
    setCamOff(next);
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((tr) => {
        tr.enabled = !next;
      });
    }
    sendWs({ type: 'media:state', camOff: next });
  };

  /**
   * Seamless front/rear camera flip during a live broadcast via RTCRtpSender.replaceTrack,
   * so viewers never experience a disconnect when host shows close-up products on rear lens.
   */
  const handleSwitchCamera = async () => {
    if (switchingCamera) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setStatusNotice('目前裝置瀏覽器不支援切換前後鏡頭');
      return;
    }
    const nextFacing: 'user' | 'environment' =
      cameraFacing === 'user' ? 'environment' : 'user';
    const presetCfg = QUALITY_PRESET_CONFIG[qualityPresetRef.current];
    setSwitchingCamera(true);
    try {
      const nextVideoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: presetCfg.width },
          height: { ideal: presetCfg.height },
          frameRate: { ideal: presetCfg.frameRate, max: presetCfg.frameRate },
        },
        audio: false,
      });
      const newVideoTrack = nextVideoStream.getVideoTracks()[0];
      if (!newVideoTrack) {
        setStatusNotice('無法取得另一側鏡頭畫面');
        return;
      }
      newVideoTrack.enabled = !camOff;

      const existingAudioTracks = localStreamRef.current
        ? localStreamRef.current.getAudioTracks()
        : [];
      const oldVideoTracks = localStreamRef.current
        ? localStreamRef.current.getVideoTracks()
        : [];

      if (ownsLocalStreamRef.current) {
        oldVideoTracks.forEach((tr) => tr.stop());
      }

      const combinedStream = new MediaStream([newVideoTrack, ...existingAudioTracks]);
      applyTrackContentHints(combinedStream, qualityPresetRef.current);
      localStreamRef.current = combinedStream;
      ownsLocalStreamRef.current = true;
      setLocalStream(combinedStream);
      setCameraFacing(nextFacing);
      setIsUsingVirtualFallback(false);

      // Hot-swap video track on all active WebRTC peer connections & re-apply bitrate parameters
      const replaceJobs: Promise<void>[] = [];
      pcsRef.current.forEach((pc) => {
        const videoSender = pc
          .getSenders()
          .find((s) => s.track && s.track.kind === 'video');
        if (videoSender) {
          replaceJobs.push(
            videoSender
              .replaceTrack(newVideoTrack)
              .then(() => applySenderQualityParameters(pc, qualityPresetRef.current))
              .catch(() => {})
          );
        } else {
          try {
            pc.addTrack(newVideoTrack, combinedStream);
            replaceJobs.push(applySenderQualityParameters(pc, qualityPresetRef.current));
          } catch {
            // ignore
          }
        }
      });
      if (sfuTransportRef.current) {
        replaceJobs.push(
          sfuTransportRef.current.replaceVideoTrack(newVideoTrack).catch(() => {})
        );
      }
      await Promise.all(replaceJobs);
      setStatusNotice(
        nextFacing === 'environment'
          ? `已切換為後鏡頭（商品實拍 · ${presetCfg.label}）`
          : `已切換為前鏡頭（主播自拍 · ${presetCfg.label}）`
      );
    } catch {
      setStatusNotice('此裝置可能僅有單一鏡頭，無法切換前後鏡頭');
    } finally {
      setSwitchingCamera(false);
    }
  };

  /**
   * Hot-switches live resolution, frame rate, bitrate & playout buffer mid-broadcast
   * without dropping any active WebRTC viewers or co-hosts.
   */
  const handleChangeQualityPreset = async (nextPreset: LiveQualityPreset) => {
    if (switchingQuality && nextPreset === qualityPreset) return;
    qualityPresetRef.current = nextPreset;
    setQualityPreset(nextPreset);
    const cfg = QUALITY_PRESET_CONFIG[nextPreset];

    if (phase !== 'live') return;

    setSwitchingQuality(true);
    try {
      const stream = localStreamRef.current;
      if (stream) {
        applyTrackContentHints(stream, nextPreset);
        const videoTrack = stream.getVideoTracks()[0];
        if (
          videoTrack &&
          !isUsingVirtualFallback &&
          typeof videoTrack.applyConstraints === 'function'
        ) {
          try {
            await videoTrack.applyConstraints({
              width: { ideal: cfg.width },
              height: { ideal: cfg.height },
              frameRate: { ideal: cfg.frameRate, max: cfg.frameRate },
            });
          } catch {
            // Device lens may keep closest native resolution; still push WebRTC bitrate params
          }
        }
      }

      const jobs: Promise<void>[] = [];
      pcsRef.current.forEach((pc) => {
        jobs.push(applySenderQualityParameters(pc, nextPreset));
        pc.getReceivers().forEach((receiver) =>
          applyLowLatencyReceiverHints(receiver, nextPreset)
        );
      });
      if (sfuTransportRef.current) {
        jobs.push(
          sfuTransportRef.current
            .applyVideoEncodingProfile({
              maxBitrate: cfg.maxBitrate,
              maxFramerate: cfg.frameRate,
              degradationPreference: cfg.degradationPreference,
              contentHint: cfg.contentHint,
            })
            .catch(() => {})
        );
      }
      await Promise.all(jobs);
      setStatusNotice(`已即時切換為「${cfg.label}」（${cfg.specLabel} · 不斷線）`);
    } finally {
      setSwitchingQuality(false);
    }
  };

  /**
   * Fine-grained one-click desktop video tuning: updates live camera constraints,
   * WebRTC sender bitrate/degradationPreference, receiver jitter buffer, and SFU profile.
   */
  const handleApplyDesktopVideoTuning = async (
    next: VideoTunerState,
    notice?: string
  ) => {
    setVideoTunerState(next);
    if (phase !== 'live') return;

    const stream = localStreamRef.current;
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        try {
          if ('contentHint' in videoTrack) {
            (videoTrack as MediaStreamTrack & { contentHint: string }).contentHint =
              next.contentHint;
          }
        } catch {
          // ignore
        }
        if (!isUsingVirtualFallback && typeof videoTrack.applyConstraints === 'function') {
          try {
            await videoTrack.applyConstraints({
              width: { ideal: next.width },
              height: { ideal: next.height },
              frameRate: { ideal: next.frameRate, max: next.frameRate },
            });
          } catch {
            // camera keeps closest supported resolution/fps
          }
        }
      }
    }

    const jobs: Promise<void>[] = [];
    pcsRef.current.forEach((pc) => {
      const videoSender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
      if (videoSender) {
        jobs.push(
          (async () => {
            try {
              const params = videoSender.getParameters();
              if (!params.encodings || params.encodings.length === 0) {
                params.encodings = [{}];
              }
              params.degradationPreference = next.degradationPreference;
              params.encodings[0] = {
                ...params.encodings[0],
                maxBitrate: next.maxBitrate,
                maxFramerate: next.frameRate,
                scaleResolutionDownBy: 1,
                priority: 'high',
                networkPriority: 'high',
              };
              await videoSender.setParameters(params);
            } catch {
              // ignore
            }
          })()
        );
      }
      pc.getReceivers().forEach((receiver) => {
        const r = receiver as RTCRtpReceiver & {
          playoutDelayHint?: number;
          jitterBufferTarget?: number;
        };
        try {
          if ('playoutDelayHint' in r) r.playoutDelayHint = next.playoutDelaySec;
          if ('jitterBufferTarget' in r) r.jitterBufferTarget = next.jitterBufferMs;
        } catch {
          // ignore
        }
      });
    });

    if (sfuTransportRef.current) {
      jobs.push(
        sfuTransportRef.current
          .applyVideoEncodingProfile({
            maxBitrate: next.maxBitrate,
            maxFramerate: next.frameRate,
            degradationPreference: next.degradationPreference,
            contentHint: next.contentHint,
          })
          .catch(() => {})
      );
    }

    await Promise.all(jobs);
    if (notice) setStatusNotice(notice);
  };

  const replaceLocalCameraTrackWithConstraints = async (
    videoConstraints: MediaTrackConstraints,
    state: VideoTunerState,
    successNotice: string
  ) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    setSwitchingCamera(true);
    try {
      const nextVideoStream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });
      const newVideoTrack = nextVideoStream.getVideoTracks()[0];
      if (!newVideoTrack) return;
      newVideoTrack.enabled = !camOff;
      try {
        if ('contentHint' in newVideoTrack) {
          (newVideoTrack as MediaStreamTrack & { contentHint: string }).contentHint =
            state.contentHint;
        }
      } catch {
        // ignore
      }

      const existingAudioTracks = localStreamRef.current
        ? localStreamRef.current.getAudioTracks()
        : [];
      const oldVideoTracks = localStreamRef.current
        ? localStreamRef.current.getVideoTracks()
        : [];
      if (ownsLocalStreamRef.current) {
        oldVideoTracks.forEach((tr) => tr.stop());
      }

      const combinedStream = new MediaStream([newVideoTrack, ...existingAudioTracks]);
      localStreamRef.current = combinedStream;
      ownsLocalStreamRef.current = true;
      setLocalStream(combinedStream);
      setIsUsingVirtualFallback(false);

      const replaceJobs: Promise<void>[] = [];
      pcsRef.current.forEach((pc) => {
        const videoSender = pc.getSenders().find((s) => s.track && s.track.kind === 'video');
        if (videoSender) {
          replaceJobs.push(videoSender.replaceTrack(newVideoTrack).catch(() => {}));
        } else {
          try {
            pc.addTrack(newVideoTrack, combinedStream);
          } catch {
            // ignore
          }
        }
      });
      if (sfuTransportRef.current) {
        replaceJobs.push(sfuTransportRef.current.replaceVideoTrack(newVideoTrack).catch(() => {}));
      }
      await Promise.all(replaceJobs);
      await handleApplyDesktopVideoTuning(state, successNotice);
    } catch {
      setStatusNotice('無法開啟指定攝影機，請確認鏡頭未被其他程式佔用');
    } finally {
      setSwitchingCamera(false);
    }
  };

  const handleSwitchCameraDevice = async (deviceId: string, state: VideoTunerState) => {
    await replaceLocalCameraTrackWithConstraints(
      {
        deviceId: { exact: deviceId },
        width: { ideal: state.width },
        height: { ideal: state.height },
        frameRate: { ideal: state.frameRate, max: state.frameRate },
      },
      state,
      '已無縫切換攝影機鏡頭（不斷線）'
    );
  };

  const handleResetCameraStream = async (state: VideoTunerState) => {
    const currentTrack = localStreamRef.current?.getVideoTracks()?.[0];
    const currentDeviceId =
      currentTrack && typeof currentTrack.getSettings === 'function'
        ? currentTrack.getSettings().deviceId
        : undefined;
    await replaceLocalCameraTrackWithConstraints(
      {
        ...(currentDeviceId ? { deviceId: { ideal: currentDeviceId } } : {}),
        width: { ideal: state.width },
        height: { ideal: state.height },
        frameRate: { ideal: state.frameRate, max: state.frameRate },
      },
      state,
      '已重新對焦並重整攝影機影像流'
    );
  };

  const handleToggleCinemaStage = async (enable: boolean) => {
    setCinemaStageMode(enable);
    setCinemaShowSidebar(false);
    if (enable) {
      setCompactSixInchMode(false);
      setStageDisplayMode('stage');
      await handleApplyDesktopVideoTuning(
        { ...CINEMA_MASTER_PRESET_STATE },
        '已開啟「電影大銀幕」：2K/4K 電影高碼率＋GPU 光學銳化已生效'
      );
    } else {
      await handleApplyDesktopVideoTuning(
        { ...DEFAULT_VIDEO_TUNER_STATE },
        '已返回標準舞台模式'
      );
    }
  };

  const handleToggleCompactSixInch = async (enable: boolean) => {
    setCompactSixInchMode(enable);
    if (enable) {
      setCinemaStageMode(false);
      setStageDisplayMode('stage');
      setStageTextExpanded(false);
      setStageSidebarOpen(false);
      await handleApplyDesktopVideoTuning(
        {
          ...videoTunerState,
          gpuSharpen: Math.max(1, videoTunerState.gpuSharpen) as 1 | 2,
        },
        '已開啟「6 吋手機清晰大舞台」：像素濃縮如手機大小般清晰，文字與聊天側欄已收合，點按鈕即可展開！'
      );
    } else {
      setStatusNotice('已還原全寬大舞台大小');
    }
  };

  const handleUpdateVoiceDspConfig = async (next: VoiceDspConfig, notice?: string) => {
    voiceDspConfigRef.current = next;
    setVoiceDspConfig(next);
    if (voiceDspRef.current) {
      voiceDspRef.current.updateConfig(next);
    }
    if (notice) setStatusNotice(notice);
  };

  const handleSwitchMicrophone = async (deviceId: string, label: string) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const nextCfg: VoiceDspConfig = { ...voiceDspConfigRef.current, deviceId };
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: buildCleanAudioConstraints(nextCfg.mode, deviceId),
        video: false,
      });
      const rawTrack = micStream.getAudioTracks()[0];
      if (!rawTrack) return;
      rawTrack.enabled = !micMuted;

      if (voiceDspRef.current) {
        voiceDspRef.current.dispose(true);
      }
      const nextDsp = new VoiceCleanDspSession(rawTrack, nextCfg);
      nextDsp.setEnabled(!micMuted);
      voiceDspRef.current = nextDsp;
      voiceDspConfigRef.current = nextCfg;
      setVoiceDspConfig(nextCfg);

      const newOutTrack = nextDsp.outputTrack;
      const existingVideos = localStreamRef.current ? localStreamRef.current.getVideoTracks() : [];
      const combined = new MediaStream([...existingVideos, newOutTrack]);
      localStreamRef.current = combined;
      setLocalStream(combined);

      const jobs: Promise<void>[] = [];
      pcsRef.current.forEach((pc) => {
        const audioSender = pc.getSenders().find((s) => s.track && s.track.kind === 'audio');
        if (audioSender) {
          jobs.push(audioSender.replaceTrack(newOutTrack).catch(() => {}));
        }
      });
      if (sfuTransportRef.current?.replaceAudioTrack) {
        jobs.push(sfuTransportRef.current.replaceAudioTrack(newOutTrack).catch(() => {}));
      }
      await Promise.all(jobs);
      setStatusNotice(`已切換收音麥克風：${label}（不斷線）`);
    } catch {
      setStatusNotice('無法開啟指定麥克風，請確認裝置權限');
    }
  };

  const handleQuickCinemaGrade = async (grade: CinemaGradeMode) => {
    const labelMap: Record<CinemaGradeMode, string> = {
      off: '劇院原色',
      master_4k: '4K 銳利母帶',
      hollywood_film: '好萊塢膠片',
      imax_scope: '2.39:1 寬銀幕',
    };
    await handleApplyDesktopVideoTuning(
      {
        ...videoTunerState,
        cinemaGrade: grade,
        gpuSharpen: grade === 'off' ? 1 : 2,
      },
      `電影大銀幕風格：${labelMap[grade]}`
    );
  };

  const handleRequestCohost = (mediaKind: 'video' | 'audio') => {
    setCohostPending(true);
    setStatusNotice(
      roomState?.autoApproveCohost
        ? '正在自動接通視訊對話...'
        : '已送出連麥申請，等待主播按「同意上麥」'
    );
    sendWs({ type: 'cohost:request', mediaKind });
  };

  const handleLeaveCohost = () => {
    myRoleRef.current = 'viewer';
    setMyRole('viewer');
    setCohostPending(false);
    stopLocalMedia();
    sendWs({ type: 'cohost:leave' });
    if (activeSfuEngineRef.current !== 'mesh' && sfuTransportRef.current) {
      void sfuTransportRef.current.unpublishLocalStream().catch(() => {});
    } else {
      pcsRef.current.forEach((pc, peerId) => {
        pc.getSenders().forEach((sender) => {
          if (sender.track) {
            try {
              pc.removeTrack(sender);
            } catch {
              // ignore
            }
          }
        });
        void sendOfferToPeer(peerId);
      });
    }
  };

  const handleSendChat = (text?: string, isOrderPlusOne = false) => {
    const trimmed = (text ?? chatInput).trim();
    if (!trimmed && !isOrderPlusOne) return;
    sendWs({
      type: 'chat:send',
      text: trimmed,
      isOrderPlusOne,
    });
    if (text === undefined) setChatInput('');
  };

  const handlePinProduct = () => {
    const title = pinTitle.trim();
    if (!title) return;
    sendWs({
      type: 'product:pin',
      product: {
        title,
        price: Math.max(0, Number(pinPrice) || 0),
        note: pinNote.trim(),
        imageUrl: pinImageUrl || undefined,
      },
    });
    setPinFormOpen(false);
  };

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setStatusNotice(`請手動複製此直播連結：${shareUrl}`);
    }
  };

  const handleEndOrLeave = () => {
    const finalizeLeave = () => {
      if (myRole === 'host') {
        sendWs({ type: 'room:end' });
      }
      manualMobileLayoutRef.current = false;
      cleanupSession();
      setRoomState(null);
      setPhase('lobby');
    };
    if (liveRecorderRef.current.isRecording) {
      void liveRecorderRef.current.stopAndSaveRecording().finally(finalizeLeave);
    } else {
      finalizeLeave();
    }
  };

  const activeScenarioMeta = useMemo(
    () => SCENARIO_PRESETS.find((s) => s.id === (roomState?.scenario || scenario)) || SCENARIO_PRESETS[0],
    [roomState?.scenario, scenario]
  );

  // Build list of remote video tiles to display alongside local preview
  const remoteTileList = useMemo(() => {
    if (!roomState) return [];
    return Object.entries(remoteStreams).map(([peerId, stream]) => {
      const p = roomState.participants.find((u) => u.peerId === peerId);
      const isHostTile = peerId === roomState.hostPeerId;
      return {
        peerId,
        stream,
        displayName: p?.displayName || (isHostTile ? roomState.hostName : '連麥來賓'),
        role: p?.role || (isHostTile ? 'host' : 'cohost'),
        isHostTile,
        camOff: Boolean(p?.camOff),
        micMuted: Boolean(p?.micMuted),
      };
    });
  }, [remoteStreams, roomState]);

  const isTheaterRoom = roomState?.broadcastMode === 'youtube_theater';
  const isCohostDisabled = Boolean(roomState?.disableCohost || isTheaterRoom);
  const checkedInUsers = roomState?.checkedInUsers || [];
  const hasCheckedIn = checkedInUsers.some((u) => u.peerId === myPeerId);

  const handleTheaterCheckIn = useCallback(() => {
    sendWs({
      type: 'event:checkin',
      displayName: displayName.trim() || '與會嘉賓',
    });
  }, [displayName, sendWs]);

  const handleUpdateTheaterYoutubeUrl = useCallback(
    (rawUrl: string) => {
      sendWs({
        type: 'room:settings',
        youtubeUrl: rawUrl,
      });
      setStatusNotice('已即時同步全場劇院轉播／回放畫面！');
    },
    [sendWs]
  );

  const showLocalTile = !isTheaterRoom && (myRole === 'host' || myRole === 'cohost');
  const totalVideoTiles = (showLocalTile ? 1 : 0) + remoteTileList.length;

  useEffect(() => {
    if (phase !== 'live') {
      manualMobileLayoutRef.current = false;
      setMobilePipSwapped(false);
      setPipPos(null);
      setStageDisplayMode('stage');
      setFocusedStagePeerId(null);
      return;
    }
    if (totalVideoTiles >= 2 && !manualMobileLayoutRef.current) {
      const activeScenario = roomState?.scenario || scenario;
      setMobileVideoLayout(activeScenario === 'live_commerce' ? 'pip' : 'split');
    }
  }, [phase, roomState?.scenario, scenario, totalVideoTiles]);

  const handleUpdateStageCard = useCallback(
    (payload: StageCardUpdatePayload) => {
      sendWs({
        type: 'stage:card_update',
        ...payload,
      });
      setStatusNotice(`已即時更新機位「${payload.cameraLabel}」的帶貨商品卡資訊`);
    },
    [sendWs]
  );

  const handleFocusCameraFromWall = useCallback((peerId: string) => {
    setFocusedStagePeerId(peerId);
    setCinemaStageMode(false);
    setCompactSixInchMode(true);
    setStageTextExpanded(false);
    setStageSidebarOpen(false);
    setStageDisplayMode('stage');
  }, []);

  const handleSubmitStageCardOrder = useCallback(
    async (payload: StageCardOrderPayload): Promise<{ ok: boolean; message: string }> => {
      sendWs({
        type: 'stage:card_order',
        targetPeerId: payload.targetPeerId,
        quantity: payload.quantity,
        specNote: payload.specNote,
        buyerName: payload.buyerName,
      });

      if (mallBoothId && payload.buyerContact) {
        try {
          const resp = await fetch(`/api/mall/booths/${encodeURIComponent(mallBoothId)}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              source: 'webrtc_live',
              itemTitle: payload.itemTitle,
              unitPriceNtd: payload.unitPrice,
              quantity: payload.quantity,
              customerName: payload.buyerName,
              contactInfo: payload.buyerContact,
              referrerCode: (payload.referralCode || mallOwnerCode || '').toUpperCase(),
            }),
          });
          const data = await resp.json();
          if (resp.ok && data?.ok) {
            return {
              ok: true,
              message: `已搶購 +${payload.quantity} 並成立專櫃正式訂單（${data.order.orderId}），已同步計入分潤！`,
            };
          }
        } catch {
          // Fall through to live room order confirmation
        }
      }

      return {
        ok: true,
        message: `已送出即時點卡搶購 +${payload.quantity}「${payload.itemTitle}」，已同步顯示於直播間聊天與機位業績！`,
      };
    },
    [mallBoothId, mallOwnerCode, sendWs]
  );

  const localRoleLabel = myRole === 'host' ? '主播（我）' : '連麥中（我）';
  const localMirrored = cameraFacing === 'user' && !isUsingVirtualFallback;
  const beautyVideoFilter = useMemo(
    () =>
      combineCssFilters(
        buildBeautyVideoFilter(beautyLight),
        buildTunerVideoFilter(videoTunerState)
      ),
    [beautyLight, videoTunerState]
  );
  const remoteCinemaVideoFilter = useMemo(
    () => buildCinemaStageRemoteFilter(cinemaStageMode, videoTunerState),
    [cinemaStageMode, videoTunerState]
  );
  const signalQuality = useMemo(
    () => getSignalQuality(liveStats?.rttMs ?? null, wsStatus),
    [liveStats?.rttMs, wsStatus]
  );
  const activeSfuEngine: LiveSfuEngine = roomState?.sfuEngine || 'mesh';
  const activeEngineShortLabel = isTheaterRoom
    ? 'YouTube 4K 劇院'
    : activeSfuEngine === 'cloudflare'
    ? 'CF SFU'
    : activeSfuEngine === 'livekit'
    ? 'LiveKit'
    : 'P2P';

  // Auto-hide HUD controls after 6 seconds of inactivity when enabled
  const resetAutoHideTimer = useCallback(() => {
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    setHudAutoHidden(false);
    if (
      autoHideControls &&
      phase === 'live' &&
      !mobileSheet &&
      !qrModalOpen &&
      !elderSimpleMode &&
      !cleanMode
    ) {
      autoHideTimerRef.current = window.setTimeout(() => {
        setHudAutoHidden(true);
      }, 6000);
    }
  }, [autoHideControls, cleanMode, elderSimpleMode, mobileSheet, phase, qrModalOpen]);

  useEffect(() => {
    resetAutoHideTimer();
    return () => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
    };
  }, [resetAutoHideTimer]);

  // Draggable Picture-in-Picture pointer handlers (tap < 8px swaps views, drag clamps inside stage)
  const pipDimensions = useMemo(() => getPipDimensions(pipSize), [pipSize]);

  const handlePipPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const curX = pipPos ? pipPos.x : 12;
    const curY = pipPos ? pipPos.y : 68;
    pipDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: curX,
      origY: curY,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePipPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = pipDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 8) {
      drag.moved = true;
    }
    if (!drag.moved) return;
    const stageRect = mobileStageRef.current?.getBoundingClientRect();
    const maxX = stageRect ? Math.max(12, stageRect.width - pipDimensions.width - 12) : 240;
    const maxY = stageRect ? Math.max(64, stageRect.height - pipDimensions.height - 92) : 420;
    const nextX = Math.max(8, Math.min(maxX, drag.origX + dx));
    const nextY = Math.max(58, Math.min(maxY, drag.origY + dy));
    setPipPos({ x: nextX, y: nextY });
  };

  const handlePipPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = pipDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    pipDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (!drag.moved) {
      setMobilePipSwapped((v) => !v);
    }
  };

  const openPreferencesPanel = (tab: 'layout' | 'light' | 'interact' | 'quality' = 'layout') => {
    setPrefsInitialTab(tab);
    const stageWidth =
      rootRef.current?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1024);
    if (stageWidth < 1024) {
      setMobileSheet('prefs');
    } else {
      setDesktopPrefsOpen(true);
    }
  };

  const qualityPresetItems = useMemo(
    () =>
      QUALITY_PRESET_ORDER.map((id) => ({
        id,
        label: QUALITY_PRESET_CONFIG[id].label,
        shortLabel: QUALITY_PRESET_CONFIG[id].shortLabel,
        specLabel: QUALITY_PRESET_CONFIG[id].specLabel,
        desc: QUALITY_PRESET_CONFIG[id].desc,
      })),
    []
  );

  const openHostProductEditor = () => {
    if (!pinTitle && latestItem) {
      setPinTitle(latestItem.name.replace(/\.[^.]+$/, ''));
    }
    if (!pinImageUrl && latestItem?.thumbnailDataUrl) {
      setPinImageUrl(latestItem.thumbnailDataUrl);
    }
    const stageWidth =
      rootRef.current?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1024);
    if (stageWidth < 1024) {
      setMobileSheet('product');
    } else {
      setSideTab('chat');
      setPinFormOpen((v) => !v);
    }
  };

  const liveLobbyTabs: PosStyleTabItem[] = [
    {
      id: 'setup',
      defaultLabel: '開播設定',
      icon: <Radio className="w-4 h-4" />,
      active: scenario !== 'event_theater',
      onClick: () => {
        if (scenario === 'event_theater') {
          setScenario('live_commerce');
        }
        setupSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    },
    {
      id: 'join',
      defaultLabel: '房號進入',
      icon: <PhoneCall className="w-4 h-4" />,
      active: Boolean(cleanInitialRoomId),
      onClick: () => {
        joinSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    },
    {
      id: 'theater',
      defaultLabel: '4K劇院',
      icon: <Tv className="w-4 h-4" />,
      active: scenario === 'event_theater',
      onClick: () => {
        const theaterPreset = SCENARIO_PRESETS.find((s) => s.id === 'event_theater');
        setScenario('event_theater');
        if (theaterPreset) {
          setRoomTitleInput(theaterPreset.defaultTitle);
          setAutoApproveCohost(theaterPreset.autoApproveDefault);
        }
        setQualityPreset(getDefaultQualityForScenario('event_theater'));
        setupSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    },
    {
      id: 'replays',
      defaultLabel: '錄影回放',
      icon: <Film className="w-4 h-4" />,
      badge: recordingCount || undefined,
      active: replayModalOpen,
      onClick: () => {
        setReplayInitialId(null);
        setReplayModalOpen(true);
      },
    },
    {
      id: 'tutorial',
      defaultLabel: '互動教學',
      icon: <BookOpen className="w-4 h-4" />,
      active: tutorialOpen,
      onClick: () => {
        setTutorialLesson('tri_engine');
        setTutorialTab('interactive');
        setTutorialOpen(true);
      },
    },
  ];

  const liveExtraActions: PosStyleExtraAction[] = [
    {
      id: 'personal_bundle',
      label: '購買個人月租合購（雙向會議＋單向直播）',
      desc: '一次開通 1～12 人雙向會議＋單向活動直播＋免費 1080p 錄影',
      icon: <CreditCard className="w-5 h-5 text-amber-400" />,
      tone: 'amber',
      onClick: () => setPersonalBundleOpen(true),
    },
    {
      id: 'replays',
      label: `免費錄影回放專區${recordingCount > 0 ? ` (${recordingCount})` : ''}`,
      desc: '重播直播與會議存檔、下載影片檔',
      icon: <Film className="w-5 h-5 text-emerald-400" />,
      tone: 'emerald',
      onClick: () => {
        setReplayInitialId(null);
        setReplayModalOpen(true);
      },
    },
    {
      id: 'tuner',
      label: '影像畫質與大銀幕調校',
      desc: '4K 銳化、美肌光線與鏡頭切換',
      icon: <SlidersHorizontal className="w-5 h-5 text-amber-400" />,
      tone: 'amber',
      onClick: () => setVideoTunerOpen(true),
    },
    {
      id: 'audio',
      label: 'AI 降噪與防回音設定',
      desc: '消除雙機同房通話回音',
      icon: <AudioLines className="w-5 h-5 text-emerald-400" />,
      tone: 'emerald',
      onClick: () => setAudioPanelOpen(true),
    },
    {
      id: 'prefs',
      label: '美肌補光與互動設定',
      desc: '螢幕補光環、字體與長輩簡易版',
      icon: <Sun className="w-5 h-5 text-amber-300" />,
      tone: 'default',
      onClick: () => {
        if (isDesktopStage) {
          setDesktopPrefsOpen(true);
        } else {
          setPrefsInitialTab('light');
          setMobileSheet('prefs');
        }
      },
    },
    {
      id: 'tutorial',
      label: '直播互動教學影片',
      desc: '開播、帶貨櫥窗與 QR 邀請教學',
      icon: <BookOpen className="w-5 h-5 text-indigo-400" />,
      tone: 'indigo',
      onClick: () => {
        setTutorialLesson('tri_engine');
        setTutorialTab('interactive');
        setTutorialOpen(true);
      },
    },
  ];

  // ===================== 1. LOBBY / SETUP SCREEN =====================
  if (phase !== 'live') {
    return (
      <div
        ref={rootRef}
        data-pos-theme={livePos.themeId}
        data-pos-mode={livePos.activeTheme.isLight ? 'light' : 'dark'}
        className={`bf-pos-root studio-pos-shell ${
          livePos.largeText ? 'studio-pos-large-text' : ''
        } lbx-live-root relative flex-1 min-h-0 flex flex-col bg-slate-950 text-slate-100 overflow-hidden`}
      >
        {/* Breakfast POS-Style Compact Single-Row Top Bar */}
        <PosStyleTopBar pos={livePos} tabs={liveLobbyTabs} />

        {/* Page Edit Mode Inline CRUD Banner (Unlocked via Passcode 8888) */}
        <PosStyleEditBanner
          pos={livePos}
          tabs={liveLobbyTabs}
          onApplyDefaultRoomTitle={(nextTitle) => setRoomTitleInput(nextTitle)}
        />

        <div className="studio-pos-lobby flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-28 sm:p-6">
          <div className="max-w-4xl mx-auto space-y-4 sm:space-y-5">
          {/* POS-Style Clean Hero Title & Theme/Edit Quick Buttons */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/95 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Radio className="w-5 h-5 text-rose-500 shrink-0" />
                <h1 className={`${isSenior || livePos.largeText ? 'text-xl sm:text-2xl' : 'text-base sm:text-xl'} font-extrabold text-slate-100 truncate`}>
                  {livePos.config.systemTitle}
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {livePos.config.subtitle}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => livePos.setLeftDrawerOpen(true)}
                className="min-h-[42px] px-3.5 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-100 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full border border-slate-400/70"
                  style={{
                    background: `linear-gradient(135deg, ${livePos.activeTheme.canvasHex} 50%, ${livePos.activeTheme.cardHex} 50%)`,
                  }}
                />
                <span>24色：{livePos.activeTheme.label}</span>
              </button>
              <button
                type="button"
                onClick={livePos.openPasscodeOrEdit}
                className="min-h-[42px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow"
              >
                <span>{livePos.crudMode ? '結束頁面修改' : '頁面修改（8888）'}</span>
              </button>
            </div>
          </div>

          {errorNotice && (
            <div className="rounded-xl bg-rose-950/70 border border-rose-500/70 px-3.5 py-2.5 text-xs sm:text-sm text-rose-200 font-semibold">
              {errorNotice}
            </div>
          )}
          {statusNotice && (
            <div className="rounded-xl bg-amber-950/60 border border-[#E5A93B]/70 px-3.5 py-2.5 text-xs sm:text-sm text-amber-200 font-semibold">
              {statusNotice}
            </div>
          )}

          {/* Private AI Studio Dev Preview 403 Prevention Card */}
          {isPrivateDevHost && !cleanInitialRoomId && (
            <div className="rounded-2xl bg-amber-950/45 border border-amber-500/60 p-3.5 sm:p-4 space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold text-amber-200">
                    手機掃碼若出現 403？請切換公開正式主機
                  </div>
                  <p className="text-[11px] sm:text-xs text-amber-100/85 leading-relaxed">
                    預覽網域 <code className="font-mono text-amber-300">ais-dev-</code> 僅限開發者本機測試；他人手機掃碼請使用正式公開站（如 <code className="font-mono text-emerald-300">{OFFICIAL_SHARED_APP_URL}</code>）。
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLiveServerMode('current')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    liveServerMode === 'current'
                      ? 'bg-[#E5A93B] text-[#0B0C0E] border-[#E5A93B]'
                      : 'bg-[#0B0C0E] text-slate-300 border-[#262B36] hover:border-amber-400/60'
                  }`}
                >
                  目前預覽網域
                </button>
                <button
                  type="button"
                  onClick={() => setLiveServerMode('public')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                    liveServerMode === 'public'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-[#0B0C0E] text-emerald-300 border-emerald-500/40 hover:border-emerald-400'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>公開正式主機（不 403）</span>
                </button>
              </div>

              {liveServerMode === 'public' && (
                <div className="space-y-1.5 pt-1">
                  <label className="block text-[11px] font-semibold text-amber-200">
                    公開直播主機網址（不可填 script.google.com）
                  </label>
                  <input
                    type="url"
                    value={publicOriginInput}
                    onChange={(e) => setPublicOriginInput(e.target.value)}
                    placeholder={OFFICIAL_SHARED_APP_URL}
                    className="w-full h-11 px-3 rounded-xl bg-[#0B0C0E] border border-emerald-500/50 focus:border-emerald-400 focus:outline-none text-base sm:text-xs font-mono text-emerald-200"
                  />
                </div>
              )}
            </div>
          )}

          {/* Direct QR Join Mode (when opened via ?portal=live&room=XXXX) */}
          {cleanInitialRoomId ? (
            <section className="rounded-2xl bg-[#15181F] border-2 border-[#E5A93B] p-4 sm:p-6 space-y-4">
              <div>
                <div className="text-xs font-mono text-rose-400 font-bold">
                  房號 {cleanInitialRoomId}
                  {roomPreviewInfo?.exists ? ` · ${roomPreviewInfo.participantCount || 1} 人在線` : ''}
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1.5">
                  {roomPreviewInfo?.exists
                    ? roomPreviewInfo.title
                    : '準備加入即時直播與視訊對話間'}
                </h2>
                <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1">
                  {roomPreviewInfo?.exists
                    ? `主播：${roomPreviewInfo.hostName} · 進入後可即時觀看，並一鍵申請雙向視訊或語音對話`
                    : '請輸入稱呼後點下方大按鈕，立即進入直播間觀看與互動'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-[#D1D5DB]">您的稱呼（方便主播與家人辨識）</span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="例如：阿公、媽媽、王小姐"
                    className="w-full h-12 px-4 rounded-xl bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-base text-white"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-[#D1D5DB]">直播間房號</span>
                  <input
                    type="text"
                    value={joinRoomIdInput}
                    onChange={(e) => setJoinRoomIdInput(e.target.value.toUpperCase())}
                    className="w-full h-12 px-4 rounded-xl bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-base font-mono text-[#E5A93B]"
                  />
                </label>
              </div>

              {/* Desktop inline CTA; mobile gets sticky thumb-zone bar below */}
              <button
                type="button"
                disabled={phase === 'connecting' || !joinRoomIdInput.trim()}
                onClick={() => void connectAndEnterRoom('join', joinRoomIdInput)}
                className="lbx-live-lobby-desktop-inline w-full h-14 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] disabled:opacity-50 text-[#0B0C0E] text-base sm:text-lg font-extrabold items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <PhoneCall className="w-5 h-5" />
                <span>{phase === 'connecting' ? '正在連線進入房間...' : '立即進入直播・視訊對話間'}</span>
              </button>
            </section>
          ) : (
            <>
              {/* Independent LightBox Member Subscription & 100GB Cloud SFU Safety Cap Card */}
              {!isMallBoothMode && subscription && (
                <LightBoxSubscriptionCard
                  subscription={subscription}
                  isHqAdmin={isHqAdmin}
                  apiBase={effectiveLiveOrigin}
                  onSubscriptionUpdated={(next) => setSubscription(next)}
                  onOpenPersonalBundle={() => setPersonalBundleOpen(true)}
                />
              )}

              {/* Host Create Room Section */}
              <section
                ref={setupSectionRef}
                className="studio-pos-surface rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    ① 選擇直播情境
                  </h2>
                  <span className="text-[11px] sm:text-xs text-[#E5A93B] font-semibold">
                    {activeScenarioMeta.shortLabel}
                  </span>
                </div>

                {/* Mobile Compact Horizontal Swipeable Scenario Selector */}
                <div className="lbx-live-lobby-mobile-only items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                  {SCENARIO_PRESETS.map((sc) => {
                    const Icon = sc.icon;
                    const active = scenario === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setScenario(sc.id);
                          setRoomTitleInput(sc.defaultTitle);
                          setAutoApproveCohost(sc.autoApproveDefault);
                          setQualityPreset(getDefaultQualityForScenario(sc.id));
                        }}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                            : 'bg-[#0B0C0E] border-[#262B36] text-[#E5E7EB]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{sc.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="lbx-live-lobby-mobile-block text-xs text-[#9CA3AF] leading-relaxed -mt-1">
                  {activeScenarioMeta.desc}
                </p>

                {/* Desktop / Tablet Full Scenario Grid */}
                <div className="lbx-live-lobby-desktop-grid gap-2.5">
                  {SCENARIO_PRESETS.map((sc) => {
                    const Icon = sc.icon;
                    const active = scenario === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setScenario(sc.id);
                          setRoomTitleInput(sc.defaultTitle);
                          setAutoApproveCohost(sc.autoApproveDefault);
                          setQualityPreset(getDefaultQualityForScenario(sc.id));
                        }}
                        className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                          active
                            ? 'bg-[#E5A93B]/15 border-[#E5A93B] ring-1 ring-[#E5A93B]'
                            : 'bg-[#0B0C0E] border-[#262B36] hover:border-[#4B5563]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <span className="w-8 h-8 rounded-lg bg-[#E5A93B]/15 text-[#E5A93B] flex items-center justify-center shrink-0">
                              <Icon className="w-4 h-4" />
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-white">{sc.label}</span>
                          </span>
                          {active && <CheckCircle2 className="w-4 h-4 text-[#E5A93B] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#9CA3AF] leading-relaxed">{sc.desc}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Title, Host Name & Default Lens Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#9CA3AF]">直播／專櫃標題</span>
                    <input
                      type="text"
                      value={roomTitleInput}
                      onChange={(e) => setRoomTitleInput(e.target.value)}
                      placeholder="例如：阿嬤日常視訊間、今日新鮮蔬果開播"
                      className="w-full h-12 sm:h-11 px-3.5 rounded-xl bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-base sm:text-sm text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#9CA3AF]">主播／櫃長稱呼</span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="例如：店長、爸爸、總部專員"
                      className="w-full h-12 sm:h-11 px-3.5 rounded-xl bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-base sm:text-sm text-white"
                    />
                  </label>
                </div>

                {scenario === 'event_theater' ? (
                  <div className="space-y-3.5 rounded-2xl bg-[#0B0C0E] border border-[#E5A93B]/45 p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-extrabold">
                          <Tv className="w-3.5 h-3.5" />
                          <span>4K 劇院單向轉播</span>
                        </span>
                        <span className="text-xs font-bold text-white">
                          OBS 推流 YouTube（可設不公開）→ 零延遲卡頓、免費雲端存檔
                        </span>
                      </div>
                      <span className="text-[11px] text-emerald-400 font-bold">
                        支援最高 500 人同步觀看
                      </span>
                    </div>

                    {/* Event Type Presets */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-[#D1D5DB]">選擇活動場合（自動套用標題）</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {EVENT_THEATER_PRESETS.map((preset) => {
                          const active = theaterEventType === preset.label;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => {
                                setTheaterEventType(preset.label);
                                setRoomTitleInput(preset.defaultTitle);
                              }}
                              className={`min-h-[46px] px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                                  : 'bg-[#15181F] border-[#262B36] text-[#D1D5DB] hover:border-[#4B5563]'
                              }`}
                            >
                              <div className="text-xs font-extrabold">{preset.label}</div>
                              <div className="text-[10px] text-[#9CA3AF] mt-0.5 line-clamp-1">
                                {preset.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* YouTube Live / Replay URL Input */}
                    <label className="block space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#E5A93B]">
                          YouTube 直播網址或錄影回放連結（開播後也能隨時更換）
                        </span>
                        {extractYoutubeVideoId(theaterYoutubeUrl) ? (
                          <span className="text-[11px] font-mono text-emerald-400 font-bold">
                            ✓ 已辨識代碼：{extractYoutubeVideoId(theaterYoutubeUrl)}
                          </span>
                        ) : theaterYoutubeUrl.trim() ? (
                          <span className="text-[11px] text-amber-300">
                            請貼完整 youtube.com/watch?v=... 或 youtu.be/...
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#9CA3AF]">選填（可進廳後再貼）</span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={theaterYoutubeUrl}
                        onChange={(e) => setTheaterYoutubeUrl(e.target.value)}
                        placeholder="貼上 YouTube Live（不公開/公開）或活動錄影回放網址，例如 https://youtube.com/live/xxxxxxxxxxx"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#15181F] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-xs sm:text-sm font-mono text-white"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#15181F] border border-[#262B36] cursor-pointer">
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-white">
                          純單向廣播（關閉觀眾雙向視訊／語音連麥）
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                          保持正式活動與比賽轉播版面乾淨專業，同時保留文字留言、一鍵線上簽到、品牌標題與釘選公告／商品卡；開廳不會佔用您的電腦鏡頭（OBS 可順暢推流）。
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={theaterDisableCohost}
                        onChange={(e) => setTheaterDisableCohost(e.target.checked)}
                        className="w-5 h-5 accent-[#E5A93B] shrink-0 cursor-pointer"
                      />
                    </label>
                  </div>
                ) : (
                  <>
                {/* Starting Camera Facing Selector (Great for Mobile Product Broadcasting) */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCameraFacing('user')}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      cameraFacing === 'user'
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#9CA3AF]'
                    }`}
                  >
                    <Video className="w-4 h-4 shrink-0" />
                    <span>前鏡頭（主播自拍）</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraFacing('environment')}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      cameraFacing === 'environment'
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#9CA3AF]'
                    }`}
                  >
                    <SwitchCamera className="w-4 h-4 shrink-0" />
                    <span>後鏡頭（商品實拍）</span>
                  </button>
                </div>

                {/* Ultra-HD 1080p & Low-Latency Engine Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#D1D5DB] inline-flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5 text-[#E5A93B]" />
                      <span>畫質與低延遲引擎（開播後可隨時無縫切換）</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#E5A93B]">
                      {QUALITY_PRESET_CONFIG[qualityPreset].specLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {QUALITY_PRESET_ORDER.map((presetId) => {
                      const cfg = QUALITY_PRESET_CONFIG[presetId];
                      const active = qualityPreset === presetId;
                      return (
                        <button
                          key={presetId}
                          type="button"
                          onClick={() => setQualityPreset(presetId)}
                          className={`min-h-[52px] px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-white'
                              : 'bg-[#0B0C0E] border-[#262B36] text-[#9CA3AF] hover:border-[#4B5563]'
                          }`}
                        >
                          <div
                            className={`text-xs font-extrabold ${
                              active ? 'text-[#E5A93B]' : 'text-white'
                            }`}
                          >
                            {cfg.label}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-[#9CA3AF] mt-0.5 truncate">
                            {cfg.specLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dual-SFU + Zero-Config P2P Cheapest Route Selector */}
                <div className="space-y-2 rounded-xl bg-[#0B0C0E] border border-[#262B36] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#D1D5DB] inline-flex items-center gap-1.5">
                      <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                      <span>最省錢直播傳輸引擎（雙雲端 SFU ＋ 免設定直連）</span>
                    </span>
                    <span className="text-[10px] font-bold text-emerald-300">
                      目前伺服器優先推薦：
                      {sfuProviders?.recommendedEngine === 'cloudflare'
                        ? 'Cloudflare Realtime'
                        : sfuProviders?.recommendedEngine === 'livekit'
                        ? 'LiveKit Cloud'
                        : '內建 P2P 直連'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(() => {
                      const cloudSfuLockedByPlan =
                        !isMallBoothMode && Boolean(subscription) && !subscription!.canUseCloudSfu;
                      const cloudLockLabel = subscription?.cloudSfuQuotaExhausted
                        ? '本月 100GB 已達上限'
                        : '需 NT$ 500 專業版';
                      return (
                        [
                          {
                            id: 'auto' as const,
                            title: '自動最省錢路線（推薦）',
                            badge: cloudSfuLockedByPlan ? '目前走 P2P 零成本' : '智慧切換',
                            badgeTone: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40',
                            desc: cloudSfuLockedByPlan
                              ? '標準版／免費體驗自動走零成本 P2P 直連；升級 NT$ 500 專業版立即自動啟用 Cloudflare / LiveKit'
                              : '優先走已設定的 Cloudflare（1TB免費）→ LiveKit（5千分鐘免費）→ 內建 P2P 直連',
                          },
                          {
                            id: 'cloudflare' as const,
                            title: 'Cloudflare Realtime SFU',
                            badge: cloudSfuLockedByPlan
                              ? cloudLockLabel
                              : sfuProviders?.cloudflare.configured
                              ? '已就緒'
                              : '待填伺服器金鑰',
                            badgeTone: cloudSfuLockedByPlan
                              ? 'text-rose-300 bg-rose-500/15 border-rose-500/40'
                              : sfuProviders?.cloudflare.configured
                              ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40'
                              : 'text-amber-300 bg-amber-500/10 border-amber-500/35',
                            desc: '每月前 1,000 GB 免費（主播上傳免計費・專業版享 100 GB/月雲端安全額度），高畫質最划算',
                          },
                          {
                            id: 'livekit' as const,
                            title: 'LiveKit Cloud SFU',
                            badge: cloudSfuLockedByPlan
                              ? cloudLockLabel
                              : sfuProviders?.livekit.configured
                              ? '已就緒'
                              : '待填伺服器金鑰',
                            badgeTone: cloudSfuLockedByPlan
                              ? 'text-rose-300 bg-rose-500/15 border-rose-500/40'
                              : sfuProviders?.livekit.configured
                              ? 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40'
                              : 'text-amber-300 bg-amber-500/10 border-amber-500/35',
                            desc: '免綁卡每月送 5,000 分鐘＋50 GB（最高百人同時在線・專業版專屬解鎖）',
                          },
                          {
                            id: 'mesh' as const,
                            title: '內建 P2P 極速直連',
                            badge: '免設定零成本',
                            badgeTone: 'text-sky-300 bg-sky-500/15 border-sky-500/40',
                            desc: '零流量費即開即播，適合 2–4 人 1080p 面對面視訊對話、長輩照護與自主帶貨',
                          },
                        ] as const
                      );
                    })().map((opt) => {
                      const active = sfuPreference === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSfuPreference(opt.id)}
                          className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                            active
                              ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-white'
                              : 'bg-[#15181F] border-[#262B36] text-[#9CA3AF] hover:border-[#4B5563]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span
                              className={`text-xs font-extrabold truncate ${
                                active ? 'text-[#E5A93B]' : 'text-white'
                              }`}
                            >
                              {opt.title}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0 ${opt.badgeTone}`}
                            >
                              {opt.badge}
                            </span>
                          </div>
                          <p className="text-[10px] leading-relaxed text-[#9CA3AF]">
                            {opt.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-[10px] text-[#9CA3AF] leading-relaxed">
                    成本保護說明：Cloudflare 與 LiveKit 金鑰僅存於伺服器端；非專業版或單月雲端流量達 100 GB 上限時，開播將自動安全降級回「內建 P2P 零成本直連」，絕不產生爆表帳單。
                  </p>
                </div>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] cursor-pointer">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-white">
                      自動接通雙向視訊連麥
                    </div>
                    <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                      開啟後觀眾按連麥免審核直接接通；直播帶貨建議關閉由主播同意上麥。
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoApproveCohost}
                    onChange={(e) => setAutoApproveCohost(e.target.checked)}
                    className="w-5 h-5 accent-[#E5A93B] shrink-0 cursor-pointer"
                  />
                </label>
                  </>
                )}

                <button
                  type="button"
                  disabled={
                    phase === 'connecting' ||
                    (scenario !== 'event_theater' &&
                      !isMallBoothMode &&
                      Boolean(subscription) &&
                      !subscription!.canBroadcast)
                  }
                  onClick={() => void connectAndEnterRoom('create')}
                  className="studio-pos-cta lbx-live-lobby-desktop-inline w-full min-h-[54px] rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-base font-extrabold items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-[0.99] transition-transform"
                >
                  {scenario === 'event_theater' ? (
                    <Tv className="w-5 h-5" />
                  ) : (
                    <Radio className="w-5 h-5" />
                  )}
                  <span>
                    {scenario !== 'event_theater' &&
                    !isMallBoothMode &&
                    subscription &&
                    !subscription.canBroadcast
                      ? '月租方案已到期（請先點擊上方續約／升級）'
                      : phase === 'connecting'
                      ? scenario === 'event_theater'
                        ? '正在開啟 4K 劇院轉播廳...'
                        : '正在開啟直播視訊間...'
                      : scenario === 'event_theater'
                      ? '立即開啟 4K 劇院轉播廳並產生分享 QR Code'
                      : '立即開播並產生分享 QR Code'}
                  </span>
                </button>
              </section>

              {/* Or Join Existing Room by Code */}
              <section
                ref={joinSectionRef}
                className="studio-pos-surface rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-3"
              >
                <h2 className="text-sm sm:text-base font-extrabold text-slate-100">
                  ② 或輸入房號加入別人的直播／視訊間
                </h2>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={joinRoomIdInput}
                    onChange={(e) => setJoinRoomIdInput(e.target.value.toUpperCase())}
                    placeholder="輸入房號，例如 LIVE-A1B2C3 或 MALL-B101"
                    className="studio-pos-input flex-1 h-12 px-3.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-base font-mono text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={phase === 'connecting' || !joinRoomIdInput.trim()}
                    onClick={() => void connectAndEnterRoom('join', joinRoomIdInput)}
                    className="min-h-[48px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-base font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow"
                  >
                    <PhoneCall className="w-5 h-5" />
                    <span>加入觀看與對話</span>
                  </button>
                </div>
              </section>
            </>
          )}
          </div>
        </div>

        {/* Mobile Sticky Thumb-Zone Primary Action Bar */}
        <div className="lbx-live-lobby-mobile-only absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-[#0B0C0E] via-[#0B0C0E]/95 to-transparent px-4 pt-4 pb-[max(14px,env(safe-area-inset-bottom))]">
          {cleanInitialRoomId ? (
            <button
              type="button"
              disabled={phase === 'connecting' || !joinRoomIdInput.trim()}
              onClick={() => void connectAndEnterRoom('join', joinRoomIdInput)}
              className="w-full h-13 rounded-2xl bg-[#E5A93B] active:scale-[0.99] disabled:opacity-50 text-[#0B0C0E] text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xl transition-transform"
            >
              <PhoneCall className="w-5 h-5" />
              <span>{phase === 'connecting' ? '正在連線進入...' : '立即進入直播視訊間'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={
                phase === 'connecting' ||
                (scenario !== 'event_theater' &&
                  !isMallBoothMode &&
                  Boolean(subscription) &&
                  !subscription!.canBroadcast)
              }
              onClick={() => void connectAndEnterRoom('create')}
              className="w-full h-13 rounded-2xl bg-rose-600 active:scale-[0.99] disabled:opacity-50 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xl transition-transform"
            >
              {scenario === 'event_theater' ? (
                <Tv className="w-5 h-5" />
              ) : (
                <Radio className="w-5 h-5" />
              )}
              <span>
                {scenario !== 'event_theater' &&
                !isMallBoothMode &&
                subscription &&
                !subscription.canBroadcast
                  ? '方案已到期（請先續約）'
                  : phase === 'connecting'
                  ? scenario === 'event_theater'
                    ? '正在開啟 4K 劇院...'
                    : '正在啟動鏡頭開播...'
                  : scenario === 'event_theater'
                  ? '開啟 4K 劇院轉播・產生 QR Code'
                  : '立即開播・產生 QR Code'}
              </span>
            </button>
          )}
        </div>

        <PosStyleDrawersAndModals
          pos={livePos}
          tabs={liveLobbyTabs}
          extraActions={liveExtraActions}
          onExitSystem={onExit}
          exitSystemLabel={exitLabel}
        />

        <LiveTutorialAcademyModal
          open={tutorialOpen}
          onClose={() => setTutorialOpen(false)}
          initialLessonId={tutorialLesson}
          initialTab={tutorialTab}
        />

        <DesktopVideoTunerPanel
          open={videoTunerOpen}
          onClose={() => setVideoTunerOpen(false)}
          tunerState={videoTunerState}
          localStream={localStream}
          accentTheme="gold"
          cinemaStageActive={cinemaStageMode}
          onToggleCinemaStage={handleToggleCinemaStage}
          onApplyTuning={handleApplyDesktopVideoTuning}
          onSwitchCameraDevice={showLocalTile ? handleSwitchCameraDevice : undefined}
          onResetCameraStream={showLocalTile ? handleResetCameraStream : undefined}
        />

        <AudioAntiEchoPanel
          open={audioPanelOpen}
          onClose={() => setAudioPanelOpen(false)}
          config={voiceDspConfig}
          accentTheme="gold"
          speakerMuted={speakerMuted}
          onToggleSpeakerMuted={() => setSpeakerMuted((v) => !v)}
          getTelemetry={() => voiceDspRef.current?.getTelemetry() || null}
          onChangeConfig={handleUpdateVoiceDspConfig}
          onSwitchMicrophone={showLocalTile ? handleSwitchMicrophone : undefined}
        />
      </div>
    );
  }

  // ===================== 2. ACTIVE LIVE BROADCAST & 2-WAY CALL ROOM =====================
  const pendingCount = roomState?.cohostRequests.length || 0;
  const recentOverlayMessages = (roomState?.chat || []).slice(-4);
  const participantCount = roomState?.participants.length || 1;

  // Build ordered tile descriptors for mobile PiP / Split rendering
  const mobileVideoItems: Array<
    | { kind: 'local'; key: string }
    | { kind: 'remote'; key: string; tile: (typeof remoteTileList)[number] }
  > = [];
  if (myRole === 'host') {
    if (showLocalTile) mobileVideoItems.push({ kind: 'local', key: 'local' });
    remoteTileList.forEach((tile) => mobileVideoItems.push({ kind: 'remote', key: tile.peerId, tile }));
  } else {
    // Viewers / Co-hosts see Host primary first, then local / other co-hosts
    const sortedRemotes = [...remoteTileList].sort(
      (a, b) => Number(b.isHostTile) - Number(a.isHostTile)
    );
    sortedRemotes.forEach((tile) => mobileVideoItems.push({ kind: 'remote', key: tile.peerId, tile }));
    if (showLocalTile) mobileVideoItems.push({ kind: 'local', key: 'local' });
  }

  const renderMobileVideoItem = (
    item: (typeof mobileVideoItems)[number],
    opts: {
      fullBleed?: boolean;
      compact?: boolean;
      compactHint?: string;
      showNameplate?: boolean;
      nameplatePosition?: TileNameplatePosition;
      onClick?: () => void;
    }
  ) => {
    if (item.kind === 'local') {
      return (
        <LocalVideoSurface
          key={item.key}
          stream={localStream}
          mirrored={localMirrored}
          camOff={camOff}
          micMuted={micMuted}
          roleLabel={localRoleLabel}
          displayName={displayName}
          isVirtualFallback={isUsingVirtualFallback}
          videoFilter={beautyVideoFilter}
          fullBleed={opts.fullBleed}
          compact={opts.compact}
          compactHint={opts.compactHint}
          showNameplate={opts.showNameplate}
          hideOverlayText={!mobileEdgeTop && !mobileEdgeLeft}
          nameplatePosition={opts.nameplatePosition}
          onClick={opts.onClick}
        />
      );
    }
    return (
      <RemoteVideoTile
        key={item.key}
        stream={item.tile.stream}
        label={item.tile.displayName}
        badge={item.tile.isHostTile ? '主播現場' : '視訊連麥'}
        isMutedAudio={speakerMuted}
        isPrimary={item.tile.isHostTile}
        remoteCamOff={item.tile.camOff}
        remoteMicMuted={item.tile.micMuted}
        canRevoke={myRole === 'host' && !item.tile.isHostTile}
        onRevoke={() => sendWs({ type: 'cohost:revoke', targetPeerId: item.tile.peerId })}
        fullBleed={opts.fullBleed}
        compact={opts.compact}
        compactHint={opts.compactHint}
        showNameplate={opts.showNameplate}
        hideOverlayText={!mobileEdgeTop && !mobileEdgeLeft}
        nameplatePosition={opts.nameplatePosition}
        onClick={opts.onClick}
      />
    );
  };

  const isMobileHudHidden = cleanMode || hudAutoHidden;
  const chatFontClass =
    chatFontSize === 'sm'
      ? 'text-[11px] leading-snug'
      : chatFontSize === 'lg'
      ? 'text-sm leading-snug'
      : 'text-xs leading-snug';
  const chatBgClass =
    chatOpacity === 'light'
      ? 'bg-black/25'
      : chatOpacity === 'solid'
      ? 'bg-black/80 border border-white/10'
      : 'bg-black/50';
  const totalLikes = roomState?.likeCount || 0;
  const focusedRemoteItem =
    mobileVideoItems.find((i) => i.kind === 'remote') || mobileVideoItems[0] || null;
  const cycleMobileLayout = () => {
    manualMobileLayoutRef.current = true;
    setMobileVideoLayout((prev) =>
      prev === 'pip' ? 'split' : prev === 'split' ? 'focus_remote' : 'pip'
    );
  };
  const cycleSplitRatio = () => {
    setSplitRatio((prev) =>
      prev === '50_50' ? '70_30' : prev === '70_30' ? '30_70' : '50_50'
    );
  };
  const splitRatioBadgeLabel =
    splitRatio === '70_30' ? '70 / 30' : splitRatio === '30_70' ? '30 / 70' : '50 / 50';

  const liveActiveTabs: PosStyleTabItem[] = [
    {
      id: 'stage',
      defaultLabel: '6吋舞台',
      icon: <Smartphone className="w-4 h-4" />,
      active: stageDisplayMode === 'stage',
      onClick: () => setStageDisplayMode('stage'),
    },
    ...(!isTheaterRoom
      ? [
          {
            id: 'catalog',
            defaultLabel: '櫥窗牆',
            icon: <LayoutGrid className="w-4 h-4" />,
            badge: participantCount,
            active: stageDisplayMode === 'catalog',
            onClick: () => setStageDisplayMode('catalog'),
          },
        ]
      : []),
    {
      id: 'chat',
      defaultLabel: '留言單',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: (roomState?.chat.length || 0) + pendingCount || undefined,
      active: isDesktopStage ? stageSidebarOpen : mobileSheet === 'chat',
      onClick: () => {
        if (isDesktopStage) {
          setStageSidebarOpen((v) => {
            const next = !v;
            setCinemaShowSidebar(next);
            setTheaterSidebarHidden(!next);
            return next;
          });
        } else {
          setMobileSheet((prev) => (prev === 'chat' ? null : 'chat'));
        }
      },
    },
    {
      id: 'qr',
      defaultLabel: '分享QR',
      icon: <QrCode className="w-4 h-4" />,
      active: qrModalOpen,
      onClick: () => setQrModalOpen(true),
    },
  ];

  return (
    <div
      ref={rootRef}
      data-pos-theme={livePos.themeId}
      data-pos-mode={livePos.activeTheme.isLight ? 'light' : 'dark'}
      className={`bf-pos-root studio-pos-shell ${
        livePos.largeText ? 'studio-pos-large-text' : ''
      } lbx-live-root flex-1 min-h-0 flex flex-col bg-slate-950 text-slate-100 overflow-hidden relative`}
    >
      {/* Breakfast POS-Style Compact Single-Row Top Bar (Desktop & Mobile Live Stage) */}
      <PosStyleTopBar
        pos={livePos}
        tabs={liveActiveTabs}
        statusBadge={roomState ? `${roomState.roomId} · ${formatElapsed(elapsedSec)}` : undefined}
      />

      {/* Page Edit Mode Inline CRUD Banner (Unlocked via Passcode 8888) */}
      <PosStyleEditBanner pos={livePos} tabs={liveActiveTabs} />
      {/* ==================== A. MOBILE FULL-BLEED LIVE STUDIO (< 1024px container) ==================== */}
      {!isDesktopStage && (
      <div
        ref={mobileStageRef}
        onPointerDown={resetAutoHideTimer}
        onClick={() => {
          if (hudAutoHidden) {
            resetAutoHideTimer();
          }
        }}
        className="lbx-live-mobile-stage relative flex-1 min-h-0 bg-black overflow-hidden"
      >
        {/* 1. Full-Bleed Live Video Stage OR YouTube 4K Event Theater */}
        {isTheaterRoom ? (
          <div className="w-full h-full pt-[56px] pb-[72px] bg-[#07080B]">
            <YoutubeTheaterStage
              youtubeVideoId={roomState?.youtubeVideoId || null}
              eventTypeLabel={roomState?.eventTypeLabel}
              roomTitle={roomState?.title || '4K 劇院轉播廳'}
              isHost={myRole === 'host'}
              checkedInCount={checkedInUsers.length}
              hasCheckedIn={hasCheckedIn}
              onCheckIn={handleTheaterCheckIn}
              onUpdateYoutubeUrl={handleUpdateTheaterYoutubeUrl}
              compactMobile
            />
          </div>
        ) : mobileVideoItems.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3 bg-[#0E1015]">
            <Radio className="w-10 h-10 text-[#E5A93B] animate-pulse" />
            <div className="text-base font-bold text-white">正在建立即時視訊連線...</div>
            <p className="text-xs text-[#9CA3AF] max-w-xs leading-relaxed">
              已連線至「{roomState?.hostName}」的直播間，畫面載入後即可觀看或點右下角申請雙向視訊。
            </p>
          </div>
        ) : mobileVideoItems.length === 1 ? (
          <div className="w-full h-full">
            {renderMobileVideoItem(mobileVideoItems[0], { fullBleed: true })}
          </div>
        ) : mobileVideoLayout === 'focus_remote' && focusedRemoteItem ? (
          <div className="relative w-full h-full">
            {renderMobileVideoItem(focusedRemoteItem, {
              fullBleed: true,
              showNameplate: true,
              nameplatePosition: 'top-left',
            })}
            {mobileEdgeLeft && !isMobileHudHidden && !elderSimpleMode && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  manualMobileLayoutRef.current = true;
                  setMobileVideoLayout('pip');
                }}
                className="absolute top-[64px] left-12 z-30 h-8 px-3 rounded-full bg-black/70 backdrop-blur-md border border-[#E5A93B]/70 text-[#E5A93B] text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>退出全螢幕放大</span>
              </button>
            )}
          </div>
        ) : mobileVideoItems.length === 2 && mobileVideoLayout === 'pip' ? (
          <div className="relative w-full h-full">
            {renderMobileVideoItem(mobilePipSwapped ? mobileVideoItems[1] : mobileVideoItems[0], {
              fullBleed: true,
              showNameplate: true,
              nameplatePosition: pipPos ? 'top-left' : 'beside-pip',
            })}
            {/* Draggable & Tappable Floating Picture-in-Picture Card */}
            <div
              onPointerDown={handlePipPointerDown}
              onPointerMove={handlePipPointerMove}
              onPointerUp={handlePipPointerUp}
              onPointerCancel={handlePipPointerUp}
              style={{
                left: pipPos ? `${pipPos.x}px` : '12px',
                top: pipPos ? `${pipPos.y}px` : '68px',
                width: `${pipDimensions.width}px`,
                height: `${pipDimensions.height}px`,
              }}
              className="absolute z-20 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              {renderMobileVideoItem(mobilePipSwapped ? mobileVideoItems[0] : mobileVideoItems[1], {
                compact: true,
                compactHint: '拖曳 / 點按互換',
              })}
            </div>
          </div>
        ) : mobileVideoItems.length === 2 ? (
          <div
            style={{ gridTemplateRows: getSplitGridRowsStyle(splitRatio) }}
            className="relative w-full h-full grid gap-0.5 bg-[#E5A93B]/35"
          >
            {mobileVideoItems.map((item, idx) => (
              <div key={item.key} className="min-h-0 overflow-hidden bg-black">
                {renderMobileVideoItem(item, {
                  fullBleed: true,
                  showNameplate: true,
                  nameplatePosition: idx === 0 ? 'bottom-left' : 'top-left',
                })}
              </div>
            ))}
            {mobileEdgeLeft && !isMobileHudHidden && !elderSimpleMode && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  cycleSplitRatio();
                }}
                aria-label="切換上下分割比例"
                className="absolute top-[64px] left-12 z-20 h-7 px-2.5 rounded-full bg-black/70 backdrop-blur-md border border-white/20 text-[10px] font-mono font-bold text-[#E5A93B] cursor-pointer shadow"
              >
                分割 {splitRatioBadgeLabel}
              </button>
            )}
          </div>
        ) : (
          <div className="w-full h-full grid grid-cols-2 grid-rows-2 gap-0.5 bg-[#262B36]">
            {mobileVideoItems.slice(0, 4).map((item, idx) => (
              <div key={item.key} className="min-h-0 overflow-hidden bg-black">
                {renderMobileVideoItem(item, {
                  fullBleed: true,
                  showNameplate: true,
                  nameplatePosition: idx < 2 ? 'bottom-left' : 'top-left',
                })}
              </div>
            ))}
          </div>
        )}

        {/* 1B. Soft Warm-White Screen Ring Light Overlay (Optional Fill Light for Low-Light Rooms) */}
        {beautyLight.screenRingLight && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 border-[10px] border-[#FFF7E6]/85 shadow-[inset_0_0_48px_rgba(255,246,224,0.65)]"
          />
        )}

        {/* 1C. Floating Like Hearts Animation Layer */}
        {floatingHearts.length > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
          >
            {floatingHearts.map((h) => (
              <div
                key={h.id}
                className="lbx-floating-heart absolute bottom-[120px]"
                style={
                  {
                    right: `${h.rightOffset}px`,
                    color: h.color,
                    '--lbx-drift': `${h.drift}px`,
                  } as React.CSSProperties
                }
              >
                <Heart
                  style={{ width: `${h.size}px`, height: `${h.size}px` }}
                  className="fill-current drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                />
              </div>
            ))}
          </div>
        )}

        {/* 1D. Automatic Reconnect / Offline Status Banner */}
        {wsStatus !== 'connected' && (
          <div className="absolute top-[60px] left-3 right-3 z-40 flex justify-center">
            <div className="px-3 py-2 rounded-2xl bg-rose-950/95 backdrop-blur-md border border-rose-400/70 text-rose-100 text-xs font-bold flex items-center gap-2 shadow-2xl">
              <RefreshCw
                className={`w-4 h-4 text-rose-300 shrink-0 ${
                  wsStatus === 'reconnecting' ? 'animate-spin' : ''
                }`}
              />
              <span>
                {wsStatus === 'reconnecting'
                  ? `網路波動，正在自動重連（第 ${reconnectAttempt} 次）...`
                  : '連線已中斷，請確認網路狀態'}
              </span>
              <button
                type="button"
                onClick={handleManualReconnect}
                className="px-2.5 py-1 rounded-lg bg-[#E5A93B] text-[#0B0C0E] text-[11px] font-extrabold shrink-0 cursor-pointer"
              >
                立即重連
              </button>
            </div>
          </div>
        )}

        {/* 2. ELDER SIMPLE MODE (High-Contrast Giant 4-Button Interface) */}
        {elderSimpleMode ? (
          <>
            <header className="absolute top-0 inset-x-0 z-30 px-3.5 pt-[max(12px,env(safe-area-inset-top))] pb-6 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0 px-3 py-2 rounded-2xl bg-black/70 border border-white/20">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
                <span className="text-base font-extrabold text-white font-mono tabular-nums">
                  {formatElapsed(elapsedSec)}
                </span>
                <SignalStrengthBars
                  bars={signalQuality.bars}
                  colorClass={signalQuality.colorClass}
                  label={signalQuality.label}
                />
                <span className="text-sm font-bold text-[#E5A93B] truncate">
                  {participantCount} 人在線
                </span>
              </div>
              <button
                type="button"
                onClick={() => setElderSimpleMode(false)}
                className="h-11 px-3.5 rounded-2xl bg-black/75 border border-[#E5A93B]/70 text-[#E5A93B] text-sm font-extrabold shrink-0 cursor-pointer"
              >
                切回標準
              </button>
            </header>

            <div className="absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-3.5 pt-5 pb-[max(16px,env(safe-area-inset-bottom))]">
              {showLocalTile ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`min-h-[68px] rounded-2xl border-2 text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xl active:scale-95 transition-transform ${
                      micMuted
                        ? 'bg-rose-600 border-rose-300 text-white'
                        : 'bg-[#15181F] border-emerald-400 text-white'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6 text-emerald-400" />}
                    <span>{micMuted ? '已靜音' : '麥克風開'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={switchingCamera}
                    onClick={() => void handleSwitchCamera()}
                    className="min-h-[68px] rounded-2xl bg-[#15181F] border-2 border-[#E5A93B] text-white text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xl active:scale-95 transition-transform disabled:opacity-50"
                  >
                    <SwitchCamera className="w-6 h-6 text-[#E5A93B]" />
                    <span>切換鏡頭</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSpeakerMuted((v) => !v)}
                    className={`min-h-[68px] rounded-2xl border-2 text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xl active:scale-95 transition-transform ${
                      speakerMuted
                        ? 'bg-amber-600 border-amber-300 text-white'
                        : 'bg-[#15181F] border-white/30 text-white'
                    }`}
                  >
                    {speakerMuted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6 text-[#E5A93B]" />}
                    <span>{speakerMuted ? '喇叭關' : '喇叭開'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      myRole === 'host' ? setMobileSheet('endConfirm') : handleEndOrLeave()
                    }
                    className="min-h-[68px] rounded-2xl bg-rose-600 border-2 border-rose-300 text-white text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xl active:scale-95 transition-transform"
                  >
                    <PhoneOff className="w-6 h-6" />
                    <span>掛斷結束</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={cohostPending}
                    onClick={() => handleRequestCohost('video')}
                    className="min-h-[68px] rounded-2xl bg-emerald-600 border-2 border-emerald-300 text-white text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xl active:scale-95 transition-transform disabled:opacity-60"
                  >
                    <Video className="w-6 h-6" />
                    <span>{cohostPending ? '等待接通' : '接聽視訊'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={cohostPending}
                    onClick={() => handleRequestCohost('audio')}
                    className="min-h-[68px] rounded-2xl bg-sky-600 border-2 border-sky-300 text-white text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xl active:scale-95 transition-transform disabled:opacity-60"
                  >
                    <PhoneCall className="w-6 h-6" />
                    <span>語音通話</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSpeakerMuted((v) => !v)}
                    className={`min-h-[68px] rounded-2xl border-2 text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xl active:scale-95 transition-transform ${
                      speakerMuted
                        ? 'bg-amber-600 border-amber-300 text-white'
                        : 'bg-[#15181F] border-white/30 text-white'
                    }`}
                  >
                    {speakerMuted ? <VolumeX className="w-6 h-6" /> : <Volume2 className="w-6 h-6 text-[#E5A93B]" />}
                    <span>{speakerMuted ? '聲音關' : '聲音開'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleEndOrLeave}
                    className="min-h-[68px] rounded-2xl bg-rose-600 border-2 border-rose-300 text-white text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xl active:scale-95 transition-transform"
                  >
                    <PhoneOff className="w-6 h-6" />
                    <span>掛斷離開</span>
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* 2B. Top Edge Three-Line (☰) Toggle + Expandable Top Bar */}
            {!mobileEdgeTop ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCleanMode(false);
                  setMobileEdgeTop(true);
                }}
                aria-label="展開上方選單"
                title="展開上方選單"
                className="absolute top-[max(10px,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-30 h-9 px-3.5 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-md border border-white/25 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-95 transition-transform"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                <Menu className="w-4 h-4" />
              </button>
            ) : (
              <header className="absolute top-0 inset-x-0 z-30 px-3 pt-[max(10px,env(safe-area-inset-top))] pb-5 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex items-start justify-between gap-2 pointer-events-none">
                <button
                  type="button"
                  onClick={() => setMobileSheet('people')}
                  className="pointer-events-auto flex items-center gap-2 max-w-[52vw] pl-2 pr-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-left cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    <span className="font-mono tabular-nums">{formatElapsed(elapsedSec)}</span>
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate leading-tight">
                      {roomState?.title || '即時直播間'}
                    </div>
                    <div className="text-[10px] text-white/80 flex items-center gap-1.5 font-mono tabular-nums leading-tight">
                      <SignalStrengthBars
                        bars={signalQuality.bars}
                        colorClass={signalQuality.colorClass}
                        label={signalQuality.label}
                      />
                      <span>{participantCount} 人</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-300 font-bold">{activeEngineShortLabel}</span>
                    </div>
                  </div>
                </button>

                <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSpeakerMuted((v) => !v)}
                    aria-label={speakerMuted ? '開啟喇叭聲音' : '關閉喇叭聲音'}
                    className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center cursor-pointer active:scale-95 transition-transform ${
                      speakerMuted
                        ? 'bg-amber-600/90 border-amber-300 text-white'
                        : 'bg-black/60 border-white/20 text-white'
                    }`}
                  >
                    {speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>

                  {!isTheaterRoom && (
                    <button
                      type="button"
                      onClick={() =>
                        setStageDisplayMode((m) => (m === 'catalog' ? 'stage' : 'catalog'))
                      }
                      aria-label="切換多機位／連麥帶貨櫥窗牆"
                      className={`h-9 px-2.5 rounded-full backdrop-blur-md border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                        stageDisplayMode === 'catalog'
                          ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                          : 'bg-black/60 border-white/20 text-white'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>櫥窗</span>
                    </button>
                  )}

                  {!isTheaterRoom && (
                    <SessionRecordButton
                      isRecording={liveRecorder.isRecording}
                      isPaused={liveRecorder.isPaused}
                      elapsedSec={liveRecorder.elapsedSec}
                      saving={liveRecorder.saving}
                      variant="compact"
                      onStart={handleStartLiveRecording}
                      onPauseOrResume={liveRecorder.pauseOrResumeRecording}
                      onStop={() => void liveRecorder.stopAndSaveRecording()}
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setReplayInitialId(null);
                      setReplayModalOpen(true);
                    }}
                    aria-label="開啟錄影回放專區"
                    title="開啟錄影回放專區"
                    className="w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-emerald-400/65 text-emerald-300 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    <Film className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setQrModalOpen(true)}
                    aria-label="分享直播 QR Code"
                    className="w-9 h-9 rounded-full bg-black/60 backdrop-blur-md border border-[#E5A93B]/65 text-[#E5A93B] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileEdgeTop(false)}
                    aria-label="收合上方選單"
                    title="收合上方選單"
                    className="w-9 h-9 rounded-full bg-[#E5A93B] border border-[#E5A93B] text-[#0B0C0E] flex items-center justify-center cursor-pointer active:scale-95 transition-transform shadow"
                  >
                    <Menu className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (myRole === 'host') {
                        setMobileSheet('endConfirm');
                      } else {
                        handleEndOrLeave();
                      }
                    }}
                    aria-label={myRole === 'host' ? '結束直播' : '離開直播間'}
                    className="w-9 h-9 rounded-full bg-rose-600/90 backdrop-blur-md border border-rose-400/50 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </header>
            )}

            {/* Persistent Mobile Active Recording Bar (visible even when top HUD is collapsed) */}
            {liveRecorder.isRecording && (
              <div className="absolute top-[54px] left-3 right-3 z-40 px-3 py-1.5 rounded-xl bg-rose-950/90 backdrop-blur-md border border-rose-500/80 text-xs font-extrabold text-rose-100 flex items-center justify-between gap-2 shadow-xl">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      liveRecorder.isPaused ? 'bg-amber-400' : 'bg-rose-500 animate-pulse'
                    }`}
                  />
                  <span>
                    {liveRecorder.isPaused ? '錄影暫停' : 'REC 錄影中'}{' '}
                    {formatRecDuration(liveRecorder.elapsedSec)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void liveRecorder.stopAndSaveRecording()}
                  className="h-7 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                >
                  停止存檔
                </button>
              </div>
            )}

            {/* 3. Mobile Transient Status Toast */}
            {statusNotice && !isMobileHudHidden && wsStatus === 'connected' && (
              <div className="absolute top-[64px] left-3 right-3 z-30 pointer-events-none flex justify-center">
                <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-[#E5A93B]/60 text-[11px] font-semibold text-amber-200 max-w-full shadow-lg">
                  <span className="truncate">{statusNotice}</span>
                  <button
                    type="button"
                    onClick={() => setStatusNotice(null)}
                    className="text-amber-300 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* HQ Silent Supervision Mode Indicator (Mobile) */}
            {supervisorMode && (
              <div className="absolute top-[58px] left-3 right-3 z-40 px-3 py-1.5 rounded-xl bg-sky-950/90 backdrop-blur-md border border-sky-400/70 text-[11px] font-extrabold text-sky-200 flex items-center justify-between gap-2 shadow-xl">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>總部靜默督導巡房中（主播與觀眾列表皆不可見）</span>
                </span>
              </div>
            )}

            {/* HQ Yellow-Card Compliance Warning Banner (Mobile) */}
            {hqWarningBanner && (
              <div className="absolute top-[98px] left-3 right-3 z-40 p-3 rounded-2xl bg-amber-950/95 backdrop-blur-md border-2 border-amber-400 text-amber-100 shadow-2xl space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>總部督導黃牌提醒（累計第 {hqWarningBanner.warningCount} 次）</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setHqWarningBanner(null)}
                    className="text-amber-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-white">{hqWarningBanner.message}</p>
                <div className="text-[10px] text-amber-300/80">
                  督導員：{hqWarningBanner.issuerName} · 請立即配合修正直播內容以符合規範
                </div>
              </div>
            )}

            {/* 4. Mobile Host Incoming Co-host Request Banner (Unmissable) */}
            {myRole === 'host' && pendingCount > 0 && !cleanMode && (
              <div className="absolute top-[102px] left-3 right-3 z-30 p-3 rounded-2xl bg-emerald-950/90 backdrop-blur-md border border-emerald-400/70 shadow-2xl space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-100">
                  <PhoneCall className="w-4 h-4 text-emerald-400 animate-bounce shrink-0" />
                  <span className="truncate">
                    「{roomState?.cohostRequests[0].displayName}」請求
                    {roomState?.cohostRequests[0].mediaKind === 'audio' ? '語音' : '視訊'}連麥
                    {pendingCount > 1 ? `（+${pendingCount - 1}）` : ''}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      sendWs({
                        type: 'cohost:approve',
                        targetPeerId: roomState?.cohostRequests[0].peerId,
                      })
                    }
                    className="min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    同意上麥
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sendWs({
                        type: 'cohost:reject',
                        targetPeerId: roomState?.cohostRequests[0].peerId,
                      })
                    }
                    className="min-h-[44px] rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                  >
                    稍後
                  </button>
                </div>
              </div>
            )}

            {/* 5. Right Edge Three-Line (☰) Toggle + Expandable Right Action Rail */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMobileEdgeRight((v) => !v);
              }}
              aria-label={mobileEdgeRight ? '收合右側工具列' : '展開右側工具列'}
              title={mobileEdgeRight ? '收合右側工具列' : '展開右側工具列'}
              className={`absolute right-1.5 top-1/2 -translate-y-1/2 z-30 w-9 h-10 rounded-full backdrop-blur-md border flex items-center justify-center cursor-pointer shadow-lg active:scale-95 transition-all ${
                mobileEdgeRight
                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                  : 'bg-black/50 hover:bg-black/75 border-white/25 text-white'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>

            {mobileEdgeRight && (
              <div className="absolute right-12 top-1/2 -translate-y-1/2 z-25 flex flex-col items-center gap-2 p-2 rounded-2xl bg-black/65 backdrop-blur-md border border-white/15 shadow-2xl">
                {showLocalTile && (
                  <>
                    <button
                      type="button"
                      disabled={switchingCamera}
                      onClick={() => void handleSwitchCamera()}
                      aria-label="切換前後鏡頭"
                      className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform disabled:opacity-50"
                    >
                      <span className="w-9 h-9 rounded-full bg-black/60 border border-white/20 text-white flex items-center justify-center">
                        <SwitchCamera className="w-4 h-4 text-[#E5A93B]" />
                      </span>
                      <span className="text-[10px] font-bold text-white">
                        {cameraFacing === 'user' ? '切後鏡' : '切前鏡'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleMic}
                      aria-label={micMuted ? '開啟麥克風' : '靜音麥克風'}
                      className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
                    >
                      <span
                        className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                          micMuted
                            ? 'bg-rose-600/90 border-rose-400 text-white'
                            : 'bg-black/60 border-white/20 text-white'
                        }`}
                      >
                        {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-emerald-400" />}
                      </span>
                      <span className="text-[10px] font-bold text-white">
                        {micMuted ? '已靜音' : '收音'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleCam}
                      aria-label={camOff ? '開啟鏡頭' : '關閉鏡頭'}
                      className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
                    >
                      <span
                        className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                          camOff
                            ? 'bg-rose-600/90 border-rose-400 text-white'
                            : 'bg-black/60 border-white/20 text-white'
                        }`}
                      >
                        {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                      </span>
                      <span className="text-[10px] font-bold text-white">
                        {camOff ? '已關鏡' : '鏡頭'}
                      </span>
                    </button>
                  </>
                )}

                {mobileVideoItems.length >= 2 && (
                  <button
                    type="button"
                    onClick={cycleMobileLayout}
                    aria-label="切換子母小窗、上下分割或全螢幕放大看對方"
                    className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
                  >
                    <span className="w-9 h-9 rounded-full bg-black/60 border border-[#E5A93B]/60 text-[#E5A93B] flex items-center justify-center">
                      {mobileVideoLayout === 'focus_remote' ? (
                        <Maximize2 className="w-4 h-4" />
                      ) : (
                        <LayoutGrid className="w-4 h-4" />
                      )}
                    </span>
                    <span className="text-[10px] font-bold text-white">
                      {mobileVideoLayout === 'pip'
                        ? '子母窗'
                        : mobileVideoLayout === 'split'
                        ? '分割'
                        : '看對方'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openPreferencesPanel(showLocalTile ? 'light' : 'layout')}
                  aria-label="開啟畫面排版、美肌補光與畫質設定"
                  className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
                >
                  <span
                    className={`w-9 h-9 rounded-full border flex items-center justify-center ${
                      beautyVideoFilter || beautyLight.screenRingLight
                        ? 'bg-[#E5A93B]/25 border-[#E5A93B] text-[#E5A93B]'
                        : 'bg-black/60 border-white/20 text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </span>
                  <span className="text-[10px] font-bold text-white">設定</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendLike}
                  aria-label="送出按讚愛心"
                  className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
                >
                  <span className="w-9 h-9 rounded-full bg-rose-600/85 border border-rose-300/60 text-white flex items-center justify-center">
                    <Heart className="w-4 h-4 fill-current" />
                  </span>
                  <span className="text-[10px] font-bold font-mono tabular-nums text-white">
                    {totalLikes > 0 ? totalLikes : '按讚'}
                  </span>
                </button>
              </div>
            )}

            {/* 6. Left Edge Three-Line (☰) Toggle + Expandable Chat & Product Text Panel */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMobileEdgeLeft((v) => !v);
              }}
              aria-label={mobileEdgeLeft ? '收合左側文字與商品' : '展開左側文字與商品'}
              title={mobileEdgeLeft ? '收合左側文字與商品' : '展開左側文字與商品'}
              className={`absolute left-1.5 top-1/2 -translate-y-1/2 z-30 w-9 h-10 rounded-full backdrop-blur-md border flex items-center justify-center cursor-pointer shadow-lg active:scale-95 transition-all ${
                mobileEdgeLeft
                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                  : 'bg-black/50 hover:bg-black/75 border-white/25 text-white'
              }`}
            >
              <Menu className="w-4 h-4" />
              {!mobileEdgeLeft && ((roomState?.chat.length || 0) > 0 || Boolean(roomState?.pinnedProduct)) && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#E5A93B] border border-black" />
              )}
            </button>

            {mobileEdgeLeft && (
              <div className="absolute left-12 right-12 bottom-[76px] z-25 flex flex-col gap-2 pointer-events-none">
                {/* Customizable Semi-Transparent Recent Messages Feed */}
                {recentOverlayMessages.length > 0 ? (
                  <div
                    onClick={() => setMobileSheet('chat')}
                    className="pointer-events-auto flex flex-col items-start gap-1.5 max-h-[168px] overflow-hidden cursor-pointer"
                  >
                    {recentOverlayMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`max-w-full rounded-xl px-2.5 py-1.5 ${chatFontClass} backdrop-blur-sm ${
                          m.isOrderPlusOne
                            ? 'bg-emerald-950/80 border border-emerald-400/60 text-emerald-100'
                            : `${chatBgClass} text-white`
                        }`}
                      >
                        <span className="font-bold text-[#E5A93B] mr-1.5">
                          {m.role === 'host' ? '主播 ' : ''}
                          {m.senderName}
                        </span>
                        <span className="break-words">{m.text}</span>
                      </div>
                    ))}
                    {(roomState?.chat.length || 0) > 4 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 text-[10px] text-white/85">
                        <ChevronUp className="w-3 h-3" />
                        <span>查看全部留言</span>
                      </span>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMobileSheet('chat')}
                    className="pointer-events-auto self-start px-3 py-1.5 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 text-xs text-white/85 cursor-pointer"
                  >
                    尚無文字留言 · 點此展開留言板
                  </button>
                )}

                {/* Collapsible Pinned Product Card */}
                {roomState?.pinnedProduct &&
                  (productCollapsed ? (
                    <div className="pointer-events-auto inline-flex items-center gap-2 self-start pl-2.5 pr-1.5 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-[#E5A93B]/70 shadow-xl">
                      <button
                        type="button"
                        onClick={() => setProductCollapsed(false)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-[#E5A93B]" />
                        <span className="max-w-[110px] truncate">{roomState.pinnedProduct.title}</span>
                        <span className="font-mono tabular-nums text-[#E5A93B]">
                          NT${roomState.pinnedProduct.price}
                        </span>
                        <ChevronUp className="w-3.5 h-3.5 text-white/75" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendChat('', true)}
                        className="h-7 px-2.5 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                      >
                        +1
                      </button>
                    </div>
                  ) : (
                    <div className="pointer-events-auto p-2 rounded-2xl bg-black/75 backdrop-blur-md border border-[#E5A93B]/65 flex items-center gap-2 shadow-xl">
                      {roomState.pinnedProduct.imageUrl && (
                        <img
                          src={roomState.pinnedProduct.imageUrl}
                          alt={roomState.pinnedProduct.title}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-cover border border-white/15 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">
                          {roomState.pinnedProduct.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
                          <span className="font-extrabold text-[#E5A93B]">
                            NT$ {roomState.pinnedProduct.price}
                          </span>
                          <span className="text-emerald-400 font-sans">
                            已喊 {roomState.pinnedProduct.orderCount} 份
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setProductCollapsed(true)}
                        aria-label="收合商品卡"
                        title="收合商品卡"
                        className="w-8 h-8 rounded-lg bg-white/10 text-white/80 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendChat('', true)}
                        className="h-9 px-3 rounded-xl bg-emerald-500 active:scale-95 text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        我要 +1
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {/* 7. Bottom Edge Three-Line (☰) Toggle + Expandable Bottom Dock */}
            {!mobileEdgeBottom ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMobileEdgeBottom(true);
                }}
                aria-label="展開下方操作列"
                title="展開下方操作列"
                className="absolute bottom-[max(12px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 h-9 px-4 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-md border border-white/25 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-95 transition-transform"
              >
                <Menu className="w-4 h-4" />
                {pendingCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </button>
            ) : (
              <div className="absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/92 via-black/70 to-transparent px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))] space-y-2">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setMobileEdgeBottom(false)}
                    aria-label="收合下方操作列"
                    title="收合下方操作列"
                    className="h-7 px-3.5 rounded-full bg-[#E5A93B] text-[#0B0C0E] inline-flex items-center justify-center cursor-pointer shadow"
                  >
                    <Menu className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {/* Inline Chat Input */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendChat();
                    }}
                    className="flex-1 min-w-0 flex items-center h-11 rounded-full bg-black/60 backdrop-blur-md border border-white/20 pl-3.5 pr-1.5"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onFocus={resetAutoHideTimer}
                      onChange={(e) => {
                        setChatInput(e.target.value);
                        resetAutoHideTimer();
                      }}
                      placeholder="說點什麼..."
                      className="flex-1 min-w-0 bg-transparent text-base text-white placeholder:text-white/65 focus:outline-none"
                    />
                    {chatInput.trim() ? (
                      <button
                        type="submit"
                        aria-label="送出留言"
                        className="w-8 h-8 rounded-full bg-[#E5A93B] text-[#0B0C0E] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMobileSheet('chat')}
                        aria-label="展開留言與常用語"
                        className="w-8 h-8 rounded-full text-white/75 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                    )}
                  </form>

                  {/* Quick +1 Button for Shopping Rooms */}
                  {(roomState?.pinnedProduct || activeScenarioMeta.id === 'live_commerce') && (
                    <button
                      type="button"
                      onClick={() => handleSendChat('+1 我要！', true)}
                      className="h-11 px-3 rounded-full bg-[#E5A93B] active:scale-95 text-[#0B0C0E] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
                    >
                      +1
                    </button>
                  )}

                  {/* Contextual Primary Thumb CTA */}
                  {myRole === 'viewer' && !isCohostDisabled && (
                    <>
                      <button
                        type="button"
                        disabled={cohostPending}
                        onClick={() => handleRequestCohost('video')}
                        className="h-11 px-3.5 rounded-full bg-emerald-600 active:scale-95 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
                      >
                        <Video className="w-4 h-4" />
                        <span>{cohostPending ? '等待中' : '視訊連麥'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={cohostPending}
                        onClick={() => handleRequestCohost('audio')}
                        aria-label="語音連麥"
                        className="w-11 h-11 rounded-full bg-sky-600 active:scale-95 disabled:opacity-60 text-white flex items-center justify-center shrink-0 cursor-pointer shadow-lg"
                      >
                        <PhoneCall className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  {myRole === 'viewer' && isTheaterRoom && (
                    <button
                      type="button"
                      disabled={hasCheckedIn}
                      onClick={handleTheaterCheckIn}
                      className={`h-11 px-3.5 rounded-full active:scale-95 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-lg ${
                        hasCheckedIn
                          ? 'bg-emerald-600/30 border border-emerald-400/60 text-emerald-200'
                          : 'bg-emerald-500 text-slate-950'
                      }`}
                    >
                      {hasCheckedIn ? <Check className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                      <span>{hasCheckedIn ? '已簽到' : '簽到'}</span>
                    </button>
                  )}

                  {myRole === 'cohost' && (
                    <button
                      type="button"
                      onClick={handleLeaveCohost}
                      className="h-11 px-3.5 rounded-full bg-rose-600 active:scale-95 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
                    >
                      <PhoneOff className="w-4 h-4" />
                      <span>下麥</span>
                    </button>
                  )}

                  {myRole === 'host' && (
                    <button
                      type="button"
                      onClick={() =>
                        pendingCount > 0 ? setMobileSheet('people') : openHostProductEditor()
                      }
                      className={`h-11 px-3.5 rounded-full active:scale-95 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-lg ${
                        pendingCount > 0
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#E5A93B] text-[#0B0C0E]'
                      }`}
                    >
                      {pendingCount > 0 ? (
                        <>
                          <PhoneCall className="w-4 h-4" />
                          <span>審核 ({pendingCount})</span>
                        </>
                      ) : (
                        <>
                          <Pin className="w-4 h-4" />
                          <span>上商品卡</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* Mobile Full-Overlay Multi-Angle / Co-Host Live Showcase Card Wall */}
        {stageDisplayMode === 'catalog' && roomState && (
          <div className="absolute inset-0 z-40 bg-[#0B0C0E] flex flex-col overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#262B36] bg-[#15181F] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <LayoutGrid className="w-4 h-4 text-[#E5A93B] shrink-0" />
                <span className="text-xs font-extrabold text-white truncate">
                  多機位／連麥帶貨櫥窗牆
                </span>
              </div>
              <button
                type="button"
                onClick={() => setStageDisplayMode('stage')}
                className="h-8 px-3 rounded-lg bg-[#E5A93B] text-[#0B0C0E] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
              >
                返回全螢幕舞台
              </button>
            </div>
            <div className="flex-1 min-h-0 p-3 overflow-hidden">
              <LiveCommerceCardWall
                participants={roomState.participants}
                myPeerId={myPeerId}
                myRole={myRole}
                localStream={localStream}
                localMirrored={localMirrored}
                beautyVideoFilter={beautyVideoFilter}
                remoteStreams={remoteStreams}
                speakerMuted={speakerMuted}
                pinnedProduct={roomState.pinnedProduct}
                defaultBuyerName={displayName}
                mallBoothId={mallBoothId || undefined}
                mallOwnerCode={mallOwnerCode || undefined}
                onFocusCameraInStage={handleFocusCameraFromWall}
                onUpdateStageCard={handleUpdateStageCard}
                onSubmitCardOrder={handleSubmitStageCardOrder}
                onRevokeCohost={
                  myRole === 'host'
                    ? (targetPeerId) => sendWs({ type: 'cohost:revoke', targetPeerId })
                    : undefined
                }
              />
            </div>
          </div>
        )}
      </div>
      )}

      {/* ==================== B. DESKTOP STUDIO LAYOUT (>= 1024px container) ==================== */}
      {isDesktopStage && (
      <div className="lbx-live-desktop-stage flex-1 min-h-0 flex-col overflow-hidden relative">
        {/* Desktop Top Live Status Bar (Toggled by Top ☰) */}
        {desktopEdgeTop && (
        <header className="px-4 py-2.5 bg-[#15181F] border-b border-[#262B36] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 text-white text-xs font-extrabold shrink-0">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              <span>LIVE</span>
              <span className="font-mono tabular-nums">{formatElapsed(elapsedSec)}</span>
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                {roomState?.title || '即時直播視訊間'}
              </div>
              <div className="text-[11px] text-[#9CA3AF] flex items-center gap-2 font-mono tabular-nums">
                <span className="text-[#E5A93B] font-sans font-semibold">
                  {activeScenarioMeta.shortLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>房號：{roomState?.roomId}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Users className="w-3 h-3" />
                  {participantCount} 人在線
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold">
                  <Cloud className="w-3 h-3" />
                  {activeEngineShortLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-1.5 font-sans ${signalQuality.colorClass}`}>
                  <SignalStrengthBars
                    bars={signalQuality.bars}
                    colorClass={signalQuality.colorClass}
                    label={signalQuality.label}
                  />
                  <span>
                    {signalQuality.label}
                    {liveStats?.rttMs !== null && liveStats?.rttMs !== undefined
                      ? ` (${liveStats.rttMs}ms)`
                      : ''}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* 1-Click Switcher: Multi-Angle Showcase Card Wall vs Classic Stage (Hidden in Theater mode) */}
            {!isTheaterRoom && (
              <div className="inline-flex items-center rounded-lg border border-[#262B36] bg-[#0B0C0E] p-0.5">
                <button
                  type="button"
                  onClick={() => setStageDisplayMode('stage')}
                  className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    stageDisplayMode === 'stage'
                      ? 'bg-[#E5A93B] text-[#0B0C0E]'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>直播主舞台</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStageDisplayMode('catalog')}
                  className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    stageDisplayMode === 'catalog'
                      ? 'bg-[#E5A93B] text-[#0B0C0E]'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>多機位／連麥櫥窗牆</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSendLike}
              className="h-9 px-3 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/50 text-rose-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Heart className="w-3.5 h-3.5 fill-current text-rose-400" />
              <span className="font-mono tabular-nums">{totalLikes > 0 ? totalLikes : '按讚'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTutorialLesson('quality_1080p');
                setTutorialTab('interactive');
                setTutorialOpen(true);
              }}
              className="h-9 px-3 rounded-lg bg-[#0B0C0E] hover:border-[#E5A93B] border border-[#262B36] text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#E5A93B]" />
              <span>教學</span>
            </button>
            {!isTheaterRoom && (
              <button
                type="button"
                onClick={() => openPreferencesPanel('light')}
                className="h-9 px-3 rounded-lg bg-[#0B0C0E] hover:border-[#E5A93B] border border-[#262B36] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sun className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>美肌・設定</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="h-9 px-3 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-4 h-4" />
              <span>分享 QR Code</span>
            </button>
            <button
              type="button"
              onClick={handleEndOrLeave}
              className="h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <PhoneOff className="w-4 h-4" />
              <span>{myRole === 'host' ? '結束直播' : '離開房間'}</span>
            </button>
          </div>
        </header>
        )}

        {/* Desktop Main Split Workspace: Video Stage + Interactive Chat/People Panel */}
        <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
          {/* Left: Video Stage & Call Controls */}
          <div className="flex-1 min-h-0 flex flex-col bg-[#08090C] overflow-hidden relative">
            {wsStatus !== 'connected' && (
              <div className="px-3 py-2 bg-rose-950/90 border-b border-rose-500/60 text-xs text-rose-100 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 font-bold">
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-rose-300 ${
                      wsStatus === 'reconnecting' ? 'animate-spin' : ''
                    }`}
                  />
                  <span>
                    {wsStatus === 'reconnecting'
                      ? `網路不穩，正在自動重新連線（第 ${reconnectAttempt} 次）...`
                      : '直播連線已中斷，請點擊右側按鈕立即重連'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleManualReconnect}
                  className="px-3 py-1 rounded-lg bg-[#E5A93B] text-[#0B0C0E] text-xs font-extrabold cursor-pointer"
                >
                  立即重連
                </button>
              </div>
            )}

            {supervisorMode && (
              <div className="px-3 py-1.5 bg-sky-950/85 border-b border-sky-400/50 text-xs font-bold text-sky-200 flex items-center justify-between gap-2 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>總部靜默督導巡房中（您的身分不會出現在主播或觀眾的名單與提示音中）</span>
                </span>
              </div>
            )}

            {hqWarningBanner && (
              <div className="px-3 py-2.5 bg-amber-950/95 border-b-2 border-amber-400 text-xs text-amber-100 flex items-start justify-between gap-3 shrink-0">
                <div className="space-y-0.5 min-w-0">
                  <div className="font-extrabold text-amber-300 inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      總部督導黃牌警告（累計第 {hqWarningBanner.warningCount} 次 ·{' '}
                      {hqWarningBanner.issuerName}）
                    </span>
                  </div>
                  <div className="text-white leading-relaxed">{hqWarningBanner.message}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setHqWarningBanner(null)}
                  className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {statusNotice && (
              <div className="px-3 py-1.5 bg-amber-950/75 border-b border-[#E5A93B]/40 text-xs text-amber-200 flex items-center justify-between gap-2 shrink-0">
                <span>{statusNotice}</span>
                <button
                  type="button"
                  onClick={() => setStatusNotice(null)}
                  className="text-amber-300 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Desktop Video Grid OR YouTube 4K Event Theater OR Multi-Angle Showcase Card Wall */}
            <div className={`flex-1 min-h-0 relative ${isTheaterRoom ? 'overflow-hidden' : 'p-3 overflow-y-auto'}`}>
              {/* Desktop 4-Edge Three-Line (☰) Toggle Buttons (Top / Bottom / Left / Right) */}
              <button
                type="button"
                onClick={() => setDesktopEdgeTop((v) => !v)}
                aria-label={desktopEdgeTop ? '收合上方選單' : '展開上方選單'}
                title={desktopEdgeTop ? '收合上方選單' : '展開上方選單'}
                className={`absolute top-2.5 left-1/2 -translate-x-1/2 z-30 h-8 px-3.5 rounded-full backdrop-blur-md border inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-95 transition-all ${
                  desktopEdgeTop
                    ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                    : 'bg-black/65 border-white/25 text-white hover:border-[#E5A93B]'
                }`}
              >
                {!desktopEdgeTop && <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />}
                <Menu className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setStageTextExpanded((v) => !v)}
                aria-label={stageTextExpanded ? '收合左側文字資訊' : '展開左側文字資訊'}
                title={stageTextExpanded ? '收合左側文字資訊' : '展開左側文字資訊'}
                className={`absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-9 h-10 rounded-full backdrop-blur-md border flex items-center justify-center cursor-pointer shadow-lg active:scale-95 transition-all ${
                  stageTextExpanded
                    ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                    : 'bg-black/65 border-white/25 text-white hover:border-[#E5A93B]'
                }`}
              >
                <Menu className="w-4 h-4" />
              </button>

              {stageTextExpanded && !isTheaterRoom && (
                <div className="absolute left-14 top-1/2 -translate-y-1/2 z-30 w-60 rounded-2xl bg-[#15181F]/92 backdrop-blur-md border border-[#262B36] p-3 shadow-2xl space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">{roomState?.title || '即時直播視訊間'}</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono shrink-0">
                      {participantCount} 人
                    </span>
                  </div>
                  <div className="text-[11px] text-[#9CA3AF] space-y-0.5 font-mono">
                    <div className="text-[#E5A93B] font-sans font-semibold">{activeScenarioMeta.shortLabel}</div>
                    <div>房號：{roomState?.roomId}</div>
                    {liveStats && liveStats.width > 0 && (
                      <div className="text-emerald-300">
                        畫質：{liveStats.width}×{liveStats.height}
                        {liveStats.rttMs !== null ? ` · ${liveStats.rttMs}ms` : ''}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1.5 border-t border-[#262B36]">
                    <button
                      type="button"
                      onClick={() => {
                        void handleToggleCompactSixInch(true);
                        setCompactOrientation('portrait');
                      }}
                      className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer ${
                        compactSixInchMode && compactOrientation === 'portrait'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#0B0C0E] text-slate-200 hover:text-white border border-[#262B36]'
                      }`}
                    >
                      直式 6 吋
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleToggleCompactSixInch(true);
                        setCompactOrientation('landscape');
                      }}
                      className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer ${
                        compactSixInchMode && compactOrientation === 'landscape'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#0B0C0E] text-slate-200 hover:text-white border border-[#262B36]'
                      }`}
                    >
                      橫式 6 吋
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleCompactSixInch(false)}
                      className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer ${
                        !compactSixInchMode
                          ? 'bg-[#E5A93B] text-[#0B0C0E]'
                          : 'bg-[#0B0C0E] text-slate-200 hover:text-white border border-[#262B36]'
                      }`}
                    >
                      全寬
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStageDisplayMode((m) => (m === 'catalog' ? 'stage' : 'catalog'))
                      }
                      className="h-6 px-2 rounded text-[10px] font-bold cursor-pointer bg-[#0B0C0E] text-[#E5A93B] border border-[#E5A93B]/45 hover:bg-[#E5A93B] hover:text-[#0B0C0E]"
                    >
                      {stageDisplayMode === 'catalog' ? '回主舞台' : '櫥窗牆'}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setStageSidebarOpen((v) => {
                    const next = !v;
                    setCinemaShowSidebar(next);
                    setTheaterSidebarHidden(!next);
                    return next;
                  });
                }}
                aria-label={stageSidebarOpen ? '收合右側留言與成員欄' : '展開右側留言與成員欄'}
                title={stageSidebarOpen ? '收合右側留言與成員欄' : '展開右側留言與成員欄'}
                className={`absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-9 h-10 rounded-full backdrop-blur-md border flex items-center justify-center cursor-pointer shadow-lg active:scale-95 transition-all ${
                  stageSidebarOpen
                    ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                    : 'bg-black/65 border-white/25 text-white hover:border-[#E5A93B]'
                }`}
              >
                <Menu className="w-4 h-4" />
                {!stageSidebarOpen && ((roomState?.chat.length || 0) > 0 || pendingCount > 0) && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#E5A93B] border border-black animate-pulse" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setDesktopEdgeBottom((v) => !v)}
                aria-label={desktopEdgeBottom ? '收合下方工具列' : '展開下方工具列'}
                title={desktopEdgeBottom ? '收合下方工具列' : '展開下方工具列'}
                className={`absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 h-9 px-4 rounded-full backdrop-blur-md border inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-95 transition-all ${
                  desktopEdgeBottom
                    ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                    : 'bg-black/65 border-white/25 text-white hover:border-[#E5A93B]'
                }`}
              >
                <Menu className="w-4 h-4" />
                {!desktopEdgeBottom && pendingCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </button>

              {isTheaterRoom ? (
                <YoutubeTheaterStage
                  youtubeVideoId={roomState?.youtubeVideoId || null}
                  eventTypeLabel={roomState?.eventTypeLabel}
                  roomTitle={roomState?.title || '4K 劇院轉播廳'}
                  isHost={myRole === 'host'}
                  checkedInCount={checkedInUsers.length}
                  hasCheckedIn={hasCheckedIn}
                  sidebarCollapsed={!stageSidebarOpen}
                  onToggleSidebar={() => {
                    setStageSidebarOpen((v) => {
                      const next = !v;
                      setTheaterSidebarHidden(!next);
                      return next;
                    });
                  }}
                  onCheckIn={handleTheaterCheckIn}
                  onUpdateYoutubeUrl={handleUpdateTheaterYoutubeUrl}
                />
              ) : stageDisplayMode === 'catalog' && roomState ? (
                <LiveCommerceCardWall
                  participants={roomState.participants}
                  myPeerId={myPeerId}
                  myRole={myRole}
                  localStream={localStream}
                  localMirrored={localMirrored}
                  beautyVideoFilter={beautyVideoFilter}
                  remoteStreams={remoteStreams}
                  speakerMuted={speakerMuted}
                  pinnedProduct={roomState.pinnedProduct}
                  defaultBuyerName={displayName}
                  mallBoothId={mallBoothId || undefined}
                  mallOwnerCode={mallOwnerCode || undefined}
                  onFocusCameraInStage={handleFocusCameraFromWall}
                  onUpdateStageCard={handleUpdateStageCard}
                  onSubmitCardOrder={handleSubmitStageCardOrder}
                  onRevokeCohost={
                    myRole === 'host'
                      ? (targetPeerId) => sendWs({ type: 'cohost:revoke', targetPeerId })
                      : undefined
                  }
                />
              ) : (
                <div className="h-full flex flex-col gap-2.5">
                  {focusedStagePeerId && (stageTextExpanded || !compactSixInchMode) && (
                    <div className="px-3 py-1.5 rounded-lg bg-[#15181F] border border-[#E5A93B]/45 text-xs flex items-center justify-between gap-2 shrink-0">
                      <span className="text-[#E5E7EB]">
                        目前聚焦機位：
                        <strong className="text-[#E5A93B] ml-1">
                          {roomState?.participants.find((u) => u.peerId === focusedStagePeerId)
                            ?.cameraLabel ||
                            roomState?.participants.find((u) => u.peerId === focusedStagePeerId)
                              ?.displayName ||
                            '指定機位'}
                        </strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFocusedStagePeerId(null)}
                          className="h-7 px-2.5 rounded-md bg-[#0B0C0E] hover:bg-white/10 border border-[#262B36] text-xs text-white cursor-pointer"
                        >
                          顯示全部畫面
                        </button>
                        <button
                          type="button"
                          onClick={() => setStageDisplayMode('catalog')}
                          className="h-7 px-2.5 rounded-md bg-[#E5A93B] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LayoutGrid className="w-3.5 h-3.5" />
                          <span>返回櫥窗牆</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {cinemaStageMode && (
                    <div className="px-3 py-1.5 rounded-lg bg-[#0D1018]/95 border border-[#E5A93B]/55 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E5A93B] text-[#0B0C0E] text-[11px] font-extrabold">
                          <Clapperboard className="w-3 h-3" />
                          CINEMA 大銀幕
                        </span>
                        {stageTextExpanded && (
                          <span className="text-[11px] text-slate-300 font-mono">
                            GPU 光學銳化 · {liveStats && liveStats.width > 0 ? `${liveStats.width}×${liveStats.height}` : '最高母帶解析度'}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'master_4k', label: '4K 銳利母帶' },
                            { id: 'hollywood_film', label: '好萊塢膠片' },
                            { id: 'imax_scope', label: '2.39:1 寬銀幕' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => void handleQuickCinemaGrade(opt.id)}
                            className={`h-7 px-2.5 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                              videoTunerState.cinemaGrade === opt.id
                                ? 'bg-[#E5A93B] text-[#0B0C0E]'
                                : 'bg-[#15181F] border border-[#262B36] text-slate-200 hover:border-[#E5A93B]/60'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            setStageSidebarOpen((v) => {
                              const next = !v;
                              setCinemaShowSidebar(next);
                              return next;
                            });
                          }}
                          className="h-7 px-2.5 rounded-md bg-[#15181F] border border-[#262B36] text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
                        >
                          {stageSidebarOpen ? '收合留言欄' : '開啟留言欄'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleCinemaStage(false)}
                          className="h-7 px-2.5 rounded-md bg-rose-600/80 hover:bg-rose-500 text-[11px] font-bold text-white cursor-pointer"
                        >
                          退出劇院
                        </button>
                      </div>
                    </div>
                  )}

                  {desktopEdgeTop && compactSixInchMode && !cinemaStageMode && (
                    <div className="px-3 py-1.5 rounded-lg bg-[#0D1018]/95 border border-emerald-500/45 text-xs flex flex-wrap items-center justify-between gap-2 shrink-0 mt-8">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[11px] font-extrabold">
                          <Smartphone className="w-3 h-3" />
                          6 吋手機清晰窗
                        </span>
                        {stageTextExpanded && (
                          <span className="text-[11px] text-slate-300">
                            像素高密濃縮如手機畫面清晰 · 720p/1080p 不過度放大更銳利
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCompactOrientation('portrait')}
                          className={`h-7 px-2.5 rounded-md text-[11px] font-bold cursor-pointer ${
                            compactOrientation === 'portrait'
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-[#15181F] border border-[#262B36] text-slate-200 hover:text-white'
                          }`}
                        >
                          直式 6 吋
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompactOrientation('landscape')}
                          className={`h-7 px-2.5 rounded-md text-[11px] font-bold cursor-pointer ${
                            compactOrientation === 'landscape'
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-[#15181F] border border-[#262B36] text-slate-200 hover:text-white'
                          }`}
                        >
                          橫式 6 吋
                        </button>
                        <button
                          type="button"
                          onClick={() => setStageTextExpanded((v) => !v)}
                          className={`h-7 px-2.5 rounded-md border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                            stageTextExpanded
                              ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                              : 'bg-[#15181F] border-[#262B36] text-slate-200 hover:border-[#E5A93B]/60'
                          }`}
                        >
                          {stageTextExpanded ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          <span>{stageTextExpanded ? '收合畫面文字' : '展開畫面文字'}</span>
                          {stageTextExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setStageSidebarOpen((v) => !v)}
                          className={`h-7 px-2.5 rounded-md border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                            stageSidebarOpen
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : 'bg-[#15181F] border-[#262B36] text-slate-200 hover:border-emerald-400'
                          }`}
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>
                            {stageSidebarOpen
                              ? '收合文字欄'
                              : `展開留言文字欄${roomState?.chat.length ? ` (${roomState.chat.length})` : ''}`}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleCompactSixInch(false)}
                          className="h-7 px-2.5 rounded-md bg-[#15181F] border border-[#262B36] text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
                        >
                          全寬大畫面
                        </button>
                        {focusedStagePeerId && (
                          <button
                            type="button"
                            onClick={() => setStageDisplayMode('catalog')}
                            className="h-7 px-2.5 rounded-md bg-[#E5A93B] text-[#0B0C0E] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <LayoutGrid className="w-3 h-3" />
                            <span>回櫥窗牆</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div
                    className={`relative flex-1 min-h-0 ${
                      compactSixInchMode && !cinemaStageMode
                        ? 'flex items-center justify-center bg-[#07080B] rounded-xl border border-[#262B36]/80 p-3'
                        : `grid gap-2.5 ${
                            focusedStagePeerId || totalVideoTiles <= 1 ? 'grid-cols-1' : 'grid-cols-2'
                          }`
                    }`}
                  >
                    <CinemaStageVisualOverlay
                      active={cinemaStageMode}
                      grade={videoTunerState.cinemaGrade}
                    />
                    <div
                      className={
                        compactSixInchMode && !cinemaStageMode
                          ? compactOrientation === 'portrait'
                            ? 'w-[340px] sm:w-[360px] max-w-full h-full max-h-[640px] aspect-[9/16] rounded-[26px] border-2 border-[#E5A93B]/65 shadow-[0_20px_60px_rgba(0,0,0,0.75)] overflow-hidden grid grid-cols-1 bg-black'
                            : 'w-[580px] max-w-full aspect-video max-h-full rounded-2xl border-2 border-[#E5A93B]/65 shadow-[0_20px_60px_rgba(0,0,0,0.75)] overflow-hidden grid grid-cols-1 bg-black'
                          : 'contents'
                      }
                    >
                    {showLocalTile &&
                      (!focusedStagePeerId || focusedStagePeerId === myPeerId) && (
                        <LocalVideoSurface
                          stream={localStream}
                          mirrored={localMirrored}
                          camOff={camOff}
                          micMuted={micMuted}
                          roleLabel={localRoleLabel}
                          displayName={displayName}
                          isVirtualFallback={isUsingVirtualFallback}
                          videoFilter={beautyVideoFilter}
                          hideOverlayText={!stageTextExpanded}
                        />
                      )}

                    {remoteTileList
                      .filter((tile) => !focusedStagePeerId || tile.peerId === focusedStagePeerId)
                      .map((tile) => (
                        <RemoteVideoTile
                          key={tile.peerId}
                          stream={tile.stream}
                          label={tile.displayName}
                          badge={tile.isHostTile ? '主播現場' : '視訊連麥'}
                          isMutedAudio={speakerMuted}
                          isPrimary={tile.isHostTile}
                          remoteCamOff={tile.camOff}
                          remoteMicMuted={tile.micMuted}
                          canRevoke={myRole === 'host' && !tile.isHostTile}
                          onRevoke={() => sendWs({ type: 'cohost:revoke', targetPeerId: tile.peerId })}
                          videoFilter={remoteCinemaVideoFilter}
                          speakerVolume={voiceDspConfig.speakerVolume}
                          hideOverlayText={!stageTextExpanded}
                        />
                      ))}

                    {!showLocalTile && remoteTileList.length === 0 && (
                      <div className="rounded-xl bg-[#15181F] border border-[#262B36] flex flex-col items-center justify-center p-6 text-center gap-3 min-h-[260px]">
                        <Radio className="w-10 h-10 text-[#E5A93B] animate-pulse" />
                        <div className="text-base font-bold text-white">正在建立即時視訊連線...</div>
                        <p className="text-xs text-[#9CA3AF] max-w-sm">
                          已連線至主播「{roomState?.hostName}」的直播對話間，畫面載入後即可即時觀看或點下方按鈕進行雙向視訊通話。
                        </p>
                      </div>
                    )}
                    </div>
                  </div>
                </div>
              )}

              {floatingHearts.length > 0 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
                >
                  {floatingHearts.map((h) => (
                    <div
                      key={`desk-${h.id}`}
                      className="lbx-floating-heart absolute bottom-8"
                      style={
                        {
                          right: `${h.rightOffset + 12}px`,
                          color: h.color,
                          '--lbx-drift': `${h.drift}px`,
                        } as React.CSSProperties
                      }
                    >
                      <Heart
                        style={{ width: `${h.size}px`, height: `${h.size}px` }}
                        className="fill-current drop-shadow"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Desktop Host Incoming Co-host Request Toast Banner */}
            {myRole === 'host' && pendingCount > 0 && (
              <div className="mx-3 mb-2 p-2.5 rounded-xl bg-emerald-950/85 border border-emerald-500 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-100">
                  <PhoneCall className="w-4 h-4 text-emerald-400 animate-bounce shrink-0" />
                  <span>
                    「{roomState?.cohostRequests[0].displayName}」請求
                    {roomState?.cohostRequests[0].mediaKind === 'audio' ? '語音' : '視訊'}連麥對話
                    {pendingCount > 1 ? `（另有 ${pendingCount - 1} 人排隊）` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      sendWs({
                        type: 'cohost:approve',
                        targetPeerId: roomState?.cohostRequests[0].peerId,
                      })
                    }
                    className="h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    同意上麥視訊
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sendWs({
                        type: 'cohost:reject',
                        targetPeerId: roomState?.cohostRequests[0].peerId,
                      })
                    }
                    className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    稍後
                  </button>
                </div>
              </div>
            )}

            {/* Desktop Bottom Tactile Call & Broadcast Control Bar (Toggled by Bottom ☰) */}
            {desktopEdgeBottom && (
            <div className="px-3 py-2.5 bg-[#15181F] border-t border-[#262B36] flex flex-wrap items-center justify-center gap-2 shrink-0">
              {isTheaterRoom ? (
                <>
                  <button
                    type="button"
                    disabled={hasCheckedIn}
                    onClick={handleTheaterCheckIn}
                    className={`h-11 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      hasCheckedIn
                        ? 'bg-emerald-600/20 border border-emerald-500/60 text-emerald-300 cursor-default'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow'
                    }`}
                  >
                    {hasCheckedIn ? <Check className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>
                      {hasCheckedIn
                        ? `已完成線上簽到（全場 ${checkedInUsers.length} 人）`
                        : `一鍵線上簽到（已簽到 ${checkedInUsers.length} 人）`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setQrModalOpen(true)}
                    className="h-11 px-4 rounded-xl bg-[#0B0C0E] hover:border-[#E5A93B] border border-[#262B36] text-[#E5A93B] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>發送活動轉播 QR Code</span>
                  </button>

                  {myRole === 'host' && (
                    <button
                      type="button"
                      onClick={openHostProductEditor}
                      className="h-11 px-4 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Pin className="w-4 h-4" />
                      <span>釘選議程／活動商品卡</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setStageSidebarOpen((v) => {
                        const next = !v;
                        setTheaterSidebarHidden(!next);
                        return next;
                      });
                    }}
                    className="h-11 px-4 rounded-xl bg-[#0B0C0E] hover:border-[#E5A93B] border border-[#262B36] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Maximize2 className="w-4 h-4 text-[#E5A93B]" />
                    <span>{stageSidebarOpen ? '全銀幕純淨觀看' : '展開右側留言與簽到欄'}</span>
                  </button>
                </>
              ) : (
                <>
              {showLocalTile && (
                <>
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`h-11 px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      micMuted
                        ? 'bg-rose-600 border-rose-500 text-white'
                        : 'bg-[#0B0C0E] border-[#262B36] text-white hover:border-[#E5A93B]'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-emerald-400" />}
                    <span>{micMuted ? '麥克風已關' : '麥克風開啟'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleCam}
                    className={`h-11 px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      camOff
                        ? 'bg-rose-600 border-rose-500 text-white'
                        : 'bg-[#0B0C0E] border-[#262B36] text-white hover:border-[#E5A93B]'
                    }`}
                  >
                    {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4 text-[#E5A93B]" />}
                    <span>{camOff ? '鏡頭已關' : '鏡頭開啟'}</span>
                  </button>
                </>
              )}

              <SessionRecordButton
                isRecording={liveRecorder.isRecording}
                isPaused={liveRecorder.isPaused}
                elapsedSec={liveRecorder.elapsedSec}
                saving={liveRecorder.saving}
                variant="toolbar"
                onStart={handleStartLiveRecording}
                onPauseOrResume={liveRecorder.pauseOrResumeRecording}
                onStop={() => void liveRecorder.stopAndSaveRecording()}
              />

              <button
                type="button"
                onClick={() => {
                  setReplayInitialId(null);
                  setReplayModalOpen(true);
                }}
                className="h-9 px-3 rounded-lg bg-[#0B0C0E] hover:border-emerald-400 border border-[#262B36] text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Film className="w-4 h-4 text-emerald-400" />
                <span>錄影回放{recordingCount > 0 ? ` (${recordingCount})` : ''}</span>
              </button>

              {showLocalTile && (
                <>

                  <button
                    type="button"
                    disabled={switchingCamera}
                    onClick={() => void handleSwitchCamera()}
                    className="h-11 px-3.5 rounded-xl border bg-[#0B0C0E] border-[#262B36] text-white hover:border-[#E5A93B] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <SwitchCamera className="w-4 h-4 text-[#E5A93B]" />
                    <span>{cameraFacing === 'user' ? '切後鏡頭' : '切前鏡頭'}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setSpeakerMuted((v) => !v)}
                className={`h-11 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  speakerMuted
                    ? 'bg-amber-600 border-amber-500 text-white'
                    : 'bg-[#0B0C0E] border-[#262B36] text-white hover:border-[#E5A93B]'
                }`}
              >
                {speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#E5A93B]" />}
                <span>{speakerMuted ? '喇叭已靜音' : '聽取聲音'}</span>
              </button>

              {/* Desktop Inline 1080p / Ultra-Low-Latency Quality Engine Switcher */}
              <div
                className="h-11 px-1.5 rounded-xl bg-[#0B0C0E] border border-[#262B36] inline-flex items-center gap-1"
                role="group"
                aria-label="直播畫質與延遲模式"
              >
                <Gauge className="w-3.5 h-3.5 text-[#E5A93B] ml-1.5 mr-0.5 shrink-0" />
                {QUALITY_PRESET_ORDER.map((presetId) => {
                  const cfg = QUALITY_PRESET_CONFIG[presetId];
                  const active = qualityPreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      disabled={switchingQuality}
                      onClick={() => void handleChangeQualityPreset(presetId)}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#E5A93B] text-[#0B0C0E]'
                          : 'text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {cfg.shortLabel}
                    </button>
                  );
                })}
                {liveStats && (liveStats.width > 0 || liveStats.rttMs !== null) && (
                  <span className="px-2 text-[11px] font-mono tabular-nums text-[#9CA3AF] border-l border-[#262B36] whitespace-nowrap">
                    {liveStats.width > 0 ? `${liveStats.width}×${liveStats.height}` : ''}
                    {liveStats.width > 0 && liveStats.rttMs !== null ? ' · ' : ''}
                    {liveStats.rttMs !== null ? `${liveStats.rttMs}ms` : ''}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setVideoTunerOpen(true)}
                className="h-11 px-3.5 rounded-xl border bg-[#0B0C0E] border-[#E5A93B]/65 text-[#E5A93B] hover:bg-[#E5A93B] hover:text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>影像調校</span>
              </button>

              <button
                type="button"
                onClick={() => void handleToggleCompactSixInch(!compactSixInchMode)}
                className={`h-11 px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  compactSixInchMode
                    ? 'bg-emerald-500 border-emerald-400 text-slate-950 shadow-lg'
                    : 'bg-[#0B0C0E] border-emerald-500/55 text-emerald-300 hover:border-emerald-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>{compactSixInchMode ? '6 吋清晰窗：開' : '6 吋清晰窗'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleToggleCinemaStage(!cinemaStageMode)}
                className={`h-11 px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  cinemaStageMode
                    ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E] shadow-lg'
                    : 'bg-[#0B0C0E] border-[#E5A93B]/55 text-amber-200 hover:border-[#E5A93B] hover:text-white'
                }`}
              >
                <Clapperboard className="w-4 h-4" />
                <span>{cinemaStageMode ? '電影大銀幕：開' : '電影大銀幕'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAudioPanelOpen(true)}
                className={`h-11 px-3.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  voiceDspConfig.mode === 'anti_echo'
                    ? 'bg-sky-500 border-sky-400 text-slate-950 shadow-lg'
                    : 'bg-[#0B0C0E] border-sky-500/55 text-sky-300 hover:border-sky-400 hover:text-white'
                }`}
              >
                <AudioLines className="w-4 h-4" />
                <span>
                  {voiceDspConfig.mode === 'anti_echo' ? '抗回叩：強' : '降噪防回音'}
                </span>
              </button>

              {myRole === 'viewer' && !isCohostDisabled && (
                <>
                  <button
                    type="button"
                    disabled={cohostPending}
                    onClick={() => handleRequestCohost('video')}
                    className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow whitespace-nowrap"
                  >
                    <Video className="w-4 h-4" />
                    <span>{cohostPending ? '等待主播接通...' : '申請視訊對話'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={cohostPending}
                    onClick={() => handleRequestCohost('audio')}
                    className="h-11 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>語音對話</span>
                  </button>
                </>
              )}

              {myRole === 'cohost' && (
                <button
                  type="button"
                  onClick={handleLeaveCohost}
                  className="h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>結束連麥下麥</span>
                </button>
              )}

              {myRole === 'host' && (
                <>
                  <button
                    type="button"
                    onClick={openHostProductEditor}
                    className="h-11 px-3.5 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Pin className="w-4 h-4" />
                    <span>上架帶貨商品卡</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      sendWs({
                        type: 'room:settings',
                        autoApproveCohost: !roomState?.autoApproveCohost,
                      })
                    }
                    className={`h-11 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      roomState?.autoApproveCohost
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                        : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB]'
                    }`}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{roomState?.autoApproveCohost ? '自動接通：開' : '需審核上麥'}</span>
                  </button>
                </>
              )}
                </>
              )}
            </div>
            )}
          </div>

          {/* Right Interactive Panel (Pinned Product + Live Chat + Participants - toggled by Right ☰) */}
          {stageSidebarOpen && (
          <aside className="w-[360px] xl:w-[390px] border-l border-[#262B36] bg-[#15181F] flex flex-col shrink-0">
            <div className="grid grid-cols-2 border-b border-[#262B36] shrink-0">
              <button
                type="button"
                onClick={() => setSideTab('chat')}
                className={`h-11 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
                  sideTab === 'chat'
                    ? 'border-[#E5A93B] text-[#E5A93B] bg-[#0B0C0E]/50'
                    : 'border-transparent text-[#9CA3AF] hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{isTheaterRoom ? '即時留言・互動' : '即時留言・喊單'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSideTab('people')}
                className={`h-11 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
                  sideTab === 'people'
                    ? 'border-[#E5A93B] text-[#E5A93B] bg-[#0B0C0E]/50'
                    : 'border-transparent text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  {isTheaterRoom
                    ? `簽到與在線 (${participantCount})`
                    : `成員與連麥 (${participantCount})`}
                  {!isTheaterRoom && pendingCount > 0 ? ` · ${pendingCount} 待審` : ''}
                </span>
              </button>
            </div>

            {sideTab === 'chat' ? (
              <div className="flex-1 min-h-0 flex flex-col">
                {myRole === 'host' && pinFormOpen && (
                  <div className="p-3 bg-[#0B0C0E] border-b border-[#E5A93B]/60 space-y-2 shrink-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#E5A93B]">釘選直播帶貨商品卡</span>
                      <button
                        type="button"
                        onClick={() => setPinFormOpen(false)}
                        className="text-[#9CA3AF] hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={pinTitle}
                        onChange={(e) => setPinTitle(e.target.value)}
                        placeholder="商品名稱"
                        className="col-span-2 h-9 px-2.5 rounded-lg bg-[#15181F] border border-[#262B36] text-xs text-white focus:border-[#E5A93B] focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        value={pinPrice}
                        onChange={(e) => setPinPrice(e.target.value)}
                        placeholder="價格"
                        className="h-9 px-2.5 rounded-lg bg-[#15181F] border border-[#262B36] text-xs font-mono text-white focus:border-[#E5A93B] focus:outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={pinNote}
                      onChange={(e) => setPinNote(e.target.value)}
                      placeholder="優惠說明（例如：限量 20 組、免運）"
                      className="w-full h-9 px-2.5 rounded-lg bg-[#15181F] border border-[#262B36] text-xs text-white focus:border-[#E5A93B] focus:outline-none"
                    />
                    <div className="flex items-center justify-between gap-2">
                      {latestItem?.thumbnailDataUrl && (
                        <button
                          type="button"
                          onClick={() => setPinImageUrl(latestItem.thumbnailDataUrl)}
                          className="text-[11px] font-semibold text-[#E5A93B] hover:underline cursor-pointer"
                        >
                          {pinImageUrl ? '✓ 已帶入光匣照片' : '帶入光匣最新照片'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handlePinProduct}
                        className="ml-auto h-8 px-3.5 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold cursor-pointer"
                      >
                        立即推送商品卡
                      </button>
                    </div>
                  </div>
                )}

                {roomState?.pinnedProduct && (
                  <div className="p-3 bg-gradient-to-r from-amber-950/60 to-[#15181F] border-b border-[#E5A93B]/60 flex items-center gap-2.5 shrink-0">
                    {roomState.pinnedProduct.imageUrl && (
                      <img
                        src={roomState.pinnedProduct.imageUrl}
                        alt={roomState.pinnedProduct.title}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-lg object-cover border border-[#E5A93B]/50 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-white truncate">
                          {roomState.pinnedProduct.title}
                        </span>
                        <span className="text-xs font-mono font-extrabold text-[#E5A93B] shrink-0">
                          NT$ {roomState.pinnedProduct.price}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#D1D5DB] truncate">
                        {roomState.pinnedProduct.note || '直播限定推薦'} · 已喊單{' '}
                        <strong className="text-emerald-400">{roomState.pinnedProduct.orderCount}</strong> 份
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSendChat('', true)}
                        className="h-9 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                      >
                        我要 +1
                      </button>
                      {myRole === 'host' && (
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'product:pin', product: null })}
                          title="下架商品卡"
                          className="w-7 h-9 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-[#9CA3AF] hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div ref={chatScrollRef} className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
                  {(roomState?.chat || []).map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg px-2.5 py-2 text-xs leading-relaxed ${
                        m.role === 'system'
                          ? 'bg-[#0B0C0E]/70 text-[#9CA3AF] border border-[#262B36]/70'
                          : m.isOrderPlusOne
                          ? 'bg-emerald-950/70 border border-emerald-500/60 text-emerald-100'
                          : 'bg-[#0B0C0E] border border-[#262B36] text-[#F3F4F6]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-0.5 text-[11px]">
                        <span className="font-bold text-[#E5A93B]">{m.senderName}</span>
                        {m.role === 'host' && <span className="text-rose-400 font-semibold">· 主播</span>}
                        {m.role === 'cohost' && <span className="text-emerald-400 font-semibold">· 連麥</span>}
                        {m.isOrderPlusOne && <span className="text-emerald-300 font-bold">· +1 喊單</span>}
                      </div>
                      <div className="break-words">{m.text}</div>
                    </div>
                  ))}
                </div>

                <div className="p-2.5 border-t border-[#262B36] bg-[#0B0C0E]/80 space-y-2 shrink-0">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {['+1 我要！', '畫面很清楚', '請拉近看一下', '平安健康 ❤️'].map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => handleSendChat(phrase, phrase.startsWith('+1'))}
                        className="px-2.5 py-1 rounded-lg bg-[#15181F] hover:border-[#E5A93B] border border-[#262B36] text-[11px] font-semibold text-[#D1D5DB] whitespace-nowrap cursor-pointer shrink-0"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendChat();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="輸入留言或對話..."
                      className="flex-1 h-10 px-3 rounded-xl bg-[#15181F] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="h-10 px-3.5 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>送出</span>
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
                {isTheaterRoom && (
                  <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/45 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-emerald-300 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>線上簽到名冊（已簽到 {checkedInUsers.length} 人）</span>
                      </span>
                      {!hasCheckedIn && (
                        <button
                          type="button"
                          onClick={handleTheaterCheckIn}
                          className="h-7 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                        >
                          立即簽到
                        </button>
                      )}
                    </div>
                    {checkedInUsers.length === 0 ? (
                      <div className="text-[11px] text-slate-400">
                        尚無人完成簽到，點擊「一鍵簽到」即可自動記錄出席時間。
                      </div>
                    ) : (
                      <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                        {checkedInUsers.map((entry, idx) => (
                          <div
                            key={entry.peerId}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0B0C0E]/80 border border-emerald-500/20 flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="font-bold text-white truncate">
                              {idx + 1}. {entry.displayName}
                              {entry.peerId === myPeerId ? '（我）' : ''}
                            </span>
                            <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                              {new Date(entry.checkedInAt).toLocaleTimeString('zh-TW', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!isTheaterRoom && myRole === 'host' && (roomState?.cohostRequests.length || 0) > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-emerald-400">待審核連麥請求</div>
                    {roomState?.cohostRequests.map((req) => (
                      <div
                        key={req.peerId}
                        className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/60 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{req.displayName}</div>
                          <div className="text-[11px] text-emerald-300">
                            申請{req.mediaKind === 'audio' ? '語音' : '視訊'}對話
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => sendWs({ type: 'cohost:approve', targetPeerId: req.peerId })}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                          >
                            同意
                          </button>
                          <button
                            type="button"
                            onClick={() => sendWs({ type: 'cohost:reject', targetPeerId: req.peerId })}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold cursor-pointer"
                          >
                            婉拒
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#9CA3AF]">
                    線上成員名單（共 {participantCount} 人）
                  </div>
                  {(roomState?.participants || []).map((p) => (
                    <div
                      key={p.peerId}
                      className="p-2.5 rounded-xl bg-[#0B0C0E] border border-[#262B36] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {p.displayName} {p.peerId === myPeerId ? '（我）' : ''}
                        </div>
                        <div className="text-[11px] text-[#9CA3AF]">
                          {p.role === 'host'
                            ? '主播現場'
                            : p.role === 'cohost'
                            ? '雙向視訊連麥中'
                            : '觀看與留言中'}
                        </div>
                      </div>
                      {myRole === 'host' && p.role === 'cohost' && (
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'cohost:revoke', targetPeerId: p.peerId })}
                          className="px-2.5 py-1 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          請下麥
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
          )}
        </div>
      </div>
      )}

      {/* ==================== C. MOBILE SLIDE-UP BOTTOM SHEETS (< 1024px container) ==================== */}
      {mobileSheet && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileSheet(null)}
          className="lbx-live-mobile-sheet absolute inset-0 z-[70] bg-black/55 backdrop-blur-[2px] flex-col justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl bg-[#15181F] border-t border-white/15 max-h-[78dvh] flex flex-col overflow-hidden pb-[max(12px,env(safe-area-inset-bottom))]"
          >
            {/* Drag Handle */}
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-white/25" />
            </div>

            {/* Sheet 1: Full Chat & Quick Phrases */}
            {mobileSheet === 'chat' && (
              <>
                <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between shrink-0">
                  <span className="text-sm font-bold text-white">即時留言與喊單</span>
                  <button
                    type="button"
                    onClick={() => setMobileSheet(null)}
                    className="w-9 h-9 rounded-full bg-white/5 text-white/80 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-2">
                  {(roomState?.chat || []).length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#9CA3AF]">
                      尚無留言，發句招呼或點下方快捷語互動吧！
                    </div>
                  ) : (
                    (roomState?.chat || []).map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                          m.role === 'system'
                            ? 'bg-[#0B0C0E]/70 text-[#9CA3AF]'
                            : m.isOrderPlusOne
                            ? 'bg-emerald-950/70 border border-emerald-500/60 text-emerald-100'
                            : 'bg-[#0B0C0E] border border-white/10 text-white'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-0.5 text-[11px]">
                          <span className="font-bold text-[#E5A93B]">{m.senderName}</span>
                          {m.role === 'host' && <span className="text-rose-400 font-semibold">· 主播</span>}
                          {m.isOrderPlusOne && <span className="text-emerald-300 font-bold">· +1 喊單</span>}
                        </div>
                        <div className="break-words">{m.text}</div>
                      </div>
                    ))
                  )}
                </div>

                <div className="px-4 pt-2.5 pb-1 border-t border-white/10 space-y-2.5 shrink-0">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {['+1 我要！', '畫面很清楚', '請拉近看一下', '平安健康 ❤️'].map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => handleSendChat(phrase, phrase.startsWith('+1'))}
                        className="min-h-[38px] px-3 rounded-xl bg-[#0B0C0E] border border-white/15 text-xs font-semibold text-[#E5E7EB] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendChat();
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="輸入留言..."
                      className="flex-1 h-11 px-3.5 rounded-xl bg-[#0B0C0E] border border-white/15 focus:border-[#E5A93B] focus:outline-none text-base text-white"
                    />
                    <button
                      type="submit"
                      className="h-11 px-4 rounded-xl bg-[#E5A93B] text-[#0B0C0E] text-xs font-extrabold shrink-0 cursor-pointer"
                    >
                      送出
                    </button>
                  </form>
                </div>
              </>
            )}

            {/* Sheet 2: Participants, Co-host Queue & Host Room Settings */}
            {mobileSheet === 'people' && (
              <>
                <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between shrink-0">
                  <span className="text-sm font-bold text-white">
                    線上成員與連麥（{participantCount} 人）
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileSheet(null)}
                    className="w-9 h-9 rounded-full bg-white/5 text-white/80 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-4">
                  {myRole === 'host' && (
                    <button
                      type="button"
                      onClick={() =>
                        sendWs({
                          type: 'room:settings',
                          autoApproveCohost: !roomState?.autoApproveCohost,
                        })
                      }
                      className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-[#0B0C0E] border border-white/15 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="text-left">
                        <div className="text-xs font-bold text-white">自動接通雙向視訊連麥</div>
                        <div className="text-[11px] text-[#9CA3AF]">
                          {roomState?.autoApproveCohost
                            ? '目前：已開啟（觀眾點擊立即上麥）'
                            : '目前：需主播審核同意才可上麥'}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                          roomState?.autoApproveCohost
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/10 text-white/75'
                        }`}
                      >
                        {roomState?.autoApproveCohost ? '已開啟' : '需審核'}
                      </span>
                    </button>
                  )}

                  {myRole === 'host' && pendingCount > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-emerald-400">
                        待審核連麥請求（{pendingCount}）
                      </div>
                      {roomState?.cohostRequests.map((req) => (
                        <div
                          key={req.peerId}
                          className="p-3 rounded-2xl bg-emerald-950/45 border border-emerald-500/60 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">
                              {req.displayName}
                            </div>
                            <div className="text-xs text-emerald-300">
                              申請{req.mediaKind === 'audio' ? '語音' : '視訊'}對話
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                sendWs({ type: 'cohost:approve', targetPeerId: req.peerId })
                              }
                              className="min-h-[40px] px-3.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                            >
                              同意
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                sendWs({ type: 'cohost:reject', targetPeerId: req.peerId })
                              }
                              className="min-h-[40px] px-3 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                            >
                              稍後
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {isTheaterRoom && (
                    <div className="rounded-2xl bg-emerald-950/35 border border-emerald-500/50 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-emerald-300">
                          線上簽到名冊（已簽到 {checkedInUsers.length} 人）
                        </span>
                        {!hasCheckedIn && (
                          <button
                            type="button"
                            onClick={handleTheaterCheckIn}
                            className="h-8 px-3 rounded-lg bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                          >
                            立即簽到
                          </button>
                        )}
                      </div>
                      {checkedInUsers.length === 0 ? (
                        <div className="text-xs text-[#9CA3AF]">尚未有人簽到</div>
                      ) : (
                        <div className="space-y-1.5">
                          {checkedInUsers.map((entry, idx) => (
                            <div
                              key={entry.peerId}
                              className="px-3 py-2 rounded-xl bg-[#0B0C0E] border border-emerald-500/20 flex items-center justify-between text-xs"
                            >
                              <span className="font-bold text-white truncate">
                                {idx + 1}. {entry.displayName}
                              </span>
                              <span className="font-mono text-[11px] text-emerald-300">
                                {new Date(entry.checkedInAt).toLocaleTimeString('zh-TW', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[#9CA3AF]">在線名單</div>
                    {(roomState?.participants || []).map((p) => (
                      <div
                        key={p.peerId}
                        className="p-3 rounded-2xl bg-[#0B0C0E] border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">
                            {p.displayName} {p.peerId === myPeerId ? '（我）' : ''}
                          </div>
                          <div className="text-xs text-[#9CA3AF]">
                            {p.role === 'host'
                              ? '主播現場'
                              : p.role === 'cohost'
                              ? '雙向視訊連麥中'
                              : '觀看與留言中'}
                          </div>
                        </div>
                        {myRole === 'host' && p.role === 'cohost' && (
                          <button
                            type="button"
                            onClick={() =>
                              sendWs({ type: 'cohost:revoke', targetPeerId: p.peerId })
                            }
                            className="min-h-[40px] px-3 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            請下麥
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Sheet 3: Host Pinned Shopping Card Editor */}
            {mobileSheet === 'product' && myRole === 'host' && (
              <>
                <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between shrink-0">
                  <span className="text-sm font-bold text-[#E5A93B]">上架／更新直播帶貨商品卡</span>
                  <button
                    type="button"
                    onClick={() => setMobileSheet(null)}
                    className="w-9 h-9 rounded-full bg-white/5 text-white/80 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-4 space-y-3 overflow-y-auto">
                  <label className="block space-y-1">
                    <span className="text-xs text-[#9CA3AF]">商品名稱</span>
                    <input
                      type="text"
                      value={pinTitle}
                      onChange={(e) => setPinTitle(e.target.value)}
                      placeholder="例如：琥珀植萃精華 50ml 直播組"
                      className="w-full h-12 px-3.5 rounded-xl bg-[#0B0C0E] border border-white/15 focus:border-[#E5A93B] focus:outline-none text-base text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#9CA3AF]">直播優惠價（NT$）</span>
                    <input
                      type="number"
                      min={0}
                      value={pinPrice}
                      onChange={(e) => setPinPrice(e.target.value)}
                      className="w-full h-12 px-3.5 rounded-xl bg-[#0B0C0E] border border-white/15 focus:border-[#E5A93B] focus:outline-none text-base font-mono text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-[#9CA3AF]">限時優惠說明</span>
                    <input
                      type="text"
                      value={pinNote}
                      onChange={(e) => setPinNote(e.target.value)}
                      placeholder="例如：限量 20 組、點我要 +1 立即保留"
                      className="w-full h-12 px-3.5 rounded-xl bg-[#0B0C0E] border border-white/15 focus:border-[#E5A93B] focus:outline-none text-base text-white"
                    />
                  </label>

                  {latestItem?.thumbnailDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPinImageUrl(latestItem.thumbnailDataUrl)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0C0E] border border-[#E5A93B]/50 text-xs font-bold text-[#E5A93B] cursor-pointer"
                    >
                      {pinImageUrl ? '✓ 已帶入光匣商品照片' : '一鍵帶入光匣最新實拍照片'}
                    </button>
                  )}

                  <div className="pt-1 flex items-center gap-2">
                    {roomState?.pinnedProduct && (
                      <button
                        type="button"
                        onClick={() => {
                          sendWs({ type: 'product:pin', product: null });
                          setMobileSheet(null);
                        }}
                        className="h-12 px-4 rounded-xl bg-white/10 text-rose-300 text-xs font-bold cursor-pointer shrink-0"
                      >
                        下架目前商品
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        handlePinProduct();
                        setMobileSheet(null);
                      }}
                      className="flex-1 h-12 rounded-xl bg-[#E5A93B] text-[#0B0C0E] text-sm font-extrabold cursor-pointer"
                    >
                      立即推送到全場畫面
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Sheet 4: Unified 4-Tab Live Studio Preferences Sheet (Layout / Beauty / Interact / 1080p Quality) */}
            {mobileSheet === 'prefs' && (
              <LiveStudioPreferencesSheet
                hasTwoOrMoreVideos={mobileVideoItems.length >= 2}
                canAdjustCameraLight={showLocalTile}
                videoLayout={mobileVideoLayout}
                onChangeVideoLayout={(next) => {
                  manualMobileLayoutRef.current = true;
                  setMobileVideoLayout(next);
                }}
                splitRatio={splitRatio}
                onChangeSplitRatio={setSplitRatio}
                pipSize={pipSize}
                onChangePipSize={setPipSize}
                onResetPipPosition={() => setPipPos(null)}
                elderSimpleMode={elderSimpleMode}
                onToggleElderSimpleMode={(next) => {
                  setElderSimpleMode(next);
                  if (next) setMobileSheet(null);
                }}
                autoHideControls={autoHideControls}
                onToggleAutoHideControls={setAutoHideControls}
                chimeEnabled={chimeEnabled}
                onToggleChimeEnabled={setChimeEnabled}
                chatFontSize={chatFontSize}
                onChangeChatFontSize={setChatFontSize}
                chatOpacity={chatOpacity}
                onChangeChatOpacity={setChatOpacity}
                productCollapsed={productCollapsed}
                onToggleProductCollapsed={setProductCollapsed}
                beautyLight={beautyLight}
                onChangeBeautyLight={setBeautyLight}
                qualityPresets={qualityPresetItems}
                activeQualityId={qualityPreset}
                switchingQuality={switchingQuality}
                onChangeQuality={(id) => void handleChangeQualityPreset(id)}
                liveStats={liveStats}
                initialTab={prefsInitialTab}
                onClose={() => setMobileSheet(null)}
              />
            )}

            {/* Sheet 5: Host End Broadcast Safety Confirmation */}
            {mobileSheet === 'endConfirm' && (
              <div className="px-5 pt-2 pb-4 space-y-4 text-center">
                <div className="space-y-1">
                  <div className="text-base font-extrabold text-white">
                    確定要結束這場直播嗎？
                  </div>
                  <p className="text-xs text-[#9CA3AF]">
                    目前直播已進行 {formatElapsed(elapsedSec)}，線上共 {participantCount} 人。結束後專櫃將自動切回 24H 櫥窗展示模式。
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMobileSheet(null)}
                    className="h-12 rounded-2xl bg-white/10 text-white text-sm font-bold cursor-pointer"
                  >
                    繼續直播
                  </button>
                  <button
                    type="button"
                    onClick={handleEndOrLeave}
                    className="h-12 rounded-2xl bg-rose-600 text-white text-sm font-extrabold cursor-pointer"
                  >
                    確定結束直播
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== C2. DESKTOP PREFERENCES MODAL ==================== */}
      {desktopPrefsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="直播畫面與美肌補光設定"
          onClick={() => setDesktopPrefsOpen(false)}
          className="absolute inset-0 z-[75] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[85dvh] rounded-3xl bg-[#15181F] border border-[#262B36] pt-4 pb-3 flex flex-col overflow-hidden shadow-2xl"
          >
            <LiveStudioPreferencesSheet
              hasTwoOrMoreVideos={totalVideoTiles >= 2}
              canAdjustCameraLight={showLocalTile}
              videoLayout={mobileVideoLayout}
              onChangeVideoLayout={(next) => {
                manualMobileLayoutRef.current = true;
                setMobileVideoLayout(next);
              }}
              splitRatio={splitRatio}
              onChangeSplitRatio={setSplitRatio}
              pipSize={pipSize}
              onChangePipSize={setPipSize}
              onResetPipPosition={() => setPipPos(null)}
              elderSimpleMode={elderSimpleMode}
              onToggleElderSimpleMode={setElderSimpleMode}
              autoHideControls={autoHideControls}
              onToggleAutoHideControls={setAutoHideControls}
              chimeEnabled={chimeEnabled}
              onToggleChimeEnabled={setChimeEnabled}
              chatFontSize={chatFontSize}
              onChangeChatFontSize={setChatFontSize}
              chatOpacity={chatOpacity}
              onChangeChatOpacity={setChatOpacity}
              productCollapsed={productCollapsed}
              onToggleProductCollapsed={setProductCollapsed}
              beautyLight={beautyLight}
              onChangeBeautyLight={setBeautyLight}
              qualityPresets={qualityPresetItems}
              activeQualityId={qualityPreset}
              switchingQuality={switchingQuality}
              onChangeQuality={(id) => void handleChangeQualityPreset(id)}
              liveStats={liveStats}
              initialTab={prefsInitialTab}
              onClose={() => setDesktopPrefsOpen(false)}
            />
          </div>
        </div>
      )}

      {/* ==================== D. SHARE QR CODE MODAL (Responsive Bottom Sheet on Mobile) ==================== */}
      {qrModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="分享直播與視訊對話 QR Code"
          onClick={() => setQrModalOpen(false)}
          className="lbx-live-qr-backdrop absolute inset-0 z-[80] bg-black/80 flex justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="lbx-live-qr-card bg-[#15181F] border-[#E5A93B] p-5 max-h-[90dvh] overflow-y-auto space-y-4 text-center"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <QrCode className="w-5 h-5 text-[#E5A93B]" />
                <span>掃碼立即加入直播・視訊對話間</span>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="w-9 h-9 rounded-full bg-[#0B0C0E] border border-[#262B36] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-2xl p-4 inline-flex flex-col items-center justify-center mx-auto shadow-lg">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="直播間 QR Code" className="lbx-live-qr-img block" />
              ) : (
                <div className="lbx-live-qr-img flex items-center justify-center text-slate-500 text-xs">
                  產生 QR Code 中...
                </div>
              )}
              <div className="mt-2 text-sm font-mono font-extrabold text-slate-900">
                房號：{roomState?.roomId}
              </div>
            </div>

            {isPrivateDevHost && liveServerMode === 'current' && (
              <div className="rounded-xl bg-amber-950/70 border border-amber-500/70 p-3 text-left text-[11px] text-amber-200 leading-relaxed space-y-1">
                <div className="font-extrabold flex items-center gap-1.5 text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>開發預覽網域提醒（避免手機掃碼 403）</span>
                </div>
                <p>
                  目前連結為 AI Studio 開發預覽網域（<code className="font-mono">ais-dev-</code>），<strong>同台電腦開新分頁可直接測試雙向視訊</strong>；若要讓<strong>手機掃碼觀看</strong>，請改開啟公開正式網址（如 <code className="font-mono text-emerald-300">{OFFICIAL_SHARED_APP_URL}</code>）開播！
                </p>
              </div>
            )}

            <p className="text-xs text-[#D1D5DB] leading-relaxed">
              傳送給家人、長輩或客人，用手機相機或 LINE 掃描即可免登入進入觀看並申請面對面即時視訊！
            </p>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 h-11 px-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] text-xs font-mono text-[#E5A93B]"
              />
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="h-11 px-4 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink ? '已複製' : '複製連結'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <CinemaGpuFilterDefs />

      <DesktopVideoTunerPanel
        open={videoTunerOpen}
        onClose={() => setVideoTunerOpen(false)}
        tunerState={videoTunerState}
        localStream={localStream}
        accentTheme="gold"
        cinemaStageActive={cinemaStageMode}
        onToggleCinemaStage={handleToggleCinemaStage}
        onApplyTuning={handleApplyDesktopVideoTuning}
        onSwitchCameraDevice={showLocalTile ? handleSwitchCameraDevice : undefined}
        onResetCameraStream={showLocalTile ? handleResetCameraStream : undefined}
      />

      <AudioAntiEchoPanel
        open={audioPanelOpen}
        onClose={() => setAudioPanelOpen(false)}
        config={voiceDspConfig}
        accentTheme="gold"
        speakerMuted={speakerMuted}
        onToggleSpeakerMuted={() => setSpeakerMuted((v) => !v)}
        getTelemetry={() => voiceDspRef.current?.getTelemetry() || null}
        onChangeConfig={handleUpdateVoiceDspConfig}
        onSwitchMicrophone={showLocalTile ? handleSwitchMicrophone : undefined}
      />

      <LiveTutorialAcademyModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        initialLessonId={tutorialLesson}
        initialTab={tutorialTab}
      />

      {/* Live Recording Saved / Error Notification Banner */}
      {(liveRecorder.lastSaved || liveRecorder.error) && (
        <div className="fixed bottom-4 right-4 z-[85] max-w-md rounded-xl border border-emerald-500/60 bg-[#15181F] shadow-2xl p-3.5 text-xs sm:text-sm text-slate-100 space-y-2">
          {liveRecorder.error ? (
            <div className="flex items-start justify-between gap-2 text-rose-200">
              <span>{liveRecorder.error}</span>
              <button
                type="button"
                onClick={liveRecorder.clearError}
                className="text-rose-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            liveRecorder.lastSaved && (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-emerald-300">
                    直播已免費存檔：{liveRecorder.lastSaved.title}
                  </span>
                  <button
                    type="button"
                    onClick={liveRecorder.clearLastSaved}
                    className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const savedId = liveRecorder.lastSaved?.id || null;
                      liveRecorder.clearLastSaved();
                      setReplayInitialId(savedId);
                      setReplayModalOpen(true);
                    }}
                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    立即觀看回放
                  </button>
                  <button
                    type="button"
                    onClick={liveRecorder.clearLastSaved}
                    className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer"
                  >
                    稍後再看
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      <SessionReplayCenter
        mode="modal"
        open={replayModalOpen}
        onClose={() => {
          setReplayModalOpen(false);
          setReplayInitialId(null);
        }}
        defaultFilter={mallBoothId || scenario === 'live_commerce' ? 'shopping_live' : 'live_room'}
        initialPlayId={replayInitialId}
        largeText={livePos.largeText}
      />

      <PersonalMonthlyBundleModal
        open={personalBundleOpen}
        onClose={() => setPersonalBundleOpen(false)}
        accountKey={resolvedAccountKey}
        displayName={displayName || defaultDisplayName}
        apiBaseUrl={effectiveLiveOrigin}
        onActivatedOrOrdered={() => {
          const base = effectiveLiveOrigin ? effectiveLiveOrigin.replace(/\/+$/, '') : '';
          const params = new URLSearchParams({
            accountKey: resolvedAccountKey,
            displayName: defaultDisplayName.trim() || '光匣主播',
          });
          fetch(`${base}/api/live/subscription/me?${params.toString()}`, {
            credentials: 'include',
            headers: buildAuthHeaders(),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (data?.ok && data.snapshot) {
                setSubscription(data.snapshot as LightBoxSubscriptionSnapshot);
              }
            })
            .catch(() => {});
        }}
      />

      <PosStyleDrawersAndModals
        pos={livePos}
        tabs={liveActiveTabs}
        extraActions={liveExtraActions}
        onExitSystem={handleEndOrLeave}
        exitSystemLabel={myRole === 'host' ? '結束直播並離開' : '離開直播間'}
      />
    </div>
  );
};
