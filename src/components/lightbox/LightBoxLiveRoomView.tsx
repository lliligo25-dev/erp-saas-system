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
  Copy,
  Globe,
  HeartHandshake,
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
  defaultDisplayName?: string;
  latestItem?: LightBoxMediaItem | null;
  /** Optional callback to grab the live optical LightBox canvas+mic stream when embedded in LightBox */
  getLightBoxHostStream?: () => MediaStream | null;
  onExit?: () => void;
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

interface RemoteVideoTileProps {
  stream: MediaStream;
  label: string;
  badge: string;
  isMutedAudio: boolean;
  isPrimary?: boolean;
  canRevoke?: boolean;
  onRevoke?: () => void;
}

const RemoteVideoTile: React.FC<RemoteVideoTileProps> = ({
  stream,
  label,
  badge,
  isMutedAudio,
  isPrimary = false,
  canRevoke = false,
  onRevoke,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    void el.play().catch(() => {});
  }, [stream]);

  return (
    <div
      className={`relative rounded-xl overflow-hidden bg-[#050608] border ${
        isPrimary ? 'border-[#E5A93B]/60' : 'border-[#262B36]'
      } flex items-center justify-center min-h-[200px] sm:min-h-[260px]`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isMutedAudio}
        className="w-full h-full object-cover"
      />
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/75 border border-white/15 text-xs font-bold text-white">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        <span>{badge}</span>
        <span className="text-[#E5A93B]">{label}</span>
      </div>
      {canRevoke && onRevoke && (
        <button
          type="button"
          onClick={onRevoke}
          className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
        >
          請下麥
        </button>
      )}
    </div>
  );
};

