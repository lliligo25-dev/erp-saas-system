/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Film,
  Maximize2,
  Pencil,
  Play,
  Search,
  Sparkles,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  deleteSessionRecording,
  downloadSessionRecording,
  formatRecDateTime,
  formatRecDuration,
  formatRecSize,
  getSessionRecordingById,
  listSessionRecordings,
  subscribeSessionRecordings,
  updateSessionRecordingMeta,
  type SessionRecordingMeta,
  type SessionRecordingRecord,
  type SessionRecordingSourceType,
} from '../../services/sessionRecordingStore';

export type ReplayFilterKind = 'all' | SessionRecordingSourceType | 'favorite';

interface SessionReplayCenterProps {
  mode: 'embedded' | 'modal';
  open?: boolean;
  onClose?: () => void;
  defaultFilter?: ReplayFilterKind;
  initialPlayId?: string | null;
  largeText?: boolean;
}

const FILTER_OPTIONS: Array<{ id: ReplayFilterKind; label: string }> = [
  { id: 'all', label: '全部存檔' },
  { id: 'civic_live', label: '政務活動直播' },
  { id: 'shopping_live', label: '購物直播間' },
  { id: 'live_room', label: '即時直播間' },
  { id: 'boardroom', label: '視訊通話會議' },
  { id: 'senior_call', label: '親友視訊' },
  { id: 'favorite', label: '精選收藏' },
];

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export const SessionReplayCenter: React.FC<SessionReplayCenterProps> = ({
  mode,
  open = true,
  onClose,
  defaultFilter = 'all',
  initialPlayId = null,
  largeText = false,
}) => {
  const [records, setRecords] = useState<SessionRecordingMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ReplayFilterKind>(defaultFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [playingRecord, setPlayingRecord] = useState<SessionRecordingRecord | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [hdClarityBoost, setHdClarityBoost] = useState<boolean>(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSavedHint, setNotesSavedHint] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const loadList = useCallback(async () => {
    const rows = await listSessionRecordings();
    setRecords(rows);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (mode === 'modal' && !open) return;
    setLoading(true);
    void loadList();
    return subscribeSessionRecordings(() => {
      void loadList();
    });
  }, [mode, open, loadList]);

  useEffect(() => {
    if (mode === 'modal' && open) {
      setFilter(defaultFilter);
    }
  }, [mode, open, defaultFilter]);

  const handleOpenPlayer = useCallback(async (id: string) => {
    const full = await getSessionRecordingById(id);
    if (!full) {
      setActionNotice('找不到這筆錄影檔案，可能已被移除。');
      return;
    }
    setPlayingRecord(full);
    setNotesDraft(full.notes || '');
    setNotesSavedHint(false);
    setPlaybackRate(1);
  }, []);

  useEffect(() => {
    if (!initialPlayId) return;
    if (mode === 'modal' && !open) return;
    void handleOpenPlayer(initialPlayId);
  }, [initialPlayId, mode, open, handleOpenPlayer]);

  useEffect(() => {
    if (!playingRecord) {
      setPlayingUrl(null);
      return;
    }
    const url = URL.createObjectURL(playingRecord.blob);
    setPlayingUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [playingRecord]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, playingUrl]);

  useEffect(() => {
    if (!actionNotice) return;
    const t = window.setTimeout(() => setActionNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [actionNotice]);

  useEffect(() => {
    if (mode !== 'modal' || !open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (playingRecord) {
          setPlayingRecord(null);
        } else {
          onClose?.();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, open, playingRecord, onClose]);

  const summary = useMemo(() => {
    let totalSec = 0;
    let totalBytes = 0;
    for (const r of records) {
      totalSec += r.durationSec || 0;
      totalBytes += r.sizeBytes || 0;
    }
    return { count: records.length, totalSec, totalBytes };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (filter === 'favorite' && !r.favorite) return false;
      if (filter !== 'all' && filter !== 'favorite' && r.sourceType !== filter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.roomId.toLowerCase().includes(q) ||
        r.hostName.toLowerCase().includes(q) ||
        r.sourceLabel.toLowerCase().includes(q) ||
        (r.notes || '').toLowerCase().includes(q)
      );
    });
  }, [records, filter, searchQuery]);

  const handleDownload = async (id: string) => {
    const full =
      playingRecord && playingRecord.id === id ? playingRecord : await getSessionRecordingById(id);
    if (!full) return;
    downloadSessionRecording(full);
    setActionNotice(`已開始下載「${full.title}」影片檔`);
  };

  const handleToggleFavorite = async (item: SessionRecordingMeta) => {
    await updateSessionRecordingMeta(item.id, { favorite: !item.favorite });
    if (playingRecord && playingRecord.id === item.id) {
      setPlayingRecord((prev) => (prev ? { ...prev, favorite: !item.favorite } : prev));
    }
  };

  const handleSaveRename = async (id: string) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    await updateSessionRecordingMeta(id, { title: trimmed });
    if (playingRecord && playingRecord.id === id) {
      setPlayingRecord((prev) => (prev ? { ...prev, title: trimmed } : prev));
    }
    setEditingId(null);
    setActionNotice('已更新錄影標題');
  };

  const handleSaveNotes = async () => {
    if (!playingRecord) return;
    await updateSessionRecordingMeta(playingRecord.id, { notes: notesDraft.trim() });
    setPlayingRecord((prev) => (prev ? { ...prev, notes: notesDraft.trim() } : prev));
    setNotesSavedHint(true);
    window.setTimeout(() => setNotesSavedHint(false), 2000);
  };

  const handleConfirmDelete = async (id: string) => {
    await deleteSessionRecording(id);
    if (playingRecord?.id === id) {
      setPlayingRecord(null);
    }
    setConfirmDeleteId(null);
    setActionNotice('已刪除錄影存檔並釋放本機空間');
  };

  const handleEnterFullscreen = () => {
    const vid = videoRef.current as
      | (HTMLVideoElement & {
          webkitEnterFullscreen?: () => void;
          webkitRequestFullscreen?: () => void;
        })
      | null;
    if (!vid) return;
    if (typeof vid.requestFullscreen === 'function') {
      void vid.requestFullscreen().catch(() => {});
    } else if (typeof vid.webkitRequestFullscreen === 'function') {
      vid.webkitRequestFullscreen();
    } else if (typeof vid.webkitEnterFullscreen === 'function') {
      vid.webkitEnterFullscreen();
    }
  };

  if (mode === 'modal' && !open) return null;

  const content = (
    <div className="flex flex-col gap-5 text-slate-100">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="space-y-1 min-w-0">
          <h2
            className={`font-bold tracking-tight text-white ${
              largeText ? 'text-2xl' : 'text-xl sm:text-2xl'
            }`}
          >
            直播・視訊通話・購物直播間 錄影回放專區
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-400">
            <span className="font-mono tabular-nums">共 {summary.count} 部存檔</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              總時長 {formatRecDuration(summary.totalSec)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              本機佔用 {formatRecSize(summary.totalBytes)}
            </span>
            <span aria-hidden="true">·</span>
            <span>全裝置 1080p Full HD 高清錄製與回放（手機／平板／筆電／桌機）</span>
          </div>
        </div>

        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉錄影回放專區"
            className="h-10 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            <span>關閉</span>
          </button>
        )}
      </div>

      {/* Inline Feedback Notice */}
      {actionNotice && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-950/70 border border-emerald-500/50 text-sm text-emerald-200 flex items-center justify-between gap-3">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg overflow-x-auto">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === opt.id
                  ? 'bg-emerald-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜尋標題、房號或主持人..."
            className="w-full h-10 bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Inline Video Replay Theater when a recording is selected */}
      {playingRecord && playingUrl && (
        <section className="rounded-xl border border-slate-700 bg-slate-950 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-slate-900/70">
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-white truncate">
                {playingRecord.title}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
                <span>{playingRecord.sourceLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">房號 {playingRecord.roomId}</span>
                <span aria-hidden="true">·</span>
                <span>主持：{playingRecord.hostName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatRecDateTime(playingRecord.createdAt)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatRecDuration(playingRecord.durationSec)} / {formatRecSize(playingRecord.sizeBytes)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-emerald-300">
                  {playingRecord.width}×{playingRecord.height} {playingRecord.qualityLabel || 'HD 高清'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setHdClarityBoost((v) => !v)}
                className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  hdClarityBoost
                    ? 'bg-emerald-600/25 border-emerald-400/70 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{hdClarityBoost ? '高清增強：開' : '原片畫質'}</span>
              </button>

              <button
                type="button"
                onClick={handleEnterFullscreen}
                title="以全銀幕高清播放（支援手機／平板／筆電／桌機）"
                className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>全銀幕</span>
              </button>

              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                {PLAYBACK_SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPlaybackRate(spd)}
                    className={`px-2 py-1 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                      playbackRate === spd
                        ? 'bg-emerald-600 text-white font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleDownload(playingRecord.id)}
                className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>下載高清檔</span>
              </button>

              <button
                type="button"
                onClick={() => setPlayingRecord(null)}
                className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <X className="w-4 h-4" />
                <span>收合播放</span>
              </button>
            </div>
          </div>

          <div className="bg-black flex items-center justify-center">
            <video
              ref={videoRef}
              src={playingUrl}
              controls
              autoPlay
              playsInline
              preload="auto"
              style={
                hdClarityBoost
                  ? { filter: 'contrast(1.05) saturate(1.05) brightness(1.01)' }
                  : undefined
              }
              className="w-full max-h-[62dvh] sm:max-h-[68dvh] lg:max-h-[74vh] object-contain bg-black"
            />
          </div>

          <div className="p-4 border-t border-slate-800 bg-slate-900/40 flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1 space-y-1">
              <label
                htmlFor="replay-notes-input"
                className="block text-xs font-medium text-slate-400"
              >
                回放備註（會議重點、商品時間點或給家人的留言）
              </label>
              <input
                id="replay-notes-input"
                type="text"
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="例如：03:20 介紹主打商品、12:45 決議下週進貨數量..."
                className="w-full h-10 bg-slate-950 border border-slate-800 rounded-lg px-3 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleSaveNotes()}
              className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Check className="w-4 h-4 text-emerald-400" />
              <span>{notesSavedHint ? '已儲存備註' : '儲存備註'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Recording Archive List */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden animate-pulse"
            >
              <div className="aspect-video bg-slate-800/80" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-3/4 bg-slate-800 rounded" />
                <div className="h-3 w-1/2 bg-slate-800/70 rounded" />
                <div className="h-9 w-full bg-slate-800/70 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 px-6 py-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 mx-auto flex items-center justify-center text-slate-400">
            <Film className="w-6 h-6" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-100">
            {records.length === 0 ? '尚無會議或直播錄影存檔' : '找不到符合篩選條件的錄影檔'}
          </h3>
          <p className="text-sm text-slate-400 max-w-lg mx-auto leading-relaxed">
            {records.length === 0
              ? '進入任何「購物直播間」、「即時直播間」或「視訊通話會議室」後，點選「一鍵錄影」即可免費同時錄下畫面與聲音；按「停止存檔」後會自動整理至此清單，隨時重播或下載。'
              : '請嘗試清除搜尋關鍵字或切換上方分類檢視其他錄影存檔。'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRecords.map((item) => {
            const isEditing = editingId === item.id;
            const isConfirmingDelete = confirmDeleteId === item.id;
            const isCurrentlyPlaying = playingRecord?.id === item.id;

            return (
              <article
                key={item.id}
                className={`rounded-xl border bg-slate-900/80 overflow-hidden flex flex-col justify-between transition-colors ${
                  isCurrentlyPlaying
                    ? 'border-emerald-500'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div>
                  {/* 16:9 Poster Preview */}
                  <button
                    type="button"
                    onClick={() => void handleOpenPlayer(item.id)}
                    className="group relative w-full aspect-video bg-slate-950 overflow-hidden block text-left cursor-pointer"
                  >
                    {item.thumbnailDataUrl ? (
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500 bg-slate-950">
                        <Video className="w-8 h-8" />
                        <span className="text-xs">{item.sourceLabel}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute inset-0 flex items-center justify-center opacity-90 group-hover:opacity-100 transition-opacity">
                      <span className="w-12 h-12 rounded-full bg-black/70 group-hover:bg-emerald-600 border border-white/25 text-white flex items-center justify-center transition-colors">
                        <Play className="w-5 h-5 fill-white ml-0.5" />
                      </span>
                    </div>
                    <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-black/80 text-white font-mono tabular-nums text-xs font-semibold">
                      {formatRecDuration(item.durationSec)}
                    </div>
                  </button>

                  {/* Title & Clean Unboxed Metadata */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleSaveRename(item.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            className="flex-1 h-8 bg-slate-950 border border-emerald-500 rounded-md px-2 text-sm text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveRename(item.id)}
                            className="h-8 px-2.5 rounded-md bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            儲存
                          </button>
                        </div>
                      ) : (
                        <h3 className="text-sm sm:text-base font-bold text-slate-100 leading-snug line-clamp-2 flex-1">
                          {item.title}
                        </h3>
                      )}

                      {!isEditing && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleToggleFavorite(item)}
                            aria-label={item.favorite ? '取消收藏' : '加入收藏'}
                            title={item.favorite ? '取消收藏' : '加入收藏'}
                            className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer transition-colors ${
                              item.favorite
                                ? 'text-amber-400 hover:bg-slate-800'
                                : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            <Star
                              className={`w-4 h-4 ${item.favorite ? 'fill-amber-400' : ''}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditingTitle(item.title);
                            }}
                            aria-label="重新命名"
                            title="重新命名"
                            className="w-8 h-8 rounded-md text-slate-500 hover:text-slate-200 hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      <span>{item.sourceLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">房號 {item.roomId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatRecDateTime(item.createdAt)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span>主持：{item.hostName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.width}×{item.height} 高清
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatRecSize(item.sizeBytes)}</span>
                    </div>

                    {item.notes && (
                      <p className="text-xs text-slate-300 line-clamp-2 pt-1">{item.notes}</p>
                    )}
                  </div>
                </div>

                {/* Card Actions */}
                <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 flex items-center gap-2">
                  {isConfirmingDelete ? (
                    <>
                      <span className="text-xs text-rose-300 flex-1">確定刪除此錄影？</span>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleConfirmDelete(item.id)}
                        className="h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        確認刪除
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleOpenPlayer(item.id)}
                        className="flex-1 h-10 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <Play className="w-4 h-4 fill-white" />
                        <span>立即回放</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownload(item.id)}
                        title="下載影片檔至本機"
                        className="h-10 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <Download className="w-4 h-4" />
                        <span>下載</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="刪除錄影存檔"
                        title="刪除錄影存檔"
                        className="w-10 h-10 rounded-lg bg-slate-900 hover:bg-rose-950 border border-slate-800 hover:border-rose-700 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );

  if (mode === 'embedded') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {content}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="會議與直播錄影回放專區"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-6xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0B1220] p-4 sm:p-6 shadow-2xl">
        {content}
      </div>
    </div>
  );
};
