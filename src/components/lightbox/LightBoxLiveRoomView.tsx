/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  Baby,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Globe,
  HeartHandshake,
  LayoutGrid,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Pin,
  QrCode,
  Radio,
  Send,
  ShoppingBag,
  Store,
  SwitchCamera,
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

export type LiveRoomScenario =
  | 'live_commerce'
  | 'elder_care'
  | 'baby_watch'
  | 'personal_shop'
  | 'meeting';

export type LiveParticipantRole = 'host' | 'cohost' | 'viewer';

interface LiveRoomParticipant {
  peerId: string;
  displayName: string;
  role: LiveParticipantRole;
  joinedAt: string;
  micMuted: boolean;
  camOff: boolean;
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
];

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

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

interface RemoteVideoTileProps {
  stream: MediaStream;
  label: string;
  badge: string;
  isMutedAudio: boolean;
  isPrimary?: boolean;
  remoteCamOff?: boolean;
  canRevoke?: boolean;
  onRevoke?: () => void;
  fullBleed?: boolean;
  compact?: boolean;
  compactHint?: string;
  showNameplate?: boolean;
  nameplatePosition?: TileNameplatePosition;
  onClick?: () => void;
}

const RemoteVideoTile: React.FC<RemoteVideoTileProps> = ({
  stream,
  label,
  badge,
  isMutedAudio,
  isPrimary = false,
  remoteCamOff = false,
  canRevoke = false,
  onRevoke,
  fullBleed = false,
  compact = false,
  compactHint,
  showNameplate = false,
  nameplatePosition = 'top-left',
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
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    void el.play().catch(() => {});
  }, [stream]);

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
  const shouldRenderNameplate = !fullBleed || showNameplate;
  const shouldRenderKick = canRevoke && onRevoke && (!fullBleed || showNameplate);
  const posClass = getNameplatePositionClass(nameplatePosition, compact);

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden bg-[#050608] flex items-center justify-center ${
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
        className={`w-full h-full object-cover ${showAudioFallback ? 'opacity-0' : 'opacity-100'}`}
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

      {canRevoke && onRevoke && !compact && !fullBleed && (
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
  fullBleed?: boolean;
  compact?: boolean;
  compactHint?: string;
  showNameplate?: boolean;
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
  fullBleed = false,
  compact = false,
  compactHint,
  showNameplate = false,
  nameplatePosition = 'top-left',
  onClick,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      void el.play().catch(() => {});
    }
  }, [stream, camOff]);

  const shouldRenderNameplate = !fullBleed || showNameplate;
  const posClass = getNameplatePositionClass(nameplatePosition, compact);

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden bg-[#050608] flex items-center justify-center ${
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
        className={`w-full h-full object-cover ${mirrored ? '-scale-x-100' : ''} ${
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
      {micMuted && !fullBleed && (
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
  latestItem = null,
  getLightBoxHostStream,
  onExit,
  onPhaseChange,
  exitLabel = '返回',
  isSenior = false,
}) => {
  const cleanInitialRoomId = initialRoomId.trim().toUpperCase();
  const cleanPresetRoomId = presetRoomId.trim().toUpperCase();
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

  // Local Media & Call Controls
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [isUsingVirtualFallback, setIsUsingVirtualFallback] = useState(false);
  const [cohostPending, setCohostPending] = useState(false);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  // Mobile Live Studio HUD & Slide-Up Sheet State
  const [cleanMode, setCleanMode] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<
    null | 'chat' | 'people' | 'product' | 'endConfirm'
  >(null);
  const [mobileVideoLayout, setMobileVideoLayout] = useState<'pip' | 'split'>('pip');
  const [mobilePipSwapped, setMobilePipSwapped] = useState(false);

  // Share QR, Public Live Server & Side Panel State
  const isPrivateDevHost = useMemo(() => isPrivateAiStudioDevHost(), []);
  const [liveServerMode, setLiveServerMode] = useState<'current' | 'public'>('current');
  const [publicOriginInput, setPublicOriginInput] = useState<string>(() => loadSavedPublicLiveOrigin());
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [sideTab, setSideTab] = useState<'chat' | 'people'>('chat');
  const [chatInput, setChatInput] = useState('');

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
  const manualMobileLayoutRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const ownsLocalStreamRef = useRef<boolean>(false);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const virtualRafRef = useRef<number | null>(null);
  const myPeerIdRef = useRef<string>('');
  const myRoleRef = useRef<LiveParticipantRole>('viewer');
  const roomStateRef = useRef<PublicLiveRoomSnapshot | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [onPhaseChange, phase]);

  useEffect(() => {
    myPeerIdRef.current = myPeerId;
  }, [myPeerId]);

  useEffect(() => {
    myRoleRef.current = myRole;
  }, [myRole]);

  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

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

  // Live elapsed clock
  useEffect(() => {
    if (phase !== 'live') {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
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
    setRemoteStreams({});
  }, []);

  const cleanupSession = useCallback(() => {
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
    setCleanMode(false);
  }, [closeAllPeerConnections, stopLocalMedia]);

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

      // 1. If Host inside LightBox studio, try grabbing the live graded + watermarked LightBox stream
      if (mode === 'host' && getLightBoxHostStream) {
        const lbxStream = getLightBoxHostStream();
        if (lbxStream && lbxStream.getTracks().length > 0) {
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

      // 2. Try physical camera & microphone
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video:
              mode === 'cohost-audio'
                ? false
                : {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: { ideal: targetFacing },
                  },
            audio: { echoCancellation: true, noiseSuppression: true },
          });
          localStreamRef.current = stream;
          ownsLocalStreamRef.current = true;
          setLocalStream(stream);
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
            void localVideoRef.current.play().catch(() => {});
          }
          setMicMuted(false);
          setCamOff(mode === 'cohost-audio');
          setIsUsingVirtualFallback(false);
          return stream;
        } catch {
          // Fall through to audio-only or virtual studio fallback
          if (mode === 'cohost-audio') {
            setStatusNotice('未偵測到麥克風權限，請於瀏覽器允許麥克風存取');
          }
        }
      }

      // 3. Fallback: Live Virtual Studio Canvas stream so live room stays testable without hardware cam
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = 960;
      fallbackCanvas.height = 540;
      const drawLoop = (nowMs: number) => {
        const ctx = fallbackCanvas.getContext('2d');
        if (ctx) {
          renderVirtualStudioSource(ctx, fallbackCanvas.width, fallbackCanvas.height, nowMs);
        }
        virtualRafRef.current = window.requestAnimationFrame(drawLoop);
      };
      virtualRafRef.current = window.requestAnimationFrame(drawLoop);

      const fallbackStream = fallbackCanvas.captureStream(24);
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
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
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

  const connectAndEnterRoom = useCallback(
    async (mode: 'create' | 'join', targetRoomId?: string) => {
      cleanupSession();
      setErrorNotice(null);
      setStatusNotice(null);
      setPhase('connecting');

      if (mode === 'create') {
        await acquirePublishStream('host');
      }

      const wsUrl = getLiveWebSocketUrl(effectiveLiveOrigin);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (mode === 'create') {
          ws.send(
            JSON.stringify({
              type: 'room:create',
              roomId: cleanPresetRoomId || undefined,
              title: roomTitleInput.trim() || '光匣即時直播與視訊對話間',
              scenario,
              displayName: displayName.trim() || '主播',
              autoApproveCohost,
            })
          );
        } else {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomId: (targetRoomId || joinRoomIdInput).trim().toUpperCase(),
              displayName: displayName.trim() || '訪客',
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
          if (phase !== 'live') {
            setPhase('lobby');
          }
          return;
        }

        if (type === 'room:created') {
          const pid = String(data.peerId || '');
          const snapshot = data.room as PublicLiveRoomSnapshot;
          myPeerIdRef.current = pid;
          myRoleRef.current = 'host';
          setMyPeerId(pid);
          setMyRole('host');
          setRoomState(snapshot);
          setPhase('live');
          const stageWidth =
            rootRef.current?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1024);
          if (stageWidth >= 1024) {
            setQrModalOpen(true);
          } else {
            setStatusNotice('已正式開播！點右側「掃碼」即可分享 QR Code 給觀眾');
          }
          return;
        }

        if (type === 'room:joined') {
          const pid = String(data.peerId || '');
          const role = (data.role as LiveParticipantRole) || 'viewer';
          const snapshot = data.room as PublicLiveRoomSnapshot;
          myPeerIdRef.current = pid;
          myRoleRef.current = role;
          setMyPeerId(pid);
          setMyRole(role);
          setRoomState(snapshot);
          setPhase('live');
          return;
        }

        if (type === 'room:state' && data.room) {
          const snapshot = data.room as PublicLiveRoomSnapshot;
          setRoomState(snapshot);
          const me = snapshot.participants.find((p) => p.peerId === myPeerIdRef.current);
          if (me) {
            myRoleRef.current = me.role;
            setMyRole(me.role);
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
          // If we are publishing video/audio (host or cohost), push our live stream to the newcomer!
          if (
            (myRoleRef.current === 'host' || myRoleRef.current === 'cohost') &&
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
          await acquirePublishStream(mediaKind);
          const peers = roomStateRef.current?.participants || [];
          for (const p of peers) {
            if (p.peerId !== myPeerIdRef.current) {
              void sendOfferToPeer(p.peerId);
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
          // Remove outgoing tracks from existing connections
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
          const fromPeerId = String(data.fromPeerId || '');
          void handleIncomingSignal(fromPeerId, data.signal as Record<string, unknown>);
          return;
        }

        if (type === 'room:ended') {
          setStatusNotice('主播已結束本次直播與視訊對話');
          manualMobileLayoutRef.current = false;
          cleanupSession();
          setRoomState(null);
          setPhase('lobby');
        }
      };

      ws.onerror = () => {
        const isRemotePublic =
          isPrivateDevHost && liveServerMode === 'public' && effectiveLiveOrigin !== window.location.origin;
        setErrorNotice(
          isRemotePublic
            ? `無法連線至公開主機 (${effectiveLiveOrigin}) 的直播服務：請先確認您已將最新 v3.8 壓縮包（Part 1 與 Part 2）上傳至 GitHub 並等待 Render 部署完成，再重新開播！`
            : '無法連線至即時直播伺服器，請確認網路狀態後重試'
        );
        setPhase('lobby');
      };

      ws.onclose = () => {
        // Keep user notice if kicked cleanly
      };
    },
    [
      acquirePublishStream,
      autoApproveCohost,
      cleanupSession,
      displayName,
      effectiveLiveOrigin,
      handleIncomingSignal,
      isPrivateDevHost,
      joinRoomIdInput,
      liveServerMode,
      phase,
      roomTitleInput,
      scenario,
      sendOfferToPeer,
      stopLocalMedia,
    ]
  );

  const handleToggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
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
    setSwitchingCamera(true);
    try {
      const nextVideoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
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
      localStreamRef.current = combinedStream;
      ownsLocalStreamRef.current = true;
      setLocalStream(combinedStream);
      setCameraFacing(nextFacing);
      setIsUsingVirtualFallback(false);

      // Hot-swap video track on all active WebRTC peer connections
      const replaceJobs: Promise<void>[] = [];
      pcsRef.current.forEach((pc) => {
        const videoSender = pc
          .getSenders()
          .find((s) => s.track && s.track.kind === 'video');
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
      await Promise.all(replaceJobs);
      setStatusNotice(
        nextFacing === 'environment'
          ? '已切換為後鏡頭（商品實拍不鏡像）'
          : '已切換為前鏡頭（主播自拍視角）'
      );
    } catch {
      setStatusNotice('此裝置可能僅有單一鏡頭，無法切換前後鏡頭');
    } finally {
      setSwitchingCamera(false);
    }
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
    if (myRole === 'host') {
      sendWs({ type: 'room:end' });
    }
    manualMobileLayoutRef.current = false;
    cleanupSession();
    setRoomState(null);
    setPhase('lobby');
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
      };
    });
  }, [remoteStreams, roomState]);

  const showLocalTile = myRole === 'host' || myRole === 'cohost';
  const totalVideoTiles = (showLocalTile ? 1 : 0) + remoteTileList.length;

  useEffect(() => {
    if (phase !== 'live') {
      manualMobileLayoutRef.current = false;
      setMobilePipSwapped(false);
      return;
    }
    if (totalVideoTiles >= 2 && !manualMobileLayoutRef.current) {
      const activeScenario = roomState?.scenario || scenario;
      setMobileVideoLayout(activeScenario === 'live_commerce' ? 'pip' : 'split');
    }
  }, [phase, roomState?.scenario, scenario, totalVideoTiles]);

  const localRoleLabel = myRole === 'host' ? '主播（我）' : '連麥中（我）';
  const localMirrored = cameraFacing === 'user' && !isUsingVirtualFallback;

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

  // ===================== 1. LOBBY / SETUP SCREEN =====================
  if (phase !== 'live') {
    return (
      <div
        ref={rootRef}
        className="lbx-live-root relative flex-1 min-h-0 flex flex-col bg-[#0B0C0E] text-[#F3F4F6] overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-3.5 pb-28 sm:p-6">
          <div className="max-w-4xl mx-auto space-y-4 sm:space-y-5">
          {/* Compact Mobile-Friendly Header */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[44px] px-3 rounded-xl bg-[#15181F] hover:bg-[#1E232D] border border-[#262B36] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{exitLabel}</span>
                </button>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Radio className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500 shrink-0" />
                  <h1 className={`${isSenior ? 'text-xl' : 'text-base sm:text-xl'} font-extrabold text-white truncate`}>
                    光匣直播・雙向視訊對話間
                  </h1>
                </div>
                <p className="lbx-live-lobby-desktop-only text-xs text-[#9CA3AF] mt-0.5">
                  0～100 歲全齡適用：看嬰兒守護、長者日常關懷、直播帶貨喊單、1 對 1 視訊採買與線上開會，掃 QR Code 免安裝即刻通話！
                </p>
              </div>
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
              {/* Host Create Room Section */}
              <section className="rounded-2xl bg-[#15181F] border border-[#262B36] p-4 sm:p-5 space-y-4">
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

                <button
                  type="button"
                  disabled={phase === 'connecting'}
                  onClick={() => void connectAndEnterRoom('create')}
                  className="lbx-live-lobby-desktop-inline w-full h-13 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-sm sm:text-base font-extrabold items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Radio className="w-5 h-5" />
                  <span>
                    {phase === 'connecting' ? '正在開啟直播視訊間...' : '立即開播並產生分享 QR Code'}
                  </span>
                </button>
              </section>

              {/* Or Join Existing Room by Code */}
              <section className="rounded-2xl bg-[#15181F] border border-[#262B36] p-4 sm:p-5 space-y-3">
                <h2 className="text-sm font-bold text-white">② 或輸入房號加入別人的直播／視訊間</h2>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={joinRoomIdInput}
                    onChange={(e) => setJoinRoomIdInput(e.target.value.toUpperCase())}
                    placeholder="輸入房號，例如 LIVE-A1B2C3 或 MALL-B101"
                    className="flex-1 h-12 sm:h-11 px-3.5 rounded-xl bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-base sm:text-sm font-mono text-white"
                  />
                  <button
                    type="button"
                    disabled={phase === 'connecting' || !joinRoomIdInput.trim()}
                    onClick={() => void connectAndEnterRoom('join', joinRoomIdInput)}
                    className="min-h-[48px] sm:min-h-[44px] px-5 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] disabled:opacity-40 text-[#0B0C0E] text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <PhoneCall className="w-4 h-4" />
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
              disabled={phase === 'connecting'}
              onClick={() => void connectAndEnterRoom('create')}
              className="w-full h-13 rounded-2xl bg-rose-600 active:scale-[0.99] disabled:opacity-50 text-white text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xl transition-transform"
            >
              <Radio className="w-5 h-5" />
              <span>
                {phase === 'connecting' ? '正在啟動鏡頭開播...' : '立即開播・產生 QR Code'}
              </span>
            </button>
          )}
        </div>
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
          fullBleed={opts.fullBleed}
          compact={opts.compact}
          compactHint={opts.compactHint}
          showNameplate={opts.showNameplate}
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
        canRevoke={myRole === 'host' && !item.tile.isHostTile}
        onRevoke={() => sendWs({ type: 'cohost:revoke', targetPeerId: item.tile.peerId })}
        fullBleed={opts.fullBleed}
        compact={opts.compact}
        compactHint={opts.compactHint}
        showNameplate={opts.showNameplate}
        nameplatePosition={opts.nameplatePosition}
        onClick={opts.onClick}
      />
    );
  };

  return (
    <div
      ref={rootRef}
      className="lbx-live-root flex-1 min-h-0 flex flex-col bg-[#0B0C0E] text-[#F3F4F6] overflow-hidden relative"
    >
      {/* ==================== A. MOBILE FULL-BLEED LIVE STUDIO (< 1024px container) ==================== */}
      <div className="lbx-live-mobile-stage relative flex-1 min-h-0 bg-black overflow-hidden">
        {/* 1. Full-Bleed Live Video Stage */}
        {mobileVideoItems.length === 0 ? (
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
        ) : mobileVideoItems.length === 2 && mobileVideoLayout === 'pip' ? (
          <div className="relative w-full h-full">
            {renderMobileVideoItem(mobilePipSwapped ? mobileVideoItems[1] : mobileVideoItems[0], {
              fullBleed: true,
              showNameplate: true,
              nameplatePosition: 'beside-pip',
            })}
            {/* Collision-Free Top-Left Tappable Floating Picture-in-Picture Card */}
            <div className="absolute top-[68px] left-3 z-20 w-[104px] aspect-[3/4]">
              {renderMobileVideoItem(mobilePipSwapped ? mobileVideoItems[0] : mobileVideoItems[1], {
                compact: true,
                compactHint: '點按互換',
                onClick: () => setMobilePipSwapped((v) => !v),
              })}
            </div>
          </div>
        ) : mobileVideoItems.length === 2 ? (
          <div className="w-full h-full grid grid-rows-2 gap-0.5 bg-[#E5A93B]/35">
            {mobileVideoItems.map((item, idx) => (
              <div key={item.key} className="min-h-0 overflow-hidden bg-black">
                {renderMobileVideoItem(item, {
                  fullBleed: true,
                  showNameplate: true,
                  nameplatePosition: idx === 0 ? 'bottom-left' : 'top-left',
                })}
              </div>
            ))}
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

        {/* 2. Top Compact Translucent Floating HUD (≤ 56px, well within 15% mobile cap) */}
        <header className="absolute top-0 inset-x-0 z-30 px-3 pt-[max(10px,env(safe-area-inset-top))] pb-6 bg-gradient-to-b from-black/75 via-black/30 to-transparent flex items-start justify-between gap-2 pointer-events-none">
          {!cleanMode ? (
            <button
              type="button"
              onClick={() => setMobileSheet('people')}
              className="pointer-events-auto flex items-center gap-2 max-w-[65vw] pl-2 pr-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-left cursor-pointer"
            >
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                <span className="font-mono tabular-nums">{formatElapsed(elapsedSec)}</span>
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate leading-tight">
                  {roomState?.title || '即時直播間'}
                </div>
                <div className="text-[10px] text-white/75 flex items-center gap-1.5 font-mono tabular-nums leading-tight">
                  <span>{participantCount} 人</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{roomState?.roomId}</span>
                </div>
              </div>
            </button>
          ) : (
            <div />
          )}

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCleanMode((v) => !v)}
              aria-label={cleanMode ? '顯示操作面板' : '清屏模式（隱藏面板）'}
              title={cleanMode ? '顯示操作面板' : '清屏模式'}
              className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              {cleanMode ? <Eye className="w-4 h-4 text-[#E5A93B]" /> : <EyeOff className="w-4 h-4" />}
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
              className="w-10 h-10 rounded-full bg-rose-600/90 backdrop-blur-md border border-rose-400/50 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* 3. Mobile Transient Status Toast */}
        {statusNotice && !cleanMode && (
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

        {/* 5. Mobile Right-Side Ergonomic Vertical Thumb Action Rail */}
        {!cleanMode && (
          <div className="absolute right-2.5 bottom-[86px] z-20 flex flex-col items-center gap-2.5">
            {showLocalTile && (
              <>
                <button
                  type="button"
                  disabled={switchingCamera}
                  onClick={() => void handleSwitchCamera()}
                  aria-label="切換前後鏡頭"
                  className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform disabled:opacity-50"
                >
                  <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center shadow-lg">
                    <SwitchCamera className="w-5 h-5 text-[#E5A93B]" />
                  </span>
                  <span className="text-[10px] font-bold text-white drop-shadow">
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
                    className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg ${
                      micMuted
                        ? 'bg-rose-600/90 border-rose-400 text-white'
                        : 'bg-black/55 border-white/20 text-white'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-emerald-400" />}
                  </span>
                  <span className="text-[10px] font-bold text-white drop-shadow">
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
                    className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg ${
                      camOff
                        ? 'bg-rose-600/90 border-rose-400 text-white'
                        : 'bg-black/55 border-white/20 text-white'
                    }`}
                  >
                    {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                  </span>
                  <span className="text-[10px] font-bold text-white drop-shadow">
                    {camOff ? '已關鏡' : '鏡頭'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setSpeakerMuted((v) => !v)}
              aria-label={speakerMuted ? '開啟喇叭聲音' : '關閉喇叭聲音'}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
            >
              <span
                className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg ${
                  speakerMuted
                    ? 'bg-amber-600/90 border-amber-400 text-white'
                    : 'bg-black/55 border-white/20 text-white'
                }`}
              >
                {speakerMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </span>
              <span className="text-[10px] font-bold text-white drop-shadow">
                {speakerMuted ? '無聲' : '喇叭'}
              </span>
            </button>

            {mobileVideoItems.length === 2 && (
              <button
                type="button"
                onClick={() => {
                  manualMobileLayoutRef.current = true;
                  setMobileVideoLayout((prev) => (prev === 'pip' ? 'split' : 'pip'));
                }}
                aria-label="切換面對面上下分割或子母畫面"
                className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
              >
                <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center shadow-lg">
                  <LayoutGrid className="w-5 h-5 text-[#E5A93B]" />
                </span>
                <span className="text-[10px] font-bold text-white drop-shadow">
                  {mobileVideoLayout === 'pip' ? '面對面' : '子母畫'}
                </span>
              </button>
            )}

            {myRole === 'host' && (
              <button
                type="button"
                onClick={openHostProductEditor}
                aria-label="商品卡管理"
                className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
              >
                <span
                  className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg ${
                    roomState?.pinnedProduct
                      ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                      : 'bg-black/55 border-white/20 text-white'
                  }`}
                >
                  <ShoppingBag className="w-5 h-5" />
                </span>
                <span className="text-[10px] font-bold text-white drop-shadow">商品</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileSheet('people')}
              aria-label="成員與連麥名單"
              className="relative flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
            >
              <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center shadow-lg">
                <Users className="w-5 h-5" />
              </span>
              {pendingCount > 0 && (
                <span className="absolute -top-1 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-extrabold flex items-center justify-center shadow">
                  {pendingCount}
                </span>
              )}
              <span className="text-[10px] font-bold text-white drop-shadow">
                成員 {participantCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              aria-label="分享直播 QR Code"
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-95 transition-transform"
            >
              <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-[#E5A93B]/60 text-[#E5A93B] flex items-center justify-center shadow-lg">
                <QrCode className="w-5 h-5" />
              </span>
              <span className="text-[10px] font-bold text-white drop-shadow">掃碼</span>
            </button>
          </div>
        )}

        {/* 6. Mobile Floating Translucent Live Chat Overlay & Pinned Shopping Card */}
        {!cleanMode && (
          <div className="absolute left-3 right-[66px] bottom-[76px] z-20 flex flex-col gap-2 pointer-events-none">
            {/* Compact Semi-Transparent Recent Messages Feed */}
            {recentOverlayMessages.length > 0 && (
              <div
                onClick={() => setMobileSheet('chat')}
                className="pointer-events-auto flex flex-col items-start gap-1.5 max-h-[155px] overflow-hidden cursor-pointer"
              >
                {recentOverlayMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-full rounded-xl px-2.5 py-1.5 text-xs leading-snug backdrop-blur-sm ${
                      m.isOrderPlusOne
                        ? 'bg-emerald-950/75 border border-emerald-400/60 text-emerald-100'
                        : 'bg-black/45 text-white'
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
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 text-[10px] text-white/75">
                    <ChevronUp className="w-3 h-3" />
                    <span>查看全部留言</span>
                  </span>
                )}
              </div>
            )}

            {/* Floating Compact Pinned Product Card */}
            {roomState?.pinnedProduct && (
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
                  onClick={() => handleSendChat('', true)}
                  className="h-9 px-3 rounded-xl bg-emerald-500 active:scale-95 text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  我要 +1
                </button>
              </div>
            )}
          </div>
        )}

        {/* 7. Mobile Bottom Ergonomic Thumb Dock */}
        {!cleanMode ? (
          <div className="absolute bottom-0 inset-x-0 z-20 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-3 pt-4 pb-[max(12px,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-2">
              {/* Inline Chat Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="flex-1 min-w-0 flex items-center h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/20 pl-3.5 pr-1.5"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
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
              {myRole === 'viewer' && (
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
        ) : (
          <button
            type="button"
            onClick={() => setCleanMode(false)}
            className="absolute right-3 bottom-[max(16px,env(safe-area-inset-bottom))] z-30 h-11 px-4 rounded-full bg-black/65 backdrop-blur-md border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            <Eye className="w-4 h-4 text-[#E5A93B]" />
            <span>顯示面板</span>
          </button>
        )}
      </div>

      {/* ==================== B. DESKTOP STUDIO LAYOUT (>= 1024px container) ==================== */}
      <div className="lbx-live-desktop-stage flex-1 min-h-0 flex-col overflow-hidden">
        {/* Desktop Top Live Status Bar */}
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
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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

        {/* Desktop Main Split Workspace: Video Stage + Interactive Chat/People Panel */}
        <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
          {/* Left: Video Stage & Call Controls */}
          <div className="flex-1 min-h-0 flex flex-col bg-[#08090C] overflow-hidden">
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

            {/* Desktop Video Grid */}
            <div className="flex-1 min-h-0 p-3 overflow-y-auto">
              <div
                className={`h-full grid gap-2.5 ${
                  totalVideoTiles <= 1 ? 'grid-cols-1' : 'grid-cols-2'
                }`}
              >
                {showLocalTile && (
                  <LocalVideoSurface
                    stream={localStream}
                    mirrored={localMirrored}
                    camOff={camOff}
                    micMuted={micMuted}
                    roleLabel={localRoleLabel}
                    displayName={displayName}
                    isVirtualFallback={isUsingVirtualFallback}
                  />
                )}

                {remoteTileList.map((tile) => (
                  <RemoteVideoTile
                    key={tile.peerId}
                    stream={tile.stream}
                    label={tile.displayName}
                    badge={tile.isHostTile ? '主播現場' : '視訊連麥'}
                    isMutedAudio={speakerMuted}
                    isPrimary={tile.isHostTile}
                    remoteCamOff={tile.camOff}
                    canRevoke={myRole === 'host' && !tile.isHostTile}
                    onRevoke={() => sendWs({ type: 'cohost:revoke', targetPeerId: tile.peerId })}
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

            {/* Desktop Bottom Tactile Call & Broadcast Control Bar */}
            <div className="px-3 py-2.5 bg-[#15181F] border-t border-[#262B36] flex flex-wrap items-center justify-center gap-2 shrink-0">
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

              {myRole === 'viewer' && (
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
            </div>
          </div>

          {/* Right Interactive Panel (Pinned Product + Live Chat + Participants) */}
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
                <span>即時留言・喊單</span>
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
                  成員與連麥 ({participantCount})
                  {pendingCount > 0 ? ` · ${pendingCount} 待審` : ''}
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
                {myRole === 'host' && (roomState?.cohostRequests.length || 0) > 0 && (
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
        </div>
      </div>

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

            {/* Sheet 4: Host End Broadcast Safety Confirmation */}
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
    </div>
  );
};
