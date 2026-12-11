/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Hand,
  Maximize2,
  MessageSquareText,
  Mic,
  MicOff,
  Monitor,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  User,
  Users,
  VideoOff,
  VolumeX,
  X,
} from 'lucide-react';

export interface CatalogExecutiveParticipant {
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

export interface CatalogBreakoutRoom {
  id: string;
  name: string;
  topic: string;
}

export interface CatalogTranscriptEntry {
  id: string;
  speakerPeerId: string;
  speakerName: string;
  speakerTitle: string;
  roomId: string | null;
  roomName: string;
  text: string;
  createdAt: string;
}

export interface DirectTaskPayload {
  title: string;
  priority: '高' | '中' | '低';
  dueDate: string;
  detail: string;
}

export interface DirectTaskReceipt {
  id: string;
  targetPeerId: string;
  ownerName: string;
  department: string;
  title: string;
  priority: '高' | '中' | '低';
  dueDate: string;
  syncedToErp: boolean;
  createdAt: string;
}

export interface DirectDispatchResult {
  ok: boolean;
  syncedToErp: boolean;
  message: string;
  receipt?: DirectTaskReceipt;
}

interface ExecutiveCatalogGridViewProps {
  participants: CatalogExecutiveParticipant[];
  allParticipants: CatalogExecutiveParticipant[];
  myPeerId: string;
  isHost: boolean;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  transcript: CatalogTranscriptEntry[];
  breakoutActive: boolean;
  breakoutRooms: CatalogBreakoutRoom[];
  pinnedPeerId: string | null;
  spotlightPeerId: string | null;
  canDispatchErpTodo: boolean;
  directTaskReceipts: DirectTaskReceipt[];
  onPinToStage: (peerId: string | null, switchToStage?: boolean) => void;
  onSpotlightPeer: (peerId: string | null) => void;
  onUpdateTopic: (targetPeerId: string, agendaTopic: string) => void;
  onMutePeer: (targetPeerId: string) => void;
  onLowerHandPeer: (targetPeerId: string) => void;
  onAssignBreakout: (targetPeerId: string, breakoutRoomId: string | null) => void;
  onDirectDispatchTodo: (
    participant: CatalogExecutiveParticipant,
    payload: DirectTaskPayload
  ) => Promise<DirectDispatchResult>;
}

type StatusFilter = 'all' | 'presenting' | 'hand_raised' | 'unmuted';
type SortMode = 'priority' | 'hand_order' | 'speech_desc' | 'department';

function defaultDueDate(): string {
  return new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
}

function getRoleLabel(role: CatalogExecutiveParticipant['role']): string {
  if (role === 'host') return '會議主席';
  if (role === 'cohost') return '協作主持';
  return '與會高管';
}

function getInitials(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return '高';
  return cleaned.slice(0, 2);
}

/**
 * Clean video surface for both cards and focus drawer.
 */
const CatalogVideoSurface: React.FC<{
  stream: MediaStream | null;
  muted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  displayName: string;
  title: string;
  isLocal: boolean;
  large?: boolean;
}> = ({ stream, muted, camOff, screenSharing, displayName, title, isLocal, large }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasLiveVideo, setHasLiveVideo] = useState<boolean>(() =>
    Boolean(stream && stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled))
  );

  useEffect(() => {
    const checkTracks = () => {
      if (!stream) {
        setHasLiveVideo(false);
        return;
      }
      const tracks = stream.getVideoTracks();
      const live = tracks.some((t) => t.readyState === 'live' && (t.enabled || screenSharing));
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
    el.muted = muted;

    if (!stream) {
      el.srcObject = null;
      return;
    }

    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }

    const tryPlay = () => {
      if (cancelled) return;
      el.muted = muted;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (cancelled) return;
          // Autoplay fallback: if unmuted remote autoplay was blocked on remount, mute & resume so video stays visible
          if (!el.muted) {
            el.muted = true;
            el.play().catch(() => {});
          }
        });
      }
    };

    const onReady = () => {
      if (el.videoWidth > 0) {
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
  }, [stream, muted, camOff, screenSharing]);

  const showPlaceholder = (camOff && !screenSharing) || !hasLiveVideo;

  return (
    <div className="relative w-full aspect-video bg-slate-950 overflow-hidden select-none">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className={`w-full h-full ${screenSharing ? 'object-contain bg-black' : 'object-cover'} ${
          isLocal && !screenSharing ? '-scale-x-100' : ''
        } ${showPlaceholder ? 'opacity-0' : 'opacity-100'}`}
      />
      {showPlaceholder && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0C1220] px-4 text-center">
          <div
            className={`${
              large ? 'w-16 h-16 text-xl' : 'w-12 h-12 text-base'
            } rounded-xl bg-slate-800/90 border border-slate-700 text-slate-200 font-semibold flex items-center justify-center`}
          >
            {getInitials(displayName)}
          </div>
          <div className="mt-2 text-xs font-medium text-slate-300 truncate max-w-full">
            {displayName}
          </div>
          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
            <VideoOff className="w-3 h-3" />
            <span>{camOff ? '已關閉鏡頭' : title || '等待視訊畫面'}</span>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Keeps audio playing for remote peers who are currently hidden by catalog search/department filters.
 */
const HiddenRemoteAudioBridge: React.FC<{
  stream: MediaStream;
}> = ({ stream }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.play().catch(() => {});
    return () => {
      try {
        el.pause();
      } catch {
        // ignore
      }
      el.srcObject = null;
    };
  }, [stream]);
  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
};