export const LightBoxLiveRoomView: React.FC<LightBoxLiveRoomViewProps> = ({
  initialRoomId = '',
  defaultDisplayName = '',
  latestItem = null,
  getLightBoxHostStream,
  onExit,
  exitLabel = '返回',
  isSenior = false,
}) => {
  const cleanInitialRoomId = initialRoomId.trim().toUpperCase();

  // Lobby / Setup State
  const [phase, setPhase] = useState<'lobby' | 'connecting' | 'live'>('lobby');
  const [scenario, setScenario] = useState<LiveRoomScenario>('live_commerce');
  const [roomTitleInput, setRoomTitleInput] = useState(SCENARIO_PRESETS[0].defaultTitle);
  const [displayName, setDisplayName] = useState(
    defaultDisplayName.trim() || (cleanInitialRoomId ? '訪客家人' : '主播')
  );
  const [joinRoomIdInput, setJoinRoomIdInput] = useState(cleanInitialRoomId);
  const [autoApproveCohost, setAutoApproveCohost] = useState(false);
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
  const [isUsingVirtualFallback, setIsUsingVirtualFallback] = useState(false);
  const [cohostPending, setCohostPending] = useState(false);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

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
  const [pinTitle, setPinTitle] = useState('');
  const [pinPrice, setPinPrice] = useState('390');
  const [pinNote, setPinNote] = useState('直播間限定優惠，點「我要 +1」立即保留');
  const [pinImageUrl, setPinImageUrl] = useState<string>('');

  // Refs for WebSocket, WebRTC, local media & virtual fallback animation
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
    async (mode: 'host' | 'cohost-video' | 'cohost-audio'): Promise<MediaStream> => {
      stopLocalMedia();

      // 1. If Host inside LightBox studio, try grabbing the live graded + watermarked LightBox stream
      if (mode === 'host' && getLightBoxHostStream) {
        const lbxStream = getLightBoxHostStream();
        if (lbxStream && lbxStream.getTracks().length > 0) {
          localStreamRef.current = lbxStream;
          ownsLocalStreamRef.current = false;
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
                : { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
            audio: { echoCancellation: true, noiseSuppression: true },
          });
          localStreamRef.current = stream;
          ownsLocalStreamRef.current = true;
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
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = fallbackStream;
        void localVideoRef.current.play().catch(() => {});
      }
      setIsUsingVirtualFallback(true);
      setStatusNotice('未偵測到實體鏡頭，已自動改以光匣虛擬攝影棚畫面直播');
      return fallbackStream;
    },
    [getLightBoxHostStream, stopLocalMedia]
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
        const incomingStream = ev.streams[0] || new MediaStream([ev.track]);
        setRemoteStreams((prev) => ({
          ...prev,
          [remotePeerId]: incomingStream,
        }));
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
          setQrModalOpen(true); // Show QR Code right away so host can share immediately!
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
      };
    });
  }, [remoteStreams, roomState]);

  const showLocalTile = myRole === 'host' || myRole === 'cohost';
  const totalVideoTiles = (showLocalTile ? 1 : 0) + remoteTileList.length;

  // ===================== 1. LOBBY / SETUP SCREEN =====================
  if (phase !== 'live') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto bg-[#0B0C0E] text-[#F3F4F6] p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-5">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  className="h-10 px-3.5 rounded-xl bg-[#15181F] hover:bg-[#1E232D] border border-[#262B36] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{exitLabel}</span>
                </button>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <Radio className="w-5 h-5 text-rose-500 animate-pulse" />
                  <h1 className={`${isSenior ? 'text-xl' : 'text-lg sm:text-xl'} font-extrabold text-white`}>
                    光匣站內直播帶貨・雙向視訊對話間
                  </h1>
                </div>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  0～100 歲全齡適用：看嬰兒守護、長者日常關懷、直播帶貨喊單、1 對 1 視訊採買與線上開會，掃 QR Code 免安裝即刻通話！
                </p>
              </div>
            </div>
          </div>

          {errorNotice && (
            <div className="rounded-xl bg-rose-950/70 border border-rose-500/70 px-4 py-3 text-xs sm:text-sm text-rose-200 font-semibold">
              {errorNotice}
            </div>
          )}
          {statusNotice && (
            <div className="rounded-xl bg-amber-950/60 border border-[#E5A93B]/70 px-4 py-3 text-xs sm:text-sm text-amber-200 font-semibold">
              {statusNotice}
            </div>
          )}

          {/* Private AI Studio Dev Preview 403 Prevention Card */}
          {isPrivateDevHost && !cleanInitialRoomId && (
            <div className="rounded-2xl bg-amber-950/45 border border-amber-500/60 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold text-amber-200">
                    手機掃碼若出現「403 錯誤」？原因是您正在 AI Studio 內部開發預覽網址！
                  </div>
                  <p className="text-[11px] sm:text-xs text-amber-100/85 leading-relaxed">
                    Google 限制 <code className="font-mono text-amber-300">ais-dev-...run.app</code> 僅限開發者本機瀏覽器開啟，他人手機直接掃碼一定會回傳 <strong>403</strong>。請將最新 <strong>v3.8</strong> 推上 GitHub 讓 Render 正式站更新後，直接用公開網址（例如 <code className="font-mono text-emerald-300">{OFFICIAL_SHARED_APP_URL}</code>）開播，或在下方切換公開主機即可手機免登入零 403 掃碼！
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLiveServerMode('current')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    liveServerMode === 'current'
                      ? 'bg-[#E5A93B] text-[#0B0C0E] border-[#E5A93B]'
                      : 'bg-[#0B0C0E] text-slate-300 border-[#262B36] hover:border-amber-400/60'
                  }`}
                >
                  目前預覽網域（同電腦分頁測試）
                </button>
                <button
                  type="button"
                  onClick={() => setLiveServerMode('public')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                    liveServerMode === 'public'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-[#0B0C0E] text-emerald-300 border-emerald-500/40 hover:border-emerald-400'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>公開正式主機（手機掃碼不 403）</span>
                </button>
              </div>

              {liveServerMode === 'public' && (
                <div className="space-y-1.5 pt-1">
                  <label className="block text-[11px] font-semibold text-amber-200">
                    公開直播主機網址（需已部署本系統 v3.8 以上版本，不可填 script.google.com）
                  </label>
                  <input
                    type="url"
                    value={publicOriginInput}
                    onChange={(e) => setPublicOriginInput(e.target.value)}
                    placeholder={OFFICIAL_SHARED_APP_URL}
                    className="w-full h-10 px-3 rounded-xl bg-[#0B0C0E] border border-emerald-500/50 focus:border-emerald-400 focus:outline-none text-xs font-mono text-emerald-200"
                  />
                </div>
              )}
            </div>
          )}

          {/* Direct QR Join Mode (when opened via ?portal=live&room=XXXX) */}
          {cleanInitialRoomId ? (
            <section className="rounded-2xl bg-[#15181F] border-2 border-[#E5A93B] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-600/20 border border-rose-500/60 text-rose-300 text-xs font-bold">
                    <Radio className="w-3.5 h-3.5" />
                    <span>房號 {cleanInitialRoomId}</span>
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-2">
                    {roomPreviewInfo?.exists
                      ? roomPreviewInfo.title
                      : '準備加入即時直播與視訊對話間'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1">
                    {roomPreviewInfo?.exists
                      ? `主播：${roomPreviewInfo.hostName} · 目前線上 ${roomPreviewInfo.participantCount || 1} 人 · 進入後即可觀看並申請雙向視訊對話`
                      : '請確認主播已開啟直播間，輸入稱呼後點下方大按鈕立即進入'}
                  </p>
                </div>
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

              <button
                type="button"
                disabled={phase === 'connecting' || !joinRoomIdInput.trim()}
                onClick={() => void connectAndEnterRoom('join', joinRoomIdInput)}
                className="w-full h-14 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] disabled:opacity-50 text-[#0B0C0E] text-base sm:text-lg font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <PhoneCall className="w-5 h-5" />
                <span>{phase === 'connecting' ? '正在連線進入房間...' : '立即進入直播・視訊對話間'}</span>
              </button>
            </section>
          ) : (
            <>
              {/* Host Create Room Section */}
              <section className="rounded-2xl bg-[#15181F] border border-[#262B36] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    ① 選擇使用情境（0～100 歲全場景一鍵開播）
                  </h2>
                  <span className="text-xs text-[#E5A93B] font-semibold">
                    自動同步光匣濾鏡與浮水印圖層
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#9CA3AF]">直播／視訊間標題</span>
                    <input
                      type="text"
                      value={roomTitleInput}
                      onChange={(e) => setRoomTitleInput(e.target.value)}
                      placeholder="例如：阿嬤日常視訊間、今日新鮮蔬果開播"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-sm text-white"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#9CA3AF]">主播／發起人稱呼</span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="例如：店長、爸爸、總部專員"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-sm text-white"
                    />
                  </label>
                </div>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] cursor-pointer">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-white">
                      自動接通雙向視訊連麥（適合長輩關懷、看嬰兒、1 對 1 採買）
                    </div>
                    <div className="text-[11px] text-[#9CA3AF] mt-0.5">
                      開啟後對方按下「視訊連麥」免審核立刻接通；直播帶貨建議關閉，由主播點「同意上麥」。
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
                  className="w-full h-13 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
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
                    placeholder="輸入房號，例如 LIVE-A1B2C3"
                    className="flex-1 h-11 px-3.5 rounded-xl bg-[#0B0C0E] border border-[#262B36] focus:border-[#E5A93B] focus:outline-none text-sm font-mono text-white"
                  />
                  <button
                    type="button"
                    disabled={phase === 'connecting' || !joinRoomIdInput.trim()}
                    onClick={() => void connectAndEnterRoom('join', joinRoomIdInput)}
                    className="h-11 px-5 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] disabled:opacity-40 text-[#0B0C0E] text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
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
    );
  }

  // ===================== 2. ACTIVE LIVE BROADCAST & 2-WAY CALL ROOM =====================
  const pendingCount = roomState?.cohostRequests.length || 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#0B0C0E] text-[#F3F4F6] overflow-hidden">
      {/* Top Live Status Bar */}
      <header className="px-3 sm:px-4 py-2.5 bg-[#15181F] border-b border-[#262B36] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 text-white text-xs font-extrabold shrink-0">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            <span>LIVE</span>
            <span className="font-mono tabular-nums">{formatElapsed(elapsedSec)}</span>
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-white truncate">
              {roomState?.title || '即時直播視訊間'}
            </div>
            <div className="text-[11px] text-[#9CA3AF] flex items-center gap-2 font-mono">
              <span className="text-[#E5A93B] font-sans font-semibold">{activeScenarioMeta.shortLabel}</span>
              <span>房號：{roomState?.roomId}</span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <Users className="w-3 h-3" />
                {roomState?.participants.length || 1} 人在線
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="h-9 px-3 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>分享 QR Code</span>
          </button>
          <button
            type="button"
            onClick={handleEndOrLeave}
            className="h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            <span>{myRole === 'host' ? '結束直播' : '離開房間'}</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Video Stage + Interactive Chat/People Panel */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left/Top: Video Stage & Call Controls */}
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

          {/* Video Grid (1-way full screen, 2-way split, 3-4 way 2x2) */}
          <div className="flex-1 min-h-0 p-2.5 sm:p-3 overflow-y-auto">
            <div
              className={`h-full grid gap-2.5 ${
                totalVideoTiles <= 1
                  ? 'grid-cols-1'
                  : totalVideoTiles === 2
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {/* Local Video Tile (for Host or active Co-host) */}
              {showLocalTile && (
                <div className="relative rounded-xl overflow-hidden bg-[#050608] border-2 border-[#E5A93B]/80 flex items-center justify-center min-h-[220px] sm:min-h-[280px]">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${camOff ? 'opacity-20' : ''}`}
                  />
                  {camOff && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#9CA3AF]">
                      <VideoOff className="w-10 h-10" />
                      <span className="text-sm font-bold text-white">目前僅語音通話（鏡頭已關閉）</span>
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/75 border border-[#E5A93B]/60 text-xs font-bold text-white">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    <span>{myRole === 'host' ? '主播（我）' : '連麥中（我）'}</span>
                    <span className="text-[#E5A93B]">{displayName}</span>
                    {isUsingVirtualFallback && <span className="text-[10px] text-amber-300">· 虛擬棚</span>}
                  </div>
                  {micMuted && (
                    <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-md bg-rose-600/90 text-white text-[11px] font-bold inline-flex items-center gap-1">
                      <MicOff className="w-3.5 h-3.5" />
                      <span>已靜音</span>
                    </div>
                  )}
                </div>
              )}

              {/* Remote Video Tiles (Host stream for Viewers, and Co-host streams for Everyone) */}
              {remoteTileList.map((tile) => (
                <RemoteVideoTile
                  key={tile.peerId}
                  stream={tile.stream}
                  label={tile.displayName}
                  badge={tile.isHostTile ? '主播現場' : '視訊連麥'}
                  isMutedAudio={speakerMuted}
                  isPrimary={tile.isHostTile}
                  canRevoke={myRole === 'host' && !tile.isHostTile}
                  onRevoke={() => sendWs({ type: 'cohost:revoke', targetPeerId: tile.peerId })}
                />
              ))}

              {/* Waiting state when viewer just joined and WebRTC offer is arriving */}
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

          {/* Host Incoming Co-host Request Toast Banner (Unmissable!) */}
          {myRole === 'host' && pendingCount > 0 && (
            <div className="mx-3 mb-2 p-2.5 rounded-xl bg-emerald-950/85 border border-emerald-500 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-emerald-100">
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

          {/* Bottom Tactile Call & Broadcast Control Bar */}
          <div className="px-3 py-2.5 bg-[#15181F] border-t border-[#262B36] flex flex-wrap items-center justify-center gap-2 shrink-0">
            {showLocalTile ? (
              <>
                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`h-11 px-4 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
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
                  className={`h-11 px-4 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    camOff
                      ? 'bg-rose-600 border-rose-500 text-white'
                      : 'bg-[#0B0C0E] border-[#262B36] text-white hover:border-[#E5A93B]'
                  }`}
                >
                  {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4 text-[#E5A93B]" />}
                  <span>{camOff ? '鏡頭已關' : '鏡頭開啟'}</span>
                </button>
              </>
            ) : null}

            {/* Speaker Mute Toggle */}
            <button
              type="button"
              onClick={() => setSpeakerMuted((v) => !v)}
              className={`h-11 px-3.5 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                speakerMuted
                  ? 'bg-amber-600 border-amber-500 text-white'
                  : 'bg-[#0B0C0E] border-[#262B36] text-white hover:border-[#E5A93B]'
              }`}
            >
              {speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#E5A93B]" />}
              <span>{speakerMuted ? '喇叭已靜音' : '聽取聲音'}</span>
            </button>

            {/* Viewer Two-Way Call Buttons */}
            {myRole === 'viewer' && (
              <>
                <button
                  type="button"
                  disabled={cohostPending}
                  onClick={() => handleRequestCohost('video')}
                  className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <Video className="w-4 h-4" />
                  <span>{cohostPending ? '等待主播接通...' : '申請視訊對話'}</span>
                </button>
                <button
                  type="button"
                  disabled={cohostPending}
                  onClick={() => handleRequestCohost('audio')}
                  className="h-11 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>語音對話</span>
                </button>
              </>
            )}

            {/* Active Co-host Hangup Button */}
            {myRole === 'cohost' && (
              <button
                type="button"
                onClick={handleLeaveCohost}
                className="h-11 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>結束連麥下麥</span>
              </button>
            )}

            {/* Host Product Pin & Auto-Approve Toggle */}
            {myRole === 'host' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!pinTitle && latestItem) {
                      setPinTitle(latestItem.name.replace(/\.[^.]+$/, ''));
                    }
                    if (!pinImageUrl && latestItem?.thumbnailDataUrl) {
                      setPinImageUrl(latestItem.thumbnailDataUrl);
                    }
                    setPinFormOpen((v) => !v);
                  }}
                  className="h-11 px-3.5 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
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
                  className={`h-11 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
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

        {/* Right / Bottom Interactive Panel (Pinned Product + Live Chat + Participants) */}
        <aside className="w-full lg:w-[360px] xl:w-[390px] h-[340px] lg:h-auto border-t lg:border-t-0 lg:border-l border-[#262B36] bg-[#15181F] flex flex-col shrink-0">
          {/* Panel Tabs */}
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
                成員與連麥 ({roomState?.participants.length || 1})
                {pendingCount > 0 ? ` · ${pendingCount} 待審` : ''}
              </span>
            </button>
          </div>

          {sideTab === 'chat' ? (
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Host Quick Product Pin Editor */}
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

              {/* Pinned Live Shopping Card */}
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

              {/* Chat Messages Feed */}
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
                    <div className="flex items-center gap-1.5 mb-0.5">
                      {m.role === 'host' && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                          主播
                        </span>
                      )}
                      {m.role === 'cohost' && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                          連麥中
                        </span>
                      )}
                      {m.isOrderPlusOne && (
                        <span className="px-1.5 py-0.5 rounded bg-[#E5A93B] text-[#0B0C0E] text-[10px] font-extrabold">
                          +1 喊單
                        </span>
                      )}
                      <span className="font-bold text-[#E5A93B]">{m.senderName}</span>
                    </div>
                    <div className="break-words">{m.text}</div>
                  </div>
                ))}
              </div>

              {/* Quick Phrases + Chat Composer */}
              <div className="p-2.5 border-t border-[#262B36] bg-[#0B0C0E]/80 space-y-2 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {['+1 我要！', '畫面很清楚', '請拉近看一下', '平安健康 ❤️'].map((phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => handleSendChat(phrase, phrase.startsWith('+1'))}
                      className="px-2.5 py-1 rounded-full bg-[#15181F] hover:border-[#E5A93B] border border-[#262B36] text-[11px] font-semibold text-[#D1D5DB] whitespace-nowrap cursor-pointer shrink-0"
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
            /* Participants & Co-host Queue Tab */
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
                  線上成員名單（共 {roomState?.participants.length || 1} 人）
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

      {/* Share QR Code Modal */}
      {qrModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="分享直播與視訊對話 QR Code"
          className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#15181F] border-2 border-[#E5A93B] p-5 space-y-4 text-center">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <QrCode className="w-5 h-5 text-[#E5A93B]" />
                <span>掃碼立即加入直播・視訊對話間</span>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-2xl p-4 inline-flex flex-col items-center justify-center mx-auto shadow-lg">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="直播間 QR Code" className="w-52 h-52 block" />
              ) : (
                <div className="w-52 h-52 flex items-center justify-center text-slate-500 text-xs">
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
                  目前連結為 AI Studio 開發預覽網域（<code className="font-mono">ais-dev-</code>），<strong>同台電腦開新分頁可直接測試雙向視訊</strong>；若要讓<strong>手機掃碼觀看</strong>，請改開啟公開正式網址（如 <code className="font-mono text-emerald-300">{OFFICIAL_SHARED_APP_URL}</code>）開播，才不會被 Google 擋下 403！
                </p>
              </div>
            )}

            <p className="text-xs text-[#D1D5DB] leading-relaxed">
              傳送給家人、長輩或客人，用手機相機或 LINE 掃描即可免登入直接進入觀看（已自動附加外部瀏覽器參數），並按「申請視訊對話」與您面對面即時聊天！
            </p>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="flex-1 h-10 px-3 rounded-xl bg-[#0B0C0E] border border-[#262B36] text-[11px] font-mono text-[#E5A93B]"
              />
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="h-10 px-4 rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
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
