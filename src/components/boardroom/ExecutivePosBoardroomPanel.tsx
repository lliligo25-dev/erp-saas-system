import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Grid2x2,
  LayoutGrid,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Palette,
  Pencil,
  Plus,
  QrCode,
  Radio,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  Tv,
  Type,
  UserPlus,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { readPosStorage, writePosStorage } from '../../services/breakfastPosEngine';
import {
  LiveStreamVideoBox,
  useMeetZoomCapture,
  type PosLiveCardMode,
} from '../video/MeetZoomLiveBridge';

export interface ExecutivePosSeat {
  id: string;
  seatNo: string;
  name: string;
  title: string;
  department: string;
  agendaTopic: string;
  photoUrl?: string;
  liveVideoUrl?: string;
  isHost?: boolean;
}

export interface ExecutivePosTranscriptNote {
  id: string;
  seatId: string;
  speakerName: string;
  speakerTitle: string;
  roomName: string;
  text: string;
  timestamp: string;
}

export interface ExecutivePosActionItem {
  id: string;
  title: string;
  ownerName: string;
  department: string;
  dueDate: string;
  priority: '高' | '中' | '低';
  dispatchedToErp?: boolean;
}

export interface ExecutivePosAiMinutes {
  archiveId: string;
  roomId: string;
  meetingTitle: string;
  createdAt: string;
  executiveSummary: string;
  keyDecisions: string[];
  actionItems: ExecutivePosActionItem[];
}

interface ExecutivePosBoardroomPanelProps {
  systemTitle: string;
  meetingTitle: string;
  onChangeMeetingTitle: (next: string) => void;
  companyKey: string;
  defaultHostName: string;
  defaultHostTitle: string;
  defaultHostDept: string;
  crudMode: boolean;
  externalMeetUrl: string;
  externalMeetLabel: string;
  onChangeExternalMeetUrl: (url: string) => void;
  canDispatchErpTodo: boolean;
  erpTargetMid: string | null;
  onOpenQrInvite: () => void;
  onStartBuiltInRoom: () => void;
  onJoinBuiltInRoom: (code: string, options?: { skipMedia?: boolean }) => void;
  joinRoomCode: string;
  onChangeJoinRoomCode: (code: string) => void;
  connectingBuiltIn: boolean;
  builtInErrorBanner?: string | null;
  onClearBuiltInError?: () => void;
  activeBuiltInRoomId?: string | null;
  activeBuiltInParticipantCount?: number;
  onSwitchToBuiltInStage?: () => void;
  onLeaveBuiltInRoom?: () => void;
  onArchivesUpdated?: () => void;
  /** Optional live WebRTC streams if user is also connected to a built-in room */
  liveWebRtcParticipants?: Array<{
    peerId: string;
    displayName: string;
    title: string;
    department: string;
    agendaTopic?: string;
    isHost?: boolean;
    stream: MediaStream | null;
  }>;
  themeLabel?: string;
  themeCanvasHex?: string;
  themeCardHex?: string;
  largeText?: boolean;
  onOpenThemeDrawer?: () => void;
  onToggleLargeText?: () => void;
  onTogglePaletteDock?: () => void;
}

const SEATS_STORAGE_KEY = 'exec_pos_boardroom_seats_v1';
const NOTES_STORAGE_KEY = 'exec_pos_boardroom_notes_v1';

const DEPT_GRADIENTS: Record<string, string> = {
  總經理室: 'from-slate-800 via-indigo-950 to-slate-950',
  營運管理部: 'from-slate-800 via-emerald-950 to-slate-950',
  財務稽核: 'from-slate-800 via-amber-950 to-slate-950',
  業務行銷: 'from-slate-800 via-rose-950 to-slate-950',
  研發技術: 'from-slate-800 via-cyan-950 to-slate-950',
};

function buildDefaultSeats(hostName: string, hostTitle: string, hostDept: string): ExecutivePosSeat[] {
  return [
    {
      id: 'exec-01',
      seatNo: '01席',
      name: hostName || '林執行長',
      title: hostTitle || '執行長 / 主席',
      department: hostDept || '總經理室',
      agendaTopic: '本週集團業績毛利總覽與優先決議',
      isHost: true,
    },
    {
      id: 'exec-02',
      seatNo: '02席',
      name: '王副總',
      title: '營運副總經理',
      department: '營運管理部',
      agendaTopic: '各門市營運進度與人力排班檢討',
    },
    {
      id: 'exec-03',
      seatNo: '03席',
      name: '陳財務長',
      title: '財務長 CFO',
      department: '財務稽核',
      agendaTopic: '現金流預算與本月成本控管回報',
    },
    {
      id: 'exec-04',
      seatNo: '04席',
      name: '張業務總監',
      title: '業務行銷總監',
      department: '業務行銷',
      agendaTopic: '大客戶成交進度與新品直播導流規劃',
    },
    {
      id: 'exec-05',
      seatNo: '05席',
      name: '李技術長',
      title: '技術研發長 CTO',
      department: '研發技術',
      agendaTopic: 'POS 系統升級與 AI 自動化排程',
    },
    {
      id: 'exec-06',
      seatNo: '06席',
      name: '周特助',
      title: '執行長特助 / 紀錄',
      department: '總經理室',
      agendaTopic: '跨部門追蹤事項與 ERP TODO_T 派工',
    },
  ];
}

