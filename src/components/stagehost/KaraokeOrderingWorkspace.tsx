/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowUp,
  Check,
  Copy,
  Delete,
  ExternalLink,
  ListMusic,
  Maximize2,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  extractYouTubeVideoId,
  KARAOKE_SONGBOOK,
  type KaraokeCategory,
  type KaraokeSongItem,
} from './stageHostData';
import { stageAudioEngine } from './stageAudioEngine';
import { OFFICIAL_SHARED_APP_URL } from '../../services/rolePortalUrlService';

export interface KtvQueuedSong {
  queueId: string;
  code: string;
  title: string;
  artist: string;
  category: string;
  orderedBy: string;
  durationSec: number;
  youtubeUrl?: string;
  lyrics: string[];
  addedAt: string;
}

interface KtvRoomServerState {
  roomId: string;
  nowPlaying: KtvQueuedSong | null;
  queue: KtvQueuedSong[];
  keyShift: number;
  guideVocal: boolean;
  playNonce: number;
  updatedAt: string;
}

const KTV_CATEGORIES: KaraokeCategory[] = [
  '全部',
  '台語經典',
  '國語金曲',
  '婚宴喜慶',
  '晚會合唱',
  '懷舊老歌',
  '日粵經典',
];

const CUSTOM_SONGS_KEY = 'ais_ktv_custom_songs_v1';

