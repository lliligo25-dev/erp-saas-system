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
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  ClipboardCheck,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Film,
  Globe,
  Hand,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PhoneOff,
  PinOff,
  Plus,
  QrCode,
  Send,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Unlock,
  UserCheck,
  Users,
  UtensilsCrossed,
  Video,
  VideoOff,
  VolumeX,
  X,
} from 'lucide-react';
import { SeniorSimpleBoardroomLobby } from './SeniorSimpleBoardroomLobby';
import { SeniorSimpleStageWorkspace } from './SeniorSimpleStageWorkspace';
import { SessionRecordButton } from '../video/SessionRecordButton';
import { SessionReplayCenter } from '../video/SessionReplayCenter';
import { PersonalMonthlyBundleModal } from '../video/PersonalMonthlyBundleModal';
import {
  listSessionRecordings,
  subscribeSessionRecordings,
  useSessionRecorder,
  type RecordingVideoSource,
} from '../../services/sessionRecordingStore';
import {
  CloudflareRealtimeSfuTransport,
  fetchSfuProvidersStatus,
  LiveKitSfuTransport,
  type CloudflarePeerTrackBundle,
  type LiveSfuEngine,
  type LiveSfuEnginePreference,
  type SfuProvidersStatus,
  type SfuVideoEncodingProfile,
  type UnifiedSfuTransport,
} from '../../services/liveSfuClient';
import {
  BoardroomBillingPanel,
  type BoardroomSubscriptionSnapshot,
} from './BoardroomBillingPanel';
import {
  ExecutiveCatalogGridView,
  type CatalogExecutiveParticipant,
  type DirectDispatchResult,
  type DirectTaskPayload,
  type DirectTaskReceipt,
} from './ExecutiveCatalogGridView';
import {
  buildCinemaStageRemoteFilter,
  buildTunerVideoFilter,
  CINEMA_MASTER_PRESET_STATE,
  CinemaGpuFilterDefs,
  CinemaStageVisualOverlay,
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
import { ExecutivePosBoardroomPanel } from './ExecutivePosBoardroomPanel';
import {
  buildCleanAudioConstraints,
  DEFAULT_VOICE_DSP_CONFIG,
  VoiceCleanDspSession,
  type VoiceDspConfig,
} from '../../services/voiceAudioDsp';
import { LiveTutorialAcademyModal } from '../tutorials/LiveTutorialAcademyModal';
import { OFFICIAL_SHARED_APP_URL } from '../../services/rolePortalUrlService';

const BOARDROOM_PUBLIC_ORIGIN_KEY = 'erp_boardroom_public_origin_v1';

function isPrivateAiStudioDevHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return /^ais-dev-/.test(host) || host === 'localhost' || host === '127.0.0.1';
}

function deriveSharedPreviewOrigin(): string {
  if (typeof window === 'undefined') return OFFICIAL_SHARED_APP_URL;
  const origin = window.location.origin;
  if (/^https?:\/\/ais-dev-/i.test(origin)) {
    return origin.replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-');
  }
  return OFFICIAL_SHARED_APP_URL;
}

function normalizeBoardroomOrigin(raw: string): string | null {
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

function loadSavedPublicBoardroomOrigin(): string {
  try {
    const saved = localStorage.getItem(BOARDROOM_PUBLIC_ORIGIN_KEY);
    if (saved) {
      const normalized = normalizeBoardroomOrigin(saved);
      if (normalized && !/ais-dev-/i.test(normalized)) return normalized;
    }
  } catch {
    // ignore storage errors
  }
  return OFFICIAL_SHARED_APP_URL;
}

function extractBoardroomCode(raw: string): string {
  const text = (raw || '').replace(/[－—–‐]/g, '-').trim();
  if (!text) return '';
  // Support pasting full invite URL or LINE invite message containing ?room=EXEC-XXXXXX or EXEC-XXXXXX
  const roomParamMatch = text.match(/[?&]room=(EXEC-[A-Za-z0-9]{4,16})/i);
  if (roomParamMatch?.[1]) return roomParamMatch[1].toUpperCase();
  const execCodeMatch = text.match(/\b(EXEC-[A-Za-z0-9]{4,16})\b/i);
  if (execCodeMatch?.[1]) return execCodeMatch[1].toUpperCase();
  const compact = text.toUpperCase().replace(/\s+/g, '');
  if (/^EXEC[A-Z0-9]{4,12}$/.test(compact)) {
    return `EXEC-${compact.slice(4)}`;
  }
  return compact;
}

function detectMobileBrowserEnv(): { isMobile: boolean; inAppName: string | null } {
  if (typeof navigator === 'undefined') {
    return { isMobile: false, inAppName: null };
  }
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  if (/\bLine\//i.test(ua)) return { isMobile: true, inAppName: 'LINE' };
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return { isMobile: true, inAppName: 'Facebook' };
  if (/Instagram/i.test(ua)) return { isMobile: true, inAppName: 'Instagram' };
  if (/MicroMessenger/i.test(ua)) return { isMobile: true, inAppName: 'WeChat' };
  return { isMobile, inAppName: null };
}

function withPromiseTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`${label} timeout (${ms}ms)`));
    }, ms);
    promise
      .then((val) => {
        window.clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        window.clearTimeout(timer);
        reject(err);
      });
  });
}

interface BoardroomRoomPreview {
  checked: boolean;
  loading: boolean;
  exists: boolean;
  roomId?: string;
  title?: string;
  hostName?: string;
  participantCount?: number;
  maxParticipants?: number;
  roomLocked?: boolean;
  waitingRoomEnabled?: boolean;
}

interface BoardroomParticipant {
  peerId: string;
  displayName: string;
  title: string;
  department: string;
  role: 'host' | 'cohost' | 'executive';
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  handRaisedAt: string | null;
  breakoutRoomId: string | null;
  agendaTopic?: string;
  assignedTaskCount?: number;
}

interface BoardroomWaitingEntry {
  peerId: string;
  displayName: string;
  title: string;
  department: string;
  requestedAt: string;
}

interface BoardroomBreakoutRoom {
  id: string;
  name: string;
  topic: string;
}

interface BoardroomTranscriptEntry {
  id: string;
  speakerPeerId: string;
  speakerName: string;
  speakerTitle: string;
  roomId: string | null;
  roomName: string;
  text: string;
  createdAt: string;
}

interface BoardroomState {
  roomId: string;
  companyKey: string;
  title: string;
  agenda: string[];
  hostPeerId: string;
  hostName: string;
  createdAt: string;
  sfuEngine: LiveSfuEngine;
  maxParticipants: number;
  roomLocked: boolean;
  waitingRoomEnabled: boolean;
  watermarkEnabled: boolean;
  spotlightPeerId?: string | null;
  participants: BoardroomParticipant[];
  waitingList: BoardroomWaitingEntry[];
  breakoutActive: boolean;
  breakoutEndsAt: string | null;
  breakoutRooms: BoardroomBreakoutRoom[];
  lastBroadcastBanner: { text: string; sentBy: string; sentAt: string } | null;
  transcript: BoardroomTranscriptEntry[];
  cloudflareTracks: Record<
    string,
    { sessionId: string; tracks: Array<{ trackName: string; mid?: string; kind?: string }> }
  >;
}

interface BoardroomActionItem {
  id: string;
  title: string;
  ownerName: string;
  department: string;
  dueDate: string;
  priority: '高' | '中' | '低';
  detail: string;
  dispatchedToErp?: boolean;
  dispatchedTodoId?: string;
}

interface BoardroomArchive {
  archiveId: string;
  roomId: string;
  companyKey: string;
  meetingTitle: string;
  hostName: string;
  heldAt: string;
  createdAt: string;
  participantNames: string[];
  breakoutRoomsUsed: string[];
  transcriptCount: number;
  executiveSummary: string;
  keyDecisions: string[];
  breakoutHighlights: Array<{ groupName: string; summary: string }>;
  actionItems: BoardroomActionItem[];
  risksAndFollowups: string[];
  modelUsed: string;
}

export interface ExecutiveBoardroomViewProps {
  initialRoomId?: string | null;
  companyKey?: string | null;
  companyName?: string | null;
  defaultDisplayName?: string | null;
  defaultTitle?: string | null;
  isHqAdmin?: boolean;
  onExit: () => void;
  onOpenBreakfastSystem?: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ],
  iceCandidatePoolSize: 4,
};

const SFU_LABELS: Record<LiveSfuEngine, string> = {
  livekit: 'LiveKit Cloud SFU',
  cloudflare: 'Cloudflare Realtime SFU',
  mesh: '內建零成本 P2P',
};

type BoardroomQualityId = 'smooth_540p' | 'hd_720p' | 'fhd_1080p' | 'ultra_sharp_6m';

interface BoardroomQualityConfig extends SfuVideoEncodingProfile {
  id: BoardroomQualityId;
  label: string;
  specLabel: string;
  width: number;
  height: number;
  frameRate: number;
}

const BOARDROOM_QUALITY_PRESETS: Record<BoardroomQualityId, BoardroomQualityConfig> = {
  smooth_540p: {
    id: 'smooth_540p',
    label: '省流流暢 540p',
    specLabel: '960×540 · 30fps · 1.8M',
    width: 960,
    height: 540,
    frameRate: 30,
    maxFramerate: 30,
    maxBitrate: 1_800_000,
    degradationPreference: 'maintain-framerate',
    contentHint: 'motion',
  },
  hd_720p: {
    id: 'hd_720p',
    label: '高清無殘影 720p60',
    specLabel: '1280×720 · 60fps · 3.8M',
    width: 1280,
    height: 720,
    frameRate: 60,
    maxFramerate: 60,
    maxBitrate: 3_800_000,
    degradationPreference: 'maintain-framerate',
    contentHint: 'motion',
  },
  fhd_1080p: {
    id: 'fhd_1080p',
    label: '超清無模糊 1080p60（推薦）',
    specLabel: '1920×1080 · 60fps · 5.2M',
    width: 1920,
    height: 1080,
    frameRate: 60,
    maxFramerate: 60,
    maxBitrate: 5_200_000,
    degradationPreference: 'maintain-framerate',
    contentHint: 'motion',
  },
  ultra_sharp_6m: {
    id: 'ultra_sharp_6m',
    label: '極銳動態 1080p60+',
    specLabel: '1920×1080 · 60fps · 6.5M',
    width: 1920,
    height: 1080,
    frameRate: 60,
    maxFramerate: 60,
    maxBitrate: 6_500_000,
    degradationPreference: 'maintain-framerate',
    contentHint: 'motion',
  },
};

const BOARDROOM_QUALITY_ORDER: BoardroomQualityId[] = [
  'smooth_540p',
  'hd_720p',
  'fhd_1080p',
  'ultra_sharp_6m',
];

function preferBoardroomLowLatencyCodec(pc: RTCPeerConnection): void {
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
        c.mimeType.toLowerCase() !== 'video/h264' && c.mimeType.toLowerCase() !== 'video/vp8'
    );
    const prioritized = [...h264, ...vp8, ...rest];
    pc.getTransceivers().forEach((transceiver) => {
      const kind = transceiver.sender?.track?.kind || transceiver.receiver?.track?.kind;
      if (kind === 'video' && typeof transceiver.setCodecPreferences === 'function') {
        try {
          transceiver.setCodecPreferences(prioritized);
        } catch {
          // ignore codec preference restrictions
        }
      }
    });
  } catch {
    // ignore unsupported browsers
  }
}

function applyBoardroomLowLatencyReceiver(receiver: RTCRtpReceiver | null | undefined): void {
  if (!receiver) return;
  const ext = receiver as RTCRtpReceiver & {
    playoutDelayHint?: number;
    jitterBufferTarget?: number;
  };
  try {
    if ('playoutDelayHint' in ext) {
      ext.playoutDelayHint = 0.03;
    }
  } catch {
    // ignore
  }
  try {
    if ('jitterBufferTarget' in ext) {
      ext.jitterBufferTarget = 30;
    }
  } catch {
    // ignore
  }
}

async function applyP2pVideoSenderQuality(
  pc: RTCPeerConnection,
  profile: SfuVideoEncodingProfile
): Promise<void> {
  for (const sender of pc.getSenders()) {
    if (!sender.track || sender.track.kind !== 'video') continue;
    try {
      if ('contentHint' in sender.track) {
        (sender.track as MediaStreamTrack & { contentHint: string }).contentHint =
          profile.contentHint;
      }
    } catch {
      // ignore
    }
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      params.degradationPreference = profile.degradationPreference;
      params.encodings[0] = {
        ...params.encodings[0],
        maxBitrate: profile.maxBitrate,
        maxFramerate: profile.maxFramerate,
        scaleResolutionDownBy: 1,
        priority: 'high',
        networkPriority: 'high',
      };
      await sender.setParameters(params);
    } catch {
      // ignore transient negotiation errors
    }
  }
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildArchiveMarkdown(archive: BoardroomArchive): string {
  const lines: string[] = [
    `# ${archive.meetingTitle}`,
    '',
    `- 會議代碼：${archive.roomId}`,
    `- 會議主席：${archive.hostName}`,
    `- 生成時間：${new Date(archive.createdAt).toLocaleString('zh-TW')}`,
    `- 與會高管人數：${archive.participantNames?.length || 1} 位`,
    '',
    '## 一、高管執行摘要',
    archive.executiveSummary,
    '',
    '## 二、核心決議事項',
    ...archive.keyDecisions.map((d, idx) => `${idx + 1}. ${d}`),
    '',
  ];
  if (archive.breakoutHighlights.length > 0) {
    lines.push('## 三、各分組討論亮點');
    archive.breakoutHighlights.forEach((b) => {
      lines.push(`### ${b.groupName}`);
      lines.push(b.summary);
      lines.push('');
    });
  }
  lines.push('## 四、行動派工清單（ERP TODO_T）');
  archive.actionItems.forEach((item, idx) => {
    lines.push(
      `${idx + 1}. [${item.priority}] ${item.title} — 負責人：${item.ownerName}（${item.department}）｜截止：${item.dueDate}`
    );
    if (item.detail) lines.push(`   - 說明：${item.detail}`);
  });
  if (archive.risksAndFollowups.length > 0) {
    lines.push('', '## 五、風險控管與下週追蹤');
    archive.risksAndFollowups.forEach((r, idx) => lines.push(`${idx + 1}. ${r}`));
  }
  return lines.join('\n');
}

interface VideoTileProps {
  stream: MediaStream | null;
  muted?: boolean;
  displayName: string;
  title: string;
  department: string;
  role: 'host' | 'cohost' | 'executive';
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  isLocal?: boolean;
  featured?: boolean;
  videoFilter?: string;
  speakerVolume?: number;
  hideOverlayText?: boolean;
  fullBleed?: boolean;
}