function getNextWeekDueDate(): string {
  const d = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

export const ExecutivePosBoardroomPanel: React.FC<ExecutivePosBoardroomPanelProps> = ({
  systemTitle,
  meetingTitle,
  onChangeMeetingTitle,
  companyKey,
  defaultHostName,
  defaultHostTitle,
  defaultHostDept,
  crudMode,
  externalMeetUrl,
  externalMeetLabel,
  onChangeExternalMeetUrl,
  canDispatchErpTodo,
  erpTargetMid,
  onOpenQrInvite,
  onStartBuiltInRoom,
  onJoinBuiltInRoom,
  joinRoomCode,
  onChangeJoinRoomCode,
  connectingBuiltIn,
  builtInErrorBanner,
  onClearBuiltInError,
  activeBuiltInRoomId,
  activeBuiltInParticipantCount,
  onSwitchToBuiltInStage,
  onLeaveBuiltInRoom,
  onArchivesUpdated,
  liveWebRtcParticipants,
  themeLabel,
  themeCanvasHex,
  themeCardHex,
  largeText,
  onOpenThemeDrawer,
  onToggleLargeText,
  onTogglePaletteDock,
}) => {
  // Seats persisted like Breakfast POS Menu Items
  const [seats, setSeats] = useState<ExecutivePosSeat[]>(() => {
    const saved = readPosStorage<ExecutivePosSeat[]>(SEATS_STORAGE_KEY, []);
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return buildDefaultSeats(defaultHostName, defaultHostTitle, defaultHostDept);
  });

  useEffect(() => {
    writePosStorage(SEATS_STORAGE_KEY, seats);
  }, [seats]);

  // Transcript notes & Action items queue (like Breakfast POS Cart!)
  const [notes, setNotes] = useState<ExecutivePosTranscriptNote[]>(() =>
    readPosStorage<ExecutivePosTranscriptNote[]>(NOTES_STORAGE_KEY, [])
  );
  useEffect(() => {
    writePosStorage(NOTES_STORAGE_KEY, notes);
  }, [notes]);

  const [manualTodoQueue, setManualTodoQueue] = useState<ExecutivePosActionItem[]>([]);
  const [aiMinutes, setAiMinutes] = useState<ExecutivePosAiMinutes | null>(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [dispatchingErp, setDispatchingErp] = useState(false);
  const [panelFeedback, setPanelFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Primary shared HD Meet / Zoom capture + Dedicated per-seat HD Meet / Zoom captures!
  const primaryCapture = useMeetZoomCapture();
  const [liveCardMode, setLiveCardMode] = useState<PosLiveCardMode>('off');
  const [liveTargetSeatIds, setLiveTargetSeatIds] = useState<string[]>([]);
  const [showTopHdStage, setShowTopHdStage] = useState(false);
  const [perSeatStreams, setPerSeatStreams] = useState<Record<string, MediaStream>>({});
  const perSeatStreamsRef = useRef<Record<string, MediaStream>>({});
  perSeatStreamsRef.current = perSeatStreams;

  // Cleanup dedicated per-seat streams on unmount
  useEffect(() => {
    return () => {
      Object.values(perSeatStreamsRef.current).forEach((s) => {
        s.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
      });
    };
  }, []);

  const stopPerSeatCapture = useCallback((seatId: string) => {
    setPerSeatStreams((prev) => {
      const existing = prev[seatId];
      if (existing) {
        existing.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
      }
      const next = { ...prev };
      delete next[seatId];
      return next;
    });
  }, []);

  const startDedicatedSeatCapture = useCallback(
    async (seatId: string, mode: 'screen' | 'camera') => {
      try {
        let stream: MediaStream;
        if (mode === 'screen') {
          if (
            typeof navigator === 'undefined' ||
            !navigator.mediaDevices ||
            typeof navigator.mediaDevices.getDisplayMedia !== 'function'
          ) {
            setPanelFeedback({
              ok: false,
              text: '目前瀏覽器不支援分頁擷取，請使用電腦 Chrome / Edge 或改按鏡頭連線。',
            });
            return;
          }
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: {
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              frameRate: { ideal: 30, max: 60 },
            },
            audio: true,
          });
        } else {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
        }

        const vTrack = stream.getVideoTracks()[0];
        if (vTrack) {
          vTrack.onended = () => {
            stopPerSeatCapture(seatId);
          };
        }

        setPerSeatStreams((prev) => {
          if (prev[seatId]) {
            prev[seatId].getTracks().forEach((t) => {
              try {
                t.stop();
              } catch {
                // ignore
              }
            });
          }
          return { ...prev, [seatId]: stream };
        });
        setPanelFeedback({
          ok: true,
          text:
            mode === 'screen'
              ? '已將您選取的 Google Meet／Zoom 高清畫面直接轉入此高管席次框！'
              : '已將現場高清鏡頭畫面轉入此高管席次框！',
        });
      } catch {
        setPanelFeedback({
          ok: false,
          text: '已取消畫面擷取，請再點一次並選取 Google Meet 或 Zoom 視窗／分頁。',
        });
      }
    },
    [stopPerSeatCapture]
  );

  // Merge WebRTC live participants if connected to a built-in room
  const effectiveSeats = useMemo(() => {
    const base = [...seats];
    if (liveWebRtcParticipants && liveWebRtcParticipants.length > 0) {
      liveWebRtcParticipants.forEach((p, idx) => {
        const match = base.find(
          (s) => s.name.trim() === p.displayName.trim() || s.id === p.peerId
        );
        if (!match) {
          base.push({
            id: p.peerId,
            seatNo: `${String(base.length + 1 + idx).padStart(2, '0')}席`,
            name: p.displayName,
            title: p.title || '與會高管',
            department: p.department || '總經理室',
            agendaTopic: p.agendaTopic || '線上即時視訊與會中',
            isHost: p.isHost,
          });
        }
      });
    }
    return base;
  }, [seats, liveWebRtcParticipants]);

  const webRtcStreamBySeatId = useMemo(() => {
    const map: Record<string, MediaStream> = {};
    if (!liveWebRtcParticipants) return map;
    liveWebRtcParticipants.forEach((p) => {
      if (!p.stream) return;
      map[p.peerId] = p.stream;
      const byName = seats.find((s) => s.name.trim() === p.displayName.trim());
      if (byName) map[byName.id] = p.stream;
    });
    return map;
  }, [liveWebRtcParticipants, seats]);

  // POS-style Filter / Search / Mobile Cols / Panel Tabs
  const [activeDept, setActiveDept] = useState<string>('全部高管');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileCols, setMobileCols] = useState<1 | 2>(2);
  const [mobilePanel, setMobilePanel] = useState<'seats' | 'notes' | 'connect'>('seats');
  const [rightTab, setRightTab] = useState<'notes' | 'connect' | 'add'>('notes');

  // Selected Executive Action Modal (just like Breakfast POS Dish Modifier Popup!)
  const [activeSeatModal, setActiveSeatModal] = useState<ExecutivePosSeat | null>(null);
  const [quickNoteDraft, setQuickNoteDraft] = useState('');
  const [quickTodoTitle, setQuickTodoTitle] = useState('');
  const [quickTodoPriority, setQuickTodoPriority] = useState<'高' | '中' | '低'>('高');
  const [quickTodoDue, setQuickTodoDue] = useState(() => getNextWeekDueDate());

  // 6-inch Crisp Theater Zoom Modal
  const [theaterSeat, setTheaterSeat] = useState<{
    seat: ExecutivePosSeat | null;
    stream: MediaStream | null;
    videoUrl?: string;
  } | null>(null);

  // Edit Seat Modal (in Page Edit Mode)
  const [editingSeat, setEditingSeat] = useState<ExecutivePosSeat | null>(null);

  // Add New Seat Form (Right Tab 3)
  const [newSeatName, setNewSeatName] = useState('');
  const [newSeatTitle, setNewSeatTitle] = useState('部門主管');
  const [newSeatDept, setNewSeatDept] = useState('營運管理部');
  const [newSeatAgenda, setNewSeatAgenda] = useState('');
  const [newSeatPhoto, setNewSeatPhoto] = useState('');
  const [newSeatVideoUrl, setNewSeatVideoUrl] = useState('');

  // Right Tab 1 quick note input & Speech-to-text
  const [rightSpeakerId, setRightSpeakerId] = useState<string>(() => seats[0]?.id || 'exec-01');
  const [rightNoteInput, setRightNoteInput] = useState('');
  const [sttListening, setSttListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const [copiedMeetUrl, setCopiedMeetUrl] = useState(false);
  const [copiedLineInvite, setCopiedLineInvite] = useState(false);

  const departments = useMemo(() => {
    const set = new Set<string>();
    effectiveSeats.forEach((s) => {
      if (s.department.trim()) set.add(s.department.trim());
    });
    return ['全部高管', ...Array.from(set)];
  }, [effectiveSeats]);

  const filteredSeats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectiveSeats.filter((s) => {
      if (activeDept !== '全部高管' && s.department !== activeDept) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.agendaTopic.toLowerCase().includes(q)
      );
    });
  }, [effectiveSeats, activeDept, searchQuery]);

  const safeMeetUrl = useMemo(() => {
    const raw = (externalMeetUrl || '').trim();
    if (!raw) return '';
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  }, [externalMeetUrl]);

  const getSeatActiveStream = useCallback(
    (seatId: string): { stream: MediaStream | null; sourceTag: string } => {
      if (perSeatStreams[seatId]) {
        return { stream: perSeatStreams[seatId], sourceTag: 'Meet/Zoom 專屬高清' };
      }
      if (webRtcStreamBySeatId[seatId]) {
        return { stream: webRtcStreamBySeatId[seatId], sourceTag: '獨立高管直播系統' };
      }
      if (
        primaryCapture.stream &&
        (liveCardMode === 'all' ||
          (liveCardMode === 'selected' && liveTargetSeatIds.includes(seatId)))
      ) {
        return {
          stream: primaryCapture.stream,
          sourceTag: primaryCapture.sourceType === 'camera' ? '現場高清鏡頭' : 'Meet/Zoom 高清',
        };
      }
      return { stream: null, sourceTag: '' };
    },
    [perSeatStreams, webRtcStreamBySeatId, primaryCapture.stream, primaryCapture.sourceType, liveCardMode, liveTargetSeatIds]
  );

  const togglePrimarySeatTarget = (seatId: string) => {
    setLiveTargetSeatIds((prev) =>
      prev.includes(seatId) ? prev.filter((id) => id !== seatId) : [...prev, seatId]
    );
  };

  const handleStartPrimaryMeetZoom = async () => {
    const ok = await primaryCapture.startScreenCapture();
    if (ok && liveCardMode === 'off') {
      setLiveCardMode('all');
    }
  };

  const handleStartPrimaryCamera = async () => {
    const ok = await primaryCapture.startCameraCapture();
    if (ok && liveCardMode === 'off') {
      setLiveCardMode('all');
    }
  };

  const appendNote = (seat: ExecutivePosSeat, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const entry: ExecutivePosTranscriptNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      seatId: seat.id,
      speakerName: seat.name,
      speakerTitle: seat.title,
      roomName: seat.department || '高管會議室',
      text: clean,
      timestamp: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
    };
    setNotes((prev) => [entry, ...prev]);
  };

  const appendManualTodo = (seat: ExecutivePosSeat, title: string, priority: '高' | '中' | '低', dueDate: string) => {
    const clean = title.trim();
    if (!clean) return;
    const item: ExecutivePosActionItem = {
      id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: clean,
      ownerName: seat.name,
      department: seat.department || '總經理室',
      dueDate: dueDate || getNextWeekDueDate(),
      priority,
      dispatchedToErp: false,
    };
    setManualTodoQueue((prev) => [item, ...prev]);
  };

  // Browser Web Speech API for live voice-to-transcript while running Google Meet / Zoom
  const toggleVoiceTranscript = () => {
    if (sttListening && recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setSttListening(false);
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setPanelFeedback({
        ok: false,
        text: '目前瀏覽器不支援即時語音轉文字，可直接點高管卡片輸入重點決議。',
      });
      return;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec: any = new SpeechRec();
      rec.lang = 'zh-TW';
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => {
        const last = event.results[event.results.length - 1];
        if (last?.isFinal && last[0]?.transcript) {
          const speaker =
            effectiveSeats.find((s) => s.id === rightSpeakerId) || effectiveSeats[0];
          if (speaker) {
            appendNote(speaker, last[0].transcript);
          }
        }
      };
      rec.onerror = () => {
        setSttListening(false);
      };
      rec.onend = () => {
        setSttListening(false);
      };
      rec.start();
      recognitionRef.current = rec;
      setSttListening(true);
    } catch {
      setSttListening(false);
    }
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const handleGenerateAiMinutes = async () => {
    if (notes.length === 0 && manualTodoQueue.length === 0) {
      setPanelFeedback({
        ok: false,
        text: '請先點任一高管卡片記錄發言或開啟「語音轉逐字稿」，再按一鍵產出 AI 紀要。',
      });
      return;
    }
    setGeneratingAi(true);
    setPanelFeedback(null);
    try {
      const synthesizedTranscript = [
        ...notes.map((n) => ({
          id: n.id,
          speakerName: n.speakerName,
          speakerTitle: n.speakerTitle,
          roomName: n.roomName,
          text: n.text,
          timestamp: n.timestamp,
        })),
        ...manualTodoQueue.map((t) => ({
          id: t.id,
          speakerName: t.ownerName,
          speakerTitle: t.department,
          roomName: '高管決議派工',
          text: `[優先度:${t.priority}] ${t.title}（截止 ${t.dueDate}）`,
          timestamp: new Date().toISOString(),
        })),
      ];
      const roomCode = `MEET-${Date.now().toString(36).slice(-5).toUpperCase()}`;
      const resp = await fetch('/api/boardroom/ai-minutes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          roomId: roomCode,
          companyKey,
          meetingTitle: meetingTitle || systemTitle,
          hostName: effectiveSeats[0]?.name || defaultHostName,
          agenda: effectiveSeats.map((s) => `${s.name}（${s.department}）：${s.agendaTopic}`),
          participants: effectiveSeats.map((s) => ({
            displayName: s.name,
            title: s.title,
            department: s.department,
          })),
          transcript: synthesizedTranscript,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.archive) {
        setPanelFeedback({
          ok: false,
          text: data.error || 'Gemini AI 紀要生成失敗，請稍後再試。',
        });
        return;
      }
      setAiMinutes(data.archive as ExecutivePosAiMinutes);
      setPanelFeedback({
        ok: true,
        text: 'Gemini AI 已產出結構化高管決議與行動清單！可一鍵派工至 ERP TODO_T。',
      });
      onArchivesUpdated?.();
    } catch {
      setPanelFeedback({
        ok: false,
        text: '連線 AI 會議紀要服務失敗，請確認網路狀態。',
      });
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleDispatchAllTodosToErp = async () => {
    const combinedItems: ExecutivePosActionItem[] = [
      ...(aiMinutes?.actionItems || []),
      ...manualTodoQueue,
    ].filter((it) => !it.dispatchedToErp);

    if (combinedItems.length === 0) {
      setPanelFeedback({
        ok: false,
        text: '目前沒有待派工項目，請先點高管卡片新增派工或生成 AI 紀要。',
      });
      return;
    }
    setDispatchingErp(true);
    setPanelFeedback(null);
    try {
      const resp = await fetch('/api/boardroom/dispatch-todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          archiveId: aiMinutes?.archiveId || `POS-MEET-${Date.now()}`,
          meetingTitle: meetingTitle || systemTitle,
          targetMid: erpTargetMid || undefined,
          items: combinedItems,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setPanelFeedback({
          ok: false,
          text: data.error || '寫入 ERP TODO_T 失敗（請先登入主系統會員帳號）。',
        });
        return;
      }
      setManualTodoQueue((prev) => prev.map((it) => ({ ...it, dispatchedToErp: true })));
      if (aiMinutes) {
        setAiMinutes({
          ...aiMinutes,
          actionItems: aiMinutes.actionItems.map((it) => ({ ...it, dispatchedToErp: true })),
        });
      }
      setPanelFeedback({
        ok: true,
        text: `已成功寫入 ${data.createdCount} 筆高管決議至 ERP 代辦系統 (TODO_T)！`,
      });
    } catch {
      setPanelFeedback({ ok: false, text: '寫入 ERP 代辦發生連線錯誤。' });
    } finally {
      setDispatchingErp(false);
    }
  };

  const handleAddSeatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newSeatName.trim();
    if (!cleanName) return;
    const nextNo = `${String(seats.length + 1).padStart(2, '0')}席`;
    const created: ExecutivePosSeat = {
      id: `exec-${Date.now().toString(36)}`,
      seatNo: nextNo,
      name: cleanName,
      title: newSeatTitle.trim() || '與會高管',
      department: newSeatDept.trim() || '總經理室',
      agendaTopic: newSeatAgenda.trim() || '重點報告與決議討論',
      photoUrl: newSeatPhoto || undefined,
      liveVideoUrl: newSeatVideoUrl.trim() || undefined,
    };
    setSeats((prev) => [...prev, created]);
    setNewSeatName('');
    setNewSeatAgenda('');
    setNewSeatPhoto('');
    setNewSeatVideoUrl('');
    setPanelFeedback({
      ok: true,
      text: `已新增「${created.name}（${created.seatNo}）」到高管視訊面板！`,
    });
    setMobilePanel('seats');
  };

  const handleUploadSeatPhoto = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCopyMeetUrl = async () => {
    if (!safeMeetUrl) return;
    try {
      await navigator.clipboard.writeText(safeMeetUrl);
      setCopiedMeetUrl(true);
      window.setTimeout(() => setCopiedMeetUrl(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyLineInvite = async () => {
    const msg = [
      `【${meetingTitle || systemTitle}】高管會議邀請`,
      safeMeetUrl ? `Google Meet / Zoom 視訊連結：${safeMeetUrl}` : '',
      `與會席次：${effectiveSeats.map((s) => `${s.name}(${s.title})`).join('、')}`,
      '請點上方連結加入高清視訊，本系統同步產出 AI 會議紀要與 ERP 代辦。',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedLineInvite(true);
      window.setTimeout(() => setCopiedLineInvite(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleDownloadMinutesMd = () => {
    if (!aiMinutes) return;
    const lines = [
      `# ${aiMinutes.meetingTitle}`,
      '',
      '## 高管核心摘要',
      aiMinutes.executiveSummary,
      '',
      '## 核心決議',
      ...aiMinutes.keyDecisions.map((d) => `- ${d}`),
      '',
      '## ERP 行動派工清單',
      ...aiMinutes.actionItems.map(
        (it) => `- [${it.priority}] ${it.title} — ${it.ownerName} (${it.department}) · 截止 ${it.dueDate}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${aiMinutes.meetingTitle.slice(0, 20)}-AI紀要.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const liveStreamCount = useMemo(() => {
    return effectiveSeats.filter((s) => Boolean(getSeatActiveStream(s.id).stream || s.liveVideoUrl)).length;
  }, [effectiveSeats, getSeatActiveStream]);

  return (
    <div className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 py-4 space-y-4">
      {/* Feedback Notice */}
      {panelFeedback && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-2 ${
            panelFeedback.ok
              ? 'bg-emerald-950/50 border-emerald-600/60 text-emerald-200'
              : 'bg-amber-950/50 border-amber-600/60 text-amber-200'
          }`}
        >
          <span>{panelFeedback.text}</span>
          <button
            type="button"
            onClick={() => setPanelFeedback(null)}
            className="text-xs underline cursor-pointer shrink-0"
          >
            關閉
          </button>
        </div>
      )}

      {/* Compact 24-Color Multi-Theme & Clear Large-Text Quick Bar */}
      {(onOpenThemeDrawer || onToggleLargeText) && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Palette className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs sm:text-sm font-extrabold text-slate-100 truncate">
              {systemTitle}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {onOpenThemeDrawer && (
              <button
                type="button"
                onClick={onOpenThemeDrawer}
                className="min-h-[38px] px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {themeCanvasHex && themeCardHex && (
                  <span
                    aria-hidden="true"
                    className="w-3.5 h-3.5 rounded-full border border-slate-400/70 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${themeCanvasHex} 50%, ${themeCardHex} 50%)`,
                    }}
                  />
                )}
                <span>24 色多色主題：{themeLabel || '選擇配色'}</span>
              </button>
            )}
            {onToggleLargeText && (
              <button
                type="button"
                onClick={onToggleLargeText}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  largeText
                    ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                    : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-100'
                }`}
              >
                <Type className="w-4 h-4 shrink-0" />
                <span>清晰大字：{largeText ? '開啟' : '標準'}</span>
              </button>
            )}
            {onTogglePaletteDock && (
              <button
                type="button"
                onClick={onTogglePaletteDock}
                className="min-h-[38px] px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Palette className="w-3.5 h-3.5 shrink-0" />
                <span>懸浮調色盤</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile / Tablet Quick Panel Switcher (Exact Breakfast POS Cadence) */}
      <div className="lg:hidden sticky top-14 z-20 flex items-center gap-1.5 p-1.5 bg-slate-900/95 backdrop-blur-md border border-slate-700/90 rounded-xl shadow-lg">
        <button
          type="button"
          onClick={() => setMobilePanel('seats')}
          className={`flex-1 min-h-[40px] px-2 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer ${
            mobilePanel === 'seats'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          與會高管 ({effectiveSeats.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setMobilePanel('notes');
            setRightTab('notes');
          }}
          className={`flex-1 min-h-[40px] px-2 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer ${
            mobilePanel === 'notes'
              ? 'bg-emerald-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          AI紀要派工 ({notes.length + manualTodoQueue.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setMobilePanel('connect');
            setRightTab('connect');
          }}
          className={`flex-1 min-h-[40px] px-2 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer ${
            mobilePanel === 'connect'
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          獨立直播／Meet
        </button>
      </div>

      {/* MAIN BREAKFAST-POS-STYLE 2-COLUMN SPLIT WORKSPACE */}
      <div className="bf-pos-split-grid">
        {/* ==================== LEFT 8-COL: EXECUTIVE PHOTO/HD-VIDEO POS CARD GRID ==================== */}
        <section
          className={`bf-pos-split-main-8 bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-5 space-y-3.5 ${
            mobilePanel !== 'seats' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Row 1: Department Category Tabs + Search + Mobile 1/2-Col Toggle (Exact Breakfast POS Header) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto bf-scroll-x pb-1 min-w-0 flex-1">
              {departments.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setActiveDept(dept)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeDept === dept
                      ? 'bg-emerald-500 text-slate-950 font-extrabold shadow-sm'
                      : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {dept}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:w-44">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="快搜高管／議題..."
                  className="w-full h-[38px] bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex sm:hidden items-center p-0.5 rounded-xl bg-slate-950 border border-slate-700 h-[38px]">
                <button
                  type="button"
                  onClick={() => setMobileCols(1)}
                  className={`h-full px-2 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    mobileCols === 1 ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>單</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileCols(2)}
                  className={`h-full px-2 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    mobileCols === 2 ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>雙</span>
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: HD Independent Boardroom Live System + Google Meet / Zoom Direct Transfer Control Bar */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Radio
                  className={`w-4 h-4 shrink-0 ${
                    liveStreamCount > 0 || activeBuiltInRoomId ? 'text-rose-500 animate-pulse' : 'text-emerald-400'
                  }`}
                />
                <span className="text-xs sm:text-sm font-extrabold text-slate-100 whitespace-nowrap">
                  高清畫面直轉高管席次（獨立高管 AI 會議室直播系統 ／ Meet ／ Zoom）
                </span>
                <span className="hidden xl:inline text-xs text-slate-400 truncate">
                  {activeBuiltInRoomId
                    ? `自有獨立直播室連線中 · ${activeBuiltInRoomId}（${activeBuiltInParticipantCount ?? 1} 人在席）`
                    : primaryCapture.stream
                    ? `高清同步中 · ${primaryCapture.sourceLabel}`
                    : '可選取 Meet／Zoom 畫面，或直接啟動「我們自己獨立企業高管 AI 會議室直播系統」'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {/* Independent Built-In Executive AI Boardroom Live System Primary CTA */}
                {!activeBuiltInRoomId ? (
                  <button
                    type="button"
                    disabled={connectingBuiltIn}
                    onClick={onStartBuiltInRoom}
                    className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow border border-indigo-400/50"
                  >
                    <Radio className="w-4 h-4 text-emerald-300" />
                    <span>
                      {connectingBuiltIn
                        ? '啟動獨立高管直播中...'
                        : '獨立企業高管 AI 會議室直播系統'}
                    </span>
                  </button>
                ) : (
                  <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-950/35 px-2 py-1">
                    <span className="text-xs font-extrabold text-rose-200 inline-flex items-center gap-1 px-1">
                      <Radio className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                      <span>獨立直播中 {activeBuiltInRoomId}</span>
                      <span className="text-emerald-300">({activeBuiltInParticipantCount ?? 1}人)</span>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenQrInvite}
                      className="h-8 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>掃碼邀高管</span>
                    </button>
                    {onSwitchToBuiltInStage && (
                      <button
                        type="button"
                        onClick={onSwitchToBuiltInStage}
                        className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Tv className="w-3.5 h-3.5" />
                        <span>6吋直播舞台</span>
                      </button>
                    )}
                    {onLeaveBuiltInRoom && (
                      <button
                        type="button"
                        onClick={onLeaveBuiltInRoom}
                        className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        結束直播
                      </button>
                    )}
                  </div>
                )}

                {!primaryCapture.stream ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleStartPrimaryMeetZoom()}
                      className="min-h-[40px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow"
                    >
                      <Monitor className="w-4 h-4" />
                      <span>選取 Meet／Zoom 高清畫面</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStartPrimaryCamera()}
                      className="min-h-[40px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Camera className="w-4 h-4 text-amber-400" />
                      <span>現場鏡頭</span>
                    </button>
                    <a
                      href="https://meet.google.com/new"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>開 Meet</span>
                    </a>
                    <a
                      href="https://zoom.us/start/videomeeting"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-indigo-300 text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>開 Zoom</span>
                    </a>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setLiveCardMode('all')}
                        className={`min-h-[34px] px-2.5 rounded-lg font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          liveCardMode === 'all'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Grid2x2 className="w-3.5 h-3.5" />
                        <span>全部高管框轉直播</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLiveCardMode('selected');
                          if (liveTargetSeatIds.length === 0 && filteredSeats[0]) {
                            setLiveTargetSeatIds([filteredSeats[0].id]);
                          }
                        }}
                        className={`min-h-[34px] px-2.5 rounded-lg font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                          liveCardMode === 'selected'
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        <Tv className="w-3.5 h-3.5" />
                        <span>指定席次({liveTargetSeatIds.length})</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowTopHdStage((v) => !v)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        showTopHdStage
                          ? 'bg-indigo-600 border-indigo-500 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>{showTopHdStage ? '收合主畫面' : '上方大畫面'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => primaryCapture.setAudioMuted((v) => !v)}
                      className="min-h-[38px] px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      {primaryCapture.audioMuted ? (
                        <VolumeX className="w-4 h-4 text-amber-400" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-emerald-400" />
                      )}
                      <span>{primaryCapture.audioMuted ? '靜音' : '聲音開'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        primaryCapture.stopCapture();
                        setLiveCardMode('off');
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <MonitorOff className="w-3.5 h-3.5" />
                      <span>停止同步</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setRightTab('add');
                    setMobilePanel('connect');
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>＋ 加入高管</span>
                </button>
              </div>
            </div>

            {primaryCapture.errorMessage && (
              <div className="px-3 py-2 rounded-lg bg-amber-950/50 border border-amber-500/50 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>{primaryCapture.errorMessage}</span>
                <button
                  type="button"
                  onClick={primaryCapture.clearError}
                  className="font-bold text-amber-300 hover:text-white cursor-pointer shrink-0"
                >
                  關閉
                </button>
              </div>
            )}

            {/* Optional Top HD Stage Preview */}
            {primaryCapture.stream && showTopHdStage && (
              <div className="rounded-xl border border-slate-800 bg-black overflow-hidden">
                <div className="w-full max-w-xl mx-auto aspect-video bg-black relative overflow-hidden">
                  <LiveStreamVideoBox
                    stream={primaryCapture.stream}
                    muted={primaryCapture.audioMuted}
                    objectFit="cover"
                    className="absolute inset-0 w-full h-full"
                    title="Google Meet / Zoom 高清主畫面"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setTheaterSeat({
                        seat: null,
                        stream: primaryCapture.stream,
                      })
                    }
                    className="absolute bottom-2.5 right-2.5 min-h-[36px] px-3 rounded-lg bg-black/75 hover:bg-black/95 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>6 吋聚焦放大</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Row 3: High-Speed Breakfast POS-Style Executive Seat Photo/HD-Video Grid */}
          <div className="bf-pos-menu-scroll max-h-[68vh] min-h-[380px] overflow-y-auto bf-scroll-y pr-1">
            {filteredSeats.length === 0 ? (
              <div className="py-14 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-xl space-y-2">
                <div>此部門尚無與會高管席次</div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDept('全部高管');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  顯示全部高管
                </button>
              </div>
            ) : (
              <div className="bf-pos-menu-grid pt-1" data-mobile-cols={mobileCols}>
                {filteredSeats.map((seat) => {
                  const { stream: activeStream, sourceTag } = getSeatActiveStream(seat.id);
                  const hasDedicatedStream = Boolean(perSeatStreams[seat.id]);
                  const hasAnyLiveVideo = Boolean(activeStream || seat.liveVideoUrl?.trim());
                  const deptGradient =
                    DEPT_GRADIENTS[seat.department] || 'from-slate-800 via-slate-900 to-slate-950';
                  const isSelectedPrimary =
                    Boolean(primaryCapture.stream) &&
                    liveCardMode === 'selected' &&
                    liveTargetSeatIds.includes(seat.id);

                  return (
                    <div
                      key={seat.id}
                      className={`rounded-xl border overflow-hidden flex flex-col justify-between transition-all ${
                        hasAnyLiveVideo
                          ? 'bg-slate-950 border-emerald-500/55 shadow-md'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="relative flex-1 flex flex-col">
                        {/* Top-left live tag (strictly when streaming live video) */}
                        {hasAnyLiveVideo && (
                          <span className="absolute top-2 left-2 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600/95 text-white text-[10px] font-extrabold shadow pointer-events-none">
                            <Radio className="w-3 h-3" />
                            <span>{sourceTag || 'HD LIVE'}</span>
                          </span>
                        )}

                        {/* Top-right Quick HD Zoom / Toggle */}
                        <div className="absolute top-2 right-2 z-20 flex items-center gap-1">
                          {primaryCapture.stream && liveCardMode === 'selected' && !hasDedicatedStream && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePrimarySeatTarget(seat.id);
                              }}
                              className={`px-2 py-1 rounded-md text-[10px] font-extrabold border cursor-pointer shadow ${
                                isSelectedPrimary
                                  ? 'bg-amber-500 border-amber-300 text-slate-950'
                                  : 'bg-slate-950/85 hover:bg-emerald-600 border-slate-600 text-slate-100'
                              }`}
                            >
                              {isSelectedPrimary ? '取消套用' : '套用直播'}
                            </button>
                          )}

                          {hasAnyLiveVideo && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setTheaterSeat({
                                  seat,
                                  stream: activeStream,
                                  videoUrl: seat.liveVideoUrl,
                                });
                              }}
                              title="以 6 吋高清視窗放大觀看"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/75 hover:bg-black/95 text-white text-[10px] font-extrabold border border-white/25 cursor-pointer shadow"
                            >
                              <Maximize2 className="w-3 h-3" />
                              <span>放大</span>
                            </button>
                          )}
                        </div>

                        {/* Main Clickable Card Area -> Opens Executive Action Popup (like POS Dish Click) */}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSeatModal(seat);
                            setRightSpeakerId(seat.id);
                            setQuickNoteDraft('');
                            setQuickTodoTitle('');
                          }}
                          className="group w-full items-stretch text-left flex-1 flex flex-col cursor-pointer"
                        >
                          {/* 4:3 Executive Photo Frame -> Transforms Directly into HD Google Meet / Zoom Live Video! */}
                          <div className="bf-pos-dish-photo salon-photo-frame relative w-full min-h-[156px] shrink-0 aspect-[4/3] bg-black overflow-hidden">
                            {hasAnyLiveVideo ? (
                              <LiveStreamVideoBox
                                stream={activeStream}
                                videoUrl={!activeStream ? seat.liveVideoUrl : null}
                                muted
                                objectFit="cover"
                                className="absolute inset-0 w-full h-full"
                                title={`${seat.name} 高清視訊`}
                              />
                            ) : seat.photoUrl ? (
                              <img
                                src={seat.photoUrl}
                                alt={seat.name}
                                referrerPolicy="no-referrer"
                                className="salon-photo-img absolute inset-0 w-full h-full block object-cover object-center group-hover:scale-[1.04]"
                              />
                            ) : (
                              <div
                                className={`absolute inset-0 w-full h-full bg-gradient-to-br ${deptGradient} flex flex-col items-center justify-center p-4 text-center`}
                              >
                                <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-2xl font-extrabold text-white shadow-inner">
                                  {seat.name.slice(0, 1)}
                                </div>
                                <div className="mt-2.5 text-xs font-bold text-white/90">
                                  待轉入 Meet／Zoom 高清畫面
                                </div>
                              </div>
                            )}

                            {/* Frameless pure reversed-white bottom overlay (name / title / status) */}
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-3 pt-8 pb-2.5 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-end justify-between gap-2">
                              <span className="text-sm font-extrabold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] truncate">
                                {seat.seatNo} · {seat.name}（{seat.isHost ? '主席' : seat.title.slice(0, 6)}）
                              </span>
                              <span className="text-[11px] font-semibold text-white/95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] shrink-0">
                                {hasAnyLiveVideo ? '直播中' : '點擊發言'}
                              </span>
                            </div>
                          </div>

                          {/* Card Info (Exact Breakfast POS Card Rhythm) */}
                          <div className="p-3 space-y-1">
                            <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2">
                              <span className="truncate">
                                {seat.department} · {seat.title}
                              </span>
                            </div>
                            <div className="text-base font-extrabold text-slate-100 leading-snug truncate">
                              {seat.name}
                            </div>
                            <div className="text-xs text-slate-400 line-clamp-1">
                              {seat.agendaTopic}
                            </div>
                          </div>
                        </button>
                      </div>

                      {/* Bottom Tactile Action Strip on Each Executive Card */}
                      <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-1.5">
                        {crudMode ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <button
                              type="button"
                              onClick={() => setEditingSeat({ ...seat })}
                              className="flex-1 min-h-[34px] px-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-300 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>編輯席次</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                stopPerSeatCapture(seat.id);
                                setSeats((prev) => prev.filter((s) => s.id !== seat.id));
                              }}
                              className="min-h-[34px] px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold inline-flex items-center justify-center cursor-pointer"
                              title="移除此高管席次"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                if (hasDedicatedStream) {
                                  stopPerSeatCapture(seat.id);
                                } else {
                                  void startDedicatedSeatCapture(seat.id, 'screen');
                                }
                              }}
                              className={`flex-1 min-h-[36px] px-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                                hasDedicatedStream
                                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/45 text-emerald-300'
                              }`}
                            >
                              <Monitor className="w-3.5 h-3.5 shrink-0" />
                              <span>{hasDedicatedStream ? '結束此席畫面' : '轉入 Meet/Zoom'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveSeatModal(seat);
                                setRightSpeakerId(seat.id);
                                setQuickNoteDraft('');
                                setQuickTodoTitle('');
                              }}
                              className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5 text-amber-400" />
                              <span>派工</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* ==================== RIGHT 4-COL: BREAKFAST-POS-STYLE 3-TAB OPERATIONS PANEL ==================== */}
        <aside
          className={`bf-pos-split-side-4 bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 ${
            mobilePanel === 'seats' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* 3-Tab Segmented Switcher (Exact Breakfast POS Right Panel) */}
          <div className="bf-pos-right-tab-bar grid grid-cols-3 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setRightTab('notes')}
              className={`min-h-[38px] px-2 rounded-lg font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
                rightTab === 'notes'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              AI紀要({notes.length + manualTodoQueue.length})
            </button>
            <button
              type="button"
              onClick={() => setRightTab('connect')}
              className={`min-h-[38px] px-2 rounded-lg font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
                rightTab === 'connect'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              獨立直播/Meet
            </button>
            <button
              type="button"
              onClick={() => setRightTab('add')}
              className={`min-h-[38px] px-2 rounded-lg font-extrabold cursor-pointer whitespace-nowrap transition-colors ${
                rightTab === 'add'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              ＋高管({effectiveSeats.length})
            </button>
          </div>

          {/* RIGHT TAB 1: AI MINUTES & ERP TODO_T CHECKOUT CART */}
          {rightTab === 'notes' && (
            <div className="flex-1 flex flex-col gap-3 min-h-[420px]">
              {/* Meeting Title Quick Edit */}
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-400">本次會議主題</label>
                <input
                  type="text"
                  value={meetingTitle}
                  onChange={(e) => onChangeMeetingTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm font-bold text-slate-100"
                />
              </div>

              {/* Voice-to-Transcript + Quick Speaker Note Input */}
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={rightSpeakerId}
                    onChange={(e) => setRightSpeakerId(e.target.value)}
                    aria-label="選擇發言高管"
                    className="flex-1 h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-slate-100"
                  >
                    {effectiveSeats.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.seatNo} · {s.name} ({s.department})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={toggleVoiceTranscript}
                    className={`h-9 px-3 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                      sttListening
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300'
                    }`}
                  >
                    {sttListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{sttListening ? '停止收音' : '語音紀錄'}</span>
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const speaker =
                      effectiveSeats.find((s) => s.id === rightSpeakerId) || effectiveSeats[0];
                    if (speaker && rightNoteInput.trim()) {
                      appendNote(speaker, rightNoteInput);
                      setRightNoteInput('');
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={rightNoteInput}
                    onChange={(e) => setRightNoteInput(e.target.value)}
                    placeholder="輸入決議重點或發言..."
                    className="flex-1 h-9 px-3 rounded-lg bg-slate-900 border border-slate-700 focus:border-emerald-400 focus:outline-none text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>

              {/* Scrollable Feed: AI Minutes + Queued ERP Tasks + Notes */}
              <div className="flex-1 overflow-y-auto bf-scroll-y space-y-2.5 max-h-[340px] pr-0.5">
                {aiMinutes && (
                  <div className="rounded-xl border border-indigo-500/50 bg-slate-950 p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-indigo-300 inline-flex items-center gap-1.5">
                        <FileText className="w-4 h-4" />
                        <span>Gemini AI 高管決議</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleDownloadMinutesMd}
                        className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>下載 MD</span>
                      </button>
                    </div>
                    <p className="text-slate-200 leading-relaxed">{aiMinutes.executiveSummary}</p>
                    {aiMinutes.actionItems.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-800">
                        {aiMinutes.actionItems.map((it) => (
                          <div
                            key={it.id}
                            className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-100">
                                [{it.priority}] {it.title}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {it.ownerName} · 截止 {it.dueDate}
                              </div>
                            </div>
                            {it.dispatchedToErp && (
                              <span className="text-[11px] font-bold text-emerald-400 shrink-0">
                                已寫入
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {manualTodoQueue.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-extrabold text-emerald-400 flex items-center justify-between">
                      <span>待派工清單 ({manualTodoQueue.length})</span>
                    </div>
                    {manualTodoQueue.map((it) => (
                      <div
                        key={it.id}
                        className="rounded-xl bg-slate-950 border border-emerald-500/35 p-2.5 text-xs flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-100">
                            [{it.priority}] {it.title}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            負責人：{it.ownerName}（{it.department}）· {it.dueDate}
                          </div>
                        </div>
                        {it.dispatchedToErp ? (
                          <span className="text-[11px] font-bold text-emerald-400 shrink-0">
                            已入 ERP
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setManualTodoQueue((prev) => prev.filter((x) => x.id !== it.id))
                            }
                            aria-label="移除派工項目"
                            className="text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {notes.length === 0 && manualTodoQueue.length === 0 && !aiMinutes ? (
                  <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl px-4 space-y-1.5">
                    <MessageSquare className="w-6 h-6 mx-auto text-slate-500" />
                    <div className="font-bold text-slate-300">點左側任一高管卡片即可快速記發言或派工</div>
                    <div>就像早餐店點餐一樣直覺，散會一鍵產出 AI 紀要寫入 ERP。</div>
                  </div>
                ) : (
                  notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-extrabold text-slate-100">
                          {n.speakerName} · {n.speakerTitle}
                        </span>
                        <div className="flex items-center gap-1.5 text-slate-400">
                          <span className="font-mono tabular-nums">{n.timestamp}</span>
                          <button
                            type="button"
                            onClick={() => setNotes((prev) => prev.filter((x) => x.id !== n.id))}
                            aria-label="刪除紀錄"
                            className="hover:text-rose-400 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="text-slate-300 leading-relaxed">{n.text}</div>
                    </div>
                  ))
                )}
              </div>

              {/* Bottom Checkout-Style Primary Actions (Exact Breakfast POS Checkout Rhythm) */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <button
                  type="button"
                  disabled={generatingAi}
                  onClick={() => void handleGenerateAiMinutes()}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{generatingAi ? 'Gemini AI 整理決議中...' : 'Gemini AI 一鍵產出高管紀要'}</span>
                </button>
                <button
                  type="button"
                  disabled={dispatchingErp || !canDispatchErpTodo}
                  onClick={() => void handleDispatchAllTodosToErp()}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>
                    {dispatchingErp
                      ? '寫入 ERP TODO_T 中...'
                      : canDispatchErpTodo
                      ? '一鍵寫入 ERP 代辦系統 (TODO_T)'
                      : '登入主系統後啟用 ERP 一鍵派工'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* RIGHT TAB 2: INDEPENDENT EXECUTIVE AI BOARDROOM LIVE SYSTEM + GOOGLE MEET / ZOOM */}
          {rightTab === 'connect' && (
            <div className="flex-1 flex flex-col gap-3.5 text-xs">
              {/* PRIMARY CARD: OUR OWN INDEPENDENT EXECUTIVE AI BOARDROOM LIVE BROADCAST SYSTEM */}
              <div className="rounded-xl border-2 border-indigo-500/60 bg-slate-950 p-3.5 space-y-3 shadow-lg">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-white flex items-center gap-2">
                      <Radio className="w-4 h-4 text-emerald-400" />
                      <span>獨立企業高管 AI 會議室直播系統</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      我們自有專屬視訊直播引擎（免開 Meet／Zoom、免裝 App），開啟後手機掃碼即入座，高管即時影像自動轉入左側席次卡片！
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenQrInvite}
                    className="h-8 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 inline-flex items-center gap-1 cursor-pointer font-bold shrink-0"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>掃碼 QR</span>
                  </button>
                </div>

                {activeBuiltInRoomId ? (
                  <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/50 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-emerald-300">
                        直播中 · 房間號 <code className="font-mono text-white">{activeBuiltInRoomId}</code>
                      </span>
                      <span className="text-[11px] font-bold text-slate-200">
                        {activeBuiltInParticipantCount ?? 1} 位高管在線
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {onSwitchToBuiltInStage && (
                        <button
                          type="button"
                          onClick={onSwitchToBuiltInStage}
                          className="min-h-[38px] px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Tv className="w-3.5 h-3.5" />
                          <span>切 6 吋舞台</span>
                        </button>
                      )}
                      {onLeaveBuiltInRoom && (
                        <button
                          type="button"
                          onClick={onLeaveBuiltInRoom}
                          className="min-h-[38px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold cursor-pointer"
                        >
                          結束獨立直播
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={connectingBuiltIn}
                    onClick={onStartBuiltInRoom}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow"
                  >
                    <Users className="w-4 h-4 text-emerald-300" />
                    <span>
                      {connectingBuiltIn
                        ? '正在啟動獨立高管 AI 直播室...'
                        : '一鍵啟動「獨立企業高管 AI 會議室直播系統」'}
                    </span>
                  </button>
                )}

                <div className="pt-1 border-t border-slate-800 space-y-2">
                  <div className="text-[11px] font-bold text-slate-300">
                    已有獨立會議室代碼？輸入代碼直接加入：
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={joinRoomCode}
                      onChange={(e) => onChangeJoinRoomCode(e.target.value)}
                      placeholder="輸入 EXEC-XXXXXX 或 6 碼加入"
                      className="flex-1 h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100 uppercase"
                    />
                    <button
                      type="button"
                      disabled={connectingBuiltIn || !joinRoomCode.trim()}
                      onClick={() => onJoinBuiltInRoom(joinRoomCode)}
                      className="h-10 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      {connectingBuiltIn ? '連線中...' : '入座'}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={connectingBuiltIn || !joinRoomCode.trim()}
                    onClick={() => onJoinBuiltInRoom(joinRoomCode, { skipMedia: true })}
                    className="w-full min-h-[36px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-emerald-500/40 text-emerald-300 font-bold text-xs cursor-pointer"
                  >
                    手機免開鏡頭快速入座（純聆聽／不卡權限）
                  </button>
                  {builtInErrorBanner && (
                    <div className="rounded-lg bg-rose-950/60 border border-rose-600/60 px-3 py-2 text-[11px] text-rose-200 flex items-start justify-between gap-2">
                      <span className="leading-relaxed">{builtInErrorBanner}</span>
                      {onClearBuiltInError && (
                        <button
                          type="button"
                          onClick={onClearBuiltInError}
                          className="underline shrink-0 cursor-pointer"
                        >
                          關閉
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* SECONDARY CARD: GOOGLE MEET / ZOOM HD CAPTURE BRIDGE */}
              <div className="rounded-xl border border-emerald-500/40 bg-slate-950 p-3.5 space-y-3">
                <div className="text-sm font-extrabold text-slate-100 flex items-center gap-2">
                  <Video className="w-4 h-4 text-emerald-400" />
                  <span>Google Meet／Zoom 高清會議室連動</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  也可先開好 Google Meet 或 Zoom，再點左側「選取 Meet／Zoom 高清畫面」，直接把清晰視訊轉進本點餐式面板！
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href="https://meet.google.com/new"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>開新 Google Meet</span>
                  </a>
                  <a
                    href="https://zoom.us/start/videomeeting"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>開新 Zoom</span>
                  </a>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">
                    本次 Meet / Zoom 會議網址
                  </label>
                  <input
                    type="url"
                    value={externalMeetUrl}
                    onChange={(e) => onChangeExternalMeetUrl(e.target.value)}
                    placeholder="貼上 https://meet.google.com/xxx-xxxx-xxx"
                    className="w-full h-11 px-3 rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-400 focus:outline-none text-xs font-mono text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {safeMeetUrl ? (
                    <a
                      href={safeMeetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold inline-flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span className="truncate">{externalMeetLabel || '進入會議'}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleStartPrimaryMeetZoom()}
                      className="min-h-[42px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Monitor className="w-4 h-4" />
                      <span>擷取視訊畫面</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopyLineInvite()}
                    className="min-h-[42px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedLineInvite ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>{copiedLineInvite ? '已複製邀請' : '複製 LINE 邀請'}</span>
                  </button>
                </div>

                {safeMeetUrl && (
                  <button
                    type="button"
                    onClick={() => void handleCopyMeetUrl()}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedMeetUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMeetUrl ? '已複製會議網址' : '複製純會議網址'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* RIGHT TAB 3: QUICK ADD NEW EXECUTIVE SEAT */}
          {rightTab === 'add' && (
            <form onSubmit={handleAddSeatSubmit} className="flex-1 flex flex-col gap-3 text-xs">
              <div className="text-sm font-extrabold text-slate-100">
                新增加入會議的高管席次卡片
              </div>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">高管姓名 *</span>
                <input
                  type="text"
                  required
                  value={newSeatName}
                  onChange={(e) => setNewSeatName(e.target.value)}
                  placeholder="例：黃協理"
                  className="w-full h-11 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-slate-100"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-bold text-slate-300">職稱</span>
                  <input
                    type="text"
                    value={newSeatTitle}
                    onChange={(e) => setNewSeatTitle(e.target.value)}
                    placeholder="營運協理"
                    className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-slate-300">部門</span>
                  <input
                    type="text"
                    value={newSeatDept}
                    onChange={(e) => setNewSeatDept(e.target.value)}
                    placeholder="營運管理部"
                    className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100"
                  />
                </label>
              </div>

              <label className="space-y-1">
                <span className="font-bold text-slate-300">今日簡報／議程重點</span>
                <input
                  type="text"
                  value={newSeatAgenda}
                  onChange={(e) => setNewSeatAgenda(e.target.value)}
                  placeholder="例：門市拓點與成本檢討"
                  className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100"
                />
              </label>

              <label className="space-y-1">
                <span className="font-bold text-slate-300">高管大頭照（選填）</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadSeatPhoto(e, setNewSeatPhoto)}
                  className="w-full text-xs text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-100 file:font-bold cursor-pointer"
                />
              </label>

              <label className="space-y-1">
                <span className="font-bold text-emerald-300">專屬直播／影片網址（選填）</span>
                <input
                  type="url"
                  value={newSeatVideoUrl}
                  onChange={(e) => setNewSeatVideoUrl(e.target.value)}
                  placeholder="YouTube Live 或 .mp4 網址"
                  className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100"
                />
              </label>

              <button
                type="submit"
                className="mt-auto w-full min-h-[48px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <UserPlus className="w-4 h-4" />
                <span>加入高管席次卡片</span>
              </button>
            </form>
          )}
        </aside>
      </div>

      {/* EXECUTIVE QUICK ACTION POPUP (Mirrors Breakfast POS Dish Modifier Popup!) */}
      {activeSeatModal && (
        <div
          className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveSeatModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-base font-extrabold text-slate-100 truncate">
                  {activeSeatModal.seatNo} · {activeSeatModal.name}（{activeSeatModal.title}）
                </div>
                <div className="text-xs text-slate-400 truncate mt-0.5">
                  {activeSeatModal.department} · {activeSeatModal.agendaTopic}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSeatModal(null)}
                className="w-9 h-9 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Quick HD Video Switch directly inside Popup */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void startDedicatedSeatCapture(activeSeatModal.id, 'screen');
                      setActiveSeatModal(null);
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow"
                  >
                    <Monitor className="w-4 h-4" />
                    <span>轉入 Meet／Zoom 畫面</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void startDedicatedSeatCapture(activeSeatModal.id, 'camera');
                      setActiveSeatModal(null);
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-amber-400" />
                    <span>切換現場鏡頭</span>
                  </button>
                </div>
                <button
                  type="button"
                  disabled={connectingBuiltIn}
                  onClick={() => {
                    setActiveSeatModal(null);
                    if (activeBuiltInRoomId) {
                      onOpenQrInvite();
                    } else {
                      onStartBuiltInRoom();
                    }
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow"
                >
                  <Radio className="w-4 h-4 text-emerald-300" />
                  <span>
                    {activeBuiltInRoomId
                      ? `獨立高管直播中（${activeBuiltInRoomId}）· 顯示掃碼 QR`
                      : '啟動「獨立企業高管 AI 會議室直播系統」'}
                  </span>
                </button>
              </div>

              {/* Log Statement */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-300">
                  記錄 {activeSeatModal.name} 的重點發言／決議
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={quickNoteDraft}
                    onChange={(e) => setQuickNoteDraft(e.target.value)}
                    placeholder="輸入發言重點..."
                    className="flex-1 h-11 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={!quickNoteDraft.trim()}
                    onClick={() => {
                      appendNote(activeSeatModal, quickNoteDraft);
                      setQuickNoteDraft('');
                      setPanelFeedback({
                        ok: true,
                        text: `已記錄 ${activeSeatModal.name} 的發言至右側 AI 紀要面板。`,
                      });
                    }}
                    className="h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold cursor-pointer shrink-0"
                  >
                    記發言
                  </button>
                </div>
              </div>

              {/* Quick Dispatch ERP Action Item */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="text-xs font-extrabold text-emerald-300">
                  指派 ERP 行動代辦（負責人：{activeSeatModal.name}）
                </div>
                <input
                  type="text"
                  value={quickTodoTitle}
                  onChange={(e) => setQuickTodoTitle(e.target.value)}
                  placeholder="輸入具體交辦事項（例如：週五前提交 Q4 採購報價）"
                  className="w-full h-11 px-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 focus:outline-none text-sm text-slate-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={quickTodoPriority}
                    onChange={(e) => setQuickTodoPriority(e.target.value as '高' | '中' | '低')}
                    className="h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-slate-100"
                  >
                    <option value="高">優先度：高</option>
                    <option value="中">優先度：中</option>
                    <option value="低">優先度：低</option>
                  </select>
                  <input
                    type="date"
                    value={quickTodoDue}
                    onChange={(e) => setQuickTodoDue(e.target.value)}
                    className="h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100"
                  />
                </div>
                <button
                  type="button"
                  disabled={!quickTodoTitle.trim()}
                  onClick={() => {
                    appendManualTodo(
                      activeSeatModal,
                      quickTodoTitle,
                      quickTodoPriority,
                      quickTodoDue
                    );
                    setQuickTodoTitle('');
                    setRightTab('notes');
                    setActiveSeatModal(null);
                    setPanelFeedback({
                      ok: true,
                      text: `已將「${activeSeatModal.name}」的派工加入右側待寫入 ERP 清單！`,
                    });
                  }}
                  className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>加入右側 ERP 派工清單</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6-INCH HD LIVE THEATER ZOOM MODAL (Phone Green Bezel + Inner Hairline + Full-Bleed Video + Frameless Reversed-White Bottom Text) */}
      {theaterSeat && (
        <div
          className="fixed inset-0 z-[85] bg-black/90 flex items-center justify-center p-2.5 sm:p-4"
          onClick={() => setTheaterSeat(null)}
        >
          {/* Phone Green Outer Bezel */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[min(385px,95vw)] h-[min(88dvh,710px)] rounded-[28px] border-2 border-emerald-400/90 p-[3px] bg-black shadow-[0_20px_60px_rgba(0,0,0,0.9)]"
          >
            {/* Inner Hairline Frame */}
            <div className="relative w-full h-full rounded-[23px] border border-emerald-300/35 ring-1 ring-inset ring-white/20 overflow-hidden bg-black">
              {/* Floating minimal top-right controls (no header box/border) */}
              <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => primaryCapture.setAudioMuted((v) => !v)}
                  aria-label="切換聲音"
                  className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white flex items-center justify-center cursor-pointer"
                >
                  {primaryCapture.audioMuted ? (
                    <VolumeX className="w-4 h-4 text-white/90" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-white" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setTheaterSeat(null)}
                  aria-label="關閉全滿畫面"
                  className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Full-Bleed Live Video (absolute inset-0 guarantees 100% fill on iOS/Android mobile) */}
              <div className="absolute inset-0 w-full h-full bg-black overflow-hidden">
                <LiveStreamVideoBox
                  stream={theaterSeat.stream}
                  videoUrl={theaterSeat.videoUrl}
                  muted={primaryCapture.audioMuted}
                  objectFit="cover"
                  className="absolute inset-0 w-full h-full"
                  title="高管高清直播畫面"
                />
              </div>

              {/* Frameless Pure Reversed-White Bottom Overlay Text (Zero Box / Zero Border) */}
              <div className="absolute inset-x-0 bottom-0 z-20 px-4 pt-9 pb-4 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-end justify-between gap-3">
                <div className="min-w-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                  <div className="text-base sm:text-lg font-extrabold text-white truncate">
                    {theaterSeat.seat
                      ? `${theaterSeat.seat.seatNo} · ${theaterSeat.seat.name}（${theaterSeat.seat.title}）`
                      : '高清直播主畫面'}
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-white/95 truncate mt-0.5">
                    {theaterSeat.seat
                      ? `${theaterSeat.seat.department} · ${theaterSeat.seat.agendaTopic}`
                      : primaryCapture.sourceLabel || '高清直播同步中'}
                  </div>
                </div>
                {theaterSeat.seat && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = theaterSeat.seat!;
                      setTheaterSeat(null);
                      setActiveSeatModal(target);
                    }}
                    className="shrink-0 text-xs sm:text-sm font-extrabold text-white underline underline-offset-4 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    <span>記發言／派工</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT EXECUTIVE SEAT MODAL (CRUD Mode) */}
      {editingSeat && (
        <div
          className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingSeat(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              setSeats((prev) =>
                prev.map((s) => (s.id === editingSeat.id ? editingSeat : s))
              );
              setEditingSeat(null);
            }}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-100">編輯高管席次卡片</h3>
              <button
                type="button"
                onClick={() => setEditingSeat(null)}
                className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-bold text-slate-300">姓名</span>
                <input
                  type="text"
                  required
                  value={editingSeat.name}
                  onChange={(e) => setEditingSeat({ ...editingSeat, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">職稱</span>
                <input
                  type="text"
                  value={editingSeat.title}
                  onChange={(e) => setEditingSeat({ ...editingSeat, title: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-bold text-slate-300">部門</span>
                <input
                  type="text"
                  value={editingSeat.department}
                  onChange={(e) => setEditingSeat({ ...editingSeat, department: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-300">席次編號</span>
                <input
                  type="text"
                  value={editingSeat.seatNo}
                  onChange={(e) => setEditingSeat({ ...editingSeat, seatNo: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-bold text-slate-300">今日簡報主題</span>
              <input
                type="text"
                value={editingSeat.agendaTopic}
                onChange={(e) => setEditingSeat({ ...editingSeat, agendaTopic: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-bold text-slate-300">更換高管照片</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  handleUploadSeatPhoto(e, (url) => setEditingSeat({ ...editingSeat, photoUrl: url }))
                }
                className="w-full text-xs text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-100 file:font-bold cursor-pointer"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-bold text-emerald-300">專屬直播／影片網址（選填）</span>
              <input
                type="url"
                value={editingSeat.liveVideoUrl || ''}
                onChange={(e) =>
                  setEditingSeat({ ...editingSeat, liveVideoUrl: e.target.value })
                }
                placeholder="YouTube Live 或 .mp4 網址"
                className="w-full h-10 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100"
              />
            </label>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSeat(null)}
                className="min-h-[44px] rounded-xl bg-slate-950 border border-slate-700 text-slate-200 font-bold cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer"
              >
                儲存修改
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
