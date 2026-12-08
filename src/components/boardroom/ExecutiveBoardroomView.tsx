/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileText,
  Hand,
  Layers,
  Lock,
  LogOut,
  Megaphone,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PhoneOff,
  Plus,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Unlock,
  UserCheck,
  Users,
  UtensilsCrossed,
  Video,
  VideoOff,
  VolumeX,
} from 'lucide-react';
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
import {
  BoardroomBillingPanel,
  type BoardroomSubscriptionSnapshot,
} from './BoardroomBillingPanel';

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
  ],
};

const SFU_LABELS: Record<LiveSfuEngine, string> = {
  livekit: 'LiveKit Cloud SFU',
  cloudflare: 'Cloudflare Realtime SFU',
  mesh: '內建零成本 P2P',
};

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
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream) {
      el.srcObject = stream;
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [stream]);

  const hasLiveVideo = Boolean(stream && stream.getVideoTracks().some((t) => t.readyState === 'live') && (!camOff || screenSharing));

  return (
    <div
      className={`relative rounded-xl overflow-hidden border bg-slate-950 flex items-center justify-center ${
        featured ? 'h-full min-h-[280px] sm:min-h-[380px] border-indigo-500/70' : 'aspect-video border-slate-800'
      }`}
    >
      {hasLiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          className={`w-full h-full ${screenSharing ? 'object-contain bg-black' : 'object-cover'}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 p-4 text-center">
          <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-base font-semibold text-slate-200">
            {displayName.slice(0, 1)}
          </div>
          <div className="text-xs font-medium text-slate-200">{displayName}</div>
          <div className="text-[11px] text-slate-400">
            {title} · {department}
          </div>
        </div>
      )}

      {/* Top badges */}
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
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

      {handRaised && (
        <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[11px] font-semibold flex items-center gap-1">
          <Hand className="w-3 h-3" />
          舉手發言
        </div>
      )}

      {/* Bottom nameplate */}
      <div className="absolute bottom-2 inset-x-2.5 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800/80 text-xs">
        <div className="truncate">
          <span className="font-medium text-slate-100">
            {displayName}
            {isLocal ? '（我）' : ''}
          </span>
          <span className="text-slate-400 ml-1.5 text-[11px]">{title}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {micMuted ? (
            <MicOff className="w-3.5 h-3.5 text-rose-400" />
          ) : (
            <Mic className="w-3.5 h-3.5 text-emerald-400" />
          )}
          {camOff && !screenSharing && <VideoOff className="w-3.5 h-3.5 text-slate-400" />}
        </div>
      </div>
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
  const [activeTab, setActiveTab] = useState<'lobby' | 'archives' | 'billing'>('lobby');
  const [subscription, setSubscription] = useState<BoardroomSubscriptionSnapshot | null>(null);
  const [isHqAdmin, setIsHqAdmin] = useState(Boolean(propIsHqAdmin));
  const [canDispatchErpTodo, setCanDispatchErpTodo] = useState(false);
  const [erpTargetMid, setErpTargetMid] = useState<string | null>(null);
  const [sfuProviders, setSfuProviders] = useState<SfuProvidersStatus | null>(null);

  // Lobby form state
  const [meetingTitle, setMeetingTitle] = useState('本週高管營運策略與目標檢討會');
  const [agendaText, setAgendaText] = useState(
    '本週各事業群業績與毛利結構\n關鍵專案瓶頸與跨部門協作\n下週優先行動決議與 ERP 派工'
  );
  const [hostName, setHostName] = useState(defaultDisplayName || '林執行長');
  const [hostTitle, setHostTitle] = useState(defaultTitle || '執行長 / 總經理');
  const [hostDept, setHostDept] = useState('總經理室');
  const [sfuPref, setSfuPref] = useState<LiveSfuEnginePreference>('auto');
  const [optWatermark, setOptWatermark] = useState(true);
  const [optWaitingRoom, setOptWaitingRoom] = useState(false);
  const [optRoomLocked, setOptRoomLocked] = useState(false);

  const [joinRoomCode, setJoinRoomCode] = useState((initialRoomId || '').toUpperCase());
  const [joinName, setJoinName] = useState(defaultDisplayName || '王副總');
  const [joinTitle, setJoinTitle] = useState(defaultTitle || '營運副總');
  const [joinDept, setJoinDept] = useState('營運管理部');

  // Live meeting state
  const [room, setRoom] = useState<BoardroomState | null>(null);
  const [myPeerId, setMyPeerId] = useState<string | null>(null);
  const [waitingState, setWaitingState] = useState<{ roomId: string; title: string; hostName: string } | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Media state
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);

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

  // Refs for WebSocket, P2P, SFU, Speech
  const wsRef = useRef<WebSocket | null>(null);
  const sfuRef = useRef<UnifiedSfuTransport | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const speechRecRef = useRef<any>(null);
  const myPeerIdRef = useRef<string | null>(null);
  const roomRef = useRef<BoardroomState | null>(null);

  const companyKey = subscription?.companyKey || propCompanyKey || 'EXEC-DEMO-CORP';
  const companyName = subscription?.companyName || propCompanyName || '高管測試企業';

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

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
    stopSpeechRecognition();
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

    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    if (cameraTrackRef.current) {
      cameraTrackRef.current.stop();
      cameraTrackRef.current = null;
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
    if (wsRef.current) {
      try {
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

  const acquireLocalMedia = useCallback(async (): Promise<MediaStream | null> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: { width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 24 } },
      });
      cameraTrackRef.current = stream.getVideoTracks()[0] || null;
      localStreamRef.current = stream;
      setLocalStream(stream);
      setMicMuted(false);
      setCamOff(false);
      return stream;
    } catch {
      // Fallback: try audio-only so executive can still join without a webcam
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = audioOnly;
        setLocalStream(audioOnly);
        setMicMuted(false);
        setCamOff(true);
        return audioOnly;
      } catch {
        setNoticeBanner('未偵測到麥克風或攝影機權限，您已進入純聆聽與簡報文字模式。');
        setCamOff(true);
        setMicMuted(true);
        return null;
      }
    }
  }, []);

  // Mesh P2P helper
  const ensurePeerConnection = useCallback(
    (remotePeerId: string): RTCPeerConnection => {
      const existing = peerConnectionsRef.current.get(remotePeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(RTC_CONFIG);
      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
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
        const remoteStream = evt.streams[0];
        if (remoteStream) {
          setRemoteStreams((prev) => ({ ...prev, [remotePeerId]: remoteStream }));
        }
      };
      pc.onconnectionstatechange = () => {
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
    async (nextRoom: BoardroomState, peerId: string, stream: MediaStream | null) => {
      if (nextRoom.sfuEngine === 'mesh') {
        // Mesh P2P: initiate offers to existing active participants
        for (const p of nextRoom.participants) {
          if (p.peerId === peerId) continue;
          const pc = ensurePeerConnection(p.peerId);
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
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
          roomId: nextRoom.roomId,
          peerId,
          onRemoteStreamsChange: (streams) => setRemoteStreams(streams),
          onError: (msg) => setNoticeBanner(`LiveKit SFU 提示：${msg}`),
        });
        sfuRef.current = lk;
        if (stream) {
          await lk.publishLocalStream(stream).catch(() => {});
        }
      } else if (nextRoom.sfuEngine === 'cloudflare') {
        const cf = new CloudflareRealtimeSfuTransport({
          roomId: nextRoom.roomId,
          peerId,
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
    [ensurePeerConnection, sendWs]
  );

  const openBoardroomSocket = useCallback(
    async (mode: 'create' | 'join') => {
      setErrorBanner(null);
      setNoticeBanner(null);
      setConnecting(true);
      await cleanupMeetingResources();
      const stream = await acquireLocalMedia();

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/boardroom`);
      wsRef.current = ws;

      ws.onopen = () => {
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
              title: meetingTitle.trim() || '企業高管策略例會',
              agenda: agendaList,
              hostName: hostName.trim() || '會議主席',
              hostTitle: hostTitle.trim() || '執行長',
              hostDepartment: hostDept.trim() || '總經理室',
              sfuEnginePreference: sfuPref,
              watermarkEnabled: optWatermark,
              waitingRoomEnabled: optWaitingRoom,
              roomLocked: optRoomLocked,
            })
          );
        } else {
          ws.send(
            JSON.stringify({
              type: 'boardroom:join',
              roomId: joinRoomCode.trim().toUpperCase(),
              displayName: joinName.trim() || '與會主管',
              title: joinTitle.trim() || '部門主管',
              department: joinDept.trim() || '營運部',
            })
          );
        }
      };

      ws.onmessage = async (event) => {
        let msg: any;
        try {
          msg = JSON.parse(String(event.data || '{}'));
        } catch {
          return;
        }
        const type = String(msg.type || '');

        if (type === 'error') {
          setConnecting(false);
          setErrorBanner(msg.message || '連線會議室失敗');
          return;
        }

        if (type === 'boardroom:waiting') {
          setConnecting(false);
          setMyPeerId(msg.peerId);
          setWaitingState({
            roomId: msg.roomId,
            title: msg.title,
            hostName: msg.hostName,
          });
          return;
        }

        if (type === 'boardroom:denied') {
          setWaitingState(null);
          setConnecting(false);
          setErrorBanner(msg.reason || '主席已婉拒入座申請');
          await cleanupMeetingResources();
          return;
        }

        if (type === 'boardroom:created' || type === 'boardroom:joined' || type === 'boardroom:admitted') {
          setConnecting(false);
          setWaitingState(null);
          const nextRoom = msg.room as BoardroomState;
          const pid = String(msg.peerId || myPeerIdRef.current || '');
          setMyPeerId(pid);
          setRoom(nextRoom);
          setBreakoutDraft(nextRoom.breakoutRooms);
          if (msg.policyNotice) {
            setNoticeBanner(msg.policyNotice);
          }
          await attachMediaTransport(nextRoom, pid, stream);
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

        if (type === 'transcript:added' && msg.entry) {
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
          setNoticeBanner(`主席「${msg.by || '主持人'}」已執行全體靜音`);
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
              await pc.addIceCandidate(new RTCIceCandidate(msg.signal.candidate));
            }
          } catch {
            // ignore transient signaling race
          }
        }
      };

      ws.onerror = () => {
        setConnecting(false);
        setErrorBanner('會議室即時連線中斷，請重新連線。');
      };
    },
    [
      acquireLocalMedia,
      agendaText,
      attachMediaTransport,
      cleanupMeetingResources,
      companyKey,
      companyName,
      ensurePeerConnection,
      hostDept,
      hostName,
      hostTitle,
      joinDept,
      joinName,
      joinRoomCode,
      joinTitle,
      loadArchives,
      meetingTitle,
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

  const replaceOutboundVideoTrack = useCallback(async (newTrack: MediaStreamTrack) => {
    // Update local stream preview
    const curStream = localStreamRef.current;
    if (curStream) {
      curStream.getVideoTracks().forEach((old) => curStream.removeTrack(old));
      curStream.addTrack(newTrack);
      setLocalStream(new MediaStream(curStream.getTracks()));
    } else {
      const next = new MediaStream([newTrack]);
      localStreamRef.current = next;
      setLocalStream(next);
    }

    // Push into SFU or P2P connections
    if (sfuRef.current) {
      await sfuRef.current.replaceVideoTrack(newTrack).catch(() => {});
    } else {
      for (const pc of peerConnectionsRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(newTrack).catch(() => {});
        }
      }
    }
  }, []);

  const stopScreenShare = useCallback(async () => {
    if (screenTrackRef.current) {
      screenTrackRef.current.onended = null;
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    if (cameraTrackRef.current && cameraTrackRef.current.readyState === 'live') {
      await replaceOutboundVideoTrack(cameraTrackRef.current);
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
        video: { frameRate: { ideal: 15 } },
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;
      screenTrackRef.current = screenTrack;
      screenTrack.onended = () => {
        void stopScreenShare();
      };
      await replaceOutboundVideoTrack(screenTrack);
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
    if (!room) return;
    const shareUrl = `${window.location.origin}/?portal=boardroom&room=${room.roomId}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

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

  const currentRoomLabel = useMemo(() => {
    if (!room || !myBreakoutId) return '主會議室';
    return room.breakoutRooms.find((b) => b.id === myBreakoutId)?.name || '分組討論室';
  }, [room, myBreakoutId]);

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-800 bg-[#0F172A]/95 backdrop-blur px-4 flex items-center justify-between gap-3">
        {/* Left: Back + Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={async () => {
              await cleanupMeetingResources();
              onExit();
            }}
            className="h-9 px-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">返回主系統</span>
          </button>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">企業高管 AI 會議室</div>
            <div className="text-[11px] text-slate-400 truncate hidden md:block">
              三引擎 SFU · 分組討論 · Gemini AI 紀要寫入 ERP 代辦
            </div>
          </div>
        </div>

        {/* Center: Workspace Tabs or Live Room Status */}
        {!room ? (
          <nav className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-900 p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('lobby')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                activeTab === 'lobby' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              會議大廳
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('archives')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                activeTab === 'archives' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              AI 紀要檔案庫
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                activeTab === 'billing' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              企業月租與收費
            </button>
          </nav>
        ) : (
          <div className="flex items-center gap-3 text-xs min-w-0">
            <span className="font-semibold text-white truncate max-w-[200px] sm:max-w-xs">
              {room.title}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-indigo-300">
              {room.roomId}
            </span>
            <span className="hidden md:inline text-slate-400 tabular-nums">
              {formatClock(elapsedSec)}
            </span>
            <span className="hidden lg:inline px-2 py-0.5 rounded bg-slate-800 text-slate-300">
              {currentRoomLabel}
            </span>
          </div>
        )}

        {/* Right: Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {room ? (
            <button
              type="button"
              onClick={copyShareInvite}
              className="h-9 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? '已複製邀請連結' : '邀請高管入座'}</span>
            </button>
          ) : (
            onOpenBreakfastSystem && (
              <button
                type="button"
                onClick={onOpenBreakfastSystem}
                className="h-9 px-3 rounded-lg border border-amber-500/40 bg-amber-950/30 hover:bg-amber-900/40 text-amber-200 text-xs font-medium hidden sm:flex items-center gap-1.5 cursor-pointer"
              >
                <UtensilsCrossed className="w-3.5 h-3.5 text-amber-400" />
                <span>切換早餐店 POS 專業版</span>
              </button>
            )
          )}
        </div>
      </header>

      {/* Global Alerts */}
      {(errorBanner || noticeBanner) && (
        <div className="px-4 pt-3 max-w-7xl w-full mx-auto space-y-2">
          {errorBanner && (
            <div className="px-4 py-2.5 rounded-lg bg-rose-950/50 border border-rose-700/70 text-xs text-rose-200 flex items-center justify-between gap-3">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-rose-300 hover:text-white cursor-pointer"
              >
                關閉
              </button>
            </div>
          )}
          {noticeBanner && (
            <div className="px-4 py-2.5 rounded-lg bg-indigo-950/50 border border-indigo-700/70 text-xs text-indigo-200 flex items-center justify-between gap-3">
              <span>{noticeBanner}</span>
              <button
                type="button"
                onClick={() => setNoticeBanner(null)}
                className="text-indigo-300 hover:text-white cursor-pointer"
              >
                關閉
              </button>
            </div>
          )}
        </div>
      )}

      {/* Waiting Room Screen */}
      {waitingState && !room && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-indigo-950 border border-indigo-700/60 flex items-center justify-center">
              <Shield className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">高管貴賓等候室</h2>
              <p className="text-xs text-slate-400 mt-1">
                您正在申請進入「{waitingState.title}」（{waitingState.roomId}），請稍候會議主席 {waitingState.hostName} 放行。
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setWaitingState(null);
                await cleanupMeetingResources();
              }}
              className="px-4 py-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
            >
              取消並返回大廳
            </button>
          </div>
        </div>
      )}

      {/* LIVE BOARDROOM STAGE */}
      {room && me && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-3.5rem)]">
          {/* Left Stage: Video + Presentation + Bottom Controls */}
          <div className="lg:col-span-8 xl:col-span-9 flex flex-col justify-between p-4 gap-3 relative overflow-hidden">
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

            {/* Room Info + Breakout Banner */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-200 font-medium">
                  {currentRoomLabel}（{visibleParticipants.length} 人在席）
                </span>
                <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-slate-400">
                  傳輸引擎：{SFU_LABELS[room.sfuEngine]}
                </span>
                {room.roomLocked && (
                  <span className="px-2 py-1 rounded-md bg-amber-950/60 border border-amber-700/60 text-amber-300 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> 已鎖門
                  </span>
                )}
              </div>

              {room.breakoutActive && breakoutRemainSec !== null && (
                <div className="px-3 py-1 rounded-md bg-indigo-950/70 border border-indigo-600/60 text-indigo-200 font-medium tabular-nums flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  <span>分組討論倒數：{formatClock(breakoutRemainSec)}</span>
                </div>
              )}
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

            {/* Presentation Spotlight OR Multi-Speaker Gallery */}
            <div className="relative z-20 flex-1 flex flex-col gap-3">
              {activePresenter ? (
                <>
                  <div className="flex-1">
                    <BoardroomVideoTile
                      stream={
                        activePresenter.peerId === myPeerId
                          ? localStream
                          : remoteStreams[activePresenter.peerId] || null
                      }
                      muted={activePresenter.peerId === myPeerId}
                      displayName={activePresenter.displayName}
                      title={activePresenter.title}
                      department={activePresenter.department}
                      role={activePresenter.role}
                      micMuted={activePresenter.micMuted}
                      camOff={activePresenter.camOff}
                      screenSharing={activePresenter.screenSharing}
                      handRaised={activePresenter.handRaised}
                      isLocal={activePresenter.peerId === myPeerId}
                      featured
                    />
                  </div>
                  {visibleParticipants.length > 1 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {visibleParticipants
                        .filter((p) => p.peerId !== activePresenter.peerId)
                        .map((p) => (
                          <BoardroomVideoTile
                            key={p.peerId}
                            stream={p.peerId === myPeerId ? localStream : remoteStreams[p.peerId] || null}
                            muted={p.peerId === myPeerId}
                            displayName={p.displayName}
                            title={p.title}
                            department={p.department}
                            role={p.role}
                            micMuted={p.micMuted}
                            camOff={p.camOff}
                            screenSharing={p.screenSharing}
                            handRaised={p.handRaised}
                            isLocal={p.peerId === myPeerId}
                          />
                        ))}
                    </div>
                  )}
                </>
              ) : (
                <div
                  className={`grid gap-3 flex-1 content-center ${
                    visibleParticipants.length <= 1
                      ? 'grid-cols-1 max-w-3xl mx-auto w-full'
                      : visibleParticipants.length <= 4
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-2 lg:grid-cols-3'
                  }`}
                >
                  {visibleParticipants.map((p) => (
                    <BoardroomVideoTile
                      key={p.peerId}
                      stream={p.peerId === myPeerId ? localStream : remoteStreams[p.peerId] || null}
                      muted={p.peerId === myPeerId}
                      displayName={p.displayName}
                      title={p.title}
                      department={p.department}
                      role={p.role}
                      micMuted={p.micMuted}
                      camOff={p.camOff}
                      screenSharing={p.screenSharing}
                      handRaised={p.handRaised}
                      isLocal={p.peerId === myPeerId}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Control Dock */}
            <div className="relative z-20 rounded-xl border border-slate-800 bg-slate-900/95 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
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

          {/* Right Executive Rail: AI Transcript & Minutes / Breakout Rooms / Security & Roster */}
          <aside className="lg:col-span-4 xl:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#0F172A] flex flex-col max-h-[calc(100vh-3.5rem)]">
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
                            onClick={() =>
                              sendWs({ type: 'waiting:decide', targetPeerId: w.peerId, allow: true })
                            }
                            className="px-2 py-1 rounded bg-emerald-600 text-white cursor-pointer"
                          >
                            放行
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              sendWs({ type: 'waiting:decide', targetPeerId: w.peerId, allow: false })
                            }
                            className="px-2 py-1 rounded bg-slate-800 text-rose-300 cursor-pointer"
                          >
                            婉拒
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-slate-400 font-medium">與會高管名冊（{room.participants.length}）</div>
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
        </div>
      )}

      {/* NON-LIVE VIEWS: Lobby / Archives / Billing */}
      {!room && !waitingState && activeTab === 'lobby' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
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
              <button
                type="button"
                onClick={() => setActiveTab('billing')}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5 text-indigo-400" />
                <span>方案升級／總部收費管理</span>
              </button>
            </div>
          )}

          {/* Create vs Join 2-Column Workspace */}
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
                  <label className="block text-slate-300 mb-1">會議議程（每行一項，供 Gemini AI 對照產出決議）</label>
                  <textarea
                    rows={3}
                    value={agendaText}
                    onChange={(e) => setAgendaText(e.target.value)}
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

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
                  className="w-full py-3 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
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
                    貼上主席分享的 `EXEC-XXXXXX` 會議代碼或點擊邀請連結直接加入
                  </p>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">會議室代碼</label>
                  <input
                    type="text"
                    value={joinRoomCode}
                    onChange={(e) => setJoinRoomCode(e.target.value.toUpperCase())}
                    placeholder="例：EXEC-8A3F2B"
                    className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono text-white uppercase focus:outline-none focus:border-indigo-500"
                  />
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

                <button
                  type="button"
                  disabled={connecting || !joinRoomCode.trim()}
                  onClick={() => void openBoardroomSocket('join')}
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Users className="w-4 h-4 text-sky-400" />
                  <span>{connecting ? '驗證並連線中...' : '加入高管會議室'}</span>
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
    </div>
  );
};