const BoardroomVideoTile: React.FC<VideoTileProps> = ({
  stream,
  muted,
  displayName,
  title,
  department,
  role,
  micMuted,
  camOff,
  screenSharing,
  handRaised,
  isLocal,
  featured,
  videoFilter,
  speakerVolume = 0.72,
  hideOverlayText = false,
  fullBleed = false,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasLiveVideo, setHasLiveVideo] = useState<boolean>(() =>
    Boolean(stream && stream.getVideoTracks().some((t) => t.readyState === 'live') && (!camOff || screenSharing))
  );

  useEffect(() => {
    const checkTracks = () => {
      const live = Boolean(
        stream &&
          stream.getVideoTracks().some((t) => t.readyState === 'live' && (t.enabled || screenSharing)) &&
          (!camOff || screenSharing)
      );
      setHasLiveVideo(live);
    };
    checkTracks();
    if (!stream) return;
    const tracks = stream.getVideoTracks();
    tracks.forEach((t) => {
      t.addEventListener('unmute', checkTracks);
      t.addEventListener('mute', checkTracks);
      t.addEventListener('ended', checkTracks);
    });
    stream.addEventListener('addtrack', checkTracks);
    stream.addEventListener('removetrack', checkTracks);
    const pollId = window.setInterval(checkTracks, 800);
    return () => {
      window.clearInterval(pollId);
      tracks.forEach((t) => {
        t.removeEventListener('unmute', checkTracks);
        t.removeEventListener('mute', checkTracks);
        t.removeEventListener('ended', checkTracks);
      });
      stream.removeEventListener('addtrack', checkTracks);
      stream.removeEventListener('removetrack', checkTracks);
    };
  }, [stream, camOff, screenSharing]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    let cancelled = false;
    el.muted = Boolean(muted);
    el.volume = Math.max(0, Math.min(1, speakerVolume));

    if (!stream) {
      el.srcObject = null;
      return;
    }

    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }

    const tryPlay = () => {
      if (cancelled) return;
      el.muted = Boolean(muted);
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
      if (el.videoWidth > 0 && (!camOff || screenSharing)) {
        setHasLiveVideo(true);
      }
      tryPlay();
    };

    el.addEventListener('loadedmetadata', onReady);
    el.addEventListener('canplay', onReady);
    el.addEventListener('loadeddata', onReady);

    tryPlay();
    const rafId = window.requestAnimationFrame(tryPlay);
    const retryId = window.setTimeout(tryPlay, 180);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(retryId);
      el.removeEventListener('loadedmetadata', onReady);
      el.removeEventListener('canplay', onReady);
      el.removeEventListener('loadeddata', onReady);
      try {
        el.pause();
      } catch {
        // ignore
      }
      el.srcObject = null;
    };
  }, [stream, muted, speakerVolume, camOff, screenSharing]);

  return (
    <div
      className={
        fullBleed
          ? 'relative w-full h-full overflow-hidden bg-black'
          : `relative rounded-xl overflow-hidden border bg-slate-950 ${
              featured ? 'h-full min-h-[280px] sm:min-h-[380px] border-indigo-500/70' : 'w-full h-full border-slate-800'
            }`
      }
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        style={videoFilter && !screenSharing ? { filter: videoFilter } : undefined}
        className={`absolute inset-0 w-full h-full transform-gpu ${
          screenSharing && !fullBleed ? 'object-contain object-center bg-black' : 'object-cover object-center'
        } ${hasLiveVideo ? 'opacity-100' : 'opacity-0'}`}
      />
      {!hasLiveVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center bg-black">
          <div className="w-14 h-14 rounded-full bg-white/15 flex items-center justify-center text-lg font-extrabold text-white">
            {displayName.slice(0, 1)}
          </div>
          {!fullBleed && !hideOverlayText && (
            <>
              <div className="text-xs font-medium text-white">{displayName}</div>
              <div className="text-[11px] text-white/80">
                {title} · {department}
              </div>
            </>
          )}
        </div>
      )}

      {fullBleed ? (
        /* Full-bleed 6-inch stage: frameless pure reversed-white bottom name, title & status text (zero box / zero border) */
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-4 pt-10 pb-4 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex items-end justify-between gap-3">
          <div className="min-w-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            <div className="text-lg sm:text-xl font-extrabold text-white tracking-tight truncate">
              {displayName}
              {isLocal ? '（我）' : ''}
              {role === 'host' ? ' · 主持人' : ''}
            </div>
            <div className="text-sm font-semibold text-white/95 truncate mt-0.5">
              {screenSharing ? '簡報畫面中 · ' : ''}
              {handRaised ? '舉手中 · ' : ''}
              {micMuted ? '已靜音' : '說話收音中'}
              {title ? ` · ${title}` : ''}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            {handRaised && <Hand className="w-5 h-5 text-white" />}
            {micMuted ? (
              <MicOff className="w-5 h-5 text-rose-300" />
            ) : (
              <Mic className="w-5 h-5 text-emerald-300" />
            )}
            {camOff && !screenSharing && <VideoOff className="w-5 h-5 text-white/85" />}
          </div>
        </div>
      ) : (
        <>
          {/* Top badges (hidden when overlay text is collapsed) */}
          {!hideOverlayText && (
            <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
              {role === 'host' && (
                <span className="px-2 py-0.5 rounded bg-indigo-600/90 text-[11px] font-medium text-white">
                  會議主席
                </span>
              )}
              {screenSharing && (
                <span className="px-2 py-0.5 rounded bg-emerald-600/90 text-[11px] font-medium text-white flex items-center gap-1">
                  <Monitor className="w-3 h-3" />
                  簡報共享中
                </span>
              )}
            </div>
          )}

          {!hideOverlayText && handRaised && (
            <div className="absolute top-2.5 right-2.5 z-10 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[11px] font-semibold flex items-center gap-1">
              <Hand className="w-3 h-3" />
              舉手發言
            </div>
          )}

          {/* Bottom nameplate (frameless pure reversed-white text) */}
          {!hideOverlayText && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-3 pt-8 pb-2.5 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-end justify-between gap-2 text-xs">
              <div className="truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                <span className="font-bold text-white">
                  {displayName}
                  {isLocal ? '（我）' : ''}
                </span>
                <span className="text-white/95 ml-1.5 text-[11px] font-semibold">
                  {title}
                  {micMuted ? ' · 靜音' : ''}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                {micMuted ? (
                  <MicOff className="w-3.5 h-3.5 text-white/90" />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-white" />
                )}
                {camOff && !screenSharing && <VideoOff className="w-3.5 h-3.5 text-white/85" />}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const ExecutiveBoardroomView: React.FC<ExecutiveBoardroomViewProps> = ({
  initialRoomId,
  companyKey: propCompanyKey,
  companyName: propCompanyName,
  defaultDisplayName,
  defaultTitle,
  isHqAdmin: propIsHqAdmin,
  onExit,
  onOpenBreakfastSystem,
}) => {
  const [activeTab, setActiveTab] = useState<'lobby' | 'replays' | 'archives' | 'billing'>('lobby');
  const [replayModalOpen, setReplayModalOpen] = useState(false);
  const [replayInitialId, setReplayInitialId] = useState<string | null>(null);
  const [personalBundleOpen, setPersonalBundleOpen] = useState(false);
  const [recordingCount, setRecordingCount] = useState(0);
  const [subscription, setSubscription] = useState<BoardroomSubscriptionSnapshot | null>(null);
  const [isHqAdmin, setIsHqAdmin] = useState(Boolean(propIsHqAdmin));
  const [canDispatchErpTodo, setCanDispatchErpTodo] = useState(false);
  const [erpTargetMid, setErpTargetMid] = useState<string | null>(null);
  const [sfuProviders, setSfuProviders] = useState<SfuProvidersStatus | null>(null);

  // Breakfast POS-style UI state (24 themes, large text, passcode Page Edit Mode, pure built-in 1-12 person live system)
  const boardroomPos = useStudioPosState(
    'boardroom_pos',
    {
      systemTitle: '企業高管 AI 會議室',
      subtitle: '精簡大字順手操作 · 24 色主題 · 1～12 人獨立同步視訊 · AI 紀要直寫 ERP',
      defaultRoomTitle: '本週高管營運策略與目標檢討會',
      tabLabels: {
        lobby: '高管面板',
        stage: '6吋舞台',
        catalog: '卡片牆',
        replays: '錄影回放',
        archives: 'AI紀要',
        billing: '月租方案',
        invite: '掃碼邀請',
      },
    },
    'midnight'
  );
  const [showAdvancedSfuSetup, setShowAdvancedSfuSetup] = useState(false);
  // Senior-friendly ultra-simple video mode (enabled by default; 1-tap toggle to Pro Mode anytime)
  const [seniorSimpleMode, setSeniorSimpleModeState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('boardroom_senior_simple_mode_v1');
      if (saved === 'false') return false;
      return true;
    } catch {
      return true;
    }
  });
  const setSeniorSimpleMode = useCallback((next: boolean) => {
    setSeniorSimpleModeState(next);
    try {
      localStorage.setItem('boardroom_senior_simple_mode_v1', next ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Lobby form state
  const [meetingTitle, setMeetingTitle] = useState(
    () => boardroomPos.config.defaultRoomTitle || '本週高管營運策略與目標檢討會'
  );
  const [agendaText, setAgendaText] = useState(
    '本週各事業群業績與毛利結構\n關鍵專案瓶頸與跨部門協作\n下週優先行動決議與 ERP 派工'
  );
  const [hostName, setHostName] = useState(defaultDisplayName || '林執行長');
  const [hostTitle, setHostTitle] = useState(defaultTitle || '執行長 / 總經理');
  const [hostDept, setHostDept] = useState('總經理室');
  const [hostAgendaTopic, setHostAgendaTopic] = useState('本週集團業績毛利總覽與優先資源決議');
  const [sfuPref, setSfuPref] = useState<LiveSfuEnginePreference>('auto');
  const [optWatermark, setOptWatermark] = useState(true);
  const [optWaitingRoom, setOptWaitingRoom] = useState(false);
  const [optRoomLocked, setOptRoomLocked] = useState(false);

  const [joinRoomCode, setJoinRoomCode] = useState(() => extractBoardroomCode(initialRoomId || ''));
  const [joinName, setJoinName] = useState(defaultDisplayName || '王副總');
  const [joinTitle, setJoinTitle] = useState(defaultTitle || '營運副總');
  const [joinDept, setJoinDept] = useState('營運管理部');
  const [joinAgendaTopic, setJoinAgendaTopic] = useState('');
  const [showCreateForInvitee, setShowCreateForInvitee] = useState(false);

  // Live meeting state
  const [room, setRoom] = useState<BoardroomState | null>(null);
  const [myPeerId, setMyPeerId] = useState<string | null>(null);
  const [waitingState, setWaitingState] = useState<{ roomId: string; title: string; hostName: string } | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedRoomIdOnly, setCopiedRoomIdOnly] = useState(false);
  const [copiedFullInvite, setCopiedFullInvite] = useState(false);

  // Executive POS Panel vs Catalog Grid vs Crisp 6-Inch Stage View
  const [stageViewMode, setStageViewMode] = useState<'pos' | 'catalog' | 'stage'>('pos');
  const [pinnedPeerId, setPinnedPeerId] = useState<string | null>(null);
  const [directTaskReceipts, setDirectTaskReceipts] = useState<DirectTaskReceipt[]>([]);

  // Media state
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [videoQuality, setVideoQuality] = useState<BoardroomQualityId>('fhd_1080p');
  const [switchingQuality, setSwitchingQuality] = useState(false);
  const [liveResolutionLabel, setLiveResolutionLabel] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  // Mobile 403 Prevention & Public Host Switching + QR Invite Modal
  const mobileEnv = useMemo(() => detectMobileBrowserEnv(), []);
  const [copiedMobileBrowserLink, setCopiedMobileBrowserLink] = useState(false);
  const [disconnectedPrompt, setDisconnectedPrompt] = useState<{
    roomId: string;
    origin: string;
    wasHost: boolean;
  } | null>(null);
  const isPrivateDevHost = useMemo(() => isPrivateAiStudioDevHost(), []);
  const sharedPreviewOrigin = useMemo(() => deriveSharedPreviewOrigin(), []);
  // Default to official public host (Render / custom domain) so mobile phones connect directly without 403
  const [serverHostMode, setServerHostMode] = useState<'current' | 'shared_preview' | 'public_custom'>('public_custom');
  const [activeRoomOrigin, setActiveRoomOrigin] = useState<string | null>(null);
  const [roomPreview, setRoomPreview] = useState<BoardroomRoomPreview | null>(null);
  const [roomPreviewTick, setRoomPreviewTick] = useState(0);
  const [publicOriginInput, setPublicOriginInput] = useState<string>(() =>
    loadSavedPublicBoardroomOrigin()
  );
  const [qrInviteOpen, setQrInviteOpen] = useState(false);
  const [qrInviteDataUrl, setQrInviteDataUrl] = useState<string | null>(null);
  const [lineExternalBrowser, setLineExternalBrowser] = useState(true);

  const selectServerHostMode = useCallback((mode: 'current' | 'shared_preview' | 'public_custom') => {
    setServerHostMode(mode);
  }, []);

  const effectiveSocketOrigin = useMemo(() => {
    if (typeof window === 'undefined') return OFFICIAL_SHARED_APP_URL;
    if (!isPrivateDevHost || serverHostMode === 'current') {
      return window.location.origin;
    }
    if (serverHostMode === 'shared_preview') {
      return sharedPreviewOrigin;
    }
    return normalizeBoardroomOrigin(publicOriginInput) || OFFICIAL_SHARED_APP_URL;
  }, [isPrivateDevHost, serverHostMode, sharedPreviewOrigin, publicOriginInput]);

  // Shareable invite origin ALWAYS matches the exact server hosting the active room (preventing cross-server "查無會議室")
  const shareableBaseOrigin = useMemo(() => {
    if (typeof window === 'undefined') return OFFICIAL_SHARED_APP_URL;
    if (room && activeRoomOrigin) {
      return activeRoomOrigin;
    }
    if (effectiveSocketOrigin) {
      return effectiveSocketOrigin;
    }
    return window.location.origin;
  }, [room, activeRoomOrigin, effectiveSocketOrigin]);

  const isActiveRoomOnPrivateDev = useMemo(() => {
    if (!shareableBaseOrigin) return false;
    return /:\/\/(ais-dev-|localhost\b|127\.0\.0\.1\b)/i.test(shareableBaseOrigin);
  }, [shareableBaseOrigin]);

  useEffect(() => {
    const normalized = normalizeBoardroomOrigin(publicOriginInput);
    if (normalized && !/ais-dev-/i.test(normalized)) {
      try {
        localStorage.setItem(BOARDROOM_PUBLIC_ORIGIN_KEY, normalized);
      } catch {
        // ignore storage errors
      }
    }
  }, [publicOriginInput]);

  // Live pre-join check for joinRoomCode so invitees immediately see room title, host & status before clicking Join
  useEffect(() => {
    if (room || waitingState) return;
    const cleanCode = extractBoardroomCode(joinRoomCode);
    if (!cleanCode || !/^(EXEC-[A-Z0-9]{4,}|[A-Z0-9]{6})$/i.test(cleanCode)) {
      setRoomPreview(null);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setRoomPreview((prev) => ({
      checked: prev?.roomId === cleanCode ? prev.checked : false,
      loading: true,
      exists: prev?.roomId === cleanCode ? prev.exists : false,
      roomId: cleanCode,
      title: prev?.roomId === cleanCode ? prev.title : undefined,
      hostName: prev?.roomId === cleanCode ? prev.hostName : undefined,
      participantCount: prev?.roomId === cleanCode ? prev.participantCount : undefined,
      maxParticipants: prev?.roomId === cleanCode ? prev.maxParticipants : undefined,
      roomLocked: prev?.roomId === cleanCode ? prev.roomLocked : undefined,
      waitingRoomEnabled: prev?.roomId === cleanCode ? prev.waitingRoomEnabled : undefined,
    }));
    const timer = window.setTimeout(() => {
      fetch(`${effectiveSocketOrigin}/api/boardroom/rooms/${encodeURIComponent(cleanCode)}`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled) return;
          if (data && data.exists) {
            setRoomPreview({
              checked: true,
              loading: false,
              exists: true,
              roomId: data.roomId || cleanCode,
              title: data.title,
              hostName: data.hostName,
              participantCount: typeof data.participantCount === 'number' ? data.participantCount : 1,
              maxParticipants:
                typeof data.maxParticipants === 'number'
                  ? Math.min(12, data.maxParticipants)
                  : 12,
              roomLocked: Boolean(data.roomLocked),
              waitingRoomEnabled: Boolean(data.waitingRoomEnabled),
            });
          } else {
            setRoomPreview({
              checked: true,
              loading: false,
              exists: false,
              roomId: cleanCode,
            });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setRoomPreview({
              checked: true,
              loading: false,
              exists: false,
              roomId: cleanCode,
            });
          }
        });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [joinRoomCode, effectiveSocketOrigin, room, waitingState, roomPreviewTick]);

  const mobileShareUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('portal', 'boardroom');
    if (room?.roomId) {
      params.set('room', room.roomId);
    } else if (joinRoomCode.trim()) {
      params.set('room', extractBoardroomCode(joinRoomCode));
    }
    if (lineExternalBrowser) {
      params.set('openExternalBrowser', '1');
    }
    return `${shareableBaseOrigin}/?${params.toString()}`;
  }, [shareableBaseOrigin, room?.roomId, joinRoomCode, lineExternalBrowser]);

  useEffect(() => {
    if (!qrInviteOpen) return;
    let cancelled = false;
    QRCode.toDataURL(mobileShareUrl, {
      width: 260,
      margin: 2,
      color: { dark: '#0B0C0E', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrInviteDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrInviteDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [qrInviteOpen, mobileShareUrl]);

  // Side rail tabs
  const [railTab, setRailTab] = useState<'ai' | 'breakout' | 'security'>('ai');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [breakoutRemainSec, setBreakoutRemainSec] = useState<number | null>(null);

  // Breakout editor
  const [breakoutMinutes, setBreakoutMinutes] = useState(15);
  const [breakoutDraft, setBreakoutDraft] = useState<BoardroomBreakoutRoom[]>([
    { id: 'grp-a', name: 'A 組｜財務與毛利優化組', topic: '成本結構、現金流與預算配比' },
    { id: 'grp-b', name: 'B 組｜業務衝刺與市場組', topic: '月度業績目標、大客戶推進與通路策略' },
    { id: 'grp-c', name: 'C 組｜供應鏈與營運執行組', topic: '交期控管、庫存週轉與跨部門協作' },
  ]);
  const [broadcastInput, setBroadcastInput] = useState('');

  // Live Speech Recognition + Transcript + Gemini AI Minutes
  const [speechActive, setSpeechActive] = useState(false);
  const [interimSpeech, setInterimSpeech] = useState('');
  const [manualNoteInput, setManualNoteInput] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [activeMinutes, setActiveMinutes] = useState<BoardroomArchive | null>(null);
  const [selectedActionIds, setSelectedActionIds] = useState<Record<string, boolean>>({});
  const [dispatchingTodos, setDispatchingTodos] = useState(false);
  const [dispatchResultMsg, setDispatchResultMsg] = useState<string | null>(null);

  // Archives
  const [archives, setArchives] = useState<BoardroomArchive[]>([]);
  const [loadingArchives, setLoadingArchives] = useState(false);
  const [expandedArchiveId, setExpandedArchiveId] = useState<string | null>(null);
  const [videoTunerOpen, setVideoTunerOpen] = useState(false);
  const [videoTunerState, setVideoTunerState] = useState<VideoTunerState>(() => ({
    ...DEFAULT_VIDEO_TUNER_STATE,
  }));
  const [cinemaStageMode, setCinemaStageMode] = useState(false);
  const [cinemaShowRail, setCinemaShowRail] = useState(false);
  const [compactSixInchMode, setCompactSixInchMode] = useState(true);
  const [compactOrientation, setCompactOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [stageTextExpanded, setStageTextExpanded] = useState(false);
  const [stageSideRailOpen, setStageSideRailOpen] = useState(false);
  // Mobile (< lg) 4-edge three-line (☰) collapsible menus: Top / Bottom / Left / Right
  const [mobileEdgeTop, setMobileEdgeTop] = useState(false);
  const [mobileEdgeBottom, setMobileEdgeBottom] = useState(false);
  const [mobileEdgeLeft, setMobileEdgeLeft] = useState(false);
  const [mobileEdgeRight, setMobileEdgeRight] = useState(false);
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [voiceDspConfig, setVoiceDspConfig] = useState<VoiceDspConfig>(() => ({
    ...DEFAULT_VOICE_DSP_CONFIG,
  }));
  const localTunerVideoFilter = useMemo(
    () => buildTunerVideoFilter(videoTunerState),
    [videoTunerState]
  );
  const remoteCinemaVideoFilter = useMemo(
    () => buildCinemaStageRemoteFilter(cinemaStageMode, videoTunerState),
    [cinemaStageMode, videoTunerState]
  );
  const [cameraFacingMode, setCameraFacingMode] = useState<'user' | 'environment'>('user');
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [cameraSwitchNotice, setCameraSwitchNotice] = useState<string | null>(null);
  const cameraSwitchNoticeTimerRef = useRef<number | null>(null);

  // Refs for WebSocket, P2P, SFU, Speech
  const wsRef = useRef<WebSocket | null>(null);
  const wsAttemptIdRef = useRef(0);
  const wsHeartbeatTimerRef = useRef<number | null>(null);
  const wsConnectTimeoutRef = useRef<number | null>(null);
  const hostTokenRef = useRef<string | null>(null);
  const sfuRef = useRef<UnifiedSfuTransport | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamsRef = useRef<Record<string, MediaStream>>({});
  const voiceDspRef = useRef<VoiceCleanDspSession | null>(null);
  const voiceDspConfigRef = useRef<VoiceDspConfig>(voiceDspConfig);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const speechRecRef = useRef<any>(null);
  const myPeerIdRef = useRef<string | null>(null);
  const roomRef = useRef<BoardroomState | null>(null);
  const videoQualityRef = useRef<BoardroomQualityId>(videoQuality);

  const companyKey = subscription?.companyKey || propCompanyKey || 'EXEC-DEMO-CORP';
  const companyName = subscription?.companyName || propCompanyName || '高管測試企業';

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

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

  const getBoardroomRecordingSources = useCallback((): RecordingVideoSource[] => {
    const sources: RecordingVideoSource[] = [];
    const curRoom = roomRef.current;
    const myId = myPeerIdRef.current;
    const remotes = remoteStreamsRef.current;

    // Prioritize remote participants first so partners appear prominently
    for (const [peerId, stream] of Object.entries(remotes)) {
      if (!stream) continue;
      const p = curRoom?.participants.find((item) => item.peerId === peerId);
      sources.push({
        id: `remote-${peerId}`,
        label: p?.displayName || '與會夥伴',
        stream,
        mirror: false,
      });
    }

    if (localStreamRef.current) {
      const meObj = curRoom?.participants.find((item) => item.peerId === myId);
      sources.push({
        id: 'local-self',
        label: meObj?.displayName ? `${meObj.displayName} (我)` : `${hostName || '我'} (我)`,
        stream: localStreamRef.current,
        mirror: cameraFacingMode === 'user' && !screenSharing,
      });
    }
    return sources;
  }, [hostName, cameraFacingMode, screenSharing]);

  const sessionRecorder = useSessionRecorder(getBoardroomRecordingSources);
  const sessionRecorderRef = useRef(sessionRecorder);
  sessionRecorderRef.current = sessionRecorder;

  const handleStartBoardroomRecording = useCallback(() => {
    const curRoom = roomRef.current;
    const participantNames = curRoom
      ? curRoom.participants.map((p) => p.displayName).filter(Boolean)
      : [hostName || '主持人'];
    void sessionRecorder.startRecording({
      title: curRoom?.title || meetingTitle || (seniorSimpleMode ? '親友視訊通話' : '高管視訊會議'),
      sourceType: seniorSimpleMode ? 'senior_call' : 'boardroom',
      roomId: curRoom?.roomId || 'ROOM',
      hostName: hostName || '主持人',
      participantNames,
    });
  }, [sessionRecorder, meetingTitle, seniorSimpleMode, hostName]);

  useEffect(() => {
    myPeerIdRef.current = myPeerId;
  }, [myPeerId]);

  const loadSubscription = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (propCompanyKey) qs.set('companyKey', propCompanyKey);
      if (propCompanyName) qs.set('companyName', propCompanyName);
      const resp = await fetch(`/api/boardroom/subscription/me?${qs.toString()}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        setSubscription(data.snapshot);
        setIsHqAdmin(Boolean(data.isHqAdmin || propIsHqAdmin));
        setCanDispatchErpTodo(Boolean(data.canDispatchErpTodo));
        setErpTargetMid(data.erpTargetMid || null);
      }
    } catch {
      // ignore
    }
  }, [propCompanyKey, propCompanyName, propIsHqAdmin]);

  const loadArchives = useCallback(async () => {
    setLoadingArchives(true);
    try {
      const resp = await fetch(`/api/boardroom/archives?companyKey=${encodeURIComponent(companyKey)}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        setArchives(data.archives || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingArchives(false);
    }
  }, [companyKey]);

  useEffect(() => {
    void loadSubscription();
    void fetchSfuProvidersStatus().then((s) => setSfuProviders(s));
  }, [loadSubscription]);

  useEffect(() => {
    if (activeTab === 'archives') {
      void loadArchives();
    }
  }, [activeTab, loadArchives]);

  // Meeting elapsed timer & breakout countdown
  useEffect(() => {
    if (!room) {
      setElapsedSec(0);
      setBreakoutRemainSec(null);
      return;
    }
    const tick = () => {
      const started = new Date(room.createdAt).getTime();
      setElapsedSec(Math.max(0, Math.floor((Date.now() - started) / 1000)));
      if (room.breakoutActive && room.breakoutEndsAt) {
        const left = Math.max(0, Math.floor((new Date(room.breakoutEndsAt).getTime() - Date.now()) / 1000));
        setBreakoutRemainSec(left);
      } else {
        setBreakoutRemainSec(null);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [room]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const stopSpeechRecognition = useCallback(() => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.onend = null;
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    setSpeechActive(false);
    setInterimSpeech('');
  }, []);

  const cleanupMeetingResources = useCallback(async () => {
    if (sessionRecorderRef.current.isRecording) {
      await sessionRecorderRef.current.stopAndSaveRecording().catch(() => null);
    }
    stopSpeechRecognition();
    if (wsHeartbeatTimerRef.current !== null) {
      window.clearInterval(wsHeartbeatTimerRef.current);
      wsHeartbeatTimerRef.current = null;
    }
    if (wsConnectTimeoutRef.current !== null) {
      window.clearTimeout(wsConnectTimeoutRef.current);
      wsConnectTimeoutRef.current = null;
    }
    if (sfuRef.current) {
      await sfuRef.current.close().catch(() => {});
      sfuRef.current = null;
    }
    peerConnectionsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {
        // ignore
      }
    });
    peerConnectionsRef.current.clear();
    pendingIceCandidatesRef.current.clear();

    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    if (cameraTrackRef.current) {
      cameraTrackRef.current.stop();
      cameraTrackRef.current = null;
    }
    if (voiceDspRef.current) {
      voiceDspRef.current.dispose(true);
      voiceDspRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setRemoteStreams({});
    setScreenSharing(false);
    setMicMuted(false);
    setCamOff(false);
    setCameraFacingMode('user');
    setSwitchingCamera(false);
    setCameraSwitchNotice(null);
    setPinnedPeerId(null);
    setDirectTaskReceipts([]);
    setActiveRoomOrigin(null);
    if (wsRef.current) {
      try {
        wsRef.current.onopen = null;
        wsRef.current.onmessage = null;
        wsRef.current.onerror = null;
        wsRef.current.onclose = null;
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, [stopSpeechRecognition]);

  useEffect(() => {
    return () => {
      void cleanupMeetingResources();
    };
  }, [cleanupMeetingResources]);

  useEffect(() => {
    videoQualityRef.current = videoQuality;
  }, [videoQuality]);

  // Poll live actual outbound/inbound resolution & RTT every 3 seconds while in meeting
  useEffect(() => {
    if (!room) {
      setLiveResolutionLabel(null);
      return;
    }
    const poll = async () => {
      try {
        if (sfuRef.current) {
          const st = await sfuRef.current.getLiveStats();
          if (st.resolution) {
            setLiveResolutionLabel(st.rttMs !== null ? `${st.resolution} · ${st.rttMs}ms` : st.resolution);
            return;
          }
        }
        const vTrack = localStreamRef.current?.getVideoTracks()[0];
        if (vTrack && typeof vTrack.getSettings === 'function') {
          const s = vTrack.getSettings();
          if (s.width && s.height) {
            const fps = s.frameRate ? ` · ${Math.round(s.frameRate)}fps` : '';
            setLiveResolutionLabel(`${s.width}×${s.height}${fps}`);
          }
        }
      } catch {
        // ignore transient stats error
      }
    };
    void poll();
    const id = window.setInterval(() => void poll(), 3000);
    return () => window.clearInterval(id);
  }, [room]);

  const acquireLocalMedia = useCallback(
    async (options?: { skipMedia?: boolean }): Promise<MediaStream | null> => {
      if (options?.skipMedia) {
        setNoticeBanner('已以「免鏡頭純聆聽模式」快速入座，可隨時檢視簡報與收聽語音。');
        setCamOff(true);
        setMicMuted(true);
        return null;
      }

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setNoticeBanner(
          mobileEnv.inAppName
            ? `偵測到 ${mobileEnv.inAppName} 內建瀏覽器限制鏡頭權限，已自動改用純聆聽觀看模式連線；如需開鏡頭請改用 Safari／Chrome 開啟。`
            : '目前瀏覽器環境無法啟用鏡頭與麥克風，您已自動進入純聆聽與觀看模式。'
        );
        setCamOff(true);
        setMicMuted(true);
        return null;
      }

      const cfg = BOARDROOM_QUALITY_PRESETS[videoQualityRef.current];
      const useMobileSafeProfile = mobileEnv.isMobile;
      const mediaTimeoutMs = useMobileSafeProfile ? 6500 : 9000;

      const wrapAudioIfDesktop = (stream: MediaStream): MediaStream => {
        // On iOS/Android mobile browsers, use native hardware AEC directly instead of WebAudio MediaStreamDestination
        // to avoid suspended AudioContext / silent microphone glitches.
        if (useMobileSafeProfile) {
          return stream;
        }
        const rawAudio = stream.getAudioTracks()[0];
        if (!rawAudio) return stream;
        try {
          if (voiceDspRef.current) {
            voiceDspRef.current.dispose(true);
          }
          const dsp = new VoiceCleanDspSession(rawAudio, voiceDspConfigRef.current);
          voiceDspRef.current = dsp;
          return new MediaStream([...stream.getVideoTracks(), dsp.outputTrack]);
        } catch {
          return stream;
        }
      };

      const applyVideoStream = (stream: MediaStream) => {
        const vTrack = stream.getVideoTracks()[0] || null;
        if (vTrack) {
          try {
            if ('contentHint' in vTrack) {
              (vTrack as MediaStreamTrack & { contentHint: string }).contentHint = cfg.contentHint;
            }
          } catch {
            // ignore
          }
        }
        const outboundStream = wrapAudioIfDesktop(stream);
        cameraTrackRef.current = vTrack;
        localStreamRef.current = outboundStream;
        setLocalStream(outboundStream);
        setMicMuted(outboundStream.getAudioTracks().length === 0);
        setCamOff(outboundStream.getVideoTracks().length === 0);
        return outboundStream;
      };

      // Tier 1: High-clarity anti-motion-blur 60fps/30fps HD constraints (mobile & desktop) with strict timeout
      try {
        const stream = await withPromiseTimeout(
          navigator.mediaDevices.getUserMedia(
            useMobileSafeProfile
              ? {
                  audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                  },
                  video: {
                    facingMode: 'user',
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    frameRate: { ideal: 60, min: 30 },
                  },
                }
              : {
                  audio: buildCleanAudioConstraints(
                    voiceDspConfigRef.current.mode,
                    voiceDspConfigRef.current.deviceId
                  ),
                  video: {
                    width: { ideal: cfg.width },
                    height: { ideal: cfg.height },
                    frameRate: { ideal: cfg.frameRate, min: 30 },
                  },
                }
          ),
          mediaTimeoutMs,
          'getUserMedia-primary'
        );
        return applyVideoStream(stream);
      } catch {
        // Tier 2: Crisp 720p30 fallback before unconstrained fallback (prevents OverconstrainedError while keeping sharp motion)
        try {
          const basicStream = await withPromiseTimeout(
            navigator.mediaDevices.getUserMedia({
              video: useMobileSafeProfile
                ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }
                : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
              audio: true,
            }),
            5000,
            'getUserMedia-basic'
          );
          return applyVideoStream(basicStream);
        } catch {
          // Tier 3: Audio-only fallback
          try {
            const audioOnly = await withPromiseTimeout(
              navigator.mediaDevices.getUserMedia(
                useMobileSafeProfile
                  ? { audio: true }
                  : {
                      audio: buildCleanAudioConstraints(
                        voiceDspConfigRef.current.mode,
                        voiceDspConfigRef.current.deviceId
                      ),
                    }
              ),
              4500,
              'getUserMedia-audio'
            );
            const outboundAudio = wrapAudioIfDesktop(audioOnly);
            localStreamRef.current = outboundAudio;
            setLocalStream(outboundAudio);
            setMicMuted(false);
            setCamOff(true);
            setNoticeBanner('已切換為「語音入座模式」（未啟用鏡頭，可正常通話與觀看簡報）。');
            return outboundAudio;
          } catch {
            // Tier 4: Listen/Viewer-only mode so WebSocket connection NEVER stalls on denied permissions
            setNoticeBanner('未取得麥克風或攝影機權限，您已自動進入純聆聽與觀看模式。');
            setCamOff(true);
            setMicMuted(true);
            return null;
          }
        }
      }
    },
    [mobileEnv.inAppName, mobileEnv.isMobile]
  );

  // Mesh P2P helper (supports listen-only guests without cam/mic & Safari empty evt.streams)
  const ensurePeerConnection = useCallback(
    (remotePeerId: string, addRecvTransceivers = false): RTCPeerConnection => {
      const existing = peerConnectionsRef.current.get(remotePeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
        preferBoardroomLowLatencyCodec(pc);
        void applyP2pVideoSenderQuality(pc, BOARDROOM_QUALITY_PRESETS[videoQualityRef.current]);
      }
      if (addRecvTransceivers) {
        if (!stream || stream.getAudioTracks().length === 0) {
          try {
            pc.addTransceiver('audio', { direction: 'recvonly' });
          } catch {
            // ignore
          }
        }
        if (!stream || stream.getVideoTracks().length === 0) {
          try {
            pc.addTransceiver('video', { direction: 'recvonly' });
          } catch {
            // ignore
          }
        }
      }
      pc.onicecandidate = (evt) => {
        if (evt.candidate) {
          sendWs({
            type: 'webrtc:signal',
            targetPeerId: remotePeerId,
            signal: { candidate: evt.candidate },
          });
        }
      };
      pc.ontrack = (evt) => {
        applyBoardroomLowLatencyReceiver(evt.receiver);
        const incomingStream = evt.streams[0];
        if (incomingStream) {
          setRemoteStreams((prev) => ({ ...prev, [remotePeerId]: incomingStream }));
        } else if (evt.track) {
          setRemoteStreams((prev) => {
            const existingStream = prev[remotePeerId];
            const nextStream = existingStream
              ? new MediaStream([
                  ...existingStream.getTracks().filter((t) => t.id !== evt.track.id),
                  evt.track,
                ])
              : new MediaStream([evt.track]);
            return { ...prev, [remotePeerId]: nextStream };
          });
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          preferBoardroomLowLatencyCodec(pc);
          void applyP2pVideoSenderQuality(pc, BOARDROOM_QUALITY_PRESETS[videoQualityRef.current]);
        }
        if (pc.connectionState === 'closed' || pc.connectionState === 'failed') {
          peerConnectionsRef.current.delete(remotePeerId);
        }
      };
      peerConnectionsRef.current.set(remotePeerId, pc);
      return pc;
    },
    [sendWs]
  );

  const attachMediaTransport = useCallback(
    async (
      nextRoom: BoardroomState,
      peerId: string,
      stream: MediaStream | null,
      roomApiOrigin?: string
    ) => {
      const resolvedApiOrigin = roomApiOrigin || effectiveSocketOrigin;
      const activeProfile = BOARDROOM_QUALITY_PRESETS[videoQualityRef.current];
      if (nextRoom.sfuEngine === 'mesh') {
        // Mesh P2P: initiate offers to existing active participants (with recvonly transceivers for camless guests)
        for (const p of nextRoom.participants) {
          if (p.peerId === peerId) continue;
          const pc = ensurePeerConnection(p.peerId, true);
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            void applyP2pVideoSenderQuality(pc, activeProfile);
            sendWs({
              type: 'webrtc:signal',
              targetPeerId: p.peerId,
              signal: { sdp: pc.localDescription },
            });
          } catch {
            // ignore
          }
        }
        return;
      }

      if (sfuRef.current) {
        await sfuRef.current.close().catch(() => {});
        sfuRef.current = null;
      }

      if (nextRoom.sfuEngine === 'livekit') {
        const lk = new LiveKitSfuTransport({
          apiOrigin: resolvedApiOrigin,
          roomId: nextRoom.roomId,
          peerId,
          initialEncodingProfile: activeProfile,
          onRemoteStreamsChange: (streams) => setRemoteStreams(streams),
          onError: (msg) => setNoticeBanner(`LiveKit SFU 提示：${msg}`),
        });
        sfuRef.current = lk;
        if (stream) {
          await lk.publishLocalStream(stream).catch(() => {});
        }
      } else if (nextRoom.sfuEngine === 'cloudflare') {
        const cf = new CloudflareRealtimeSfuTransport({
          apiOrigin: resolvedApiOrigin,
          roomId: nextRoom.roomId,
          peerId,
          initialEncodingProfile: activeProfile,
          onRemoteStreamsChange: (streams) => setRemoteStreams(streams),
          onPublishedTracks: (sessionId, tracks) => {
            sendWs({ type: 'sfu:cf_tracks', sessionId, tracks });
          },
          onError: (msg) => setNoticeBanner(`Cloudflare SFU 提示：${msg}`),
        });
        sfuRef.current = cf;
        if (stream) {
          await cf.publishLocalStream(stream).catch(() => {});
        }
        // Pull existing published tracks
        const bundles: Record<string, CloudflarePeerTrackBundle> = {};
        Object.entries(nextRoom.cloudflareTracks || {}).forEach(([pid, bundle]) => {
          bundles[pid] = {
            peerId: pid,
            sessionId: bundle.sessionId,
            tracks: bundle.tracks.map((t) => ({
              trackName: t.trackName,
              kind: t.kind === 'audio' ? 'audio' : 'video',
            })),
            updatedAt: new Date().toISOString(),
          };
        });
        cf.syncCloudflareTracks(bundles, peerId);
      }
    },
    [effectiveSocketOrigin, ensurePeerConnection, sendWs]
  );

  const openBoardroomSocket = useCallback(
    async (
      mode: 'create' | 'join',
      overrideOrigin?: string,
      explicitRoomCode?: string,
      options?: { skipMedia?: boolean; retriedSameOrigin?: boolean; reconnectHostToken?: string | null }
    ) => {
      setErrorBanner(null);
      setNoticeBanner(null);
      setDisconnectedPrompt(null);
      const rawCode = explicitRoomCode !== undefined ? explicitRoomCode : joinRoomCode;
      const cleanedJoinCode = extractBoardroomCode(rawCode);
      if (mode === 'join' && !cleanedJoinCode) {
        setErrorBanner('請先輸入或貼上會議室代碼（例：EXEC-8A3F2B）或完整邀請連結。');
        return;
      }
      if (mode === 'join' && cleanedJoinCode !== joinRoomCode) {
        setJoinRoomCode(cleanedJoinCode);
      }

      const attemptId = ++wsAttemptIdRef.current;
      setConnecting(true);
      await cleanupMeetingResources();
      if (attemptId !== wsAttemptIdRef.current) return;

      const stream = await acquireLocalMedia({ skipMedia: options?.skipMedia });
      if (attemptId !== wsAttemptIdRef.current) return;

      const rawOrigin = overrideOrigin || effectiveSocketOrigin;
      const targetOrigin =
        rawOrigin && normalizeBoardroomOrigin(rawOrigin)
          ? normalizeBoardroomOrigin(rawOrigin)!
          : window.location.origin;
      const parsedTarget = new URL(targetOrigin);
      const protocol = parsedTarget.protocol === 'https:' ? 'wss:' : 'ws:';

      let ws: WebSocket;
      try {
        ws = new WebSocket(`${protocol}//${parsedTarget.host}/ws/boardroom`);
      } catch {
        setConnecting(false);
        setErrorBanner('無法建立會議室安全連線（WebSocket），請改用 Safari 或 Chrome 瀏覽器開啟。');
        return;
      }
      wsRef.current = ws;

      let joinedInAttempt = false;
      let endedGracefully = false;
      let handledFailure = false;

      const clearConnectWatchdog = () => {
        if (wsConnectTimeoutRef.current !== null) {
          window.clearTimeout(wsConnectTimeoutRef.current);
          wsConnectTimeoutRef.current = null;
        }
      };

      const failPreJoin = (reasonText: string, allowSameOriginFallback: boolean) => {
        if (handledFailure || attemptId !== wsAttemptIdRef.current) return;
        handledFailure = true;
        clearConnectWatchdog();
        if (wsHeartbeatTimerRef.current !== null) {
          window.clearInterval(wsHeartbeatTimerRef.current);
          wsHeartbeatTimerRef.current = null;
        }
        try {
          ws.close();
        } catch {
          // ignore
        }

        const isRemote = targetOrigin !== window.location.origin;
        if (allowSameOriginFallback && isRemote && !options?.retriedSameOrigin) {
          setNoticeBanner('跨主機連線受阻，系統已自動改用目前主機重試連線...');
          void openBoardroomSocket(mode, window.location.origin, cleanedJoinCode, {
            ...options,
            retriedSameOrigin: true,
          });
          return;
        }

        setConnecting(false);
        setErrorBanner(reasonText);
      };

      // 12-second connection watchdog so mobile NEVER hangs indefinitely on "正在驗證並進入會議室..."
      wsConnectTimeoutRef.current = window.setTimeout(() => {
        if (joinedInAttempt || attemptId !== wsAttemptIdRef.current) return;
        failPreJoin(
          mobileEnv.inAppName
            ? `連線逾時（${mobileEnv.inAppName} 內建瀏覽器可能阻擋即時連線）：請點右上角改用「Safari／Chrome」開啟此網址，再重新入座。`
            : `連線會議室逾時（主機：${parsedTarget.host}）：請確認網路暢通，或改點「免鏡頭快速入座」再試一次。`,
          true
        );
      }, 12_000);

      ws.onopen = () => {
        if (attemptId !== wsAttemptIdRef.current) return;
        const initialMicMuted = !stream || stream.getAudioTracks().length === 0;
        const initialCamOff = !stream || stream.getVideoTracks().length === 0;

        if (wsHeartbeatTimerRef.current !== null) {
          window.clearInterval(wsHeartbeatTimerRef.current);
        }
        wsHeartbeatTimerRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: 'ping' }));
            } catch {
              // ignore
            }
          }
        }, 20_000);

        if (mode === 'create') {
          const agendaList = agendaText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
          ws.send(
            JSON.stringify({
              type: 'boardroom:create',
              companyKey,
              companyName,
              meetingTitle: meetingTitle.trim() || '企業高管策略例會',
              title: meetingTitle.trim() || '企業高管策略例會',
              agenda: agendaList,
              hostName: hostName.trim() || '會議主席',
              hostTitle: hostTitle.trim() || '執行長',
              hostDepartment: hostDept.trim() || '總經理室',
              agendaTopic: hostAgendaTopic.trim(),
              sfuEngine: sfuPref,
              sfuEnginePreference: sfuPref,
              watermarkEnabled: optWatermark,
              waitingRoomEnabled: optWaitingRoom,
              roomLocked: optRoomLocked,
              micMuted: initialMicMuted,
              camOff: initialCamOff,
            })
          );
        } else {
          ws.send(
            JSON.stringify({
              type: 'boardroom:join',
              roomId: cleanedJoinCode,
              displayName: joinName.trim() || '與會主管',
              title: joinTitle.trim() || '部門主管',
              department: joinDept.trim() || '營運部',
              agendaTopic: joinAgendaTopic.trim(),
              micMuted: initialMicMuted,
              camOff: initialCamOff,
              hostToken: options?.reconnectHostToken || undefined,
            })
          );
        }
      };

      ws.onmessage = async (event) => {
        if (attemptId !== wsAttemptIdRef.current) return;
        let msg: any;
        try {
          msg = JSON.parse(String(event.data || '{}'));
        } catch {
          return;
        }
        const type = String(msg.type || '');
        if (type === 'pong') return;

        if (type === 'error') {
          clearConnectWatchdog();
          handledFailure = true;
          setConnecting(false);
          setErrorBanner(msg.message || '連線會議室失敗');
          return;
        }

        if (type === 'boardroom:waiting') {
          clearConnectWatchdog();
          joinedInAttempt = true;
          setConnecting(false);
          setMyPeerId(msg.peerId);
          setActiveRoomOrigin(targetOrigin);
          setWaitingState({
            roomId: msg.roomId,
            title: msg.title,
            hostName: msg.hostName,
          });
          return;
        }

        if (type === 'boardroom:denied') {
          clearConnectWatchdog();
          endedGracefully = true;
          setWaitingState(null);
          setConnecting(false);
          setErrorBanner(msg.reason || '主席已婉拒入座申請');
          await cleanupMeetingResources();
          return;
        }

        if (type === 'boardroom:created' || type === 'boardroom:joined' || type === 'boardroom:admitted') {
          clearConnectWatchdog();
          joinedInAttempt = true;
          setConnecting(false);
          setWaitingState(null);
          setDisconnectedPrompt(null);
          setActiveRoomOrigin(targetOrigin);
          if (type === 'boardroom:created' && typeof msg.hostToken === 'string') {
            hostTokenRef.current = msg.hostToken;
          }
          const nextRoom = msg.room as BoardroomState;
          const pid = String(msg.peerId || myPeerIdRef.current || '');
          setMyPeerId(pid);
          setRoom(nextRoom);
          setBreakoutDraft(nextRoom.breakoutRooms);
          if (msg.policyNotice) {
            setNoticeBanner(msg.policyNotice);
          }
          await attachMediaTransport(nextRoom, pid, stream, targetOrigin);
          return;
        }

        if (type === 'boardroom:state') {
          const nextRoom = msg.room as BoardroomState;
          setRoom(nextRoom);
          if (sfuRef.current?.engine === 'cloudflare' && sfuRef.current.syncCloudflareTracks && myPeerIdRef.current) {
            const bundles: Record<string, CloudflarePeerTrackBundle> = {};
            Object.entries(nextRoom.cloudflareTracks || {}).forEach(([pid, bundle]) => {
              bundles[pid] = {
                peerId: pid,
                sessionId: bundle.sessionId,
                tracks: bundle.tracks.map((t) => ({
                  trackName: t.trackName,
                  kind: t.kind === 'audio' ? 'audio' : 'video',
                })),
                updatedAt: new Date().toISOString(),
              };
            });
            sfuRef.current.syncCloudflareTracks(bundles, myPeerIdRef.current);
          }
          return;
        }

        if (type === 'peer:left' && msg.peerId) {
          const leftId = String(msg.peerId);
          pendingIceCandidatesRef.current.delete(leftId);
          const pc = peerConnectionsRef.current.get(leftId);
          if (pc) {
            try {
              pc.close();
            } catch {
              // ignore
            }
            peerConnectionsRef.current.delete(leftId);
          }
          setRemoteStreams((prev) => {
            if (!(leftId in prev)) return prev;
            const next = { ...prev };
            delete next[leftId];
            return next;
          });
          return;
        }

        if ((type === 'transcript:added' || type === 'transcript:entry') && msg.entry) {
          setRoom((prev) => {
            if (!prev) return prev;
            if (prev.transcript.some((t) => t.id === msg.entry.id)) return prev;
            return { ...prev, transcript: [...prev.transcript, msg.entry].slice(-300) };
          });
          return;
        }

        if (type === 'host:force_mute') {
          const cur = localStreamRef.current;
          if (cur) {
            cur.getAudioTracks().forEach((t) => {
              t.enabled = false;
            });
          }
          setMicMuted(true);
          setNoticeBanner(
            msg.single
              ? `主席「${msg.by || '主持人'}」已將您的麥克風單獨靜音`
              : `主席「${msg.by || '主持人'}」已執行全體靜音`
          );
          return;
        }

        if (type === 'breakout:announcement' && msg.banner?.text) {
          setNoticeBanner(`【主席廣播】${msg.banner.text}`);
          return;
        }

        if (type === 'breakout:recalled' && msg.message) {
          setNoticeBanner(msg.message);
          return;
        }

        if (type === 'boardroom:ended') {
          endedGracefully = true;
          hostTokenRef.current = null;
          setNoticeBanner(msg.reason || '會議已結束');
          setRoom(null);
          setMyPeerId(null);
          await cleanupMeetingResources();
          void loadArchives();
          return;
        }

        if (type === 'webrtc:signal' && msg.fromPeerId && msg.signal) {
          const fromId = String(msg.fromPeerId);
          const pc = ensurePeerConnection(fromId);
          try {
            if (msg.signal.sdp) {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.signal.sdp));
              // Flush any early mobile ICE candidates that arrived before SDP
              const queued = pendingIceCandidatesRef.current.get(fromId);
              if (queued && queued.length > 0) {
                pendingIceCandidatesRef.current.delete(fromId);
                for (const c of queued) {
                  try {
                    await pc.addIceCandidate(new RTCIceCandidate(c));
                  } catch {
                    // ignore stale candidate
                  }
                }
              }
              if (msg.signal.sdp.type === 'offer') {
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                sendWs({
                  type: 'webrtc:signal',
                  targetPeerId: fromId,
                  signal: { sdp: pc.localDescription },
                });
              }
            } else if (msg.signal.candidate) {
              if (pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(msg.signal.candidate));
              } else {
                const list = pendingIceCandidatesRef.current.get(fromId) || [];
                if (list.length < 40) {
                  list.push(msg.signal.candidate as RTCIceCandidateInit);
                  pendingIceCandidatesRef.current.set(fromId, list);
                }
              }
            }
          } catch {
            // ignore transient signaling race
          }
        }
      };

      ws.onerror = () => {
        if (attemptId !== wsAttemptIdRef.current || endedGracefully) return;
        const isRemote = targetOrigin !== window.location.origin;
        if (!joinedInAttempt) {
          failPreJoin(
            isRemote
              ? `無法跨網域連線至公開主機 (${targetOrigin})：請點選上方「直接開啟公開站（不 403）」於公開站開啟會議室，即可讓手機／電腦同步入座！`
              : mobileEnv.inAppName
              ? `${mobileEnv.inAppName} 內建瀏覽器無法建立即時視訊連線，請點右上角改用「Safari／Chrome」開啟此連結即可入座。`
              : '無法連線至高管會議室伺服器（請確認網路暢通、網址非 ais-dev- 開發預覽站，並再試一次）。',
            true
          );
        }
      };

      ws.onclose = (ev) => {
        if (attemptId !== wsAttemptIdRef.current || endedGracefully) return;
        clearConnectWatchdog();
        if (wsHeartbeatTimerRef.current !== null) {
          window.clearInterval(wsHeartbeatTimerRef.current);
          wsHeartbeatTimerRef.current = null;
        }
        if (!joinedInAttempt) {
          const isRemote = targetOrigin !== window.location.origin;
          failPreJoin(
            isRemote
              ? `公開主機連線中斷 (${targetOrigin} · 代碼 ${ev.code || 1006})：請改由公開分享站開啟會議室。`
              : mobileEnv.inAppName
              ? `${mobileEnv.inAppName} 內建瀏覽器中斷了會議室連線（代碼 ${ev.code || 1006}），請改用「Safari／Chrome」開啟此連結。`
              : `高管會議室連線尚未完成即中斷（代碼 ${ev.code || 1006}），請點下方按鈕重新入座或改用「免鏡頭快速入座」。`,
            true
          );
          return;
        }

        // Dropped after already entering the meeting (e.g. mobile 4G/Wi-Fi switch or background sleep)
        const activeRoom = roomRef.current;
        if (activeRoom) {
          const wasHost = Boolean(hostTokenRef.current && activeRoom.hostPeerId === myPeerIdRef.current);
          setDisconnectedPrompt({
            roomId: activeRoom.roomId,
            origin: targetOrigin,
            wasHost,
          });
          setJoinRoomCode(activeRoom.roomId);
          setRoom(null);
          setWaitingState(null);
          setNoticeBanner('偵測到手機網路切換或背景休眠導致連線中斷，請點擊上方「立即重連原會議室」回到原席次。');
        }
      };
    },
    [
      acquireLocalMedia,
      agendaText,
      attachMediaTransport,
      cleanupMeetingResources,
      companyKey,
      companyName,
      effectiveSocketOrigin,
      ensurePeerConnection,
      hostAgendaTopic,
      hostDept,
      hostName,
      hostTitle,
      joinAgendaTopic,
      joinDept,
      joinName,
      joinRoomCode,
      joinTitle,
      loadArchives,
      meetingTitle,
      mobileEnv.inAppName,
      optRoomLocked,
      optWaitingRoom,
      optWatermark,
      sendWs,
      sfuPref,
    ]
  );

  // Media controls
  const toggleMic = () => {
    const nextMuted = !micMuted;
    if (voiceDspRef.current) {
      voiceDspRef.current.setEnabled(!nextMuted);
    }
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
    sendWs({ type: 'media:state', micMuted: nextMuted });
  };

  const toggleCam = () => {
    const nextOff = !camOff;
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setCamOff(nextOff);
    sendWs({ type: 'media:state', camOff: nextOff });
  };

  const applyActiveQualityToTransport = useCallback(async (profile: SfuVideoEncodingProfile) => {
    const jobs: Promise<void>[] = [];
    peerConnectionsRef.current.forEach((pc) => {
      jobs.push(applyP2pVideoSenderQuality(pc, profile));
    });
    if (sfuRef.current) {
      jobs.push(sfuRef.current.applyVideoEncodingProfile(profile).catch(() => {}));
    }
    await Promise.all(jobs);
  }, []);

  const handleChangeQuality = async (nextId: BoardroomQualityId) => {
    setVideoQuality(nextId);
    videoQualityRef.current = nextId;
    const cfg = BOARDROOM_QUALITY_PRESETS[nextId];
    if (!room) return;

    setSwitchingQuality(true);
    try {
      const activeTrack = screenSharing
        ? screenTrackRef.current
        : cameraTrackRef.current || localStreamRef.current?.getVideoTracks()[0];
      if (activeTrack) {
        try {
          if ('contentHint' in activeTrack) {
            (activeTrack as MediaStreamTrack & { contentHint: string }).contentHint =
              screenSharing ? 'detail' : cfg.contentHint;
          }
        } catch {
          // ignore
        }
        if (!screenSharing && typeof activeTrack.applyConstraints === 'function') {
          try {
            await activeTrack.applyConstraints({
              width: { ideal: cfg.width },
              height: { ideal: cfg.height },
              frameRate: { ideal: cfg.frameRate, max: cfg.frameRate },
            });
          } catch {
            // Camera may keep closest supported resolution; still boost bitrate & lock resolution
          }
        }
      }
      await applyActiveQualityToTransport(cfg);
      setNoticeBanner(`已即時調整視訊畫質為「${cfg.label}」（${cfg.specLabel} · 不斷線）`);
    } finally {
      setSwitchingQuality(false);
    }
  };

  const handleApplyBoardroomVideoTuning = async (
    next: VideoTunerState,
    notice?: string
  ) => {
    setVideoTunerState(next);
    if (!room) return;

    const activeTrack = screenSharing
      ? screenTrackRef.current
      : cameraTrackRef.current || localStreamRef.current?.getVideoTracks()[0];
    if (activeTrack) {
      try {
        if ('contentHint' in activeTrack) {
          (activeTrack as MediaStreamTrack & { contentHint: string }).contentHint =
            screenSharing ? 'detail' : next.contentHint;
        }
      } catch {
        // ignore
      }
      if (!screenSharing && typeof activeTrack.applyConstraints === 'function') {
        try {
          await activeTrack.applyConstraints({
            width: { ideal: next.width },
            height: { ideal: next.height },
            frameRate: { ideal: next.frameRate, max: next.frameRate },
          });
        } catch {
          // camera keeps closest supported mode
        }
      }
    }

    await applyActiveQualityToTransport({
      maxBitrate: next.maxBitrate,
      maxFramerate: next.frameRate,
      degradationPreference: next.degradationPreference,
      contentHint: screenSharing ? 'detail' : next.contentHint,
    });

    peerConnectionsRef.current.forEach((pc) => {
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

    if (notice) setNoticeBanner(notice);
  };

  const switchBoardroomCameraWithConstraints = async (
    videoConstraints: MediaTrackConstraints,
    state: VideoTunerState,
    notice: string
  ) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });
      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return;
      newTrack.enabled = !camOff;
      const oldCamTrack = cameraTrackRef.current;
      cameraTrackRef.current = newTrack;
      if (!screenSharing) {
        await replaceOutboundVideoTrack(newTrack, {
          maxBitrate: state.maxBitrate,
          maxFramerate: state.frameRate,
          degradationPreference: state.degradationPreference,
          contentHint: state.contentHint,
        });
      }
      if (oldCamTrack && oldCamTrack !== newTrack) {
        oldCamTrack.stop();
      }
      await handleApplyBoardroomVideoTuning(state, notice);
    } catch {
      setNoticeBanner('無法切換攝影機，請確認鏡頭未被其他程式佔用');
    }
  };

  const handleSwitchBoardroomCameraDevice = async (
    deviceId: string,
    state: VideoTunerState
  ) => {
    await switchBoardroomCameraWithConstraints(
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

  const handleResetBoardroomCameraStream = async (state: VideoTunerState) => {
    const activeCam = cameraTrackRef.current || localStreamRef.current?.getVideoTracks()?.[0];
    const currentDeviceId =
      activeCam && typeof activeCam.getSettings === 'function'
        ? activeCam.getSettings().deviceId
        : undefined;
    await switchBoardroomCameraWithConstraints(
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

  const showCameraSwitchFeedback = useCallback((msg: string) => {
    setCameraSwitchNotice(msg);
    setNoticeBanner(msg);
    if (cameraSwitchNoticeTimerRef.current) {
      window.clearTimeout(cameraSwitchNoticeTimerRef.current);
    }
    cameraSwitchNoticeTimerRef.current = window.setTimeout(() => {
      setCameraSwitchNotice(null);
    }, 5000);
  }, []);

  const handleToggleCameraFacing = async () => {
    if (switchingCamera) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      showCameraSwitchFeedback('目前瀏覽器不支援切換鏡頭功能');
      return;
    }

    const prevFacing = cameraFacingMode;
    const nextFacing: 'user' | 'environment' =
      prevFacing === 'user' ? 'environment' : 'user';
    const currentTrack =
      cameraTrackRef.current || localStreamRef.current?.getVideoTracks()?.[0] || null;
    const currentDeviceId =
      currentTrack && typeof currentTrack.getSettings === 'function'
        ? currentTrack.getSettings().deviceId
        : undefined;

    setSwitchingCamera(true);
    try {
      let videoInputs: MediaDeviceInfo[] = [];
      try {
        const allDevices = await navigator.mediaDevices.enumerateDevices();
        videoInputs = allDevices.filter((d) => d.kind === 'videoinput');
      } catch {
        // ignore enumeration error on strict privacy browsers
      }

      const acquireCamera = async (
        constraints: MediaTrackConstraints
      ): Promise<MediaStream | null> => {
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: constraints,
            audio: false,
          });
        } catch {
          return null;
        }
      };

      const targetWidth = nextFacing === 'environment' ? 1920 : videoTunerState.width || 1280;
      const targetHeight = nextFacing === 'environment' ? 1080 : videoTunerState.height || 720;

      // Attempt 1: Exact facingMode (works on phones & tablets with front+rear cameras)
      let nextStream = await acquireCamera({
        facingMode: { exact: nextFacing },
        width: { ideal: targetWidth },
        height: { ideal: targetHeight },
        frameRate: { ideal: 30 },
      });

      // Attempt 2: Some Android phones require stopping the active camera track first before opening the opposite lens
      if (!nextStream && currentTrack) {
        try {
          currentTrack.stop();
        } catch {
          // ignore
        }
        nextStream = await acquireCamera({
          facingMode: { exact: nextFacing },
          width: { ideal: targetWidth },
          height: { ideal: targetHeight },
          frameRate: { ideal: 30 },
        });
      }

      // Attempt 3: Multi-camera desktop/tablet fallback — pick a different videoinput deviceId
      if (!nextStream && videoInputs.length >= 2) {
        const otherCam =
          videoInputs.find((d) => d.deviceId && d.deviceId !== currentDeviceId) ||
          videoInputs[0];
        if (otherCam?.deviceId) {
          nextStream = await acquireCamera({
            deviceId: { exact: otherCam.deviceId },
            width: { ideal: targetWidth },
            height: { ideal: targetHeight },
            frameRate: { ideal: 30 },
          });
        }
      }

      // If switching failed (e.g., single-camera desktop PC), cleanly restore the original camera
      if (!nextStream) {
        if (!currentTrack || currentTrack.readyState === 'ended') {
          const restored = await acquireCamera({
            ...(currentDeviceId ? { deviceId: { ideal: currentDeviceId } } : {}),
            facingMode: { ideal: prevFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          });
          const restoredTrack = restored?.getVideoTracks()[0];
          if (restoredTrack) {
            restoredTrack.enabled = !camOff;
            cameraTrackRef.current = restoredTrack;
            if (!screenSharing) {
              await replaceOutboundVideoTrack(restoredTrack);
            }
          }
        }
        showCameraSwitchFeedback(
          videoInputs.length <= 1
            ? '目前裝置僅偵測到 1 顆鏡頭（用手機開啟即可一鍵切換後鏡頭幫家人拍商品）'
            : '無法切換至另一顆鏡頭，請確認鏡頭未被其他程式佔用'
        );
        return;
      }

      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return;

      // Ensure camera is turned ON so family immediately sees the shopping view
      newTrack.enabled = true;
      if (camOff) {
        setCamOff(false);
        sendWs({ type: 'media:state', camOff: false });
      }

      const oldCamTrack = cameraTrackRef.current;
      cameraTrackRef.current = newTrack;

      if (!screenSharing) {
        await replaceOutboundVideoTrack(newTrack, {
          maxBitrate: nextFacing === 'environment' ? 3_200_000 : videoTunerState.maxBitrate,
          maxFramerate: 30,
          degradationPreference: 'maintain-resolution',
          contentHint: nextFacing === 'environment' ? 'detail' : videoTunerState.contentHint,
        });
      }

      if (oldCamTrack && oldCamTrack !== newTrack) {
        try {
          oldCamTrack.stop();
        } catch {
          // ignore
        }
      }

      setCameraFacingMode(nextFacing);
      showCameraSwitchFeedback(
        nextFacing === 'environment'
          ? '已切換為後鏡頭（幫家人購物直播模式：自動關閉柔焦，商品文字價格最清晰）'
          : '已切回自拍前鏡頭（自動恢復即時回春美顏）'
      );
    } finally {
      setSwitchingCamera(false);
    }
  };

  const handleToggleBoardroomCinemaStage = async (enable: boolean) => {
    setCinemaStageMode(enable);
    setCinemaShowRail(false);
    if (enable) {
      setCompactSixInchMode(false);
      setStageViewMode('stage');
      await handleApplyBoardroomVideoTuning(
        { ...CINEMA_MASTER_PRESET_STATE },
        '已開啟「電影大銀幕」：2K/4K 電影高碼率＋GPU 光學銳化已生效'
      );
    } else {
      await handleApplyBoardroomVideoTuning(
        { ...DEFAULT_VIDEO_TUNER_STATE },
        '已返回標準高管會議視圖'
      );
    }
  };

  const handleToggleBoardroomCompactSixInch = async (enable: boolean) => {
    setCompactSixInchMode(enable);
    if (enable) {
      setCinemaStageMode(false);
      setStageViewMode('stage');
      setStageTextExpanded(false);
      setStageSideRailOpen(false);
      await handleApplyBoardroomVideoTuning(
        {
          ...videoTunerState,
          gpuSharpen: Math.max(1, videoTunerState.gpuSharpen) as 1 | 2,
        },
        '已開啟「6 吋手機清晰大舞台」：畫面如手機大小高密清晰，文字與側欄已收合，點按鈕可隨時展開！'
      );
    } else {
      setNoticeBanner('已還原全寬大舞台尺寸');
    }
  };

  const handleUpdateBoardroomVoiceDsp = async (next: VoiceDspConfig, notice?: string) => {
    voiceDspConfigRef.current = next;
    setVoiceDspConfig(next);
    if (voiceDspRef.current) {
      voiceDspRef.current.updateConfig(next);
    }
    if (notice) setNoticeBanner(notice);
  };

  const handleSwitchBoardroomMicrophone = async (deviceId: string, label: string) => {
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
      peerConnectionsRef.current.forEach((pc) => {
        const audioSender = pc.getSenders().find((s) => s.track && s.track.kind === 'audio');
        if (audioSender) {
          jobs.push(audioSender.replaceTrack(newOutTrack).catch(() => {}));
        }
      });
      if (sfuRef.current?.replaceAudioTrack) {
        jobs.push(sfuRef.current.replaceAudioTrack(newOutTrack).catch(() => {}));
      }
      await Promise.all(jobs);
      setNoticeBanner(`已切換收音麥克風：${label}（不斷線）`);
    } catch {
      setNoticeBanner('無法開啟指定麥克風，請確認裝置權限');
    }
  };

  const handleQuickBoardroomCinemaGrade = async (grade: CinemaGradeMode) => {
    const labelMap: Record<CinemaGradeMode, string> = {
      off: '劇院原色',
      master_4k: '4K 銳利母帶',
      hollywood_film: '好萊塢膠片',
      imax_scope: '2.39:1 寬銀幕',
    };
    await handleApplyBoardroomVideoTuning(
      {
        ...videoTunerState,
        cinemaGrade: grade,
        gpuSharpen: grade === 'off' ? 1 : 2,
      },
      `電影大銀幕風格：${labelMap[grade]}`
    );
  };

  const replaceOutboundVideoTrack = useCallback(
    async (newTrack: MediaStreamTrack, overrideProfile?: SfuVideoEncodingProfile) => {
      const profile = overrideProfile || BOARDROOM_QUALITY_PRESETS[videoQualityRef.current];
      try {
        if ('contentHint' in newTrack) {
          (newTrack as MediaStreamTrack & { contentHint: string }).contentHint = profile.contentHint;
        }
      } catch {
        // ignore
      }

      // Update local stream preview
      const curStream = localStreamRef.current;
      if (curStream) {
        curStream.getVideoTracks().forEach((old) => curStream.removeTrack(old));
        curStream.addTrack(newTrack);
        const refreshed = new MediaStream(curStream.getTracks());
        localStreamRef.current = refreshed;
        setLocalStream(refreshed);
      } else {
        const next = new MediaStream([newTrack]);
        localStreamRef.current = next;
        setLocalStream(next);
      }

      // Push into SFU or P2P connections with sharp encoding parameters
      if (sfuRef.current) {
        await sfuRef.current.replaceVideoTrack(newTrack).catch(() => {});
        await sfuRef.current.applyVideoEncodingProfile(profile).catch(() => {});
      } else {
        for (const pc of peerConnectionsRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            await sender.replaceTrack(newTrack).catch(() => {});
          }
          await applyP2pVideoSenderQuality(pc, profile);
        }
      }
    },
    []
  );

  const stopScreenShare = useCallback(async () => {
    if (screenTrackRef.current) {
      screenTrackRef.current.onended = null;
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    if (cameraTrackRef.current && cameraTrackRef.current.readyState === 'live') {
      await replaceOutboundVideoTrack(
        cameraTrackRef.current,
        BOARDROOM_QUALITY_PRESETS[videoQualityRef.current]
      );
    }
    setScreenSharing(false);
    sendWs({ type: 'media:state', screenSharing: false });
  }, [replaceOutboundVideoTrack, sendWs]);

  const toggleScreenShare = async () => {
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 24, max: 30 },
        },
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenTrackRef.current = screenTrack;
      screenTrack.onended = () => {
        void stopScreenShare();
      };
      // Automatically boost screen-share encoding to crisp 1080p detail mode so slide/Excel text never blurs
      await replaceOutboundVideoTrack(screenTrack, {
        maxBitrate: Math.max(5_500_000, BOARDROOM_QUALITY_PRESETS[videoQualityRef.current].maxBitrate),
        maxFramerate: 24,
        degradationPreference: 'maintain-resolution',
        contentHint: 'detail',
      });
      setScreenSharing(true);
      sendWs({ type: 'media:state', screenSharing: true });
    } catch {
      // User cancelled browser picker
    }
  };

  // Real-time Web Speech API (zh-TW) dictation -> live shared transcript
  const toggleSpeechToText = () => {
    if (speechActive) {
      stopSpeechRecognition();
      return;
    }
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setNoticeBanner('目前瀏覽器不支援即時語音辨識，建議使用 Chrome／Edge 或直接以文字輸入重點。');
      return;
    }
    const rec = new SpeechRecognitionCtor();
    rec.lang = 'zh-TW';
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const txt = String(result[0]?.transcript || '').trim();
        if (!txt) continue;
        if (result.isFinal) {
          sendWs({
            type: 'transcript:append',
            id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: txt,
          });
        } else {
          interim += txt;
        }
      }
      setInterimSpeech(interim);
    };

    rec.onerror = () => {
      setSpeechActive(false);
    };
    rec.onend = () => {
      if (speechRecRef.current === rec) {
        try {
          rec.start();
        } catch {
          setSpeechActive(false);
        }
      }
    };

    try {
      rec.start();
      speechRecRef.current = rec;
      setSpeechActive(true);
    } catch {
      setNoticeBanner('無法啟動麥克風即時逐字稿，請檢查瀏覽器權限。');
    }
  };

  const handleAppendManualNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualNoteInput.trim();
    if (!cleaned) return;
    sendWs({
      type: 'transcript:append',
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: cleaned,
    });
    setManualNoteInput('');
  };

  const handleGenerateAiMinutes = async () => {
    if (!room) return;
    if (room.transcript.length === 0) {
      setErrorBanner('尚無逐字稿或會議發言紀錄，請先開啟「語音轉逐字稿」或在右側輸入發言重點。');
      return;
    }
    setGeneratingAi(true);
    setErrorBanner(null);
    setDispatchResultMsg(null);
    try {
      const resp = await fetch('/api/boardroom/ai-minutes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          roomId: room.roomId,
          companyKey: room.companyKey,
          meetingTitle: room.title,
          hostName: room.hostName,
          agenda: room.agenda,
          participants: room.participants.map((p) => ({
            displayName: p.displayName,
            title: p.title,
            department: p.department,
          })),
          transcript: room.transcript,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setErrorBanner(data.error || 'Gemini AI 會議紀要生成失敗，請確認 API 設定後重試。');
        return;
      }
      const created = data.archive as BoardroomArchive;
      setActiveMinutes(created);
      const defaultSelected: Record<string, boolean> = {};
      created.actionItems.forEach((item) => {
        defaultSelected[item.id] = true;
      });
      setSelectedActionIds(defaultSelected);
      void loadArchives();
    } catch {
      setErrorBanner('無法連線至 AI 會議紀要伺服器，請檢查網路。');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleDispatchSelectedToErp = async (archive: BoardroomArchive) => {
    const itemsToSend = archive.actionItems.filter(
      (item) => !item.dispatchedToErp && (selectedActionIds[item.id] !== false)
    );
    if (itemsToSend.length === 0) {
      setDispatchResultMsg('所有勾選的行動項目皆已寫入 ERP 代辦事項。');
      return;
    }
    setDispatchingTodos(true);
    setDispatchResultMsg(null);
    setErrorBanner(null);
    try {
      const resp = await fetch('/api/boardroom/dispatch-todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          archiveId: archive.archiveId,
          meetingTitle: archive.meetingTitle,
          targetMid: erpTargetMid || undefined,
          items: itemsToSend,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setErrorBanner(data.error || '寫入 ERP 代辦事項失敗（請先登入會員或總部帳號）');
        return;
      }
      setDispatchResultMsg(
        `已成功將 ${data.createdCount} 筆高管決議寫入 ERP 代辦系統 (TODO_T / ${data.targetMid})${
          data.gasSyncedCount > 0 ? `，並同步 ${data.gasSyncedCount} 筆至 Google 試算表` : ''
        }。`
      );
      // Mark locally as dispatched
      const dispatchedIds = new Set(itemsToSend.map((i) => i.id));
      const updateArchive = (a: BoardroomArchive): BoardroomArchive => ({
        ...a,
        actionItems: a.actionItems.map((it) =>
          dispatchedIds.has(it.id) ? { ...it, dispatchedToErp: true } : it
        ),
      });
      if (activeMinutes && activeMinutes.archiveId === archive.archiveId) {
        setActiveMinutes(updateArchive(activeMinutes));
      }
      setArchives((prev) => prev.map((a) => (a.archiveId === archive.archiveId ? updateArchive(a) : a)));
    } catch {
      setErrorBanner('寫入 ERP 代辦時發生連線異常');
    } finally {
      setDispatchingTodos(false);
    }
  };

  const handleDownloadMarkdown = (archive: BoardroomArchive) => {
    const md = buildArchiveMarkdown(archive);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${archive.roomId}-${archive.meetingTitle.slice(0, 20)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyShareInvite = () => {
    navigator.clipboard?.writeText(mobileShareUrl).catch(() => {});
    setCopiedCode(true);
    setQrInviteOpen(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyRoomCodeOnly = () => {
    const code = room?.roomId || extractBoardroomCode(joinRoomCode);
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedRoomIdOnly(true);
    window.setTimeout(() => setCopiedRoomIdOnly(false), 2000);
  };

  const copyFullLineInvite = () => {
    const code = room?.roomId || extractBoardroomCode(joinRoomCode);
    const titleLine = room?.title || meetingTitle.trim() || '企業高管 AI 會議室';
    const hostLine = room?.hostName || hostName.trim() || '會議主席';
    const text = [
      `【企業高管 AI 會議室邀請】`,
      `會議主題：${titleLine}`,
      `會議主席：${hostLine}`,
      code ? `會議代碼：${code}` : '',
      `一鍵入座連結：${mobileShareUrl}`,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedFullInvite(true);
    window.setTimeout(() => setCopiedFullInvite(false), 2000);
  };

  const handleDecideWaitingPeer = useCallback(
    (targetPeerId: string, approve: boolean) => {
      sendWs({ type: 'waiting:decide', targetPeerId, approve, allow: approve });
    },
    [sendWs]
  );

  const handleAdmitAllWaiting = useCallback(() => {
    if (!room) return;
    room.waitingList.forEach((w) => {
      sendWs({ type: 'waiting:decide', targetPeerId: w.peerId, approve: true, allow: true });
    });
  }, [room, sendWs]);

  const handlePinToStage = useCallback((peerId: string | null, switchToStage = false) => {
    setPinnedPeerId(peerId);
    if (switchToStage && peerId) {
      setStageViewMode('stage');
      setCinemaStageMode(false);
      setCompactSixInchMode(true);
      setStageTextExpanded(false);
      setStageSideRailOpen(false);
    }
  }, []);

  const handleSpotlightPeer = useCallback(
    (peerId: string | null) => {
      sendWs({ type: 'room:spotlight', targetPeerId: peerId });
    },
    [sendWs]
  );

  const handleUpdateExecutiveTopic = useCallback(
    (targetPeerId: string, agendaTopic: string) => {
      sendWs({ type: 'participant:topic', targetPeerId, agendaTopic });
    },
    [sendWs]
  );

  const handleMuteSinglePeer = useCallback(
    (targetPeerId: string) => {
      sendWs({ type: 'media:mute_peer', targetPeerId });
    },
    [sendWs]
  );

  const handleLowerSingleHand = useCallback(
    (targetPeerId: string) => {
      sendWs({ type: 'hand:lower_peer', targetPeerId });
    },
    [sendWs]
  );

  const handleAssignBreakoutPeer = useCallback(
    (targetPeerId: string, breakoutRoomId: string | null) => {
      sendWs({ type: 'breakout:assign', targetPeerId, breakoutRoomId });
    },
    [sendWs]
  );

  const handleDirectDispatchTodo = useCallback(
    async (
      participant: CatalogExecutiveParticipant,
      payload: DirectTaskPayload
    ): Promise<DirectDispatchResult> => {
      if (!room) {
        return { ok: false, syncedToErp: false, message: '目前尚未連線至高管會議室' };
      }

      const taskId = `dir-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let syncedToErp = false;
      let message = `已將交辦事項紀錄至本次會議決議，並指派給 ${participant.displayName}。`;

      if (canDispatchErpTodo) {
        try {
          const resp = await fetch('/api/boardroom/dispatch-todos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              meetingTitle: room.title,
              targetMid: erpTargetMid || undefined,
              items: [
                {
                  id: taskId,
                  title: payload.title,
                  ownerName: participant.displayName,
                  department: participant.department,
                  priority: payload.priority,
                  dueDate: payload.dueDate,
                  detail: payload.detail,
                },
              ],
            }),
          });
          const data = await resp.json();
          if (resp.ok && data.ok) {
            syncedToErp = true;
            message = `已直接寫入 ERP 代辦系統（TODO_T / ${data.targetMid}）給 ${participant.displayName}${
              data.gasSyncedCount > 0 ? '，並已同步 Google 試算表' : ''
            }。`;
          } else {
            message = `已紀錄至本次會議決議（ERP 寫入提示：${data.error || '請確認登入狀態'}）。`;
          }
        } catch {
          message = '已紀錄至本次會議決議（ERP 連線異常，可於會後 AI 紀要再次補派）。';
        }
      }

      // Broadcast task count increment & decision record to the live room
      sendWs({ type: 'participant:task_logged', targetPeerId: participant.peerId });
      sendWs({
        type: 'transcript:append',
        id: `task-${taskId}`,
        text: `【決議交辦 → ${participant.displayName}（${participant.department}）】${payload.title}｜優先：${payload.priority}｜截止：${payload.dueDate}${
          payload.detail ? `｜說明：${payload.detail}` : ''
        }`,
      });

      const receipt: DirectTaskReceipt = {
        id: taskId,
        targetPeerId: participant.peerId,
        ownerName: participant.displayName,
        department: participant.department,
        title: payload.title,
        priority: payload.priority,
        dueDate: payload.dueDate,
        syncedToErp,
        createdAt: new Date().toISOString(),
      };
      setDirectTaskReceipts((prev) => [receipt, ...prev].slice(0, 60));

      return { ok: true, syncedToErp, message, receipt };
    },
    [room, canDispatchErpTodo, erpTargetMid, sendWs]
  );

  // Derived active room state
  const me = useMemo(
    () => room?.participants.find((p) => p.peerId === myPeerId) || null,
    [room, myPeerId]
  );
  const isHost = me?.role === 'host' || me?.role === 'cohost';
  const myBreakoutId = me?.breakoutRoomId || null;

  const visibleParticipants = useMemo(() => {
    if (!room) return [];
    if (!room.breakoutActive) return room.participants;
    return room.participants.filter((p) => p.breakoutRoomId === myBreakoutId);
  }, [room, myBreakoutId]);

  const activePresenter = useMemo(
    () => visibleParticipants.find((p) => p.screenSharing) || null,
    [visibleParticipants]
  );

  const stageFeaturedPeer = useMemo(() => {
    if (activePresenter) return activePresenter;
    if (pinnedPeerId) {
      const pinned = visibleParticipants.find((p) => p.peerId === pinnedPeerId);
      if (pinned) return pinned;
    }
    if (room?.spotlightPeerId) {
      const spotlight = visibleParticipants.find((p) => p.peerId === room.spotlightPeerId);
      if (spotlight) return spotlight;
    }
    return null;
  }, [activePresenter, pinnedPeerId, room?.spotlightPeerId, visibleParticipants]);

  const currentRoomLabel = useMemo(() => {
    if (!room || !myBreakoutId) return '主會議室';
    return room.breakoutRooms.find((b) => b.id === myBreakoutId)?.name || '分組討論室';
  }, [room, myBreakoutId]);

  const handleExitBoardroom = async () => {
    await cleanupMeetingResources();
    onExit();
  };

  const liveWebRtcParticipantsForPos = useMemo(() => {
    if (!room) return [];
    return visibleParticipants.map((p) => ({
      peerId: p.peerId,
      displayName: p.displayName,
      title: p.title,
      department: p.department,
      agendaTopic: p.agendaTopic,
      isHost: p.role === 'host',
      stream: p.peerId === myPeerId ? localStream : remoteStreams[p.peerId] || null,
    }));
  }, [room, visibleParticipants, myPeerId, localStream, remoteStreams]);

  const handleLeaveOrEndBuiltInRoom = useCallback(async () => {
    if (isHost && room) {
      sendWs({ type: 'boardroom:end' });
    } else {
      setRoom(null);
      setMyPeerId(null);
      await cleanupMeetingResources();
    }
  }, [isHost, room, sendWs, cleanupMeetingResources]);

  const boardroomTopTabs: PosStyleTabItem[] = seniorSimpleMode
    ? room
      ? [
          {
            id: 'stage',
            defaultLabel: '視訊畫面',
            icon: <Smartphone className="w-4 h-4" />,
            badge: `${visibleParticipants.length}/12`,
            active: stageViewMode === 'stage',
            onClick: () => setStageViewMode('stage'),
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
            id: 'invite',
            defaultLabel: '邀請親友',
            icon: <QrCode className="w-4 h-4" />,
            active: qrInviteOpen,
            onClick: () => setQrInviteOpen(true),
          },
          {
            id: 'pro',
            defaultLabel: '切專業版',
            icon: <SlidersHorizontal className="w-4 h-4" />,
            active: false,
            onClick: () => setSeniorSimpleMode(false),
          },
        ]
      : [
          {
            id: 'lobby',
            defaultLabel: '視訊首頁',
            icon: <Video className="w-4 h-4" />,
            active: activeTab === 'lobby',
            onClick: () => setActiveTab('lobby'),
          },
          {
            id: 'replays',
            defaultLabel: '錄影回放',
            icon: <Film className="w-4 h-4" />,
            badge: recordingCount || undefined,
            active: activeTab === 'replays',
            onClick: () => setActiveTab('replays'),
          },
          {
            id: 'invite',
            defaultLabel: '掃碼邀人',
            icon: <QrCode className="w-4 h-4" />,
            active: qrInviteOpen,
            onClick: () => setQrInviteOpen(true),
          },
          {
            id: 'pro',
            defaultLabel: '專業完整版',
            icon: <SlidersHorizontal className="w-4 h-4" />,
            active: false,
            onClick: () => setSeniorSimpleMode(false),
          },
        ]
    : room
    ? [
        {
          id: 'pos',
          defaultLabel: '點餐高管面板',
          icon: <UtensilsCrossed className="w-4 h-4" />,
          badge: visibleParticipants.length,
          active: stageViewMode === 'pos',
          onClick: () => setStageViewMode('pos'),
        },
        {
          id: 'stage',
          defaultLabel: '6吋舞台',
          icon: <Smartphone className="w-4 h-4" />,
          active: stageViewMode === 'stage',
          onClick: () => setStageViewMode('stage'),
        },
        {
          id: 'catalog',
          defaultLabel: '卡片牆',
          icon: <LayoutGrid className="w-4 h-4" />,
          active: stageViewMode === 'catalog',
          onClick: () => setStageViewMode('catalog'),
        },
        {
          id: 'archives',
          defaultLabel: 'AI紀要',
          icon: <Sparkles className="w-4 h-4" />,
          badge: room.transcript.length || undefined,
          active: stageViewMode !== 'pos' && Boolean(mobileEdgeRight || stageSideRailOpen),
          onClick: () => {
            if (stageViewMode === 'pos') {
              setStageViewMode('stage');
            }
            setRailTab('ai');
            setMobileEdgeRight((v) => {
              const next = !v;
              setStageSideRailOpen(next);
              return next;
            });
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
            id: 'invite',
            defaultLabel: '邀請QR',
            icon: <QrCode className="w-4 h-4" />,
            active: qrInviteOpen,
            onClick: () => setQrInviteOpen(true),
          },
          {
            id: 'senior',
            defaultLabel: '長輩簡易版',
            icon: <Users className="w-4 h-4" />,
            active: false,
            onClick: () => {
              setSeniorSimpleMode(true);
              setStageViewMode('stage');
            },
          },
        ]
      : [
          {
            id: 'lobby',
            defaultLabel: '高管面板',
            icon: <LayoutGrid className="w-4 h-4" />,
            active: activeTab === 'lobby',
            onClick: () => setActiveTab('lobby'),
          },
          {
            id: 'replays',
            defaultLabel: '錄影回放',
            icon: <Film className="w-4 h-4" />,
            badge: recordingCount || undefined,
            active: activeTab === 'replays',
            onClick: () => setActiveTab('replays'),
          },
          {
            id: 'archives',
            defaultLabel: 'AI紀要',
            icon: <FileText className="w-4 h-4" />,
            badge: archives.length || undefined,
            active: activeTab === 'archives',
            onClick: () => setActiveTab('archives'),
          },
        {
          id: 'billing',
          defaultLabel: '月租方案',
          icon: <CreditCard className="w-4 h-4" />,
          active: activeTab === 'billing',
          onClick: () => setActiveTab('billing'),
        },
        {
          id: 'invite',
          defaultLabel: '掃碼邀請',
          icon: <QrCode className="w-4 h-4" />,
          active: qrInviteOpen,
          onClick: () => setQrInviteOpen(true),
        },
        {
          id: 'senior',
          defaultLabel: '長輩簡易版',
          icon: <Users className="w-4 h-4" />,
          active: false,
          onClick: () => {
            setSeniorSimpleMode(true);
            setActiveTab('lobby');
          },
        },
      ];

  const boardroomExtraActions: PosStyleExtraAction[] = [
    {
      id: 'tuner',
      label: '影像畫質與大銀幕調校',
      desc: '4K 銳化、色溫、鏡頭熱切換',
      icon: <SlidersHorizontal className="w-5 h-5 text-indigo-400" />,
      tone: 'indigo',
      onClick: () => setVideoTunerOpen(true),
    },
    {
      id: 'audio',
      label: 'AI 降噪與防回音設定',
      desc: '消除手機與桌機同空間回音',
      icon: <AudioLines className="w-5 h-5 text-emerald-400" />,
      tone: 'emerald',
      onClick: () => setAudioPanelOpen(true),
    },
    {
      id: 'tutorial',
      label: '高管會議教學影片',
      desc: '快速上手開房、分組與 AI 紀要',
      icon: <BookOpen className="w-5 h-5 text-amber-400" />,
      tone: 'amber',
      onClick: () => setTutorialOpen(true),
    },
    ...(onOpenBreakfastSystem
      ? [
          {
            id: 'breakfast',
            label: '切換早餐店 POS 專業版',
            desc: '前往 POS 智慧點餐與進銷存',
            icon: <UtensilsCrossed className="w-5 h-5 text-amber-300" />,
            tone: 'default' as const,
            onClick: onOpenBreakfastSystem,
          },
        ]
      : []),
  ];

  return (
    <div
      data-pos-theme={boardroomPos.themeId}
      data-pos-mode={boardroomPos.activeTheme.isLight ? 'light' : 'dark'}
      className={`bf-pos-root studio-pos-shell ${
        boardroomPos.largeText ? 'studio-pos-large-text' : ''
      } w-full max-w-full overflow-x-clip min-h-screen bg-slate-950 text-slate-100 flex flex-col`}
    >
      {/* Breakfast POS-Style Compact Single-Row Top Bar ([左 ☰ | 大字清楚按鈕 | 右 ☰]) */}
      <PosStyleTopBar
        pos={boardroomPos}
        tabs={boardroomTopTabs}
        statusBadge={room ? `${room.roomId} · ${formatClock(elapsedSec)}` : undefined}
      />

      {/* Page Edit Mode Inline CRUD Banner (Unlocked via Passcode 8888) */}
      <PosStyleEditBanner
        pos={boardroomPos}
        tabs={boardroomTopTabs}
        onApplyDefaultRoomTitle={(nextTitle) => setMeetingTitle(nextTitle)}
      />

      {/* Global Alerts + Mobile In-App Browser Guard + One-Tap Reconnect */}
      {((errorBanner && !(seniorSimpleMode && !room && activeTab === 'lobby')) ||
        noticeBanner ||
        mobileEnv.inAppName ||
        disconnectedPrompt) && (
        <div className="px-4 pt-3 max-w-7xl w-full mx-auto space-y-2">
          {mobileEnv.inAppName && (
            <div className="px-4 py-3 rounded-xl bg-amber-950/60 border border-amber-500/60 text-sm text-amber-100 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <Smartphone className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  您正在 <strong>{mobileEnv.inAppName}</strong> 裡面開啟，若開不了鏡頭，請點右上角「⋯」改選<strong>「以瀏覽器開啟」</strong>，或直接按「只聽聲音加入」。
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.href).catch(() => {});
                  setCopiedMobileBrowserLink(true);
                  window.setTimeout(() => setCopiedMobileBrowserLink(false), 2200);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
              >
                {copiedMobileBrowserLink ? '已複製網址' : '複製網址改用瀏覽器'}
              </button>
            </div>
          )}
          {disconnectedPrompt && !room && (
            <div className="px-4 py-3 rounded-xl bg-emerald-950/60 border border-emerald-500/60 text-sm text-emerald-100 flex flex-wrap items-center justify-between gap-2.5">
              <span>
                剛剛的視訊房間 <strong className="font-mono text-emerald-300">{disconnectedPrompt.roomId}</strong> 暫時斷線了
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() =>
                    void openBoardroomSocket('join', disconnectedPrompt.origin, disconnectedPrompt.roomId, {
                      reconnectHostToken: disconnectedPrompt.wasHost ? hostTokenRef.current : null,
                    })
                  }
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold cursor-pointer"
                >
                  {connecting ? '重新連線中...' : '按這裡重新連回去'}
                </button>
                <button
                  type="button"
                  onClick={() => setDisconnectedPrompt(null)}
                  className="min-h-[44px] px-2 text-emerald-300 hover:text-white underline cursor-pointer"
                >
                  關閉
                </button>
              </div>
            </div>
          )}
          {errorBanner && !(seniorSimpleMode && !room && activeTab === 'lobby') && (
            <div className="px-4 py-3 rounded-xl bg-rose-950/65 border border-rose-500/70 text-sm text-rose-100 font-bold flex items-center justify-between gap-3">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="min-h-[40px] px-3 rounded-lg bg-rose-600/80 text-white cursor-pointer shrink-0"
              >
                關閉
              </button>
            </div>
          )}
          {noticeBanner && (
            <div className="px-4 py-3 rounded-xl bg-indigo-950/55 border border-indigo-600/70 text-sm text-indigo-100 font-semibold flex items-center justify-between gap-3">
              <span>{noticeBanner}</span>
              <button
                type="button"
                onClick={() => setNoticeBanner(null)}
                className="text-indigo-200 hover:text-white cursor-pointer shrink-0 px-2"
              >
                關閉
              </button>
            </div>
          )}
        </div>
      )}

      {/* Waiting Room Screen */}
      {waitingState && !room && (
        <div className="flex-1 flex items-center justify-center p-5">
          <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-full bg-indigo-950 border border-indigo-700/60 flex items-center justify-center">
              <Shield className="w-7 h-7 text-indigo-400" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-extrabold text-white">請稍候，等待主持人讓您進來</h2>
              <p className="text-base text-slate-300 leading-relaxed">
                正在等候「{waitingState.title}」（{waitingState.roomId}）主持人 {waitingState.hostName} 放行入座。
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setWaitingState(null);
                await cleanupMeetingResources();
              }}
              className="w-full min-h-[52px] px-5 py-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-base font-bold text-slate-100 cursor-pointer"
            >
              取消並返回首頁
            </button>
          </div>
        </div>
      )}

      {/* SENIOR SIMPLE MODE LIVE STAGE: Adjustable Center Video + Right Friends/Family Card List + Click-to-Center 2-Way Dialogue + Auto-Mute Unselected */}
      {room && me && seniorSimpleMode && (
        <SeniorSimpleStageWorkspace
          roomId={room.roomId}
          participants={visibleParticipants}
          myPeerId={me.peerId}
          localStream={localStream}
          remoteStreams={remoteStreams}
          localVideoFilter={localTunerVideoFilter}
          remoteVideoFilter={remoteCinemaVideoFilter}
          speakerVolume={voiceDspConfig.speakerVolume}
          micMuted={micMuted}
          camOff={camOff}
          speakerMuted={speakerMuted}
          isHost={isHost}
          cameraFacingMode={cameraFacingMode}
          switchingCamera={switchingCamera}
          cameraSwitchNotice={cameraSwitchNotice}
          onToggleMic={toggleMic}
          onToggleCam={toggleCam}
          onToggleCameraFacing={handleToggleCameraFacing}
          onToggleSpeakerMuted={() => setSpeakerMuted((v) => !v)}
          onOpenQrInvite={() => setQrInviteOpen(true)}
          onSwitchToProMode={() => setSeniorSimpleMode(false)}
          onLeaveOrEndRoom={handleLeaveOrEndBuiltInRoom}
          isRecording={sessionRecorder.isRecording}
          isRecordingPaused={sessionRecorder.isPaused}
          recordingSeconds={sessionRecorder.elapsedSec}
          recordingSaving={sessionRecorder.saving}
          recordingCount={recordingCount}
          onStartRecording={handleStartBoardroomRecording}
          onPauseOrResumeRecording={sessionRecorder.pauseOrResumeRecording}
          onStopRecording={() => void sessionRecorder.stopAndSaveRecording()}
          onOpenReplayCenter={() => {
            setReplayInitialId(null);
            setReplayModalOpen(true);
          }}
        />
      )}

      {/* LIVE BOARDROOM: BREAKFAST POS EXECUTIVE PANEL MODE (Pro Mode) */}
      {room && me && !seniorSimpleMode && stageViewMode === 'pos' && (
        <main className="studio-pos-lobby flex-1 w-full flex flex-col">
          <ExecutivePosBoardroomPanel
            systemTitle={boardroomPos.config.systemTitle}
            meetingTitle={room.title || meetingTitle}
            onChangeMeetingTitle={setMeetingTitle}
            companyKey={companyKey}
            defaultHostName={hostName}
            defaultHostTitle={hostTitle}
            defaultHostDept={hostDept}
            crudMode={boardroomPos.crudMode}
            canDispatchErpTodo={canDispatchErpTodo}
            erpTargetMid={erpTargetMid}
            onOpenQrInvite={() => setQrInviteOpen(true)}
            onStartBuiltInRoom={() => void openBoardroomSocket('create')}
            onJoinBuiltInRoom={(code, opts) => {
              const cleaned = extractBoardroomCode(code);
              setJoinRoomCode(cleaned);
              void openBoardroomSocket('join', undefined, cleaned, opts);
            }}
            joinRoomCode={joinRoomCode}
            onChangeJoinRoomCode={(code) => setJoinRoomCode(extractBoardroomCode(code))}
            connectingBuiltIn={connecting}
            builtInErrorBanner={errorBanner}
            onClearBuiltInError={() => setErrorBanner(null)}
            activeBuiltInRoomId={room.roomId}
            activeBuiltInParticipantCount={visibleParticipants.length}
            onSwitchToBuiltInStage={() => setStageViewMode('stage')}
            onLeaveBuiltInRoom={() => void handleLeaveOrEndBuiltInRoom()}
            liveWebRtcParticipants={liveWebRtcParticipantsForPos}
            themeLabel={boardroomPos.activeTheme.label}
            themeCanvasHex={boardroomPos.activeTheme.canvasHex}
            themeCardHex={boardroomPos.activeTheme.cardHex}
            largeText={boardroomPos.largeText}
            onOpenThemeDrawer={() => boardroomPos.setLeftDrawerOpen(true)}
            onToggleLargeText={() => boardroomPos.setLargeText(!boardroomPos.largeText)}
            onTogglePaletteDock={() => boardroomPos.setPaletteOpen((v) => !v)}
            onArchivesUpdated={() => void loadArchives()}
            isRecording={sessionRecorder.isRecording}
            isRecordingPaused={sessionRecorder.isPaused}
            recordingSeconds={sessionRecorder.elapsedSec}
            recordingSaving={sessionRecorder.saving}
            recordingCount={recordingCount}
            onStartRecording={handleStartBoardroomRecording}
            onPauseOrResumeRecording={sessionRecorder.pauseOrResumeRecording}
            onStopRecording={() => void sessionRecorder.stopAndSaveRecording()}
            onOpenReplayCenter={() => {
              setReplayInitialId(null);
              setReplayModalOpen(true);
            }}
          />
        </main>
      )}

      {/* LIVE BOARDROOM STAGE (Pro Mode: 6-Inch Stage & Catalog Grid) */}
      {room && me && !seniorSimpleMode && stageViewMode !== 'pos' && (
        <div className="flex-1 w-full max-w-full overflow-x-clip grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100dvh-3.5rem)] bg-slate-950">
          {/* Left Stage: Video + Presentation + Bottom Controls */}
          <div
            className={`${
              mobileEdgeRight || stageSideRailOpen
                ? 'lg:col-span-8 xl:col-span-9'
                : 'lg:col-span-12'
            } min-w-0 max-w-full flex flex-col justify-between ${
              stageViewMode === 'stage'
                ? 'p-0 gap-0 bg-slate-950 overflow-hidden'
                : 'p-3 sm:p-4 gap-3 overflow-x-clip overflow-y-auto touch-pan-y'
            } relative`}
          >
            {/* Dynamic Anti-Leak Watermark Overlay */}
            {room.watermarkEnabled && (
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden opacity-[0.06] grid grid-cols-3 gap-12 p-8 -rotate-12"
              >
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="text-xs font-mono text-white whitespace-nowrap">
                    {me.displayName} · {room.companyKey} · {room.roomId}
                  </div>
                ))}
              </div>
            )}

            {/* Senior Mode: Single-Line Clear Top Info Strip (Room Code + Invite Button, Zero Confusing Hamburger Menus) */}
            {seniorSimpleMode && stageViewMode === 'stage' ? (
              <div className="relative z-30 w-full max-w-2xl mx-auto px-3 pt-2 pb-1 flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center gap-2 text-sm sm:text-base font-extrabold text-white">
                  <span className="font-mono text-emerald-300 truncate">{room.roomId}</span>
                  <span className="text-slate-400">·</span>
                  <span className="tabular-nums shrink-0">{visibleParticipants.length} / 12 人</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setQrInviteOpen(true)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm sm:text-base font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow whitespace-nowrap"
                  >
                    <QrCode className="w-4 h-4 shrink-0" />
                    <span>邀親友</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeniorSimpleMode(false)}
                    className="min-h-[44px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
                  >
                    專業版
                  </button>
                </div>
              </div>
            ) : (
            <>
            {/* Desktop & Mobile 4-Edge Three-Line (☰) Toggle Buttons for Clean Unobstructed Stage */}
            <button
              type="button"
              onClick={() => setMobileEdgeTop((v) => !v)}
              aria-label={mobileEdgeTop ? '收合上方選單' : '展開上方選單'}
              title={mobileEdgeTop ? '收合上方選單' : '展開上方選單'}
              className={`absolute top-2 left-1/2 -translate-x-1/2 z-40 h-8 px-3.5 rounded-full backdrop-blur-sm inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all ${
                mobileEdgeTop
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-black/30 text-white hover:bg-black/55'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileEdgeLeft((v) => {
                  const next = !v;
                  setStageTextExpanded(next);
                  return next;
                });
              }}
              aria-label={mobileEdgeLeft || stageTextExpanded ? '收合左側文字資訊' : '展開左側文字資訊'}
              title={mobileEdgeLeft || stageTextExpanded ? '收合左側文字資訊' : '展開左側文字資訊'}
              className={`absolute left-2 top-1/2 -translate-y-1/2 z-40 w-9 h-10 rounded-full backdrop-blur-sm flex items-center justify-center cursor-pointer active:scale-95 transition-all ${
                mobileEdgeLeft || stageTextExpanded
                  ? 'bg-indigo-500 text-white'
                  : 'bg-black/30 text-white hover:bg-black/55'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>

            {(mobileEdgeLeft || stageTextExpanded) && (
              <div className="absolute left-13 top-1/2 -translate-y-1/2 z-30 w-56 rounded-2xl bg-slate-950/90 backdrop-blur-md border border-slate-700/80 p-3 shadow-2xl space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white truncate">{currentRoomLabel}</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono shrink-0">
                    {visibleParticipants.length} 人
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 space-y-0.5">
                  <div>房號：{room.roomId}</div>
                  <div>引擎：{SFU_LABELS[room.sfuEngine]}</div>
                  {liveResolutionLabel && <div className="text-emerald-300">畫質：{liveResolutionLabel}</div>}
                </div>
                <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      void handleToggleBoardroomCompactSixInch(true);
                      setCompactOrientation('portrait');
                    }}
                    className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer ${
                      compactSixInchMode && compactOrientation === 'portrait'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:text-white'
                    }`}
                  >
                    直式 6 吋
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void handleToggleBoardroomCompactSixInch(true);
                      setCompactOrientation('landscape');
                    }}
                    className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer ${
                      compactSixInchMode && compactOrientation === 'landscape'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:text-white'
                    }`}
                  >
                    橫式 6 吋
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleBoardroomCompactSixInch(false)}
                    className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer ${
                      !compactSixInchMode
                        ? 'bg-indigo-500 text-white'
                        : 'bg-slate-800 text-slate-200 hover:text-white'
                    }`}
                  >
                    全寬
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setStageViewMode((m) => (m === 'catalog' ? 'stage' : 'catalog'))
                    }
                    className="h-6 px-2 rounded text-[10px] font-bold cursor-pointer bg-slate-800 text-emerald-300 border border-emerald-500/45 hover:bg-emerald-500 hover:text-slate-950"
                  >
                    {stageViewMode === 'catalog' ? '回 6 吋舞台' : '卡片目錄'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const next = !(mobileEdgeRight || stageSideRailOpen);
                setMobileEdgeRight(next);
                setStageSideRailOpen(next);
                setCinemaShowRail(next);
              }}
              aria-label={mobileEdgeRight || stageSideRailOpen ? '收合右側 AI 文字欄' : '展開右側 AI 文字欄'}
              title={mobileEdgeRight || stageSideRailOpen ? '收合右側 AI 文字欄' : '展開右側 AI 文字欄'}
              className={`absolute right-2 top-1/2 -translate-y-1/2 z-40 w-9 h-10 rounded-full backdrop-blur-sm flex items-center justify-center cursor-pointer active:scale-95 transition-all ${
                mobileEdgeRight || stageSideRailOpen
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-black/30 text-white hover:bg-black/55'
              }`}
            >
              <Menu className="w-4 h-4" />
              {!(mobileEdgeRight || stageSideRailOpen) &&
                ((room.waitingList.length > 0 && isHost) || room.transcript.length > 0) && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 border border-slate-950 animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileEdgeBottom((v) => !v)}
              aria-label={mobileEdgeBottom ? '收合下方工具列' : '展開下方工具列'}
              title={mobileEdgeBottom ? '收合下方工具列' : '展開下方工具列'}
              className={`absolute bottom-2.5 left-1/2 -translate-x-1/2 z-40 h-9 px-4 rounded-full backdrop-blur-sm inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all ${
                mobileEdgeBottom
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-black/30 text-white hover:bg-black/55'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>
            </>
            )}

            {/* Room Info + View Switcher + Collapsible Text/Rail Controls (toggled by Top ☰ on both desktop & mobile) */}
            <div
              className={`relative z-20 ${
                mobileEdgeTop ? 'flex' : 'hidden'
              } flex-wrap items-center justify-between gap-2 text-xs pt-10`}
            >
              <div className="flex flex-wrap items-center gap-2">
                {/* 1-Click Executive Catalog Grid vs Phone-Crisp Stage Switcher */}
                <div className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950 p-0.5">
                  <button
                    type="button"
                    onClick={() => setStageViewMode('catalog')}
                    className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      stageViewMode === 'catalog'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>高管卡片目錄</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStageViewMode('stage')}
                    className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      stageViewMode === 'stage'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>聚焦大舞台</span>
                  </button>
                </div>

                {/* In focused stage mode, status text chips are collapsible via button */}
                {(stageViewMode !== 'stage' || stageTextExpanded) && (
                  <>
                    <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-200 font-medium tabular-nums">
                      {currentRoomLabel}（{visibleParticipants.length} 人在席）
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-400 hidden sm:inline">
                      傳輸引擎：{SFU_LABELS[room.sfuEngine]}
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-emerald-300 tabular-nums">
                      {liveResolutionLabel
                        ? `畫質：${liveResolutionLabel}`
                        : `目標：${BOARDROOM_QUALITY_PRESETS[videoQuality].specLabel}`}
                    </span>
                  </>
                )}
                {room.roomLocked && (
                  <span className="px-2 py-1 rounded-md bg-amber-950/60 border border-amber-700/60 text-amber-300 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> 已鎖門
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {stageViewMode === 'stage' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setStageTextExpanded((v) => !v)}
                      className={`h-7 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        stageTextExpanded
                          ? 'bg-indigo-600 border-indigo-500 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-indigo-400'
                      }`}
                    >
                      {stageTextExpanded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{stageTextExpanded ? '收合畫面文字' : '展開畫面文字'}</span>
                      {stageTextExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                    {!cinemaStageMode && (
                      <button
                        type="button"
                        onClick={() => setStageSideRailOpen((v) => !v)}
                        className={`h-7 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          stageSideRailOpen
                            ? 'bg-emerald-600 border-emerald-500 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{stageSideRailOpen ? '收合文字側欄' : '展開 AI 文字欄'}</span>
                      </button>
                    )}
                  </>
                )}

                {room.breakoutActive && breakoutRemainSec !== null && (
                  <div className="px-3 py-1 rounded-md bg-indigo-950/70 border border-indigo-600/60 text-indigo-200 font-medium tabular-nums flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    <span>分組討論倒數：{formatClock(breakoutRemainSec)}</span>
                  </div>
                )}
              </div>
            </div>

            {room.lastBroadcastBanner && (
              <div className="relative z-20 px-3.5 py-2 rounded-lg bg-amber-950/40 border border-amber-600/50 text-xs text-amber-200 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>{room.lastBroadcastBanner.sentBy}：</strong>
                  {room.lastBroadcastBanner.text}
                </span>
              </div>
            )}

            {/* High-visibility Host Waiting Room Admission Banner right above the stage */}
            {isHost && room.waitingList.length > 0 && (
              <div className="relative z-20 rounded-xl bg-amber-950/55 border border-amber-500/70 px-3.5 py-2.5 text-xs space-y-2 shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-amber-200 flex items-center gap-2">
                    <Bell className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      等候室有 {room.waitingList.length} 位高管申請進入會議，請放行入座：
                    </span>
                  </div>
                  {room.waitingList.length > 1 && (
                    <button
                      type="button"
                      onClick={handleAdmitAllWaiting}
                      className="px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer whitespace-nowrap"
                    >
                      全部放行（{room.waitingList.length}）
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {room.waitingList.map((w) => (
                    <div
                      key={w.peerId}
                      className="flex items-center gap-2.5 rounded-lg bg-slate-950/85 border border-amber-500/35 px-2.5 py-1.5"
                    >
                      <div>
                        <span className="font-semibold text-white">{w.displayName}</span>
                        <span className="text-[11px] text-slate-400 ml-1.5">
                          {w.title} · {w.department}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDecideWaitingPeer(w.peerId, true)}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                      >
                        立即放行
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecideWaitingPeer(w.peerId, false)}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-rose-300 cursor-pointer"
                      >
                        婉拒
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Main Viewport: Executive Product-Card Catalog Grid OR Classic Stage Spotlight */}
            <div className="relative z-20 flex-1 flex flex-col gap-3 min-h-0">
              {stageViewMode === 'catalog' ? (
                <ExecutiveCatalogGridView
                  participants={visibleParticipants}
                  allParticipants={room.participants}
                  myPeerId={myPeerId || me.peerId}
                  isHost={isHost}
                  localStream={localStream}
                  remoteStreams={remoteStreams}
                  transcript={room.transcript}
                  breakoutActive={room.breakoutActive}
                  breakoutRooms={room.breakoutRooms}
                  pinnedPeerId={pinnedPeerId}
                  spotlightPeerId={room.spotlightPeerId || null}
                  canDispatchErpTodo={canDispatchErpTodo}
                  directTaskReceipts={directTaskReceipts}
                  onPinToStage={handlePinToStage}
                  onSpotlightPeer={handleSpotlightPeer}
                  onUpdateTopic={handleUpdateExecutiveTopic}
                  onMutePeer={handleMuteSinglePeer}
                  onLowerHandPeer={handleLowerSingleHand}
                  onAssignBreakout={handleAssignBreakoutPeer}
                  onDirectDispatchTodo={handleDirectDispatchTodo}
                />
              ) : stageFeaturedPeer ? (
                <>
                  {!stageFeaturedPeer.screenSharing && stageTextExpanded && (
                    <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
                      <span className="text-slate-300">
                        目前舞台焦點：
                        <strong className="text-white ml-1">
                          {stageFeaturedPeer.displayName}（{stageFeaturedPeer.title} · {stageFeaturedPeer.department}）
                        </strong>
                      </span>
                      <div className="flex items-center gap-2">
                        {pinnedPeerId === stageFeaturedPeer.peerId && (
                          <button
                            type="button"
                            onClick={() => setPinnedPeerId(null)}
                            className="h-7 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <PinOff className="w-3 h-3" />
                            <span>取消釘選</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setStageViewMode('catalog')}
                          className="h-7 px-2.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LayoutGrid className="w-3 h-3" />
                          <span>返回高管卡片目錄</span>
                        </button>
                      </div>
                    </div>
                  )}
                  {cinemaStageMode && (
                    <div className="px-3 py-1.5 rounded-lg bg-slate-950/95 border border-amber-400/50 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[11px] font-extrabold">
                          <Clapperboard className="w-3 h-3" />
                          CINEMA 電影大銀幕
                        </span>
                        {stageTextExpanded && (
                          <span className="text-[11px] text-slate-300 font-mono">
                            GPU 光學銳化 · {liveResolutionLabel || '最高電影解析度'}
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
                            onClick={() => void handleQuickBoardroomCinemaGrade(opt.id)}
                            className={`h-7 px-2.5 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                              videoTunerState.cinemaGrade === opt.id
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-400/60'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            const next = !(mobileEdgeRight || stageSideRailOpen);
                            setMobileEdgeRight(next);
                            setStageSideRailOpen(next);
                            setCinemaShowRail(next);
                          }}
                          className="h-7 px-2.5 rounded-md bg-slate-900 border border-slate-700 text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
                        >
                          {mobileEdgeRight || stageSideRailOpen ? '收合 AI 側欄' : '開啟 AI 側欄'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleBoardroomCinemaStage(false)}
                          className="h-7 px-2.5 rounded-md bg-rose-600/80 hover:bg-rose-500 text-[11px] font-bold text-white cursor-pointer"
                        >
                          退出劇院
                        </button>
                      </div>
                    </div>
                  )}
                  {compactSixInchMode && !cinemaStageMode && (
                    <div
                      className={`px-3 py-1.5 rounded-lg bg-slate-950/95 border border-emerald-500/45 text-xs ${
                        mobileEdgeTop ? 'flex' : 'hidden'
                      } flex-wrap items-center justify-between gap-2`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[11px] font-extrabold">
                          <Smartphone className="w-3 h-3" />
                          6 吋手機清晰窗
                        </span>
                        {stageTextExpanded && (
                          <span className="text-[11px] text-slate-300">
                            像素高密濃縮如手機畫面清晰 · 720p/1080p 銳利不失真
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
                              : 'bg-slate-900 border border-slate-700 text-slate-200 hover:text-white'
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
                              : 'bg-slate-900 border border-slate-700 text-slate-200 hover:text-white'
                          }`}
                        >
                          橫式 6 吋
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleBoardroomCompactSixInch(false)}
                          className="h-7 px-2.5 rounded-md bg-slate-900 border border-slate-700 text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
                        >
                          全寬大畫面
                        </button>
                        <button
                          type="button"
                          onClick={() => setStageViewMode('catalog')}
                          className="h-7 px-2.5 rounded-md bg-indigo-600/90 hover:bg-indigo-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <LayoutGrid className="w-3 h-3" />
                          <span>回卡片目錄</span>
                        </button>
                      </div>
                    </div>
                  )}
                  <div
                    className={`flex-1 relative ${
                      seniorSimpleMode
                        ? 'min-h-[calc(100dvh-13.5rem)]'
                        : 'min-h-[calc(100dvh-3.5rem)]'
                    } w-full ${
                      compactSixInchMode && !cinemaStageMode
                        ? 'flex items-center justify-center bg-slate-950 p-1.5 sm:p-4'
                        : 'bg-slate-950'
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
                            ? seniorSimpleMode
                              ? 'w-[min(385px,95vw)] h-[min(calc(100dvh-14.5rem),600px)] rounded-[28px] border-2 border-emerald-400/90 p-[3px] bg-black shadow-[0_18px_50px_rgba(0,0,0,0.85)]'
                              : 'w-[min(385px,95vw)] h-[min(calc(100dvh-4.75rem),700px)] rounded-[28px] border-2 border-emerald-400/90 p-[3px] bg-black shadow-[0_18px_50px_rgba(0,0,0,0.85)]'
                            : 'w-[min(660px,96vw)] aspect-video rounded-[24px] border-2 border-emerald-400/90 p-[3px] bg-black shadow-[0_18px_50px_rgba(0,0,0,0.85)]'
                          : 'w-full h-[calc(100dvh-3.5rem)] bg-black'
                      }
                    >
                      <div
                        className={
                          compactSixInchMode && !cinemaStageMode
                            ? compactOrientation === 'portrait'
                              ? 'relative w-full h-full rounded-[23px] border border-emerald-300/35 ring-1 ring-inset ring-white/20 overflow-hidden bg-black'
                              : 'relative w-full h-full rounded-[19px] border border-emerald-300/35 ring-1 ring-inset ring-white/20 overflow-hidden bg-black'
                            : 'relative w-full h-full'
                        }
                      >
                        <BoardroomVideoTile
                          stream={
                            stageFeaturedPeer.peerId === myPeerId
                              ? localStream
                              : remoteStreams[stageFeaturedPeer.peerId] || null
                          }
                          muted={stageFeaturedPeer.peerId === myPeerId || speakerMuted}
                          speakerVolume={voiceDspConfig.speakerVolume}
                          displayName={stageFeaturedPeer.displayName}
                          title={stageFeaturedPeer.title}
                          department={stageFeaturedPeer.department}
                          role={stageFeaturedPeer.role}
                          micMuted={stageFeaturedPeer.micMuted}
                          camOff={stageFeaturedPeer.camOff}
                          screenSharing={stageFeaturedPeer.screenSharing}
                          handRaised={stageFeaturedPeer.handRaised}
                          isLocal={stageFeaturedPeer.peerId === myPeerId}
                          featured={!compactSixInchMode}
                          fullBleed
                          hideOverlayText={false}
                          videoFilter={
                            stageFeaturedPeer.peerId === myPeerId
                              ? localTunerVideoFilter
                              : remoteCinemaVideoFilter
                          }
                        />
                      </div>
                    </div>
                  </div>
                  {visibleParticipants.length > 1 && stageTextExpanded && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {visibleParticipants
                        .filter((p) => p.peerId !== stageFeaturedPeer.peerId)
                        .map((p) => (
                          <div key={p.peerId} className="aspect-video">
                          <BoardroomVideoTile
                            stream={p.peerId === myPeerId ? localStream : remoteStreams[p.peerId] || null}
                            muted={p.peerId === myPeerId || speakerMuted}
                            speakerVolume={voiceDspConfig.speakerVolume}
                            displayName={p.displayName}
                            title={p.title}
                            department={p.department}
                            role={p.role}
                            micMuted={p.micMuted}
                            camOff={p.camOff}
                            screenSharing={p.screenSharing}
                            handRaised={p.handRaised}
                            isLocal={p.peerId === myPeerId}
                            videoFilter={
                              p.peerId === myPeerId
                                ? localTunerVideoFilter
                                : remoteCinemaVideoFilter
                            }
                          />
                          </div>
                        ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col gap-2.5">
                  {cinemaStageMode && (
                    <div className="px-3 py-1.5 rounded-lg bg-slate-950/95 border border-amber-400/50 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[11px] font-extrabold">
                          <Clapperboard className="w-3 h-3" />
                          CINEMA 電影大銀幕
                        </span>
                        <span className="text-[11px] text-slate-300 font-mono">
                          GPU 光學銳化 · {liveResolutionLabel || '最高電影解析度'}
                        </span>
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
                            onClick={() => void handleQuickBoardroomCinemaGrade(opt.id)}
                            className={`h-7 px-2.5 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                              videoTunerState.cinemaGrade === opt.id
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-amber-400/60'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            const next = !(mobileEdgeRight || stageSideRailOpen);
                            setMobileEdgeRight(next);
                            setStageSideRailOpen(next);
                            setCinemaShowRail(next);
                          }}
                          className="h-7 px-2.5 rounded-md bg-slate-900 border border-slate-700 text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
                        >
                          {mobileEdgeRight || stageSideRailOpen ? '收合 AI 側欄' : '開啟 AI 側欄'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleBoardroomCinemaStage(false)}
                          className="h-7 px-2.5 rounded-md bg-rose-600/80 hover:bg-rose-500 text-[11px] font-bold text-white cursor-pointer"
                        >
                          退出劇院
                        </button>
                      </div>
                    </div>
                  )}
                  {compactSixInchMode && !cinemaStageMode && (
                    <div
                      className={`px-3 py-1.5 rounded-lg bg-slate-950/95 border border-emerald-500/45 text-xs ${
                        mobileEdgeTop ? 'flex' : 'hidden'
                      } flex-wrap items-center justify-between gap-2`}
                    >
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
                              : 'bg-slate-900 border border-slate-700 text-slate-200 hover:text-white'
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
                              : 'bg-slate-900 border border-slate-700 text-slate-200 hover:text-white'
                          }`}
                        >
                          橫式 6 吋
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleBoardroomCompactSixInch(false)}
                          className="h-7 px-2.5 rounded-md bg-slate-900 border border-slate-700 text-[11px] font-semibold text-slate-200 hover:text-white cursor-pointer"
                        >
                          全寬大畫面
                        </button>
                      </div>
                    </div>
                  )}
                  <div
                    className={`relative flex-1 ${
                      seniorSimpleMode
                        ? 'min-h-[calc(100dvh-13.5rem)]'
                        : 'min-h-[calc(100dvh-3.5rem)]'
                    } w-full ${
                      compactSixInchMode && !cinemaStageMode
                        ? 'flex items-center justify-center bg-slate-950 p-1.5 sm:p-4'
                        : `grid gap-0.5 bg-slate-950 ${
                            visibleParticipants.length <= 1
                              ? 'grid-cols-1 auto-rows-fr w-full h-[calc(100dvh-3.5rem)]'
                              : visibleParticipants.length <= 4
                              ? 'grid-cols-1 sm:grid-cols-2 auto-rows-fr h-[calc(100dvh-3.5rem)]'
                              : 'grid-cols-2 lg:grid-cols-3 auto-rows-fr h-[calc(100dvh-3.5rem)]'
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
                            ? seniorSimpleMode
                              ? 'w-[min(385px,95vw)] h-[min(calc(100dvh-14.5rem),600px)] rounded-[28px] border-2 border-emerald-400/90 p-[3px] bg-black shadow-[0_18px_50px_rgba(0,0,0,0.85)]'
                              : 'w-[min(385px,95vw)] h-[min(calc(100dvh-4.75rem),700px)] rounded-[28px] border-2 border-emerald-400/90 p-[3px] bg-black shadow-[0_18px_50px_rgba(0,0,0,0.85)]'
                            : 'w-[min(660px,96vw)] aspect-video rounded-[24px] border-2 border-emerald-400/90 p-[3px] bg-black shadow-[0_18px_50px_rgba(0,0,0,0.85)]'
                          : 'contents'
                      }
                    >
                      <div
                        className={
                          compactSixInchMode && !cinemaStageMode
                            ? compactOrientation === 'portrait'
                              ? `relative w-full h-full rounded-[23px] border border-emerald-300/35 ring-1 ring-inset ring-white/20 bg-black ${
                                  visibleParticipants.length > 2
                                    ? 'bf-card-scroll-area snap-y snap-mandatory flex flex-col gap-0.5'
                                    : 'overflow-hidden grid grid-cols-1 auto-rows-fr'
                                }`
                              : `relative w-full h-full rounded-[19px] border border-emerald-300/35 ring-1 ring-inset ring-white/20 bg-black ${
                                  visibleParticipants.length > 2
                                    ? 'bf-card-scroll-area snap-y snap-mandatory grid grid-cols-2 auto-rows-[minmax(160px,1fr)] gap-0.5'
                                    : 'overflow-hidden grid grid-cols-1 auto-rows-fr'
                                }`
                            : 'contents'
                        }
                      >
                        {visibleParticipants.map((p) => (
                          <div
                            key={p.peerId}
                            className={`relative w-full overflow-hidden ${
                              compactSixInchMode && !cinemaStageMode && visibleParticipants.length > 2
                                ? compactOrientation === 'portrait'
                                  ? 'min-h-[48%] shrink-0 snap-start'
                                  : 'min-h-[160px] snap-start'
                                : 'h-full min-h-0'
                            }`}
                          >
                            <BoardroomVideoTile
                              stream={p.peerId === myPeerId ? localStream : remoteStreams[p.peerId] || null}
                              muted={p.peerId === myPeerId || speakerMuted}
                              speakerVolume={voiceDspConfig.speakerVolume}
                              displayName={p.displayName}
                              title={p.title}
                              department={p.department}
                              role={p.role}
                              micMuted={p.micMuted}
                              camOff={p.camOff}
                              screenSharing={p.screenSharing}
                              handRaised={p.handRaised}
                              isLocal={p.peerId === myPeerId}
                              featured={cinemaStageMode && visibleParticipants.length <= 1}
                              fullBleed
                              hideOverlayText={false}
                              videoFilter={
                                p.peerId === myPeerId
                                  ? localTunerVideoFilter
                                  : remoteCinemaVideoFilter
                              }
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Control Dock (toggled by Bottom ☰ on both desktop & mobile in Pro Mode) */}
            <div
              className={`relative z-20 rounded-xl border border-slate-800 bg-slate-900/95 px-3 py-2.5 ${
                mobileEdgeBottom ? 'flex mb-12' : 'hidden'
              } flex-wrap items-center justify-between gap-2`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMic}
                  className={`h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer border ${
                    micMuted
                      ? 'bg-rose-950/60 border-rose-700/70 text-rose-200'
                      : 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  }`}
                >
                  {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{micMuted ? '已靜音' : '麥克風'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleCam}
                  className={`h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer border ${
                    camOff
                      ? 'bg-rose-950/60 border-rose-700/70 text-rose-200'
                      : 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  }`}
                >
                  {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                  <span>{camOff ? '已關鏡' : '視訊鏡頭'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleScreenShare()}
                  className={`h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer border ${
                    screenSharing
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  }`}
                >
                  {screenSharing ? <MonitorOff className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
                  <span>{screenSharing ? '停止簡報' : '共享簡報畫面'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleSpeechToText}
                  className={`h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer border ${
                    speechActive
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{speechActive ? '停止即時逐字稿' : '語音轉逐字稿'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => sendWs({ type: 'hand:toggle' })}
                  className={`h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer border ${
                    me.handRaised
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  }`}
                >
                  <Hand className="w-4 h-4" />
                  <span>{me.handRaised ? '放下舉手' : '舉手'}</span>
                </button>

                <SessionRecordButton
                  isRecording={sessionRecorder.isRecording}
                  isPaused={sessionRecorder.isPaused}
                  elapsedSec={sessionRecorder.elapsedSec}
                  saving={sessionRecorder.saving}
                  variant="toolbar"
                  onStart={handleStartBoardroomRecording}
                  onPauseOrResume={sessionRecorder.pauseOrResumeRecording}
                  onStop={() => void sessionRecorder.stopAndSaveRecording()}
                />

                <button
                  type="button"
                  onClick={() => {
                    setReplayInitialId(null);
                    setReplayModalOpen(true);
                  }}
                  className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-emerald-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Film className="w-4 h-4 text-emerald-400" />
                  <span>回放館{recordingCount > 0 ? ` (${recordingCount})` : ''}</span>
                </button>

                <select
                  aria-label="即時切換會議視訊畫質"
                  value={videoQuality}
                  disabled={switchingQuality}
                  onChange={(e) => void handleChangeQuality(e.target.value as BoardroomQualityId)}
                  className="h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-emerald-200 cursor-pointer focus:outline-none focus:border-indigo-500"
                >
                  {BOARDROOM_QUALITY_ORDER.map((qid) => {
                    const q = BOARDROOM_QUALITY_PRESETS[qid];
                    return (
                      <option key={qid} value={qid}>
                        畫質：{q.label} ({q.specLabel})
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  onClick={() => setVideoTunerOpen(true)}
                  className="h-9 px-3 rounded-lg bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-400/70 text-xs font-semibold text-indigo-200 hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>影像調校</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleBoardroomCompactSixInch(!compactSixInchMode)}
                  className={`h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    compactSixInchMode
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950 font-bold'
                      : 'bg-emerald-500/15 hover:bg-emerald-500 border-emerald-400/60 text-emerald-200 hover:text-slate-950'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                  <span>{compactSixInchMode ? '6 吋清晰窗：開' : '6 吋清晰窗'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleBoardroomCinemaStage(!cinemaStageMode)}
                  className={`h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    cinemaStageMode
                      ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold'
                      : 'bg-amber-500/15 hover:bg-amber-400 border-amber-400/60 text-amber-200 hover:text-slate-950'
                  }`}
                >
                  <Clapperboard className="w-4 h-4" />
                  <span>{cinemaStageMode ? '電影大銀幕：開' : '電影大銀幕'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAudioPanelOpen(true)}
                  className={`h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    voiceDspConfig.mode === 'anti_echo'
                      ? 'bg-sky-500 border-sky-400 text-slate-950 font-bold'
                      : 'bg-sky-500/15 hover:bg-sky-500 border-sky-400/60 text-sky-200 hover:text-slate-950'
                  }`}
                >
                  <AudioLines className="w-4 h-4" />
                  <span>
                    {voiceDspConfig.mode === 'anti_echo' ? '抗回叩：強' : '降噪防回音'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await cleanupMeetingResources();
                    setRoom(null);
                    setMyPeerId(null);
                  }}
                  className="h-9 px-3 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>離開</span>
                </button>
                {me.role === 'host' && (
                  <button
                    type="button"
                    onClick={() => sendWs({ type: 'boardroom:end' })}
                    className="h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>結束全員會議</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Executive Rail: AI Transcript & Minutes / Breakout Rooms / Security & Roster (toggled by Right ☰ on desktop & mobile) */}
          {mobileEdgeRight || stageSideRailOpen ? (
          <aside className="fixed inset-y-14 right-0 w-[86vw] max-w-sm z-35 shadow-2xl lg:static lg:w-auto lg:max-w-none lg:col-span-4 xl:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#0F172A] flex flex-col max-h-[calc(100vh-3.5rem)]">
            <div className="grid grid-cols-3 border-b border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setRailTab('ai')}
                className={`py-3 font-medium border-b-2 transition-colors cursor-pointer ${
                  railTab === 'ai'
                    ? 'border-indigo-500 text-white bg-slate-900/60'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                AI 逐字稿 ({room.transcript.length})
              </button>
              <button
                type="button"
                onClick={() => setRailTab('breakout')}
                className={`py-3 font-medium border-b-2 transition-colors cursor-pointer ${
                  railTab === 'breakout'
                    ? 'border-indigo-500 text-white bg-slate-900/60'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                分組討論 ({room.breakoutRooms.length})
              </button>
              <button
                type="button"
                onClick={() => setRailTab('security')}
                className={`py-3 font-medium border-b-2 transition-colors cursor-pointer ${
                  railTab === 'security'
                    ? 'border-indigo-500 text-white bg-slate-900/60'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                與會 ({room.participants.length})
                {room.waitingList.length > 0 ? ` +${room.waitingList.length}` : ''}
              </button>
            </div>

            {/* Rail Tab 1: AI Live Transcript + Gemini Minutes + ERP Dispatch */}
            {railTab === 'ai' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-3 border-b border-slate-800 space-y-2">
                  <button
                    type="button"
                    disabled={generatingAi || room.transcript.length === 0}
                    onClick={() => void handleGenerateAiMinutes()}
                    className="w-full py-2.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {generatingAi
                        ? 'Gemini AI 正在彙整高管決議與派工...'
                        : '生成 Gemini AI 高管會議紀要'}
                    </span>
                  </button>
                  {interimSpeech && (
                    <div className="text-[11px] text-indigo-300 bg-indigo-950/50 border border-indigo-800/60 rounded px-2.5 py-1.5">
                      辨識中：{interimSpeech}
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {/* Structured AI Minutes Result Card */}
                  {activeMinutes && (
                    <div className="rounded-xl border border-indigo-500/50 bg-slate-900 p-3.5 space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
                          <FileText className="w-4 h-4" />
                          Gemini AI 高管紀要
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadMarkdown(activeMinutes)}
                          className="text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          下載 MD
                        </button>
                      </div>

                      <p className="text-slate-200 leading-relaxed">{activeMinutes.executiveSummary}</p>

                      {activeMinutes.keyDecisions.length > 0 && (
                        <div>
                          <div className="font-semibold text-slate-300 mb-1">核心決議</div>
                          <ul className="space-y-1 text-slate-300 list-disc pl-4">
                            {activeMinutes.keyDecisions.map((d, i) => (
                              <li key={i}>{d}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {activeMinutes.breakoutHighlights.length > 0 && (
                        <div>
                          <div className="font-semibold text-slate-300 mb-1">各分組討論亮點</div>
                          <div className="space-y-1.5">
                            {activeMinutes.breakoutHighlights.map((b, i) => (
                              <div key={i} className="rounded bg-slate-950 border border-slate-800 p-2">
                                <div className="font-medium text-indigo-300">{b.groupName}</div>
                                <div className="text-slate-300 mt-0.5">{b.summary}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {activeMinutes.actionItems.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-slate-800">
                          <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                            <ClipboardCheck className="w-4 h-4" />
                            ERP 行動派工清單 (TODO_T)
                          </div>
                          <div className="space-y-1.5">
                            {activeMinutes.actionItems.map((item) => (
                              <label
                                key={item.id}
                                className="flex items-start gap-2 rounded bg-slate-950 border border-slate-800 p-2 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  disabled={item.dispatchedToErp}
                                  checked={item.dispatchedToErp || selectedActionIds[item.id] !== false}
                                  onChange={(e) =>
                                    setSelectedActionIds((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.checked,
                                    }))
                                  }
                                  className="mt-0.5"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-slate-100 font-medium">
                                    [{item.priority}] {item.title}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {item.ownerName} ({item.department}) · 截止 {item.dueDate}
                                  </div>
                                  {item.dispatchedToErp && (
                                    <div className="text-[11px] text-emerald-400 mt-0.5">
                                      已寫入 ERP 代辦系統
                                    </div>
                                  )}
                                </div>
                              </label>
                            ))}
                          </div>

                          <button
                            type="button"
                            disabled={dispatchingTodos || !canDispatchErpTodo}
                            onClick={() => void handleDispatchSelectedToErp(activeMinutes)}
                            className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                          >
                            {dispatchingTodos
                              ? '寫入 ERP TODO_T 中...'
                              : canDispatchErpTodo
                              ? '一鍵寫入 ERP 代辦事項 (TODO_T)'
                              : '請先登入主系統帳號以啟用 ERP 一鍵派工'}
                          </button>

                          {dispatchResultMsg && (
                            <div className="text-[11px] text-emerald-300 bg-emerald-950/40 border border-emerald-700/60 rounded p-2">
                              {dispatchResultMsg}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Transcript Feed */}
                  {room.transcript.length === 0 ? (
                    <div className="text-xs text-slate-500 text-center py-8 space-y-1">
                      <div>尚無會議逐字稿</div>
                      <div>點擊下方「語音轉逐字稿」或直接輸入重點發言即可累積紀錄。</div>
                    </div>
                  ) : (
                    room.transcript.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-medium text-slate-200">
                            {entry.speakerName}
                            {entry.speakerTitle ? ` · ${entry.speakerTitle}` : ''}
                          </span>
                          <span className="text-indigo-300">{entry.roomName}</span>
                        </div>
                        <div className="text-slate-300 leading-relaxed">{entry.text}</div>
                      </div>
                    ))
                  )}
                </div>

                {/* Manual executive note input */}
                <form
                  onSubmit={handleAppendManualNote}
                  className="p-3 border-t border-slate-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={manualNoteInput}
                    onChange={(e) => setManualNoteInput(e.target.value)}
                    placeholder={`以「${currentRoomLabel}」身分輸入決議或發言...`}
                    className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}

            {/* Rail Tab 2: Breakout Rooms */}
            {railTab === 'breakout' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
                <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-100">我的所在空間</span>
                    <span className="text-indigo-300">{currentRoomLabel}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'breakout:switch', breakoutRoomId: null })}
                      className={`px-2.5 py-1.5 rounded border cursor-pointer ${
                        myBreakoutId === null
                          ? 'bg-indigo-600 border-indigo-500 text-white'
                          : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      主會議室
                    </button>
                    {room.breakoutRooms.map((b) => {
                      const count = room.participants.filter((p) => p.breakoutRoomId === b.id).length;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          disabled={!room.breakoutActive && !isHost}
                          onClick={() => sendWs({ type: 'breakout:switch', breakoutRoomId: b.id })}
                          className={`px-2.5 py-1.5 rounded border cursor-pointer disabled:opacity-40 ${
                            myBreakoutId === b.id
                              ? 'bg-indigo-600 border-indigo-500 text-white'
                              : 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {b.name} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isHost && (
                  <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 space-y-3">
                    <div className="font-semibold text-slate-100 flex items-center justify-between">
                      <span>主席分組排程控制</span>
                      {room.breakoutActive ? (
                        <button
                          type="button"
                          onClick={() => sendWs({ type: 'breakout:recall_all' })}
                          className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold cursor-pointer"
                        >
                          一鍵召回全員
                        </button>
                      ) : null}
                    </div>

                    <div className="space-y-2">
                      {breakoutDraft.map((grp, idx) => (
                        <div key={grp.id} className="rounded bg-slate-950 border border-slate-800 p-2 space-y-1.5">
                          <input
                            type="text"
                            value={grp.name}
                            onChange={(e) =>
                              setBreakoutDraft((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                              )
                            }
                            className="w-full bg-transparent text-slate-100 font-medium focus:outline-none"
                          />
                          <input
                            type="text"
                            value={grp.topic}
                            onChange={(e) =>
                              setBreakoutDraft((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, topic: e.target.value } : item))
                              )
                            }
                            className="w-full bg-transparent text-[11px] text-slate-400 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-slate-400 shrink-0">分組時長</label>
                      <select
                        value={breakoutMinutes}
                        onChange={(e) => setBreakoutMinutes(Number(e.target.value))}
                        className="flex-1 rounded bg-slate-950 border border-slate-700 px-2 py-1.5 text-slate-100"
                      >
                        <option value={5}>5 分鐘</option>
                        <option value={10}>10 分鐘</option>
                        <option value={15}>15 分鐘</option>
                        <option value={20}>20 分鐘</option>
                        <option value={30}>30 分鐘</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          sendWs({
                            type: 'breakout:start',
                            rooms: breakoutDraft,
                            durationMinutes: breakoutMinutes,
                            autoAssign: true,
                          })
                        }
                        className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                      >
                        {room.breakoutActive ? '重新計時' : '啟動分組'}
                      </button>
                    </div>

                    {room.breakoutActive && (
                      <div className="pt-2 border-t border-slate-800 space-y-1.5">
                        <div className="text-slate-400">跨組全體廣播（所有分組同步彈出）</div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={broadcastInput}
                            onChange={(e) => setBroadcastInput(e.target.value)}
                            placeholder="例：剩下 3 分鐘，請各組整理 3 點結論"
                            className="flex-1 rounded bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!broadcastInput.trim()) return;
                              sendWs({ type: 'breakout:broadcast', text: broadcastInput.trim() });
                              setBroadcastInput('');
                            }}
                            className="px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-medium cursor-pointer"
                          >
                            廣播
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Rail Tab 3: Security + Waiting Room + Participants */}
            {railTab === 'security' && (
              <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
                {isHost && (
                  <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 space-y-2">
                    <div className="font-semibold text-slate-100">機密會議安全開關</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => sendWs({ type: 'room:security', roomLocked: !room.roomLocked })}
                        className={`px-2.5 py-2 rounded border text-left flex items-center gap-1.5 cursor-pointer ${
                          room.roomLocked
                            ? 'bg-amber-950/60 border-amber-600/60 text-amber-200'
                            : 'bg-slate-950 border-slate-700 text-slate-300'
                        }`}
                      >
                        {room.roomLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        <span>{room.roomLocked ? '已鎖門' : '鎖定會議室'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          sendWs({ type: 'room:security', waitingRoomEnabled: !room.waitingRoomEnabled })
                        }
                        className={`px-2.5 py-2 rounded border text-left flex items-center gap-1.5 cursor-pointer ${
                          room.waitingRoomEnabled
                            ? 'bg-indigo-950/60 border-indigo-600/60 text-indigo-200'
                            : 'bg-slate-950 border-slate-700 text-slate-300'
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{room.waitingRoomEnabled ? '等候室開啟' : '啟用等候室'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          sendWs({ type: 'room:security', watermarkEnabled: !room.watermarkEnabled })
                        }
                        className={`px-2.5 py-2 rounded border text-left flex items-center gap-1.5 cursor-pointer ${
                          room.watermarkEnabled
                            ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-200'
                            : 'bg-slate-950 border-slate-700 text-slate-300'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{room.watermarkEnabled ? '浮水印保護中' : '開啟防外洩浮水印'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => sendWs({ type: 'host:mute_all' })}
                        className="px-2.5 py-2 rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 text-slate-200 text-left flex items-center gap-1.5 cursor-pointer"
                      >
                        <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                        <span>全體靜音</span>
                      </button>
                    </div>
                  </div>
                )}

                {isHost && room.waitingList.length > 0 && (
                  <div className="rounded-lg bg-amber-950/30 border border-amber-700/60 p-3 space-y-2">
                    <div className="font-semibold text-amber-200 flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5" />
                      等候室待放行（{room.waitingList.length}）
                    </div>
                    {room.waitingList.map((w) => (
                      <div
                        key={w.peerId}
                        className="flex items-center justify-between gap-2 rounded bg-slate-950/80 p-2"
                      >
                        <div>
                          <div className="font-medium text-slate-100">{w.displayName}</div>
                          <div className="text-[11px] text-slate-400">
                            {w.title} · {w.department}
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleDecideWaitingPeer(w.peerId, true)}
                            className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                          >
                            放行
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecideWaitingPeer(w.peerId, false)}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-rose-300 cursor-pointer"
                          >
                            婉拒
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-slate-400 font-medium">
                    與會名冊（{room.participants.length} / {Math.min(12, room.maxParticipants || 12)} 人 · 超出 12 人無法進入）
                  </div>
                  {room.participants.map((p) => (
                    <div
                      key={p.peerId}
                      className="rounded-lg bg-slate-900 border border-slate-800 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-100 truncate">
                          {p.displayName} {p.role === 'host' ? '（主席）' : ''}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {p.title} · {p.department}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {p.handRaised && <Hand className="w-3.5 h-3.5 text-amber-400" />}
                        {p.micMuted ? (
                          <MicOff className="w-3.5 h-3.5 text-rose-400" />
                        ) : (
                          <Mic className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        {isHost && room.breakoutActive && (
                          <select
                            value={p.breakoutRoomId || ''}
                            onChange={(e) =>
                              sendWs({
                                type: 'breakout:assign',
                                targetPeerId: p.peerId,
                                breakoutRoomId: e.target.value || null,
                              })
                            }
                            className="rounded bg-slate-950 border border-slate-700 px-1.5 py-0.5 text-[11px] text-slate-200"
                          >
                            <option value="">主會場</option>
                            {room.breakoutRooms.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name.slice(0, 8)}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
          ) : null}
        </div>
      )}

      {/* NON-LIVE VIEWS: Breakfast POS-Style Executive Panel / Archives / Billing */}
      {!room && !waitingState && activeTab === 'lobby' && (
        <main className="studio-pos-lobby flex-1 w-full flex flex-col">
          {seniorSimpleMode ? (
            <SeniorSimpleBoardroomLobby
              systemTitle={boardroomPos.config.systemTitle}
              displayName={initialRoomId ? joinName : hostName}
              onChangeDisplayName={(next) => {
                setHostName(next);
                setJoinName(next);
              }}
              joinRoomCode={joinRoomCode}
              onChangeJoinRoomCode={(code) => setJoinRoomCode(extractBoardroomCode(code))}
              roomPreview={roomPreview}
              hasInviteLink={Boolean(initialRoomId)}
              connecting={connecting}
              errorBanner={errorBanner}
              onClearError={() => setErrorBanner(null)}
              onStartVideoCall={() => void openBoardroomSocket('create')}
              onJoinVideoCall={(code, opts) => {
                const cleaned = extractBoardroomCode(code);
                setJoinRoomCode(cleaned);
                void openBoardroomSocket('join', undefined, cleaned, opts);
              }}
              onOpenQrInvite={() => setQrInviteOpen(true)}
              onCopyLineInvite={copyFullLineInvite}
              copiedLineInvite={copiedFullInvite}
              themeLabel={boardroomPos.activeTheme.label}
              themeCanvasHex={boardroomPos.activeTheme.canvasHex}
              themeCardHex={boardroomPos.activeTheme.cardHex}
              largeText={boardroomPos.largeText}
              onOpenThemeDrawer={() => boardroomPos.setLeftDrawerOpen(true)}
              onToggleLargeText={() => boardroomPos.setLargeText(!boardroomPos.largeText)}
              onSwitchToProMode={() => setSeniorSimpleMode(false)}
              recordingCount={recordingCount}
              onOpenReplayCenter={() => setActiveTab('replays')}
              onOpenPersonalBundle={() => setPersonalBundleOpen(true)}
            />
          ) : (
          <>
          {/* Compact 403 Prevention Bar when host is on private ais-dev- preview host */}
          {isPrivateDevHost && isActiveRoomOnPrivateDev && (
            <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-5 pt-3">
              <div className="rounded-xl border border-amber-500/50 bg-amber-950/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-amber-200 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="leading-snug">
                    目前為開發站（<code className="font-mono text-amber-300">ais-dev-</code>），外部手機無法直連。請切換公開站開房，手機掃碼即可秒連！
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => selectServerHostMode('public_custom')}
                    className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    切換正式主機開房（手機可連）
                  </button>
                  <a
                    href={`${sharedPreviewOrigin}/?portal=boardroom`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 font-bold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>直接開公開站</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* TOP-PRIORITY MOBILE/INVITED GUEST HERO JOIN CARD when arriving via QR code / invite link (?room=EXEC-XXXXXX) */}
          {Boolean(initialRoomId) && !showCreateForInvitee && (
            <div className="max-w-3xl w-full mx-auto px-3 sm:px-5 pt-4 pb-2">
              <div className="rounded-2xl border-2 border-emerald-500/70 bg-slate-900/95 p-4 sm:p-6 space-y-4 shadow-2xl">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-2 text-emerald-300 text-xs font-bold mb-1">
                      <UserCheck className="w-4 h-4" />
                      <span>您已受邀進入企業高管 AI 會議室</span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-white break-words">
                      {roomPreview?.exists && roomPreview.title
                        ? roomPreview.title
                        : `會議室代碼：${extractBoardroomCode(joinRoomCode || initialRoomId || '')}`}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      {roomPreview?.loading && (
                        <span className="text-slate-400">正在確認會議室即時狀態...</span>
                      )}
                      {roomPreview?.checked && roomPreview.exists && (() => {
                        const previewCap = Math.min(12, roomPreview.maxParticipants ?? 12);
                        const previewCount = roomPreview.participantCount ?? 1;
                        const isFull = previewCount >= previewCap;
                        return (
                          <>
                            <span
                              className={`px-2.5 py-1 rounded-lg border font-bold ${
                                isFull
                                  ? 'bg-rose-950/80 border-rose-500/60 text-rose-200'
                                  : 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'
                              }`}
                            >
                              {isFull
                                ? `人數已滿（${previewCount}/${previewCap} 人）· 超出 12 人無法進入`
                                : `會議進行中 · 主席：${roomPreview.hostName || '主持人'} · ${previewCount}/${previewCap} 人在席`}
                            </span>
                            {roomPreview.waitingRoomEnabled && !isFull && (
                              <span className="px-2.5 py-1 rounded-lg bg-indigo-950/70 border border-indigo-500/50 text-indigo-200">
                                本場次開啟等候室，入座後主席將立即放行
                              </span>
                            )}
                            {roomPreview.roomLocked && (
                              <span className="px-2.5 py-1 rounded-lg bg-amber-950/70 border border-amber-500/50 text-amber-200">
                                目前鎖門中，請通知主席解鎖
                              </span>
                            )}
                          </>
                        );
                      })()}
                      {roomPreview?.checked && !roomPreview.exists && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-amber-950/80 border border-amber-500/50 text-amber-200">
                            此主機暫查無會議室「{roomPreview.roomId}」（請確認主席已於同一個公開站開房）
                          </span>
                          <button
                            type="button"
                            onClick={() => setRoomPreviewTick((t) => t + 1)}
                            className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-bold cursor-pointer"
                          >
                            重新查詢
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreateForInvitee(true)}
                    className="text-xs text-slate-400 hover:text-slate-200 underline cursor-pointer shrink-0"
                  >
                    改看高管點餐面板／發起新會議
                  </button>
                </div>

                {roomPreview?.checked &&
                  roomPreview.exists &&
                  (roomPreview.participantCount ?? 0) >= Math.min(12, roomPreview.maxParticipants ?? 12) && (
                    <div className="rounded-xl bg-rose-950/70 border border-rose-500/70 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-rose-100">
                      本系統限 1～12 人同步會議／家族聚會／高管 AI 會議，目前人數已達 12 人上限，超出 12 人無法進入。
                    </div>
                  )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">會議室代碼</label>
                    <input
                      type="text"
                      value={joinRoomCode}
                      onChange={(e) => setJoinRoomCode(extractBoardroomCode(e.target.value))}
                      placeholder="例：EXEC-8A3F2B"
                      className="w-full h-11 rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm font-mono text-emerald-300 uppercase focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">您的姓名</label>
                    <input
                      type="text"
                      value={joinName}
                      onChange={(e) => setJoinName(e.target.value)}
                      className="w-full h-11 rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">職稱</label>
                    <input
                      type="text"
                      value={joinTitle}
                      onChange={(e) => setJoinTitle(e.target.value)}
                      className="w-full h-11 rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">部門</label>
                    <input
                      type="text"
                      value={joinDept}
                      onChange={(e) => setJoinDept(e.target.value)}
                      className="w-full h-11 rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {(() => {
                  const previewIsFull =
                    Boolean(roomPreview?.checked && roomPreview.exists) &&
                    (roomPreview?.participantCount ?? 0) >= Math.min(12, roomPreview?.maxParticipants ?? 12);
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={connecting || !extractBoardroomCode(joinRoomCode) || previewIsFull}
                        onClick={() => void openBoardroomSocket('join', undefined, joinRoomCode)}
                        className="w-full min-h-[50px] py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                      >
                        <Users className="w-5 h-5" />
                        <span>
                          {previewIsFull
                            ? '已達 12 人上限（無法進入）'
                            : connecting
                            ? '正在連線會議室...'
                            : '立即入座（視訊＋語音）'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={connecting || !extractBoardroomCode(joinRoomCode) || previewIsFull}
                        onClick={() =>
                          void openBoardroomSocket('join', undefined, joinRoomCode, { skipMedia: true })
                        }
                        className="w-full min-h-[50px] py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-emerald-500/50 text-emerald-200 text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Smartphone className="w-4 h-4 text-emerald-400" />
                        <span>{previewIsFull ? '已達 12 人上限' : '免鏡頭快速入座（純聆聽／最穩）'}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Primary Breakfast POS-Style Executive Panel: Pure Built-In 1-12 Person Independent AI Live System */}
          {(!initialRoomId || showCreateForInvitee) && (
          <ExecutivePosBoardroomPanel
            systemTitle={boardroomPos.config.systemTitle}
            meetingTitle={meetingTitle}
            onChangeMeetingTitle={setMeetingTitle}
            companyKey={companyKey}
            defaultHostName={hostName}
            defaultHostTitle={hostTitle}
            defaultHostDept={hostDept}
            crudMode={boardroomPos.crudMode}
            canDispatchErpTodo={canDispatchErpTodo}
            erpTargetMid={erpTargetMid}
            onOpenQrInvite={() => setQrInviteOpen(true)}
            onStartBuiltInRoom={() => void openBoardroomSocket('create')}
            onJoinBuiltInRoom={(code, opts) => {
              const cleaned = extractBoardroomCode(code);
              setJoinRoomCode(cleaned);
              void openBoardroomSocket('join', undefined, cleaned, opts);
            }}
            joinRoomCode={joinRoomCode}
            onChangeJoinRoomCode={(code) => setJoinRoomCode(extractBoardroomCode(code))}
            connectingBuiltIn={connecting}
            builtInErrorBanner={errorBanner}
            onClearBuiltInError={() => setErrorBanner(null)}
            themeLabel={boardroomPos.activeTheme.label}
            themeCanvasHex={boardroomPos.activeTheme.canvasHex}
            themeCardHex={boardroomPos.activeTheme.cardHex}
            largeText={boardroomPos.largeText}
            onOpenThemeDrawer={() => boardroomPos.setLeftDrawerOpen(true)}
            onToggleLargeText={() => boardroomPos.setLargeText(!boardroomPos.largeText)}
            onTogglePaletteDock={() => boardroomPos.setPaletteOpen((v) => !v)}
            onArchivesUpdated={() => void loadArchives()}
            recordingCount={recordingCount}
            onOpenReplayCenter={() => setActiveTab('replays')}
          />
          )}

          {/* Collapsible Advanced Built-In SFU Setup & Invited Guest Entry */}
          <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-5 pb-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setShowAdvancedSfuSetup((v) => !v)}
                className="min-h-[40px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                {showAdvancedSfuSetup ? (
                  <ChevronUp className="w-4 h-4 text-emerald-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-emerald-400" />
                )}
                <span>
                  {showAdvancedSfuSetup
                    ? '收合進階內建視訊開房設定（SFU／防 403 主機／等候室）'
                    : '展開進階內建視訊開房設定（SFU／防 403 主機／等候室）'}
                </span>
              </button>
              <button
                type="button"
                onClick={boardroomPos.openPasscodeOrEdit}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-300 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                {boardroomPos.crudMode ? '存檔並返回正式頁面' : '頁面修改模式（密碼 8888）'}
              </button>
            </div>

          {(showAdvancedSfuSetup || Boolean(initialRoomId)) && (
          <div className="space-y-5">
          {/* Private AI Studio Dev Preview 403 Prevention Card */}
          {isPrivateDevHost && (
            <div className="rounded-xl border border-amber-500/50 bg-amber-950/30 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-amber-200">
                      手機版出現 403？因目前為開發預覽網域（ais-dev-），請使用公開分享站開會與掃碼
                    </div>
                    <p className="text-xs text-amber-100/85 leading-relaxed">
                      <code className="font-mono text-amber-300">ais-dev-</code> 僅限開發者本機登入存取，他人手機開啟會直接顯示 403 Forbidden。請改用公開分享站（<code className="font-mono text-emerald-300">{sharedPreviewOrigin}</code>）或正式主機（<code className="font-mono text-emerald-300">{OFFICIAL_SHARED_APP_URL}</code>）。
                    </p>
                  </div>
                </div>
                <a
                  href={`${shareableBaseOrigin}/?portal=boardroom`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>直接開啟公開站（不 403）</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => selectServerHostMode('public_custom')}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold border cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                    serverHostMode === 'public_custom'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-emerald-300 border-emerald-500/40 hover:border-emerald-400'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>正式主機（Render / 自訂網域 · 預設）</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectServerHostMode('shared_preview')}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                    serverHostMode === 'shared_preview'
                      ? 'bg-indigo-500 text-white border-indigo-400'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  公開分享站（ais-pre- · 不 403）
                </button>
                <button
                  type="button"
                  onClick={() => selectServerHostMode('current')}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                    serverHostMode === 'current'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  本機開發站（僅同電腦測試）
                </button>
                <button
                  type="button"
                  onClick={() => setQrInviteOpen(true)}
                  className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                  <span>顯示手機掃碼 QR Code</span>
                </button>
              </div>

              {serverHostMode === 'public_custom' && (
                <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="url"
                    value={publicOriginInput}
                    onChange={(e) => setPublicOriginInput(e.target.value)}
                    placeholder={OFFICIAL_SHARED_APP_URL}
                    className="flex-1 h-9 px-3 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-400 focus:outline-none text-xs font-mono text-emerald-200"
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    不可填 script.google.com 或 ais-dev-
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Subscription Status Bar */}
          {subscription && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div>
                  <span className="text-slate-400">企業方案：</span>
                  <span className="font-semibold text-white">{subscription.planLabel}</span>
                </div>
                <div className="tabular-nums">
                  <span className="text-slate-400">單場席次：</span>
                  <span className="text-emerald-300 font-semibold">{subscription.maxParticipants} 位高管</span>
                </div>
                <div className="tabular-nums">
                  <span className="text-slate-400">雲端 SFU 餘額：</span>
                  <span className="text-indigo-300 font-semibold">
                    {subscription.sfuQuotaGb < 0
                      ? '不限流量'
                      : `${subscription.sfuRemainingGb.toFixed(1)} / ${subscription.sfuQuotaGb} GB`}
                  </span>
                </div>
                <div className="tabular-nums text-slate-400">
                  剩餘 {subscription.daysRemaining} 天
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPersonalBundleOpen(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>購買個人月租合購（1～12人會議＋單向直播）</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('billing')}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CreditCard className="w-3.5 h-3.5 text-indigo-400" />
                  <span>方案升級／總部收費管理</span>
                </button>
              </div>
            </div>
          )}

          {/* Dedicated Invited Guest Hero Card has been promoted to the very top of the page for instant mobile 1-tap join */}

          {/* Create vs Join 2-Column Workspace */}
          {(!initialRoomId || showCreateForInvitee) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Create New Executive Boardroom */}
            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-white">發起企業高管 AI 會議室</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    開啟即時視訊簡報、分組討論室與 Gemini AI 自動會議紀要派工
                  </p>
                </div>
                <Layers className="w-5 h-5 text-indigo-400" />
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1">會議主題</label>
                  <input
                    type="text"
                    value={meetingTitle}
                    onChange={(e) => setMeetingTitle(e.target.value)}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-300 mb-1">主席姓名</label>
                    <input
                      type="text"
                      value={hostName}
                      onChange={(e) => setHostName(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">職稱</label>
                    <input
                      type="text"
                      value={hostTitle}
                      onChange={(e) => setHostTitle(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">部門</label>
                    <input
                      type="text"
                      value={hostDept}
                      onChange={(e) => setHostDept(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">主席今日簡報主題（顯示於高管卡片目錄）</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={hostAgendaTopic}
                    onChange={(e) => setHostAgendaTopic(e.target.value)}
                    placeholder="例：本週集團業績毛利總覽與優先資源決議"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">會議議程（每行一項，供 Gemini AI 對照產出決議）</label>
                  <textarea
                    rows={3}
                    value={agendaText}
                    onChange={(e) => setAgendaText(e.target.value)}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 mb-1">視訊傳輸引擎（三引擎 SFU 自動保護）</label>
                    <select
                      value={sfuPref}
                      onChange={(e) => setSfuPref(e.target.value as LiveSfuEnginePreference)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="auto">
                        自動最佳化（建議：{sfuProviders ? SFU_LABELS[sfuProviders.recommendedEngine] : '自動偵測'}）
                      </option>
                      <option value="livekit">
                        LiveKit Cloud SFU {sfuProviders?.livekit.configured ? '（已就緒）' : '（未設定金鑰將自動切換）'}
                      </option>
                      <option value="cloudflare">
                        Cloudflare Realtime SFU{' '}
                        {sfuProviders?.cloudflare.configured ? '（已就緒）' : '（未設定金鑰將自動切換）'}
                      </option>
                      <option value="mesh">內建零成本 P2P 直連（不消耗雲端流量）</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">桌機視訊與簡報畫質（會議中可隨時熱切換）</label>
                    <select
                      value={videoQuality}
                      onChange={(e) => setVideoQuality(e.target.value as BoardroomQualityId)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-emerald-200 focus:outline-none focus:border-indigo-500"
                    >
                      {BOARDROOM_QUALITY_ORDER.map((qid) => {
                        const q = BOARDROOM_QUALITY_PRESETS[qid];
                        return (
                          <option key={qid} value={qid}>
                            {q.label}（{q.specLabel}）
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={optWatermark}
                      onChange={(e) => setOptWatermark(e.target.checked)}
                    />
                    <span>防外洩動態帳號浮水印</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={optWaitingRoom}
                      onChange={(e) => setOptWaitingRoom(e.target.checked)}
                    />
                    <span>啟用貴賓等候室審核</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={optRoomLocked}
                      onChange={(e) => setOptRoomLocked(e.target.checked)}
                    />
                    <span>開會後立即鎖門</span>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => void openBoardroomSocket('create')}
                  className="studio-pos-cta w-full min-h-[52px] py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-[0.99] transition-transform"
                >
                  <Plus className="w-5 h-5" />
                  <span>{connecting ? '正在初始化會議室與視訊通道...' : '立即開啟高管 AI 會議室'}</span>
                </button>
              </div>
            </div>

            {/* Join Existing Room + Capabilities Summary */}
            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 space-y-3.5 text-xs">
                <div className="border-b border-slate-800 pb-3">
                  <h2 className="text-base font-semibold text-white">輸入會議代碼快速入座</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    貼上 `EXEC-XXXXXX` 會議代碼或整段 LINE 邀請網址皆可自動擷取加入
                  </p>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">會議室代碼或邀請連結</label>
                  <input
                    type="text"
                    value={joinRoomCode}
                    onChange={(e) => setJoinRoomCode(extractBoardroomCode(e.target.value))}
                    placeholder="貼上 EXEC-8A3F2B 或整段邀請網址"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono text-white uppercase focus:outline-none focus:border-indigo-500"
                  />
                  {roomPreview?.checked && roomPreview.exists && (
                    <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-600/50 text-[11px] text-emerald-200 flex items-center justify-between gap-2">
                      <span className="truncate">
                        已找到：{roomPreview.title}（主席 {roomPreview.hostName} · {roomPreview.participantCount ?? 1} 人）
                      </span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    </div>
                  )}
                  {roomPreview?.checked && !roomPreview.exists && (
                    <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-amber-950/50 border border-amber-600/50 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                      <span>此主機暫查無 {roomPreview.roomId}（確認是否已開房或切換公開主機）</span>
                      <button
                        type="button"
                        onClick={() => setRoomPreviewTick((t) => t + 1)}
                        className="underline text-amber-300 cursor-pointer shrink-0"
                      >
                        重試
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-slate-300 mb-1">姓名</label>
                    <input
                      type="text"
                      value={joinName}
                      onChange={(e) => setJoinName(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">職稱</label>
                    <input
                      type="text"
                      value={joinTitle}
                      onChange={(e) => setJoinTitle(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-1">部門</label>
                    <input
                      type="text"
                      value={joinDept}
                      onChange={(e) => setJoinDept(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">今日簡報主題（選填，將顯示於您的高管卡片）</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={joinAgendaTopic}
                    onChange={(e) => setJoinAgendaTopic(e.target.value)}
                    placeholder="例：Q4 門市拓展進度與人力缺口說明"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="button"
                  disabled={connecting || !extractBoardroomCode(joinRoomCode)}
                  onClick={() => void openBoardroomSocket('join')}
                  className="studio-pos-cta w-full min-h-[52px] py-3 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-[0.99] transition-transform"
                >
                  <Users className="w-5 h-5" />
                  <span>{connecting ? '驗證並連線中...' : '立即加入高管會議室'}</span>
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-2.5 text-xs">
                <div className="font-semibold text-slate-100">本模組四大核心優勢</div>
                <ul className="space-y-2 text-slate-300">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>全公司定額月租</strong>：免按人頭計費，20–50 位高管同時開會僅需 NT$ 1,200–2,900／月。
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>簡報共享 + 分組討論室</strong>：支援一鍵螢幕簡報、倒數計時分組、跨組廣播與全員召回。
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>Gemini AI 紀要直寫 ERP</strong>：即時語音逐字稿自動區分組別，散會一鍵派工至 ERP TODO_T。
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>機密安全防護</strong>：內建動態帳號浮水印、等候室審核與鎖門機制，防止機密簡報外流。
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
          )}
          </div>
          )}
          </div>
          </>
          )}
        </main>
      )}

      {/* REPLAY ARCHIVE TAB */}
      {!room && !waitingState && activeTab === 'replays' && (
        <main className="flex-1 w-full">
          <SessionReplayCenter
            mode="embedded"
            defaultFilter={seniorSimpleMode ? 'senior_call' : 'all'}
            largeText={seniorSimpleMode || boardroomPos.largeText}
          />
        </main>
      )}

      {/* ARCHIVES TAB */}
      {!room && !waitingState && activeTab === 'archives' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-semibold text-white">AI 會議紀要檔案庫</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                檢視歷史高管例會的 Gemini AI 結構化決議，可隨時補派尚未寫入 ERP 的行動代辦事項。
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadArchives()}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
            >
              {loadingArchives ? '讀取中...' : '重新整理'}
            </button>
          </div>

          {dispatchResultMsg && (
            <div className="px-4 py-2.5 rounded-lg bg-emerald-950/40 border border-emerald-700/60 text-xs text-emerald-200">
              {dispatchResultMsg}
            </div>
          )}

          {archives.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-10 text-center text-xs text-slate-400">
              尚無歷史 AI 會議紀要。進入高管會議室並累積發言後，點擊「生成 Gemini AI 高管會議紀要」即可自動歸檔。
            </div>
          ) : (
            <div className="space-y-3">
              {archives.map((arc) => {
                const expanded = expandedArchiveId === arc.archiveId;
                const pendingCount = arc.actionItems.filter((a) => !a.dispatchedToErp).length;
                return (
                  <div
                    key={arc.archiveId}
                    className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-white">{arc.meetingTitle}</div>
                        <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                          {arc.roomId} · 主席 {arc.hostName} · {arc.participantNames?.length || 1} 位與會 ·{' '}
                          {new Date(arc.createdAt).toLocaleString('zh-TW')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadMarkdown(arc)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Markdown
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedArchiveId(expanded ? null : arc.archiveId)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                        >
                          {expanded ? '收合詳情' : `展開紀要（${arc.actionItems.length} 項派工）`}
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{arc.executiveSummary}</p>

                    {expanded && (
                      <div className="pt-3 border-t border-slate-800 space-y-3 text-xs">
                        {arc.keyDecisions.length > 0 && (
                          <div>
                            <div className="font-semibold text-slate-200 mb-1">核心決議</div>
                            <ul className="list-disc pl-4 space-y-1 text-slate-300">
                              {arc.keyDecisions.map((d, i) => (
                                <li key={i}>{d}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {arc.breakoutHighlights.length > 0 && (
                          <div>
                            <div className="font-semibold text-slate-200 mb-1">分組討論亮點</div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {arc.breakoutHighlights.map((b, i) => (
                                <div key={i} className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
                                  <div className="font-medium text-indigo-300">{b.groupName}</div>
                                  <div className="text-slate-300 mt-1">{b.summary}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {arc.actionItems.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-emerald-300">行動派工清單 (ERP TODO_T)</span>
                              {pendingCount > 0 && canDispatchErpTodo && (
                                <button
                                  type="button"
                                  disabled={dispatchingTodos}
                                  onClick={() => void handleDispatchSelectedToErp(arc)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                                >
                                  將尚未派工的 {pendingCount} 項寫入 ERP TODO_T
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {arc.actionItems.map((it) => (
                                <div key={it.id} className="rounded-lg bg-slate-950 border border-slate-800 p-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-slate-100">
                                      [{it.priority}] {it.title}
                                    </span>
                                    {it.dispatchedToErp && (
                                      <span className="text-[11px] text-emerald-400 shrink-0">已入 ERP</span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-400 mt-1">
                                    {it.ownerName}（{it.department}） · 截止 {it.dueDate}
                                  </div>
                                  {it.detail && <div className="text-slate-300 mt-1">{it.detail}</div>}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* BILLING TAB */}
      {!room && !waitingState && activeTab === 'billing' && (
        <main className="flex-1">
          <BoardroomBillingPanel
            companyKey={companyKey}
            companyName={companyName}
            snapshot={subscription}
            isHqAdmin={isHqAdmin}
            onRefreshSubscription={loadSubscription}
          />
        </main>
      )}

      <LiveTutorialAcademyModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        initialLessonId="boardroom_ai"
        initialTab="interactive"
      />

      {/* Mobile & Desktop Safe QR Code Invite Modal (Senior Simplified vs Pro Full) */}
      {qrInviteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="視訊房間手機掃碼邀請"
          className="fixed inset-0 z-[115] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          {seniorSimpleMode ? (
            <div className="w-full max-w-md rounded-3xl bg-[#111520] border-2 border-emerald-500/70 p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto text-center">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl sm:text-2xl font-extrabold text-white">
                  邀請親友一起視訊
                </h3>
                <button
                  type="button"
                  onClick={() => setQrInviteOpen(false)}
                  aria-label="關閉視窗"
                  className="w-11 h-11 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex flex-col items-center gap-3">
                <div className="p-4 rounded-2xl bg-white shadow-lg">
                  {qrInviteDataUrl ? (
                    <img
                      src={qrInviteDataUrl}
                      alt="視訊房間手機掃碼 QR Code"
                      className="w-56 h-56 block"
                    />
                  ) : (
                    <div className="w-56 h-56 flex items-center justify-center text-base text-slate-600 font-bold">
                      正在產生掃碼圖...
                    </div>
                  )}
                </div>

                {(room?.roomId || extractBoardroomCode(joinRoomCode)) && (
                  <div className="space-y-1">
                    <div className="text-sm text-slate-300 font-bold">房間號碼（最多 12 人）</div>
                    <div className="text-2xl sm:text-3xl font-mono font-extrabold tracking-widest text-emerald-300">
                      {room?.roomId || extractBoardroomCode(joinRoomCode)}
                    </div>
                  </div>
                )}

                <p className="text-base text-slate-300 leading-relaxed">
                  請親友用手機相機掃描上方圖片，或按下方按鈕複製貼到 LINE 群組。
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={copyFullLineInvite}
                  className="w-full min-h-[58px] px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-lg sm:text-xl font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-lg"
                >
                  {copiedFullInvite ? <Check className="w-6 h-6" /> : <Copy className="w-6 h-6" />}
                  <span>{copiedFullInvite ? '已複製！請貼到 LINE' : '複製邀請傳給 LINE'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQrInviteOpen(false)}
                  className="w-full min-h-[52px] px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white text-lg font-bold cursor-pointer"
                >
                  關閉返回視訊
                </button>
              </div>
            </div>
          ) : (
          <div className="w-full max-w-md rounded-2xl bg-[#111520] border border-slate-700 p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm sm:text-base font-bold text-white">
                  {room ? `邀請高管入座（${room.roomId}）` : '高管 AI 會議室・手機掃碼入口'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQrInviteOpen(false)}
                className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="p-3 rounded-xl bg-white">
                {qrInviteDataUrl ? (
                  <img
                    src={qrInviteDataUrl}
                    alt="高管 AI 會議室手機掃碼 QR Code"
                    className="w-48 h-48 block"
                  />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-600">
                    正在產生 QR Code...
                  </div>
                )}
              </div>
              <div
                className={`text-[11px] font-mono text-center break-all ${
                  isActiveRoomOnPrivateDev ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {isActiveRoomOnPrivateDev
                  ? `目前房間建立於本機開發站（僅同帳號可連）：${shareableBaseOrigin}`
                  : `已與公開主機完全同步（手機／電腦皆可掃碼直入）：${shareableBaseOrigin}`}
              </div>
            </div>

            {isActiveRoomOnPrivateDev && (
              <div className="rounded-lg bg-amber-950/50 border border-amber-500/60 p-3 text-[11px] text-amber-100 leading-relaxed space-y-2">
                <div className="font-bold text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>外部手機／高管無法連入私密開發站（ais-dev-）</span>
                </div>
                <p>
                  此會議室目前開在開發站，若要邀請外部手機或他人電腦掃碼入座，請點擊下方按鈕改用公開分享站重新開房，雙方才會連進同一台主機且不出現 403。
                </p>
                <button
                  type="button"
                  onClick={() => {
                    selectServerHostMode('public_custom');
                    setQrInviteOpen(false);
                    const officialOrigin =
                      normalizeBoardroomOrigin(publicOriginInput) || OFFICIAL_SHARED_APP_URL;
                    if (room) {
                      void openBoardroomSocket('create', officialOrigin);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
                >
                  {room
                    ? '改用正式主機（Render / 自訂網域）重新開房'
                    : '切換為正式主機（Render / 自訂網域）'}
                </button>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={lineExternalBrowser}
                onChange={(e) => setLineExternalBrowser(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
              <span>LINE 內點擊自動跳轉 Safari／Chrome（避免鏡頭無法開啟）</span>
            </label>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={mobileShareUrl}
                className="flex-1 h-10 px-3 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-emerald-300"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(mobileShareUrl).catch(() => {});
                  setCopiedCode(true);
                  window.setTimeout(() => setCopiedCode(false), 2000);
                }}
                className="h-10 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCode ? '已複製' : '複製連結'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={copyRoomCodeOnly}
                disabled={!room?.roomId && !extractBoardroomCode(joinRoomCode)}
                className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedRoomIdOnly ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedRoomIdOnly
                    ? '已複製代碼'
                    : `複製代碼 ${room?.roomId || extractBoardroomCode(joinRoomCode) || ''}`}
                </span>
              </button>
              <button
                type="button"
                onClick={copyFullLineInvite}
                className="h-9 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedFullInvite ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                <span>{copiedFullInvite ? '已複製完整文案' : '複製 LINE 邀請文案'}</span>
              </button>
            </div>
          </div>
          )}
        </div>
      )}

      <CinemaGpuFilterDefs />

      <DesktopVideoTunerPanel
        open={videoTunerOpen}
        onClose={() => setVideoTunerOpen(false)}
        tunerState={videoTunerState}
        localStream={localStream}
        accentTheme="indigo"
        cinemaStageActive={cinemaStageMode}
        onToggleCinemaStage={handleToggleBoardroomCinemaStage}
        onApplyTuning={handleApplyBoardroomVideoTuning}
        onSwitchCameraDevice={handleSwitchBoardroomCameraDevice}
        onResetCameraStream={handleResetBoardroomCameraStream}
      />
      <AudioAntiEchoPanel
        open={audioPanelOpen}
        onClose={() => setAudioPanelOpen(false)}
        config={voiceDspConfig}
        accentTheme="indigo"
        speakerMuted={speakerMuted}
        onToggleSpeakerMuted={() => setSpeakerMuted((v) => !v)}
        getTelemetry={() => voiceDspRef.current?.getTelemetry() || null}
        onChangeConfig={handleUpdateBoardroomVoiceDsp}
        onSwitchMicrophone={handleSwitchBoardroomMicrophone}
      />

      {/* Recording Saved / Error Notification Banner */}
      {(sessionRecorder.lastSaved || sessionRecorder.error) && (
        <div className="fixed bottom-4 right-4 z-[85] max-w-md rounded-xl border bg-[#0F172A] shadow-2xl p-3.5 text-xs sm:text-sm text-slate-100 space-y-2 border-emerald-500/60">
          {sessionRecorder.error ? (
            <div className="flex items-start justify-between gap-2 text-rose-200">
              <span>{sessionRecorder.error}</span>
              <button
                type="button"
                onClick={sessionRecorder.clearError}
                className="text-rose-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            sessionRecorder.lastSaved && (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-emerald-300">
                    錄影已免費存檔：{sessionRecorder.lastSaved.title}
                  </span>
                  <button
                    type="button"
                    onClick={sessionRecorder.clearLastSaved}
                    className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const savedId = sessionRecorder.lastSaved?.id || null;
                      sessionRecorder.clearLastSaved();
                      setReplayInitialId(savedId);
                      setReplayModalOpen(true);
                    }}
                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    立即觀看回放
                  </button>
                  <button
                    type="button"
                    onClick={sessionRecorder.clearLastSaved}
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
        defaultFilter={seniorSimpleMode ? 'senior_call' : 'all'}
        initialPlayId={replayInitialId}
        largeText={seniorSimpleMode || boardroomPos.largeText}
      />

      <PersonalMonthlyBundleModal
        open={personalBundleOpen}
        onClose={() => setPersonalBundleOpen(false)}
        accountKey={propCompanyKey || subscription?.companyKey}
        displayName={propCompanyName || hostName || subscription?.companyName}
        onActivatedOrOrdered={() => {
          void loadSubscription();
        }}
      />

      <PosStyleDrawersAndModals
        pos={boardroomPos}
        tabs={boardroomTopTabs}
        extraActions={boardroomExtraActions}
        onExitSystem={() => void handleExitBoardroom()}
        exitSystemLabel="返回主系統"
      />
    </div>
  );
};