export const ExecutiveCatalogGridView: React.FC<ExecutiveCatalogGridViewProps> = ({
  participants,
  allParticipants,
  myPeerId,
  isHost,
  localStream,
  remoteStreams,
  transcript,
  breakoutActive,
  breakoutRooms,
  pinnedPeerId,
  spotlightPeerId,
  canDispatchErpTodo,
  directTaskReceipts,
  onPinToStage,
  onSpotlightPeer,
  onUpdateTopic,
  onMutePeer,
  onLowerHandPeer,
  onAssignBreakout,
  onDirectDispatchTodo,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [scopeAllRooms, setScopeAllRooms] = useState<boolean>(false);
  const [sortMode, setSortMode] = useState<SortMode>('priority');
  const [focusedPeerId, setFocusedPeerId] = useState<string | null>(null);

  // Drawer inline topic editor
  const [editingTopic, setEditingTopic] = useState(false);
  const [topicDraft, setTopicDraft] = useState('');

  // Drawer direct ERP task dispatch form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'高' | '中' | '低'>('高');
  const [taskDueDate, setTaskDueDate] = useState<string>(defaultDueDate);
  const [taskDetail, setTaskDetail] = useState('');
  const [dispatchingTask, setDispatchingTask] = useState(false);
  const [taskFeedback, setTaskFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const sourceList = useMemo(() => {
    if (breakoutActive && scopeAllRooms) return allParticipants;
    return participants;
  }, [breakoutActive, scopeAllRooms, allParticipants, participants]);

  // Precompute per-executive speech count from live transcript
  const speechCountByPeer = useMemo(() => {
    const map: Record<string, number> = {};
    for (const entry of transcript) {
      map[entry.speakerPeerId] = (map[entry.speakerPeerId] || 0) + 1;
    }
    return map;
  }, [transcript]);

  // Precompute per-executive local receipt count (max with server assignedTaskCount)
  const receiptCountByPeer = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of directTaskReceipts) {
      map[r.targetPeerId] = (map[r.targetPeerId] || 0) + 1;
    }
    return map;
  }, [directTaskReceipts]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    sourceList.forEach((p) => {
      if (p.department?.trim()) set.add(p.department.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-Hant'));
  }, [sourceList]);

  // Reset department filter if that department leaves the room
  useEffect(() => {
    if (deptFilter !== 'ALL' && !departments.includes(deptFilter)) {
      setDeptFilter('ALL');
    }
  }, [deptFilter, departments]);

  const statusCounts = useMemo(() => {
    let presenting = 0;
    let handRaised = 0;
    let unmuted = 0;
    for (const p of sourceList) {
      if (p.screenSharing) presenting += 1;
      if (p.handRaised) handRaised += 1;
      if (!p.micMuted) unmuted += 1;
    }
    return {
      all: sourceList.length,
      presenting,
      hand_raised: handRaised,
      unmuted,
    };
  }, [sourceList]);

  const filteredExecutives = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = sourceList.filter((p) => {
      if (deptFilter !== 'ALL' && p.department.trim() !== deptFilter) return false;
      if (statusFilter === 'presenting' && !p.screenSharing) return false;
      if (statusFilter === 'hand_raised' && !p.handRaised) return false;
      if (statusFilter === 'unmuted' && p.micMuted) return false;
      if (q) {
        const haystack = `${p.displayName} ${p.title} ${p.department} ${p.agendaTopic || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const getPriorityScore = (p: CatalogExecutiveParticipant): number => {
      let score = 0;
      if (p.screenSharing) score += 1000;
      if (p.peerId === spotlightPeerId) score += 600;
      if (p.peerId === pinnedPeerId) score += 450;
      if (p.handRaised) score += 300;
      if (p.role === 'host') score += 150;
      if (!p.micMuted) score += 40;
      return score;
    };

    return [...list].sort((a, b) => {
      if (sortMode === 'hand_order') {
        if (a.handRaised && !b.handRaised) return -1;
        if (!a.handRaised && b.handRaised) return 1;
        if (a.handRaised && b.handRaised) {
          return (a.handRaisedAt || '').localeCompare(b.handRaisedAt || '');
        }
        return getPriorityScore(b) - getPriorityScore(a);
      }
      if (sortMode === 'speech_desc') {
        const diff = (speechCountByPeer[b.peerId] || 0) - (speechCountByPeer[a.peerId] || 0);
        if (diff !== 0) return diff;
        return a.displayName.localeCompare(b.displayName, 'zh-Hant');
      }
      if (sortMode === 'department') {
        const d = a.department.localeCompare(b.department, 'zh-Hant');
        if (d !== 0) return d;
        return a.displayName.localeCompare(b.displayName, 'zh-Hant');
      }
      const diff = getPriorityScore(b) - getPriorityScore(a);
      if (diff !== 0) return diff;
      return a.joinedAt.localeCompare(b.joinedAt);
    });
  }, [
    sourceList,
    deptFilter,
    statusFilter,
    searchQuery,
    sortMode,
    spotlightPeerId,
    pinnedPeerId,
    speechCountByPeer,
  ]);

  // Remote peers visible in current room (audio scope) that are filtered out of grid cards
  const filteredOutAudioStreams = useMemo(() => {
    const shownIds = new Set(filteredExecutives.map((p) => p.peerId));
    const hidden: Array<{ peerId: string; stream: MediaStream }> = [];
    for (const p of participants) {
      if (p.peerId === myPeerId) continue;
      if (shownIds.has(p.peerId)) continue;
      const stream = remoteStreams[p.peerId];
      if (stream) hidden.push({ peerId: p.peerId, stream });
    }
    return hidden;
  }, [filteredExecutives, participants, myPeerId, remoteStreams]);

  const focusedParticipant = useMemo(
    () => allParticipants.find((p) => p.peerId === focusedPeerId) || null,
    [allParticipants, focusedPeerId]
  );

  // Sync drawer drafts when switching focused executive
  useEffect(() => {
    if (!focusedParticipant) {
      setEditingTopic(false);
      setTaskFeedback(null);
      return;
    }
    setTopicDraft(focusedParticipant.agendaTopic || '');
    setEditingTopic(false);
    setTaskTitle('');
    setTaskDetail('');
    setTaskPriority('高');
    setTaskDueDate(defaultDueDate());
    setTaskFeedback(null);
  }, [focusedParticipant?.peerId]);

  const focusedTranscript = useMemo(() => {
    if (!focusedParticipant) return [];
    return transcript
      .filter((entry) => entry.speakerPeerId === focusedParticipant.peerId)
      .slice()
      .reverse();
  }, [transcript, focusedParticipant]);

  const focusedReceipts = useMemo(() => {
    if (!focusedParticipant) return [];
    return directTaskReceipts.filter((r) => r.targetPeerId === focusedParticipant.peerId);
  }, [directTaskReceipts, focusedParticipant]);

  const getBreakoutName = (breakoutRoomId: string | null): string => {
    if (!breakoutRoomId) return '主會議室';
    return breakoutRooms.find((b) => b.id === breakoutRoomId)?.name || '分組討論室';
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'all' || deptFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setDeptFilter('ALL');
  };

  const handleSaveTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedParticipant) return;
    onUpdateTopic(focusedParticipant.peerId, topicDraft.trim());
    setEditingTopic(false);
  };

  const handleSubmitDirectTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedParticipant) return;
    const cleanedTitle = taskTitle.trim();
    if (!cleanedTitle) {
      setTaskFeedback({ ok: false, text: '請輸入要交辦的待辦事項標題' });
      return;
    }
    setDispatchingTask(true);
    setTaskFeedback(null);
    try {
      const result = await onDirectDispatchTodo(focusedParticipant, {
        title: cleanedTitle,
        priority: taskPriority,
        dueDate: taskDueDate || defaultDueDate(),
        detail: taskDetail.trim(),
      });
      setTaskFeedback({ ok: result.ok, text: result.message });
      if (result.ok) {
        setTaskTitle('');
        setTaskDetail('');
      }
    } finally {
      setDispatchingTask(false);
    }
  };

  const canEditFocusedTopic = Boolean(
    focusedParticipant && (focusedParticipant.peerId === myPeerId || isHost)
  );

  return (
    <div className="flex-1 w-full max-w-full min-w-0 overflow-x-clip flex flex-col gap-3 min-h-0">
      {/* Hidden audio elements so searching/filtering executive cards never mutes someone's voice */}
      {filteredOutAudioStreams.map(({ peerId, stream }) => (
        <HiddenRemoteAudioBridge key={peerId} stream={stream} />
      ))}

      {/* Catalog Filter & Search Toolbar */}
      <div className="rounded-xl border border-slate-800 bg-[#111520] p-3 space-y-2.5 w-full max-w-full overflow-x-clip">
        <div className="flex flex-col md:flex-row md:items-center gap-2.5 min-w-0">
          {/* Live Search */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋高管姓名、職稱、部門或今日簡報主題..."
              className="w-full h-9 pl-8 pr-8 rounded-lg bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:outline-none text-xs text-slate-100 placeholder:text-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="清除搜尋"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Segmented Status Filters */}
          <div className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs max-w-full overflow-x-auto overscroll-x-contain touch-pan-x shrink-0">
            {(
              [
                { id: 'all', label: '全部高管', count: statusCounts.all },
                { id: 'presenting', label: '簡報中', count: statusCounts.presenting },
                { id: 'hand_raised', label: '舉手中', count: statusCounts.hand_raised },
                { id: 'unmuted', label: '已開麥', count: statusCounts.unmuted },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`h-8 px-2.5 rounded-md font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'text-indigo-100' : 'text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sort Select */}
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            aria-label="排序高管列表"
            className="h-9 px-2.5 rounded-lg bg-slate-950 border border-slate-800 focus:border-indigo-500 focus:outline-none text-xs text-slate-200 shrink-0 cursor-pointer"
          >
            <option value="priority">排序：簡報／焦點優先</option>
            <option value="hand_order">排序：舉手排隊順序</option>
            <option value="speech_desc">排序：發言則數最多</option>
            <option value="department">排序：依部門分組</option>
          </select>
        </div>

        {/* Department Filter Strip + Breakout Scope */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] text-slate-500 mr-1">部門篩選：</span>
            <button
              type="button"
              onClick={() => setDeptFilter('ALL')}
              className={`h-7 px-2.5 rounded-md border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                deptFilter === 'ALL'
                  ? 'bg-slate-800 border-indigo-500/70 text-white font-medium'
                  : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              全部部門（<span className="tabular-nums">{sourceList.length}</span>）
            </button>
            {departments.map((dept) => {
              const count = sourceList.filter((p) => p.department.trim() === dept).length;
              const active = deptFilter === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setDeptFilter(active ? 'ALL' : dept)}
                  className={`h-7 px-2.5 rounded-md border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-800 border-indigo-500/70 text-white font-medium'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {dept}（<span className="tabular-nums">{count}</span>）
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            {breakoutActive && (
              <button
                type="button"
                onClick={() => setScopeAllRooms((v) => !v)}
                className={`h-7 px-2.5 rounded-md border text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  scopeAllRooms
                    ? 'bg-indigo-950/60 border-indigo-600/60 text-indigo-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {scopeAllRooms ? '檢視中：全會議室高管' : '檢視中：僅本分組高管'}
              </button>
            )}
            <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              顯示 {filteredExecutives.length} / {sourceList.length} 位高管
            </span>
          </div>
        </div>
      </div>

      {/* Executive Product-Style Live Card Grid */}
      {filteredExecutives.length === 0 ? (
        <div className="flex-1 rounded-xl border border-slate-800 bg-[#111520] p-10 flex flex-col items-center justify-center text-center">
          <Users className="w-8 h-8 text-slate-600 mb-3" />
          <div className="text-sm font-semibold text-slate-200">
            目前篩選條件下查無符合的高管席次
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-md">
            請調整搜尋關鍵字、狀態頁籤或部門篩選條件，即可重新檢視全體與會高管即時畫面。
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 h-9 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重設所有篩選</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bf-card-scroll-area bf-scroll-y grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 flex-1 content-start max-h-[calc(100dvh-14rem)] sm:max-h-none pb-4 pr-0.5">
          {filteredExecutives.map((p) => {
            const isLocal = p.peerId === myPeerId;
            const stream = isLocal ? localStream : remoteStreams[p.peerId] || null;
            const isPinned = pinnedPeerId === p.peerId;
            const isSpotlight = spotlightPeerId === p.peerId;
            const speechCount = speechCountByPeer[p.peerId] || 0;
            const taskCount = Math.max(p.assignedTaskCount || 0, receiptCountByPeer[p.peerId] || 0);
            const roomName = getBreakoutName(p.breakoutRoomId);
            const isCardFocused = focusedPeerId === p.peerId;

            return (
              <article
                key={p.peerId}
                className={`min-w-0 max-w-full rounded-xl border bg-[#111520] overflow-hidden flex flex-col transition-colors ${
                  p.screenSharing || isSpotlight
                    ? 'border-indigo-500/80'
                    : p.handRaised
                    ? 'border-amber-500/70'
                    : isCardFocused
                    ? 'border-sky-500/70'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Top 16:9 Live Video Preview (Clickable to open Focus Drawer) */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFocusedPeerId(p.peerId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setFocusedPeerId(p.peerId);
                    }
                  }}
                  className="relative cursor-pointer group"
                >
                  <CatalogVideoSurface
                    stream={stream}
                    muted={isLocal}
                    camOff={p.camOff}
                    screenSharing={p.screenSharing}
                    displayName={p.displayName}
                    title={p.title}
                    isLocal={isLocal}
                  />

                  {/* Top-Left Functional State Strip (Zero decorative pills) */}
                  <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1">
                    {p.screenSharing && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-600/95 text-[11px] font-medium text-white inline-flex items-center gap-1">
                        <Monitor className="w-3 h-3" />
                        <span>簡報中</span>
                      </span>
                    )}
                    {isSpotlight && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-600/95 text-[11px] font-medium text-white inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        <span>全員焦點</span>
                      </span>
                    )}
                    {isPinned && !isSpotlight && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-indigo-500/70 text-[11px] font-medium text-indigo-200 inline-flex items-center gap-1">
                        <Pin className="w-3 h-3" />
                        <span>已釘選</span>
                      </span>
                    )}
                    {p.handRaised && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500 text-[11px] font-semibold text-slate-950 inline-flex items-center gap-1">
                        <Hand className="w-3 h-3" />
                        <span>舉手發言</span>
                      </span>
                    )}
                  </div>

                  {/* Top-Right Mic Indicator */}
                  <div
                    className={`absolute top-2 right-2 w-7 h-7 rounded-md flex items-center justify-center border ${
                      p.micMuted
                        ? 'bg-rose-950/85 border-rose-700/70 text-rose-300'
                        : 'bg-slate-950/75 border-slate-700/80 text-emerald-300'
                    }`}
                    title={p.micMuted ? '麥克風已靜音' : '麥克風開啟中'}
                  >
                    {p.micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  </div>

                  {/* Subtle Hover Hint */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent px-3 pt-5 pb-2 flex items-center justify-between text-[11px] text-slate-300">
                    <span className="truncate">{roomName}</span>
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity text-indigo-300 font-medium shrink-0 ml-2">
                      點卡檢視詳情
                    </span>
                  </div>
                </div>

                {/* Product-Style Executive Metadata Body */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setFocusedPeerId(p.peerId)}
                          className="text-left text-[15px] font-semibold text-white hover:text-indigo-300 transition-colors truncate block max-w-full cursor-pointer"
                        >
                          {p.displayName}
                          {isLocal && (
                            <span className="ml-1.5 text-[11px] font-normal text-indigo-300">
                              （本人）
                            </span>
                          )}
                        </button>
                        <div className="text-xs text-slate-400 truncate mt-0.5">
                          {p.title} · {p.department}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${
                          p.role === 'host'
                            ? 'text-indigo-300'
                            : p.role === 'cohost'
                            ? 'text-sky-300'
                            : 'text-slate-500'
                        }`}
                      >
                        {getRoleLabel(p.role)}
                      </span>
                    </div>

                    {/* Today's Agenda / Report Topic (Scrollable inside each card) */}
                    <div className="pt-1">
                      <div className="text-[11px] text-slate-500">今日簡報主題</div>
                      <p className="bf-card-item-scroll max-h-16 text-xs text-slate-200 leading-relaxed mt-0.5 min-h-[2.25rem] break-words pr-0.5">
                        {p.agendaTopic?.trim() || '尚未設定今日簡報主題（點選詳情可即時補充）'}
                      </p>
                    </div>
                  </div>

                  {/* Live Activity Metrics + Actions */}
                  <div className="space-y-2.5 pt-2.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                      <div className="flex items-center gap-2">
                        <span>發言 {speechCount} 則</span>
                        <span className="text-slate-700">·</span>
                        <span className={taskCount > 0 ? 'text-emerald-300 font-medium' : ''}>
                          交辦 {taskCount} 項
                        </span>
                      </div>
                      <span className={p.micMuted ? 'text-slate-500' : 'text-emerald-400'}>
                        {p.micMuted ? '靜音中' : '收音中'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onPinToStage(isPinned ? null : p.peerId, true)}
                        className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          isPinned
                            ? 'bg-indigo-950/70 border-indigo-500/70 text-indigo-200 hover:bg-indigo-900/70'
                            : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        {isPinned ? (
                          <>
                            <PinOff className="w-3.5 h-3.5" />
                            <span>取消釘選</span>
                          </>
                        ) : (
                          <>
                            <Maximize2 className="w-3.5 h-3.5 text-indigo-400" />
                            <span>聚焦大舞台</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setFocusedPeerId(p.peerId)}
                        className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>詳情與派辦</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Executive Focus & Direct ERP Dispatch Slide-Over Drawer */}
      {focusedParticipant && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-[2px]"
          onClick={() => setFocusedPeerId(null)}
        >
          <div
            className="w-full max-w-xl h-full bg-[#0F1524] border-l border-slate-800 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 bg-[#111829]">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-white truncate">
                    {focusedParticipant.displayName}
                  </h3>
                  <span className="text-xs text-indigo-300 font-medium shrink-0">
                    {getRoleLabel(focusedParticipant.role)}
                  </span>
                </div>
                <div className="text-xs text-slate-400 truncate mt-0.5">
                  {focusedParticipant.title} · {focusedParticipant.department} ·{' '}
                  {getBreakoutName(focusedParticipant.breakoutRoomId)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFocusedPeerId(null)}
                aria-label="關閉高管詳情抽屜"
                className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Large Focused Video Preview (muted here because card/bridge already outputs audio) */}
              <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                <CatalogVideoSurface
                  stream={
                    focusedParticipant.peerId === myPeerId
                      ? localStream
                      : remoteStreams[focusedParticipant.peerId] || null
                  }
                  muted={true}
                  camOff={focusedParticipant.camOff}
                  screenSharing={focusedParticipant.screenSharing}
                  displayName={focusedParticipant.displayName}
                  title={focusedParticipant.title}
                  isLocal={focusedParticipant.peerId === myPeerId}
                  large
                />
                <div className="px-3.5 py-2.5 bg-[#111520] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      {focusedParticipant.micMuted ? (
                        <MicOff className="w-3.5 h-3.5 text-rose-400" />
                      ) : (
                        <Mic className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      <span>{focusedParticipant.micMuted ? '靜音中' : '開麥收音中'}</span>
                    </span>
                    <span className="text-slate-700">·</span>
                    <span className="tabular-nums">
                      發言 {focusedTranscript.length} 則
                    </span>
                    <span className="text-slate-700">·</span>
                    <span className="tabular-nums text-emerald-300">
                      交辦{' '}
                      {Math.max(
                        focusedParticipant.assignedTaskCount || 0,
                        focusedReceipts.length
                      )}{' '}
                      項
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onPinToStage(
                          pinnedPeerId === focusedParticipant.peerId
                            ? null
                            : focusedParticipant.peerId,
                          true
                        );
                        setFocusedPeerId(null);
                      }}
                      className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-indigo-400" />
                      <span>
                        {pinnedPeerId === focusedParticipant.peerId ? '取消釘選' : '切至大舞台聚焦'}
                      </span>
                    </button>

                    {isHost && (
                      <button
                        type="button"
                        onClick={() =>
                          onSpotlightPeer(
                            spotlightPeerId === focusedParticipant.peerId
                              ? null
                              : focusedParticipant.peerId
                          )
                        }
                        className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          spotlightPeerId === focusedParticipant.peerId
                            ? 'bg-indigo-600 border-indigo-500 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {spotlightPeerId === focusedParticipant.peerId
                            ? '取消全員焦點'
                            : '設為全員焦點'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Host Moderation Controls (if Host viewing another peer or managing breakouts) */}
              {isHost && (
                <div className="rounded-xl border border-slate-800 bg-[#111520] p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-200">主席快速場控</div>
                  <div className="flex flex-wrap items-center gap-2">
                    {focusedParticipant.peerId !== myPeerId && (
                      <button
                        type="button"
                        disabled={focusedParticipant.micMuted}
                        onClick={() => onMutePeer(focusedParticipant.peerId)}
                        className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                        <span>{focusedParticipant.micMuted ? '已靜音' : '單獨靜音此高管'}</span>
                      </button>
                    )}

                    {focusedParticipant.handRaised && (
                      <button
                        type="button"
                        onClick={() => onLowerHandPeer(focusedParticipant.peerId)}
                        className="h-8 px-3 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 border border-amber-700/70 text-xs text-amber-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Hand className="w-3.5 h-3.5" />
                        <span>放下舉手</span>
                      </button>
                    )}

                    {breakoutRooms.length > 0 && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-slate-400">分組指派：</span>
                        <select
                          value={focusedParticipant.breakoutRoomId || ''}
                          onChange={(e) =>
                            onAssignBreakout(
                              focusedParticipant.peerId,
                              e.target.value ? e.target.value : null
                            )
                          }
                          className="h-8 px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
                        >
                          <option value="">主會議室</option>
                          {breakoutRooms.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Today's Agenda Topic (Editable by Self or Host) */}
              <div className="rounded-xl border border-slate-800 bg-[#111520] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-200">今日簡報主題</div>
                  {canEditFocusedTopic && !editingTopic && (
                    <button
                      type="button"
                      onClick={() => {
                        setTopicDraft(focusedParticipant.agendaTopic || '');
                        setEditingTopic(true);
                      }}
                      className="text-xs text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>編輯主題</span>
                    </button>
                  )}
                </div>

                {editingTopic ? (
                  <form onSubmit={handleSaveTopic} className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={60}
                      value={topicDraft}
                      onChange={(e) => setTopicDraft(e.target.value)}
                      placeholder="例：Q4 門市毛利率優化與供應鏈交期方案"
                      className="flex-1 h-9 px-3 rounded-lg bg-slate-950 border border-indigo-500/70 focus:outline-none text-xs text-white"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="h-9 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>儲存</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTopic(false)}
                      className="h-9 px-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      取消
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {focusedParticipant.agendaTopic?.trim() ||
                      '尚未填寫今日簡報主題，點擊「編輯主題」可即時同步給全體高管。'}
                  </p>
                )}
              </div>

              {/* Direct ERP Task Dispatch Form */}
              <div className="rounded-xl border border-slate-800 bg-[#111520] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-emerald-400" />
                      <span>直接交辦決議待辦給 {focusedParticipant.displayName}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {canDispatchErpTodo
                        ? '送出後立即寫入企業 ERP 代辦系統（TODO_T）並同步紀錄至會議逐字稿'
                        : '送出後將即時寫入本次會議決議紀錄（登入 ERP 企業帳號即可同步寫入 TODO_T）'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSubmitDirectTask} className="space-y-2.5 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">待辦事項標題</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder={`例：請 ${focusedParticipant.displayName} 於本週五前提出部門毛利改善表`}
                      className="w-full h-9 px-3 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none text-xs text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-slate-400 mb-1">優先等級</label>
                      <select
                        value={taskPriority}
                        onChange={(e) => setTaskPriority(e.target.value as '高' | '中' | '低')}
                        className="w-full h-9 px-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none text-xs text-slate-100"
                      >
                        <option value="高">高優先（立即追蹤）</option>
                        <option value="中">中優先（標準排程）</option>
                        <option value="低">低優先（一般事項）</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">預計截止日</label>
                      <input
                        type="date"
                        value={taskDueDate}
                        onChange={(e) => setTaskDueDate(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none text-xs text-slate-100 tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">交付標準與補充說明（選填）</label>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={taskDetail}
                      onChange={(e) => setTaskDetail(e.target.value)}
                      placeholder="補充預期 KPI、需跨部門協作對象或回報方式..."
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-indigo-500 focus:outline-none text-xs text-slate-100"
                    />
                  </div>

                  {taskFeedback && (
                    <div
                      className={`px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
                        taskFeedback.ok
                          ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200'
                          : 'bg-rose-950/40 border-rose-700/60 text-rose-200'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{taskFeedback.text}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={dispatchingTask || !taskTitle.trim()}
                    className="w-full h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {dispatchingTask
                        ? '正在派辦並同步紀錄...'
                        : canDispatchErpTodo
                        ? '立即寫入 ERP 代辦（TODO_T）'
                        : '立即交辦並紀錄至會議決議'}
                    </span>
                  </button>
                </form>

                {focusedReceipts.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-800 space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-400">
                      本次會議已交辦項目（<span className="tabular-nums">{focusedReceipts.length}</span>）
                    </div>
                    {focusedReceipts.map((r) => (
                      <div
                        key={r.id}
                        className="px-2.5 py-2 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-slate-100 truncate">{r.title}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            優先：{r.priority} · 截止：{r.dueDate}
                          </div>
                        </div>
                        <span
                          className={`text-[11px] shrink-0 font-medium ${
                            r.syncedToErp ? 'text-emerald-400' : 'text-indigo-300'
                          }`}
                        >
                          {r.syncedToErp ? '已入 ERP' : '已記決議'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Executive-Filtered Live Transcript */}
              <div className="rounded-xl border border-slate-800 bg-[#111520] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <MessageSquareText className="w-4 h-4 text-indigo-400" />
                    <span>此高管即時發言紀錄</span>
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    共 {focusedTranscript.length} 則
                  </span>
                </div>

                {focusedTranscript.length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
                    <User className="w-4 h-4 mx-auto mb-1.5 text-slate-600" />
                    <span>尚無 {focusedParticipant.displayName} 的即時逐字稿發言紀錄</span>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {focusedTranscript.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800/90 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                          <span>{entry.roomName}</span>
                          <span>
                            {new Date(entry.createdAt).toLocaleTimeString('zh-TW', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">{entry.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