function generateKtvRoomId(): string {
  const saved = localStorage.getItem('ais_ktv_last_room_id');
  if (saved && /^KTV-[A-Z0-9]{4,8}$/.test(saved)) return saved;
  const fresh = `KTV-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  try {
    localStorage.setItem('ais_ktv_last_room_id', fresh);
  } catch {
    // ignore storage errors
  }
  return fresh;
}

function loadCustomSongs(): KaraokeSongItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SONGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as KaraokeSongItem[]) : [];
  } catch {
    return [];
  }
}

export interface KaraokeOrderingWorkspaceProps {
  initialRoomId?: string;
  isMobileRemote?: boolean;
  defaultSingerName?: string;
}

export const KaraokeOrderingWorkspace: React.FC<KaraokeOrderingWorkspaceProps> = ({
  initialRoomId,
  isMobileRemote = false,
  defaultSingerName = '',
}) => {
  const [roomId, setRoomId] = useState<string>(() =>
    initialRoomId && initialRoomId.trim()
      ? initialRoomId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
      : generateKtvRoomId()
  );
  const [singerName, setSingerName] = useState<string>(defaultSingerName || '現場貴賓');
  const [roomState, setRoomState] = useState<KtvRoomServerState>({
    roomId,
    nowPlaying: null,
    queue: [],
    keyShift: 0,
    guideVocal: true,
    playNonce: 1,
    updatedAt: new Date().toISOString(),
  });
  const [syncReady, setSyncReady] = useState(false);

  // Songbook & search state
  const [customSongs, setCustomSongs] = useState<KaraokeSongItem[]>(() => loadCustomSongs());
  const [category, setCategory] = useState<KaraokeCategory>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [numpadCode, setNumpadCode] = useState('');
  const [rightTab, setRightTab] = useState<'songbook' | 'numpad' | 'custom' | 'queue'>(
    isMobileRemote ? 'songbook' : 'songbook'
  );

  // Custom song / YouTube KTV add form
  const [customTitle, setCustomTitle] = useState('');
  const [customArtist, setCustomArtist] = useState('');
  const [customYtUrl, setCustomYtUrl] = useState('');
  const [stageYtInput, setStageYtInput] = useState('');

  // Playback simulation for lyrics prompter + fullscreen + mic echo
  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [fullscreenStage, setFullscreenStage] = useState(false);
  const [micEchoOn, setMicEchoOn] = useState(false);
  const [micEchoDepth, setMicEchoDepth] = useState(0.28);
  const [micError, setMicError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // QR Code modal for smartphone ordering
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedQrUrl, setCopiedQrUrl] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const allSongs = useMemo(() => [...customSongs, ...KARAOKE_SONGBOOK], [customSongs]);

  const fetchRoomState = useCallback(async () => {
    try {
      const resp = await fetch(`/api/ktv/rooms/${encodeURIComponent(roomId)}?t=${Date.now()}`, {
        cache: 'no-store',
      });
      const json = await resp.json();
      if (resp.ok && json.ok && json.room) {
        setRoomState(json.room as KtvRoomServerState);
        setSyncReady(true);
      }
    } catch {
      // keep local state if offline
    }
  }, [roomId]);

  useEffect(() => {
    void fetchRoomState();
    const id = window.setInterval(() => {
      void fetchRoomState();
    }, 2500);
    return () => window.clearInterval(id);
  }, [fetchRoomState]);

  useEffect(() => {
    return () => {
      stageAudioEngine.stopKtvMic();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Reset elapsed when song or playNonce changes
  const nowPlayingId = roomState.nowPlaying?.queueId || '';
  const playNonce = roomState.playNonce;
  useEffect(() => {
    setElapsedSec(0);
    setIsPlaying(true);
  }, [nowPlayingId, playNonce]);

  // Lyric progression timer when singing without YouTube iframe or while playing
  useEffect(() => {
    if (!isPlaying || !roomState.nowPlaying || isMobileRemote) return;
    const total = Math.max(60, roomState.nowPlaying.durationSec || 210);
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= total) {
          return total;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, roomState.nowPlaying, isMobileRemote]);

  const sendKtvAction = useCallback(
    async (action: string, payload: Record<string, unknown> = {}) => {
      try {
        const resp = await fetch(`/api/ktv/rooms/${encodeURIComponent(roomId)}/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, ...payload }),
        });
        const json = await resp.json();
        if (resp.ok && json.ok && json.room) {
          setRoomState(json.room as KtvRoomServerState);
          return true;
        }
      } catch {
        // ignore network errors
      }
      return false;
    },
    [roomId]
  );

  const handleOrderSong = async (song: KaraokeSongItem, cutIn = false) => {
    const ok = await sendKtvAction(cutIn ? 'cut_in' : 'enqueue', {
      song: {
        code: song.code,
        title: song.title,
        artist: song.artist,
        category: song.category,
        orderedBy: singerName.trim() || '現場貴賓',
        durationSec: song.durationSec,
        youtubeUrl: song.youtubeUrl || '',
        lyrics: song.lyrics,
      },
    });
    if (ok) {
      stageAudioEngine.playSfx('countdown_beep');
      showToast(cutIn ? `已優先插播：${song.title}` : `已加入點歌清單：${song.title}`);
    }
  };

  const handleAddCustomSong = async (e: React.FormEvent, cutIn = false) => {
    e.preventDefault();
    const title = customTitle.trim();
    if (!title) return;
    const nextCode = String(90001 + customSongs.length);
    const newSong: KaraokeSongItem = {
      code: nextCode,
      title,
      artist: customArtist.trim() || '現場自訂點唱',
      category: '國語金曲',
      durationSec: 240,
      youtubeUrl: customYtUrl.trim() || undefined,
      lyrics: [
        `正在歡唱：《${title}》`,
        `演唱貴賓：${singerName.trim() || '現場貴賓'}`,
        '請跟隨音樂節奏盡情高歌，全場掌聲加分！',
      ],
    };
    const updatedCustom = [newSong, ...customSongs];
    setCustomSongs(updatedCustom);
    try {
      localStorage.setItem(CUSTOM_SONGS_KEY, JSON.stringify(updatedCustom.slice(0, 60)));
    } catch {
      // ignore quota
    }
    setCustomTitle('');
    setCustomArtist('');
    setCustomYtUrl('');
    await handleOrderSong(newSong, cutIn);
  };

  const handleAttachStageYoutube = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomState.nowPlaying) return;
    const vid = extractYouTubeVideoId(stageYtInput);
    if (!vid) {
      showToast('請貼上有效的 YouTube 伴唱影片網址（例如 https://youtu.be/...）');
      return;
    }
    const ok = await sendKtvAction('set_custom_url', {
      youtubeUrl: `https://www.youtube.com/watch?v=${vid}`,
    });
    if (ok) {
      setStageYtInput('');
      showToast('已套用 YouTube KTV 伴唱影片到主舞台！');
    }
  };

  const handleToggleMic = async () => {
    setMicError(null);
    const res = await stageAudioEngine.toggleKtvMicEcho(!micEchoOn, micEchoDepth);
    if (!res.ok) {
      setMicError(res.error || '無法開啟現場麥克風');
      setMicEchoOn(false);
    } else {
      setMicEchoOn(res.active);
      showToast(res.active ? '已開啟現場麥克風 KTV 回音模式' : '已關閉現場麥克風收音');
    }
  };

  // Generate QR code URL for mobile ordering
  const remoteOrderingUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' &&
      !window.location.hostname.includes('ais-dev-')
        ? window.location.origin
        : OFFICIAL_SHARED_APP_URL;
    const u = new URL(origin);
    u.searchParams.set('portal', 'stage-host');
    u.searchParams.set('tab', 'karaoke');
    u.searchParams.set('ktv_room', roomId);
    u.searchParams.set('remote', '1');
    return u.toString();
  }, [roomId]);

  useEffect(() => {
    if (!qrOpen) return;
    QRCode.toDataURL(remoteOrderingUrl, { width: 280, margin: 2 })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [qrOpen, remoteOrderingUrl]);

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSongs.filter((s) => {
      if (category !== '全部' && s.category !== category) return false;
      if (!q) return true;
      return (
        s.code.includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [allSongs, category, searchQuery]);

  const numpadMatchedSong = useMemo(() => {
    if (!numpadCode) return null;
    return allSongs.find((s) => s.code === numpadCode) || null;
  }, [allSongs, numpadCode]);

  const currentSong = roomState.nowPlaying;
  const currentYtId = extractYouTubeVideoId(currentSong?.youtubeUrl);
  const currentLyrics = currentSong?.lyrics?.length
    ? currentSong.lyrics
    : ['請從右側曲庫或數字鍵盤點歌，立即開啟歡唱舞台！'];
  const activeLyricIdx = currentSong
    ? Math.min(
        currentLyrics.length - 1,
        Math.floor((elapsedSec / Math.max(20, currentSong.durationSec || 200)) * currentLyrics.length)
      )
    : 0;

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-4">
      {/* Top KTV Room Header Strip */}
      <div className="rounded-xl border border-slate-800 bg-[#111622] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="text-xs text-slate-400">
              {isMobileRemote ? '手機同步點歌遙控器' : '卡拉OK 雙銀幕歡唱點歌主機'} · 同步房號{' '}
              <span className="font-mono font-bold text-[#E5A93B]">{roomId}</span>
              {syncReady ? ' · 雲端同步連線中' : ''}
            </div>
            <div className="text-sm sm:text-base font-bold text-white mt-0.5">
              {currentSong
                ? `正在播放：${currentSong.title} — ${currentSong.artist}（點唱：${currentSong.orderedBy}）`
                : '尚無播放曲目 · 請點選右側歌曲或使用手機掃碼點歌'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-300">
            <span>點唱人</span>
            <input
              type="text"
              value={singerName}
              onChange={(e) => setSingerName(e.target.value)}
              placeholder="輸入姓名/桌號"
              className="w-28 sm:w-32 h-9 px-2.5 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
            />
          </label>
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="h-9 px-3.5 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <QrCode className="w-4 h-4" />
            <span>手機掃碼點歌 QR</span>
          </button>
          {!isMobileRemote && (
            <button
              type="button"
              onClick={() => setFullscreenStage(true)}
              className="h-9 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="w-4 h-4 text-[#E5A93B]" />
              <span>全銀幕 KTV</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Toast */}
      {toastMsg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/60 px-4 py-2.5 text-xs sm:text-sm font-bold text-emerald-200 flex items-center justify-between">
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Split: Left KTV Stage + Controls / Right Songbook + Numpad + Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 6 Cols: KTV Stage & Audio Controls (hidden only in compact mobile remote if queue empty, still shown cleanly) */}
        {!isMobileRemote && (
          <div className="lg:col-span-6 space-y-4">
            {/* Stage Screen */}
            <div className="rounded-2xl border border-slate-700 bg-gradient-to-br from-[#0F172A] via-[#0B1020] to-[#130D24] overflow-hidden shadow-xl">
              <div className="px-4 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span className="font-mono tabular-nums">
                  {currentSong ? `曲號 ${currentSong.code} · ${currentSong.category}` : 'KTV 歡唱舞台待命中'}
                </span>
                <span className="font-mono tabular-nums text-[#E5A93B] font-bold">
                  升降調：{roomState.keyShift === 0 ? '原調 (0)' : roomState.keyShift > 0 ? `+${roomState.keyShift} 升調` : `${roomState.keyShift} 降調`} ·{' '}
                  {roomState.guideVocal ? '原唱導唱' : '純伴唱音樂'}
                </span>
              </div>

              {currentYtId ? (
                <div className="aspect-video w-full bg-black">
                  <iframe
                    key={`${currentYtId}-${roomState.playNonce}`}
                    src={`https://www.youtube.com/embed/${currentYtId}?autoplay=1&rel=0`}
                    title={currentSong?.title || 'KTV 伴唱影片'}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="aspect-video w-full p-6 sm:p-8 flex flex-col justify-between">
                  {currentSong ? (
                    <>
                      <div className="text-center space-y-1">
                        <div className="text-xs text-slate-400">
                          點唱貴賓：{currentSong.orderedBy} · 待播尚有 {roomState.queue.length} 首
                        </div>
                        <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
                          {currentSong.title}
                        </h2>
                        <div className="text-sm sm:text-base text-[#E5A93B] font-bold">
                          {currentSong.artist}
                        </div>
                      </div>

                      {/* Large KTV Lyric Prompter */}
                      <div className="my-auto py-4 space-y-3 text-center">
                        <div className="text-xl sm:text-3xl font-extrabold text-[#FDE68A] leading-snug">
                          {currentLyrics[activeLyricIdx]}
                        </div>
                        {currentLyrics[activeLyricIdx + 1] && (
                          <div className="text-sm sm:text-lg text-slate-400 font-semibold">
                            下一句：{currentLyrics[activeLyricIdx + 1]}
                          </div>
                        )}
                      </div>

                      {/* Progress + Quick YouTube KTV Search */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                          <span>{formatMmSs(elapsedSec)}</span>
                          <span>{formatMmSs(currentSong.durationSec || 210)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-[#E5A93B] transition-all"
                            style={{
                              width: `${Math.min(
                                100,
                                (elapsedSec / Math.max(1, currentSong.durationSec || 210)) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="my-auto text-center space-y-3">
                      <Music className="w-12 h-12 text-[#E5A93B] mx-auto" />
                      <div className="text-xl font-extrabold text-white">歡迎光臨卡拉OK歡唱舞台</div>
                      <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                        請從右側經典歌本點歌、輸入 5 碼曲號、貼上 YouTube KTV 伴唱網址，或掃描「手機掃碼點歌 QR」讓全場貴賓一起點歌！
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Attach YouTube KTV Backing Track directly to current song */}
              {currentSong && (
                <form
                  onSubmit={handleAttachStageYoutube}
                  className="px-4 py-2.5 bg-[#0A0E17] border-t border-slate-800 flex flex-wrap items-center gap-2"
                >
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                      `${currentSong.title} ${currentSong.artist} KTV 伴唱`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-3 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>找此曲 YouTube 伴唱</span>
                  </a>
                  <input
                    type="text"
                    value={stageYtInput}
                    onChange={(e) => setStageYtInput(e.target.value)}
                    placeholder="貼上 YouTube 伴唱網址直接於舞台播放..."
                    className="flex-1 min-w-[160px] h-9 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    套用伴唱
                  </button>
                </form>
              )}
            </div>

            {/* Pro KTV Console Controls */}
            <div className="rounded-xl border border-slate-800 bg-[#111622] p-4 space-y-3.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((v) => !v)}
                  disabled={!currentSong}
                  className="h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B0C0E] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isPlaying ? '暫停' : '播放'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendKtvAction('next')}
                  disabled={!currentSong && roomState.queue.length === 0}
                  className="h-11 rounded-xl bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>切歌（下一首）</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendKtvAction('replay')}
                  disabled={!currentSong}
                  className="h-11 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>重唱此曲</span>
                </button>
                <button
                  type="button"
                  onClick={() => void sendKtvAction('set_guide_vocal', { guideVocal: !roomState.guideVocal })}
                  className={`h-11 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    roomState.guideVocal
                      ? 'bg-indigo-600 border-indigo-400 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{roomState.guideVocal ? '原唱導唱：開' : '純伴唱模式'}</span>
                </button>
              </div>

              {/* Key Shift + Live Mic KTV Echo + Audience SFX */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400 mr-1">升降調</span>
                  <button
                    type="button"
                    onClick={() => void sendKtvAction('set_key', { keyShift: Math.max(-6, roomState.keyShift - 1) })}
                    className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                  >
                    降調 -1
                  </button>
                  <button
                    type="button"
                    onClick={() => void sendKtvAction('set_key', { keyShift: 0 })}
                    className="h-9 px-3 rounded-lg bg-[#0A0E17] border border-slate-700 text-[#E5A93B] text-xs font-mono font-bold tabular-nums cursor-pointer"
                  >
                    {roomState.keyShift === 0 ? '原調' : roomState.keyShift > 0 ? `+${roomState.keyShift}` : roomState.keyShift}
                  </button>
                  <button
                    type="button"
                    onClick={() => void sendKtvAction('set_key', { keyShift: Math.min(6, roomState.keyShift + 1) })}
                    className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
                  >
                    升調 +1
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleToggleMic()}
                    className={`h-9 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      micEchoOn
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {micEchoOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                    <span>{micEchoOn ? '麥克風回音：開' : '開啟麥克風 KTV 回音'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stageAudioEngine.playSfx('applause')}
                    className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold cursor-pointer"
                  >
                    掌聲鼓勵
                  </button>
                  <button
                    type="button"
                    onClick={() => stageAudioEngine.playSfx('cheer')}
                    className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-300 text-xs font-bold cursor-pointer"
                  >
                    歡呼加分
                  </button>
                </div>
              </div>

              {micEchoOn && (
                <div className="flex items-center gap-3 text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-500/30 rounded-lg px-3 py-2">
                  <span>KTV 回音深度</span>
                  <input
                    type="range"
                    min={0}
                    max={0.42}
                    step={0.02}
                    value={micEchoDepth}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setMicEchoDepth(v);
                      stageAudioEngine.updateKtvMicEcho(v);
                    }}
                    className="flex-1 accent-emerald-400"
                  />
                  <span className="font-mono tabular-nums">{Math.round((micEchoDepth / 0.42) * 100)}%</span>
                </div>
              )}
              {micError && <div className="text-xs text-rose-300">{micError}</div>}
            </div>
          </div>
        )}

        {/* Right 6 Cols (or Full 12 Cols on Mobile Remote): Songbook, Numpad, Custom YouTube, Live Queue */}
        <div className={`${isMobileRemote ? 'lg:col-span-12' : 'lg:col-span-6'} rounded-xl border border-slate-800 bg-[#111622] p-4 space-y-4`}>
          {/* Tab Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0A0E17] border border-slate-800">
            {(
              [
                { id: 'songbook', label: '分類點歌本' },
                { id: 'numpad', label: '數字編號點歌' },
                { id: 'custom', label: '自訂／YouTube點歌' },
                { id: 'queue', label: `已點待播 (${roomState.queue.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRightTab(tab.id)}
                className={`flex-1 min-w-[96px] h-10 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  rightTab === tab.id
                    ? 'bg-[#E5A93B] text-[#0B0C0E]'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Songbook */}
          {rightTab === 'songbook' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜尋歌名、歌手、曲號（例如：愛拚才會贏、江蕙、20001）..."
                  className="w-full h-11 pl-9 pr-3 rounded-xl bg-white text-black border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#E5A93B]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {KTV_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      category === cat
                        ? 'bg-slate-200 text-slate-950'
                        : 'bg-[#0A0E17] border border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="max-h-[430px] overflow-y-auto divide-y divide-slate-800/80 border border-slate-800 rounded-xl bg-[#0C1018]">
                {filteredSongs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    找不到符合條件的歌曲，可切換至「自訂／YouTube點歌」立即加入任何想唱的歌！
                  </div>
                ) : (
                  filteredSongs.map((song) => (
                    <div
                      key={song.code}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-900/70"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{song.title}</div>
                        <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                          <span className="font-mono text-[#E5A93B] mr-1.5">{song.code}</span>
                          <span>{song.artist}</span> · <span>{song.category}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleOrderSong(song, false)}
                          className="h-9 px-3 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold cursor-pointer whitespace-nowrap"
                        >
                          點歌
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleOrderSong(song, true)}
                          className="h-9 px-2.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          插播
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Physical KTV Number Pad */}
          {rightTab === 'numpad' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#0A0E17] border border-slate-700 p-4 text-center space-y-1">
                <div className="text-xs text-slate-400">請輸入 5 碼 KTV 曲號（如 10001～50006）</div>
                <div className="font-mono text-4xl font-black text-[#E5A93B] tracking-widest min-h-[44px] tabular-nums">
                  {numpadCode || '-----'}
                </div>
                <div className="text-sm font-bold text-white min-h-[22px]">
                  {numpadMatchedSong
                    ? `${numpadMatchedSong.title} — ${numpadMatchedSong.artist}`
                    : numpadCode.length >= 5
                    ? '查無此編號，請重新輸入或使用搜尋點歌'
                    : '輸入曲號立即對應歌曲'}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 max-w-xs mx-auto">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '清除', '0', '倒退'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      if (key === '清除') setNumpadCode('');
                      else if (key === '倒退') setNumpadCode((prev) => prev.slice(0, -1));
                      else setNumpadCode((prev) => (prev.length < 6 ? prev + key : prev));
                    }}
                    className="h-14 rounded-xl bg-[#0D131F] hover:bg-slate-800 border border-slate-700 text-lg font-mono font-extrabold text-white inline-flex items-center justify-center cursor-pointer active:scale-95"
                  >
                    {key === '倒退' ? <Delete className="w-5 h-5" /> : key}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 max-w-xs mx-auto">
                <button
                  type="button"
                  disabled={!numpadMatchedSong}
                  onClick={() => {
                    if (numpadMatchedSong) {
                      void handleOrderSong(numpadMatchedSong, false);
                      setNumpadCode('');
                    }
                  }}
                  className="h-12 rounded-xl bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-sm font-extrabold cursor-pointer disabled:opacity-40"
                >
                  確定點歌
                </button>
                <button
                  type="button"
                  disabled={!numpadMatchedSong}
                  onClick={() => {
                    if (numpadMatchedSong) {
                      void handleOrderSong(numpadMatchedSong, true);
                      setNumpadCode('');
                    }
                  }}
                  className="h-12 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-extrabold cursor-pointer disabled:opacity-40"
                >
                  優先插播
                </button>
              </div>
            </div>
          )}

          {/* Tab 3: Custom Song / YouTube KTV */}
          {rightTab === 'custom' && (
            <form onSubmit={(e) => void handleAddCustomSong(e, false)} className="space-y-3.5">
              <div className="rounded-xl bg-[#0A0E17] border border-slate-800 p-3.5 text-xs text-slate-300 leading-relaxed">
                想唱最新流行歌、客語、原住民語或專屬婚宴歌曲？填寫歌名並貼上{' '}
                <strong className="text-[#E5A93B]">YouTube KTV 伴唱網址</strong>，系統將自動收錄並同步播放於大銀幕！
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">歌曲名稱（必填）</span>
                <input
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="例如：告白氣球、浪子回頭、孤勇者"
                  className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-bold"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">演唱歌手（選填）</span>
                <input
                  type="text"
                  value={customArtist}
                  onChange={(e) => setCustomArtist(e.target.value)}
                  placeholder="例如：周杰倫、茄子蛋"
                  className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-medium"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-300">
                  YouTube KTV 伴唱影片網址（選填，貼上即可直接內嵌播放）
                </span>
                <input
                  type="text"
                  value={customYtUrl}
                  onChange={(e) => setCustomYtUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full h-11 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-mono"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="submit"
                  className="h-11 rounded-xl bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>加入點歌清單</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => void handleAddCustomSong(e, true)}
                  className="h-11 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>立即插播此曲</span>
                </button>
              </div>
            </form>
          )}

          {/* Tab 4: Live Queue */}
          {rightTab === 'queue' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                  <ListMusic className="w-4 h-4 text-[#E5A93B]" />
                  <span>待播歌單（共 {roomState.queue.length} 首）</span>
                </span>
                {roomState.queue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void sendKtvAction('clear_queue')}
                    className="text-rose-300 hover:text-rose-200 font-semibold cursor-pointer"
                  >
                    清空待播清單
                  </button>
                )}
              </div>

              {roomState.queue.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#0C1018] p-8 text-center text-xs text-slate-400">
                  目前待播清單是空的，快從「分類點歌本」或「數字編號點歌」加入下一首金曲！
                </div>
              ) : (
                <div className="max-h-[430px] overflow-y-auto divide-y divide-slate-800/80 border border-slate-800 rounded-xl bg-[#0C1018]">
                  {roomState.queue.map((item, idx) => (
                    <div
                      key={item.queueId}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          <span className="font-mono text-[#E5A93B] mr-2">#{idx + 1}</span>
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {item.artist} · 點唱：{item.orderedBy}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void sendKtvAction('move_up', { queueId: item.queueId })}
                          disabled={idx === 0}
                          title="優先插播到最前"
                          className="h-8 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                          <span>頂置</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void sendKtvAction('remove', { queueId: item.queueId })}
                          aria-label="刪除此首點歌"
                          className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-300 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Smartphone Remote Ordering QR Code Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-[105] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="手機掃碼同步點歌 QR Code"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQrOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[#101522] border border-slate-700 p-6 space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">手機掃碼同步點歌（房號 {roomId}）</h3>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              現場賓客用手機相機或 LINE 掃描下方 QR Code，免安裝 App 即可在座位上自由點歌、插播，主銀幕將自動即時同步！
            </p>
            <div className="bg-white p-4 rounded-xl inline-block mx-auto">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="手機掃碼點歌 QR Code" className="w-56 h-56" />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-xs text-slate-600">
                  產生 QR Code 中...
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={remoteOrderingUrl}
                className="flex-1 h-10 px-3 rounded-lg bg-white text-black text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(remoteOrderingUrl).catch(() => {});
                  setCopiedQrUrl(true);
                  window.setTimeout(() => setCopiedQrUrl(false), 2000);
                }}
                className="h-10 px-3.5 rounded-lg bg-[#E5A93B] hover:bg-[#f0b94d] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {copiedQrUrl ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedQrUrl ? '已複製' : '複製連結'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen KTV TV Stage Modal */}
      {fullscreenStage && (
        <div
          className="fixed inset-0 z-[105] bg-gradient-to-br from-[#0B1020] via-[#120B24] to-[#080B12] text-white flex flex-col justify-between p-6 sm:p-10"
          role="dialog"
          aria-modal="true"
          aria-label="全銀幕卡拉OK舞台"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm sm:text-lg font-bold text-[#E5A93B]">
              卡拉OK 歡唱舞台 · 房號 {roomId} · 下一首：
              {roomState.queue[0] ? `${roomState.queue[0].title} (${roomState.queue[0].orderedBy})` : '歡迎掃碼點歌'}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void sendKtvAction('next')}
                className="h-10 px-4 rounded-lg bg-[#E5A93B] text-[#0B0C0E] text-xs font-extrabold cursor-pointer"
              >
                切歌（下一首）
              </button>
              <button
                type="button"
                onClick={() => setFullscreenStage(false)}
                className="h-10 px-4 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>結束全銀幕</span>
              </button>
            </div>
          </div>

          {currentYtId ? (
            <div className="flex-1 my-4 rounded-2xl overflow-hidden border border-white/10 bg-black">
              <iframe
                key={`fs-${currentYtId}-${roomState.playNonce}`}
                src={`https://www.youtube.com/embed/${currentYtId}?autoplay=1&rel=0`}
                title={currentSong?.title || 'KTV 全銀幕播放'}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="max-w-5xl mx-auto text-center space-y-8 my-auto">
              <div className="space-y-2">
                <div className="text-lg text-slate-300">
                  {currentSong ? `點唱貴賓：${currentSong.orderedBy}` : '歡迎點歌'}
                </div>
                <h1 className="text-4xl sm:text-6xl font-black text-white">
                  {currentSong?.title || '請由點歌台或手機掃碼點歌'}
                </h1>
                {currentSong && (
                  <div className="text-xl sm:text-2xl text-[#E5A93B] font-bold">
                    {currentSong.artist}
                  </div>
                )}
              </div>
              <div className="text-3xl sm:text-5xl font-black text-[#FDE68A] leading-snug">
                {currentLyrics[activeLyricIdx]}
              </div>
              {currentLyrics[activeLyricIdx + 1] && (
                <div className="text-xl sm:text-2xl text-slate-400 font-bold">
                  {currentLyrics[activeLyricIdx + 1]}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between text-xs sm:text-sm text-slate-400">
            <span className="font-mono tabular-nums">
              升降調 {roomState.keyShift >= 0 ? `+${roomState.keyShift}` : roomState.keyShift} ·{' '}
              {roomState.guideVocal ? '原唱導唱' : '純伴唱'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stageAudioEngine.playSfx('applause')}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                掌聲
              </button>
              <button
                type="button"
                onClick={() => stageAudioEngine.playSfx('cheer')}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                歡呼
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
