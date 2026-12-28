/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  BookmarkPlus,
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Film,
  FlipHorizontal2,
  History,
  Image as ImageIcon,
  Layers,
  MapPin,
  Mic,
  MicOff,
  Monitor,
  Pencil,
  Play,
  QrCode,
  Radio,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Share2,
  Sparkles,
  Square,
  Star,
  Sun,
  SwitchCamera,
  Timer,
  Trash2,
  Upload,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { CIVIC_ROLE_META, type CivicRoleId } from './civicOfficeData';
import {
  deleteSessionRecording,
  downloadSessionRecording,
  formatRecDateTime,
  formatRecDuration,
  formatRecSize,
  getSessionRecordingById,
  listSessionRecordings,
  saveSessionRecording,
  subscribeSessionRecordings,
  updateSessionRecordingMeta,
  type SessionRecordingMeta,
  type SessionRecordingRecord,
} from '../../services/sessionRecordingStore';
import { SessionReplayCenter } from '../video/SessionReplayCenter';

export type CivicMediaCategory =
  | '會勘實錄'
  | '社區活動'
  | '宮廟慶典'
  | '防災巡視'
  | '問政記者會'
  | '直播側錄';

export interface CivicCapturedMediaItem {
  id: string;
  kind: 'photo' | 'video';
  title: string;
  category: CivicMediaCategory;
  location: string;
  officeName: string;
  roleLabel: string;
  capturedAt: string;
  dataUrl: string;
  durationSec?: number;
  note?: string;
}

export interface CivicMediaLiveStudioPanelProps {
  role: CivicRoleId;
  officeName: string;
  districtLabel: string;
  onShowToast: (msg: string) => void;
  onOpenLiveRoom?: (roomId: string) => void;
  onSendToAiDraft?: (topic: string, details: string) => void;
}

interface LiveFieldNote {
  id: string;
  clockTime: string;
  elapsedSec: number | null;
  speaker: string;
  text: string;
}

interface ParsedChapterMark {
  label: string;
  seconds: number;
  text: string;
}

const MEDIA_STORAGE_KEY = 'ais_civic_media_gallery_v1';
const ROOM_ID_STORAGE_KEY = 'ais_civic_live_room_id_v1';
const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

const MEDIA_CATEGORIES: CivicMediaCategory[] = [
  '會勘實錄',
  '社區活動',
  '宮廟慶典',
  '防災巡視',
  '問政記者會',
  '直播側錄',
];

const QUICK_TICKER_PRESETS: Record<CivicRoleId, string[]> = {
  legislator: [
    '國會問政零距離・中央地方攜手爭取重大建設經費',
    '選民陳情專線全年無休・歡迎鄉親留言反映地方需求',
    '跨部會現場會勘實況・公開透明追蹤每一筆建設預算',
  ],
  councilor: [
    '市政監督第一線・道路路燈水溝會勘即時直播回報',
    '選民服務不打烊・歡迎鄉親於直播留言區反映里鄰建議',
    '守護校園交通安全與公園設施・與里長攜手改善生活環境',
  ],
  village_chief: [
    '里政服務現場直播・歡迎各位里民鄉親線上同步收看',
    '提醒大家颱風豪雨期間注意排水與行車安全・有狀況請立即通知里辦',
    '敬老共餐與免費健檢活動熱鬧進行中・歡迎左鄰右舍一起來參與',
  ],
  neighborhood_chief: [
    '鄰里大小事即時回報・感謝各位鄰居共同維護巷弄整潔安全',
    '愛心物資與社區關懷活動現場・有需要協助的長輩請隨時聯繫鄰長',
    '環境消毒與防災巡視實況・一起守護我們溫暖的家園',
  ],
};

function formatClockText(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mm}:${ss}`;
}

function generateCivicRoomId(role: CivicRoleId): string {
  const prefixMap: Record<CivicRoleId, string> = {
    legislator: 'LEG',
    councilor: 'CNL',
    village_chief: 'VLG',
    neighborhood_chief: 'NBH',
  };
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `CIVIC-${prefixMap[role]}-${rand}`;
}

function loadSavedPhotos(): CivicCapturedMediaItem[] {
  try {
    const raw = localStorage.getItem(MEDIA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && item.id && item.dataUrl && item.kind === 'photo');
  } catch {
    return [];
  }
}

function loadOrCreateRoomId(role: CivicRoleId): string {
  try {
    const existing = localStorage.getItem(ROOM_ID_STORAGE_KEY);
    if (existing && /^CIVIC-[A-Z0-9-]+$/.test(existing)) {
      return existing;
    }
    const fresh = generateCivicRoomId(role);
    localStorage.setItem(ROOM_ID_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return generateCivicRoomId(role);
  }
}

function parseChaptersFromNotes(notes: string): ParsedChapterMark[] {
  if (!notes) return [];
  const results: ParsedChapterMark[] = [];
  const lines = notes.split(/\r?\n/);
  const regex = /\[(\d{1,2}):(\d{2})(?::(\d{2}))?\]\s*(.*)/;
  for (const line of lines) {
    const m = line.trim().match(regex);
    if (!m) continue;
    let sec = 0;
    let label = '';
    if (m[3] !== undefined) {
      sec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
      label = `${m[1].padStart(2, '0')}:${m[2]}:${m[3]}`;
    } else {
      sec = Number(m[1]) * 60 + Number(m[2]);
      label = `${m[1].padStart(2, '0')}:${m[2]}`;
    }
    const text = (m[4] || '').trim() || '重點標記';
    results.push({ label, seconds: sec, text });
  }
  return results;
}

async function extractVideoMetadataAndThumb(
  file: File
): Promise<{ durationSec: number; width: number; height: number; thumbnailDataUrl: string }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    const cleanup = () => {
      URL.revokeObjectURL(url);
    };

    const fallback = () => {
      cleanup();
      resolve({ durationSec: 0, width: 1280, height: 720, thumbnailDataUrl: '' });
    };

    video.onerror = fallback;
    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? Math.max(1, Math.round(video.duration)) : 0;
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      const seekTo = durationSec > 1 ? Math.min(1, durationSec * 0.2) : 0;
      video.currentTime = seekTo;

      video.onseeked = () => {
        let thumbnailDataUrl = '';
        try {
          const c = document.createElement('canvas');
          c.width = 480;
          c.height = 270;
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#090E1A';
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(video, 0, 0, c.width, c.height);
            thumbnailDataUrl = c.toDataURL('image/jpeg', 0.72);
          }
        } catch {
          // ignore thumb errors
        }
        cleanup();
        resolve({ durationSec, width, height, thumbnailDataUrl });
      };
    };
  });
}

export const CivicMediaLiveStudioPanel: React.FC<CivicMediaLiveStudioPanelProps> = ({
  role,
  officeName,
  districtLabel,
  onShowToast,
  onOpenLiveRoom,
  onSendToAiDraft,
}) => {
  const roleMeta = CIVIC_ROLE_META[role];

  // Sub-view switcher: Live Studio vs Dedicated Livestream Replay Center
  const [subView, setSubView] = useState<'studio' | 'replays'>('studio');

  // Camera / Source state
  const [sourceMode, setSourceMode] = useState<'camera' | 'screen'>('camera');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [mirrorPreview, setMirrorPreview] = useState(false);
  const [brightnessBoost, setBrightnessBoost] = useState<number>(100);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);

  // Studio Overlay & Event Metadata
  const [activityTitle, setActivityTitle] = useState<string>(
    `${roleMeta.shortLabel}現場會勘與選民服務實況`
  );
  const [activityCategory, setActivityCategory] = useState<CivicMediaCategory>('會勘實錄');
  const [activityLocation, setActivityLocation] = useState<string>(
    districtLabel || '本轄區服務現場'
  );
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [showTicker, setShowTicker] = useState<boolean>(true);
  const [tickerText, setTickerText] = useState<string>(QUICK_TICKER_PRESETS[role][0]);

  // Recording & Live broadcast state (auto-record enabled by default so every live can be replayed!)
  const [autoRecordOnLive, setAutoRecordOnLive] = useState<boolean>(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isLiveOnAir, setIsLiveOnAir] = useState(false);
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [lastSavedReplayId, setLastSavedReplayId] = useState<string | null>(null);
  const [roomId, setRoomId] = useState<string>(() => loadOrCreateRoomId(role));
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showGlobalReplayModal, setShowGlobalReplayModal] = useState(false);

  // Live Event Check-in / Audience Notes (with video chapter timestamps!)
  const [liveNotes, setLiveNotes] = useState<LiveFieldNote[]>([]);
  const [noteSpeaker, setNoteSpeaker] = useState('');
  const [noteText, setNoteText] = useState('');

  // Photo gallery state
  const [gallery, setGallery] = useState<CivicCapturedMediaItem[]>(() => loadSavedPhotos());
  const [galleryFilter, setGalleryFilter] = useState<'all' | CivicMediaCategory>('all');
  const [previewItem, setPreviewItem] = useState<CivicCapturedMediaItem | null>(null);

  // Persistent IndexedDB Livestream Replay Archive State
  const [replays, setReplays] = useState<SessionRecordingMeta[]>([]);
  const [replaysLoading, setReplaysLoading] = useState<boolean>(true);
  const [replayFilter, setReplayFilter] = useState<'civic' | 'all' | 'favorite'>('civic');
  const [replaySearch, setReplaySearch] = useState<string>('');
  const [activeReplay, setActiveReplay] = useState<SessionRecordingRecord | null>(null);
  const [activeReplayUrl, setActiveReplayUrl] = useState<string | null>(null);
  const [replayRate, setReplayRate] = useState<number>(1);
  const [replayTitleDraft, setReplayTitleDraft] = useState<string>('');
  const [replayNotesDraft, setReplayNotesDraft] = useState<string>('');
  const [editingReplayTitle, setEditingReplayTitle] = useState<boolean>(false);
  const [savingReplayMeta, setSavingReplayMeta] = useState<boolean>(false);

  // Refs for real camera/canvas/recorder pipeline
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const replayVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const tickerOffsetRef = useRef<number>(0);
  const fileUploadRef = useRef<HTMLInputElement | null>(null);
  const videoImportRef = useRef<HTMLInputElement | null>(null);
  const recordStartRef = useRef<number>(0);
  const recordMetaSnapshotRef = useRef({
    title: '',
    category: '直播側錄' as CivicMediaCategory,
    location: '',
    officeName: '',
    roleLabel: '',
    roomId: '',
    thumbnailDataUrl: '',
  });
  const liveNotesRef = useRef<LiveFieldNote[]>([]);

  useEffect(() => {
    liveNotesRef.current = liveNotes;
  }, [liveNotes]);

  // Latest overlay state ref for smooth 30fps canvas draw loop
  const overlayStateRef = useRef({
    officeName,
    roleLabel: roleMeta.shortLabel,
    activityTitle,
    activityCategory,
    activityLocation,
    showOverlay,
    showTicker,
    tickerText,
    isLiveOnAir,
    isRecording,
    mirrorPreview,
    brightnessBoost,
  });

  useEffect(() => {
    overlayStateRef.current = {
      officeName,
      roleLabel: roleMeta.shortLabel,
      activityTitle,
      activityCategory,
      activityLocation,
      showOverlay,
      showTicker,
      tickerText,
      isLiveOnAir,
      isRecording,
      mirrorPreview,
      brightnessBoost,
    };
  }, [
    officeName,
    roleMeta.shortLabel,
    activityTitle,
    activityCategory,
    activityLocation,
    showOverlay,
    showTicker,
    tickerText,
    isLiveOnAir,
    isRecording,
    mirrorPreview,
    brightnessBoost,
  ]);

  useEffect(() => {
    setTickerText(QUICK_TICKER_PRESETS[role][0]);
  }, [role]);

  // Load persistent livestream replays from IndexedDB
  const refreshReplays = useCallback(async () => {
    const rows = await listSessionRecordings();
    setReplays(rows);
    setReplaysLoading(false);
  }, []);

  useEffect(() => {
    void refreshReplays();
    return subscribeSessionRecordings(() => {
      void refreshReplays();
    });
  }, [refreshReplays]);

  // Manage ObjectURL for currently playing replay
  useEffect(() => {
    if (!activeReplay) {
      setActiveReplayUrl(null);
      return;
    }
    const url = URL.createObjectURL(activeReplay.blob);
    setActiveReplayUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [activeReplay]);

  // Keep playbackRate synced
  useEffect(() => {
    if (replayVideoRef.current) {
      replayVideoRef.current.playbackRate = replayRate;
    }
  }, [replayRate, activeReplayUrl]);

  // Build live share URL & QR code
  const liveShareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('portal', 'live');
    url.searchParams.set('room', roomId);
    return url.toString();
  }, [roomId]);

  useEffect(() => {
    if (!liveShareUrl) return;
    QRCode.toDataURL(liveShareUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0B0F1A', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [liveShareUrl]);

  // Persist photos safely (cap at 18 photos)
  useEffect(() => {
    try {
      const persistable = gallery.filter((g) => g.kind === 'photo').slice(0, 18);
      localStorage.setItem(MEDIA_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // ignore storage quota overflow
    }
  }, [gallery]);

  // Timers for recording & live broadcast
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    if (!isLiveOnAir) return;
    const id = window.setInterval(() => {
      setLiveSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isLiveOnAir]);

  // Stop media tracks cleanly
  const stopCurrentStream = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setIsRecording(false);
    setIsLiveOnAir(false);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopCurrentStream();
    };
  }, [stopCurrentStream]);

  // Draw civic broadcast overlay onto 2D canvas
  const drawBroadcastOverlay = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      advanceTicker: boolean
    ) => {
      const cfg = overlayStateRef.current;
      if (!cfg.showOverlay) return;

      const pad = Math.round(width * 0.025);
      const topBarH = Math.max(38, Math.round(height * 0.068));

      ctx.save();
      ctx.fillStyle = 'rgba(9, 14, 26, 0.80)';
      ctx.fillRect(pad, pad, Math.min(width - pad * 2, 520), topBarH);
      ctx.fillStyle = '#E5A93B';
      ctx.fillRect(pad, pad, 6, topBarH);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.max(15, Math.round(topBarH * 0.46))}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.textBaseline = 'middle';
      const headerLabel = `${cfg.officeName || cfg.roleLabel} · ${cfg.activityCategory}`;
      ctx.fillText(headerLabel, pad + 18, pad + topBarH / 2, 485);

      const clockText = formatClockText();
      ctx.font = `600 ${Math.max(13, Math.round(topBarH * 0.38))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const clockW = ctx.measureText(clockText).width + 24;
      const clockX = width - pad - clockW;
      ctx.fillStyle = 'rgba(9, 14, 26, 0.78)';
      ctx.fillRect(clockX, pad, clockW, topBarH);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(clockText, clockX + 12, pad + topBarH / 2);

      if (cfg.isLiveOnAir || cfg.isRecording) {
        const badgeText = cfg.isLiveOnAir
          ? cfg.isRecording
            ? 'LIVE 直播・自動存檔'
            : 'LIVE 現場直播'
          : 'REC 錄影存檔中';
        ctx.font = `800 ${Math.max(13, Math.round(topBarH * 0.38))}px "Noto Sans TC", sans-serif`;
        const bw = ctx.measureText(badgeText).width + 26;
        const bx = clockX - bw - 10;
        ctx.fillStyle = cfg.isLiveOnAir ? '#DC2626' : '#B45309';
        ctx.fillRect(bx, pad, bw, topBarH);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(badgeText, bx + 13, pad + topBarH / 2);
      }

      const tickerH =
        cfg.showTicker && cfg.tickerText.trim() ? Math.max(32, Math.round(height * 0.052)) : 0;
      const lowerH = Math.max(58, Math.round(height * 0.105));
      const lowerY = height - pad - tickerH - lowerH;

      const grad = ctx.createLinearGradient(0, lowerY - 30, 0, height);
      grad.addColorStop(0, 'rgba(9, 14, 26, 0)');
      grad.addColorStop(0.3, 'rgba(9, 14, 26, 0.82)');
      grad.addColorStop(1, 'rgba(9, 14, 26, 0.94)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, lowerY - 30, width, height - (lowerY - 30));

      ctx.fillStyle = '#E5A93B';
      ctx.fillRect(pad, lowerY + 6, 6, lowerH - 12);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.max(18, Math.round(lowerH * 0.38))}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.fillText(
        cfg.activityTitle.trim() || `${cfg.roleLabel}活動現場紀錄`,
        pad + 18,
        lowerY + lowerH * 0.34,
        width - pad * 2 - 24
      );

      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 ${Math.max(13, Math.round(lowerH * 0.25))}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`;
      ctx.fillText(
        `地點：${cfg.activityLocation.trim() || '轄區服務現場'}  |  ${cfg.roleLabel}官方活動影音存證`,
        pad + 18,
        lowerY + lowerH * 0.74,
        width - pad * 2 - 24
      );

      if (tickerH > 0) {
        const ty = height - pad - tickerH;
        ctx.fillStyle = 'rgba(180, 83, 9, 0.92)';
        ctx.fillRect(pad, ty, 96, tickerH);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 ${Math.max(12, Math.round(tickerH * 0.45))}px "Noto Sans TC", sans-serif`;
        ctx.fillText('現場快報', pad + 14, ty + tickerH / 2);

        const barX = pad + 96;
        const barW = width - pad * 2 - 96;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(barX, ty, barW, tickerH);

        ctx.save();
        ctx.beginPath();
        ctx.rect(barX + 8, ty, barW - 16, tickerH);
        ctx.clip();
        ctx.fillStyle = '#FEF3C7';
        ctx.font = `600 ${Math.max(13, Math.round(tickerH * 0.46))}px "Noto Sans TC", sans-serif`;
        const fullText = `${cfg.tickerText.trim()}    ·    ${cfg.officeName || cfg.roleLabel}`;
        const textWidth = ctx.measureText(fullText).width;
        if (advanceTicker) {
          tickerOffsetRef.current = (tickerOffsetRef.current + 1.4) % (textWidth + barW + 80);
        }
        const drawX = barX + barW - tickerOffsetRef.current;
        ctx.fillText(fullText, drawX, ty + tickerH / 2);
        ctx.restore();
      }

      ctx.restore();
    },
    []
  );

  // Canvas animation loop while camera/screen is active
  useEffect(() => {
    if (!cameraActive) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const renderFrame = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= 2) {
        const targetW = 1280;
        const targetH = 720;
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const cfg = overlayStateRef.current;
          ctx.save();
          ctx.fillStyle = '#090E1A';
          ctx.fillRect(0, 0, targetW, targetH);

          const vw = video.videoWidth || targetW;
          const vh = video.videoHeight || targetH;
          const scale = Math.max(targetW / vw, targetH / vh);
          const drawW = vw * scale;
          const drawH = vh * scale;
          const offsetX = (targetW - drawW) / 2;
          const offsetY = (targetH - drawH) / 2;

          ctx.filter = `brightness(${cfg.brightnessBoost}%) contrast(${cfg.brightnessBoost > 105 ? 104 : 100}%)`;
          if (cfg.mirrorPreview) {
            ctx.translate(targetW, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(video, offsetX, offsetY, drawW, drawH);
          ctx.restore();

          drawBroadcastOverlay(ctx, targetW, targetH, true);
        }
      }
      rafRef.current = requestAnimationFrame(renderFrame);
    };

    rafRef.current = requestAnimationFrame(renderFrame);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [cameraActive, drawBroadcastOverlay]);

  // Start Camera or Screen Capture (returns true if succeeded)
  const startMediaSource = async (
    nextMode: 'camera' | 'screen',
    nextFacing: 'environment' | 'user' = facingMode
  ): Promise<boolean> => {
    setCameraError(null);
    stopCurrentStream();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
      setCameraError('此瀏覽器不支援相機或螢幕擷取，您仍可使用「匯入相簿照片」或「匯入直播影片至回放庫」。');
      return false;
    }

    try {
      let stream: MediaStream;
      if (nextMode === 'screen') {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true,
        });
      } else {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: nextFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: true,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
      }

      streamRef.current = stream;
      stream.getAudioTracks().forEach((t) => {
        t.enabled = micEnabled;
      });

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          stopCurrentStream();
        };
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }

      setSourceMode(nextMode);
      setFacingMode(nextFacing);
      setMirrorPreview(nextMode === 'camera' && nextFacing === 'user');
      setCameraActive(true);
      onShowToast(nextMode === 'screen' ? '已啟動螢幕畫面直播／錄影來源' : '已啟動活動攝影鏡頭');
      return true;
    } catch (err: any) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError('尚未允許瀏覽器使用相機或麥克風權限。請點選網址列左側鎖頭允許權限，或改用「匯入照片／影片」。');
      } else if (name === 'NotFoundError') {
        setCameraError('未偵測到可用攝影機裝置。您可以改用「螢幕簡報來源」或「匯入照片／影片」。');
      } else {
        setCameraError('無法開啟鏡頭或螢幕來源，請確認裝置未被其他應用程式佔用。');
      }
      return false;
    }
  };

  const handleToggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
    }
  };

  const handleSwitchCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    if (cameraActive && sourceMode === 'camera') {
      void startMediaSource('camera', nextFacing);
    } else {
      setFacingMode(nextFacing);
    }
  };

  // Capture photo from live composite canvas
  const capturePhotoNow = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !cameraActive) {
      onShowToast('請先啟動鏡頭或螢幕來源再拍照');
      return;
    }
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 180);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const item: CivicCapturedMediaItem = {
      id: `photo-${Date.now()}`,
      kind: 'photo',
      title: activityTitle.trim() || `${roleMeta.shortLabel}活動現場照片`,
      category: activityCategory,
      location: activityLocation.trim() || districtLabel || '轄區服務現場',
      officeName: officeName || roleMeta.defaultOfficeName,
      roleLabel: roleMeta.shortLabel,
      capturedAt: formatClockText(),
      dataUrl,
    };
    setGallery((prev) => [item, ...prev]);
    onShowToast('已拍下活動照片（含服務處時間地點浮水印）');
  }, [
    activityCategory,
    activityLocation,
    activityTitle,
    cameraActive,
    districtLabel,
    officeName,
    onShowToast,
    roleMeta.defaultOfficeName,
    roleMeta.shortLabel,
  ]);

  const handleTimerPhoto = () => {
    if (!cameraActive) {
      onShowToast('請先開啟鏡頭再使用倒數自拍');
      return;
    }
    if (countdownSec !== null) return;
    setCountdownSec(3);
    window.setTimeout(() => setCountdownSec(2), 1000);
    window.setTimeout(() => setCountdownSec(1), 2000);
    window.setTimeout(() => {
      setCountdownSec(null);
      capturePhotoNow();
    }, 3000);
  };

  // Import photo from phone/desktop & bake civic watermark automatically
  const handleImportPhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const off = document.createElement('canvas');
        const targetW = 1280;
        const targetH = Math.max(720, Math.round((img.height / Math.max(1, img.width)) * targetW));
        off.width = targetW;
        off.height = Math.min(1280, targetH);
        const ctx = off.getContext('2d');
        if (!ctx) return;

        const scale = Math.max(off.width / img.width, off.height / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (off.width - dw) / 2, (off.height - dh) / 2, dw, dh);
        drawBroadcastOverlay(ctx, off.width, off.height, false);

        const stampedUrl = off.toDataURL('image/jpeg', 0.9);
        const item: CivicCapturedMediaItem = {
          id: `photo-imp-${Date.now()}`,
          kind: 'photo',
          title: activityTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
          category: activityCategory,
          location: activityLocation.trim() || districtLabel || '轄區服務現場',
          officeName: officeName || roleMeta.defaultOfficeName,
          roleLabel: roleMeta.shortLabel,
          capturedAt: formatClockText(),
          dataUrl: stampedUrl,
        };
        setGallery((prev) => [item, ...prev]);
        onShowToast('已匯入活動照片並自動套用服務處新聞浮水印');
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Start recording canvas + mic and save permanently into IndexedDB for replay
  const startRecordingPipeline = useCallback(
    (forLiveBroadcast: boolean): boolean => {
      if (!canvasRef.current) return false;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        return true;
      }

      try {
        const canvasStream = canvasRef.current.captureStream(30);
        const audioTracks = streamRef.current ? streamRef.current.getAudioTracks() : [];
        const combined = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...audioTracks,
        ]);

        const mimeOptions = [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm',
        ];
        const mimeType = mimeOptions.find(
          (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
        );
        const recorder = mimeType
          ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 2_800_000 })
          : new MediaRecorder(combined);

        let thumb = '';
        try {
          thumb = canvasRef.current.toDataURL('image/jpeg', 0.72);
        } catch {
          thumb = '';
        }

        recordMetaSnapshotRef.current = {
          title:
            activityTitle.trim() ||
            `${roleMeta.shortLabel}${forLiveBroadcast ? '現場直播回放' : '活動實況錄影'}`,
          category: forLiveBroadcast ? '直播側錄' : activityCategory,
          location: activityLocation.trim() || districtLabel || '轄區服務現場',
          officeName: officeName || roleMeta.defaultOfficeName,
          roleLabel: roleMeta.shortLabel,
          roomId,
          thumbnailDataUrl: thumb,
        };

        recordedChunksRef.current = [];
        recordStartRef.current = Date.now();

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recordedChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          const finalMime = mimeType || recorder.mimeType || 'video/webm';
          const blob = new Blob(recordedChunksRef.current, { type: finalMime });
          if (blob.size === 0) return;

          const duration = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
          const snap = recordMetaSnapshotRef.current;
          const recId = `civic-replay-${Date.now()}`;

          // Build timestamped chapter summary from live field notes
          const chapterLines = [...liveNotesRef.current]
            .reverse()
            .map((n) => {
              const stamp =
                n.elapsedSec !== null ? `[${formatRecDuration(n.elapsedSec)}]` : `[${n.clockTime}]`;
              return `${stamp} ${n.speaker}：${n.text}`;
            })
            .join('\n');

          const notesHeader = `分類：${snap.category}｜地點：${snap.location}｜單位：${snap.officeName}`;
          const combinedNotes = chapterLines
            ? `${notesHeader}\n\n${chapterLines}`
            : `${notesHeader}\n[00:00] 開始錄製直播現場`;

          const record: SessionRecordingRecord = {
            id: recId,
            title: snap.title,
            sourceType: 'civic_live',
            sourceLabel: '政務活動直播',
            roomId: snap.roomId,
            hostName: snap.officeName,
            participantNames: [snap.roleLabel, snap.location],
            createdAt: new Date().toISOString(),
            durationSec: duration,
            sizeBytes: blob.size,
            mimeType: finalMime,
            width: 1280,
            height: 720,
            qualityLabel: 'HD 720P',
            favorite: false,
            notes: combinedNotes,
            thumbnailDataUrl: snap.thumbnailDataUrl,
            blob,
          };

          void saveSessionRecording(record)
            .then(() => {
              setLastSavedReplayId(recId);
              onShowToast(
                `直播回放已永久存入本機資料庫（${formatRecDuration(duration)}），可隨時重播與下載！`
              );
            })
            .catch(() => {
              onShowToast('儲存回放檔案時發生空間不足，請先刪除舊檔或直接下載影片。');
            });
        };

        recorder.start(1000);
        recorderRef.current = recorder;
        setRecordSeconds(0);
        setIsRecording(true);
        return true;
      } catch {
        onShowToast('此裝置不支援瀏覽器內錄影格式，您可改用「匯入直播影片至回放庫」功能。');
        return false;
      }
    },
    [
      activityCategory,
      activityLocation,
      activityTitle,
      districtLabel,
      officeName,
      onShowToast,
      roleMeta.defaultOfficeName,
      roleMeta.shortLabel,
      roomId,
    ]
  );

  const stopRecordingPipeline = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  const handleToggleRecording = () => {
    if (!cameraActive) {
      onShowToast('請先啟動鏡頭或螢幕來源再開始錄影');
      return;
    }
    if (isRecording) {
      stopRecordingPipeline();
    } else {
      const ok = startRecordingPipeline(isLiveOnAir);
      if (ok) {
        onShowToast('開始攝影錄影（結束後將永久存入直播回放中心）');
      }
    }
  };

  // Start / Stop Live Broadcast (automatically records for Replay if autoRecordOnLive is ON)
  const handleToggleOnAir = async () => {
    if (isLiveOnAir) {
      setIsLiveOnAir(false);
      if (isRecording) {
        stopRecordingPipeline();
      } else {
        onShowToast('已結束現場直播');
      }
      return;
    }

    let ready = cameraActive;
    if (!ready) {
      ready = await startMediaSource('camera', facingMode);
    }
    if (!ready) return;

    setLiveSeconds(0);
    setIsLiveOnAir(true);
    setLastSavedReplayId(null);

    if (autoRecordOnLive) {
      // Allow canvas first frame to paint before capturing thumbnail & MediaRecorder stream
      window.setTimeout(() => {
        const started = startRecordingPipeline(true);
        if (started) {
          onShowToast('已開始現場直播並自動錄影存檔，結束後即可立即回放！');
        }
      }, 300);
    } else {
      onShowToast('已啟動現場直播畫面（提醒：勾選「開播自動錄影」可存檔供回放）');
    }
  };

  // Open specific replay in the built-in Replay Player
  const openReplayById = useCallback(
    async (id: string) => {
      const full = await getSessionRecordingById(id);
      if (!full) {
        onShowToast('找不到這筆直播回放檔案，可能已被刪除。');
        return;
      }
      setActiveReplay(full);
      setReplayTitleDraft(full.title);
      setReplayNotesDraft(full.notes || '');
      setEditingReplayTitle(false);
      setReplayRate(1);
      setSubView('replays');
    },
    [onShowToast]
  );

  // Import external livestream video (.mp4 / .webm / .mov) straight into IndexedDB Replay Library
  const handleImportExternalVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    onShowToast('正在分析並匯入直播回放影片...');
    const meta = await extractVideoMetadataAndThumb(file);
    const recId = `civic-import-${Date.now()}`;
    const cleanTitle = file.name.replace(/\.[^.]+$/, '') || `${officeName}直播回放`;
    const record: SessionRecordingRecord = {
      id: recId,
      title: cleanTitle,
      sourceType: 'civic_live',
      sourceLabel: '政務活動直播',
      roomId,
      hostName: officeName || roleMeta.defaultOfficeName,
      participantNames: [roleMeta.shortLabel, activityLocation || '活動現場'],
      createdAt: new Date().toISOString(),
      durationSec: meta.durationSec,
      sizeBytes: file.size,
      mimeType: file.type || 'video/mp4',
      width: meta.width,
      height: meta.height,
      qualityLabel: '匯入存檔',
      favorite: false,
      notes: `分類：${activityCategory}｜地點：${activityLocation || '活動現場'}｜單位：${officeName}\n[00:00] 外部直播錄影匯入回放庫`,
      thumbnailDataUrl: meta.thumbnailDataUrl,
      blob: file,
    };

    try {
      await saveSessionRecording(record);
      onShowToast(`已將「${cleanTitle}」匯入直播回放中心！`);
      await openReplayById(recId);
    } catch {
      onShowToast('匯入失敗，影片檔案可能超過瀏覽器本機儲存配額。');
    }
  };

  const handleRegenerateRoomId = () => {
    const next = generateCivicRoomId(role);
    setRoomId(next);
    try {
      localStorage.setItem(ROOM_ID_STORAGE_KEY, next);
    } catch {
      // ignore
    }
    onShowToast(`已更新專屬直播間代碼：${next}`);
  };

  const handleCopyLiveInvite = async () => {
    const invite = `【${officeName || roleMeta.defaultOfficeName}｜現場直播通知】\n各位鄉親大家好！我們正在進行「${activityTitle.trim() || '選民服務與活動現場'}」實況直播。\n地點：${activityLocation.trim() || '轄區現場'}\n歡迎點擊下方連結線上同步觀看與留言反映建議：\n${liveShareUrl}`;
    try {
      await navigator.clipboard.writeText(invite);
      onShowToast('已複製 LINE／FB 開播邀請文與直播連結');
    } catch {
      onShowToast('複製失敗，請手動選取直播網址');
    }
  };

  const handleAddLiveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    const elapsed = isRecording ? recordSeconds : isLiveOnAir ? liveSeconds : null;
    setLiveNotes((prev) => [
      {
        id: `ln-${Date.now()}`,
        clockTime: new Date().toLocaleTimeString('zh-TW', {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
        }),
        elapsedSec: elapsed,
        speaker: noteSpeaker.trim() || '現場鄉親',
        text: noteText.trim(),
      },
      ...prev,
    ]);
    setNoteText('');
    if (elapsed !== null) {
      onShowToast(`已於 ${formatRecDuration(elapsed)} 標記直播重點章節（回放時可一鍵跳轉）`);
    }
  };

  const handleQuickMarkChapter = () => {
    const elapsed = isRecording ? recordSeconds : isLiveOnAir ? liveSeconds : 0;
    setLiveNotes((prev) => [
      {
        id: `ln-${Date.now()}`,
        clockTime: new Date().toLocaleTimeString('zh-TW', {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
        }),
        elapsedSec: elapsed,
        speaker: roleMeta.shortLabel,
        text: `重點發言／現場會勘關鍵畫面（${activityTitle.trim() || '直播焦點'}）`,
      },
      ...prev,
    ]);
    onShowToast(`已打點重點章節 [${formatRecDuration(elapsed)}]`);
  };

  const handleDownloadMedia = (item: CivicCapturedMediaItem) => {
    const safeName = `${item.officeName}_${item.title}_${item.capturedAt}`.replace(
      /[\\/:*?"<>|\s]+/g,
      '_'
    );
    const a = document.createElement('a');
    a.href = item.dataUrl;
    a.download = item.kind === 'video' ? `${safeName}.webm` : `${safeName}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onShowToast(item.kind === 'video' ? '已下載活動錄影檔 (.webm)' : '已下載活動照片檔 (.jpg)');
  };

  const handleCopySocialCaption = async (item: CivicCapturedMediaItem) => {
    const caption = `【${item.officeName}｜${item.category}】\n${item.title}\n時間：${item.capturedAt}\n地點：${item.location}\n\n感謝各位鄉親與同仁共同關心地方大小事，我們會持續追蹤後續進度並向大家回報！\n#${item.roleLabel} #${item.category} #為民服務第一線`;
    try {
      await navigator.clipboard.writeText(caption);
      onShowToast('已複製 FB／LINE 活動貼文文案');
    } catch {
      // ignore
    }
  };

  // Replay player controls
  const seekReplayTo = (sec: number) => {
    const vid = replayVideoRef.current;
    if (!vid) return;
    const clamped = Math.max(0, Number.isFinite(vid.duration) ? Math.min(vid.duration, sec) : sec);
    vid.currentTime = clamped;
    void vid.play().catch(() => undefined);
  };

  const nudgeReplay = (deltaSec: number) => {
    const vid = replayVideoRef.current;
    if (!vid) return;
    seekReplayTo((vid.currentTime || 0) + deltaSec);
  };

  const handleInsertCurrentReplayTimestamp = () => {
    const cur = Math.floor(replayVideoRef.current?.currentTime || 0);
    const tag = `[${formatRecDuration(cur)}] `;
    setReplayNotesDraft((prev) => (prev.trim() ? `${prev.trimEnd()}\n${tag}` : tag));
  };

  const handleSaveReplayMeta = async () => {
    if (!activeReplay) return;
    setSavingReplayMeta(true);
    try {
      const updated = await updateSessionRecordingMeta(activeReplay.id, {
        title: replayTitleDraft.trim() || activeReplay.title,
        notes: replayNotesDraft,
      });
      if (updated) {
        setActiveReplay((prev) => (prev ? { ...prev, ...updated } : prev));
        setEditingReplayTitle(false);
        onShowToast('已儲存直播回放標題與章節重點');
      }
    } finally {
      setSavingReplayMeta(false);
    }
  };

  const handleToggleReplayFavorite = async (rec: SessionRecordingMeta) => {
    const updated = await updateSessionRecordingMeta(rec.id, { favorite: !rec.favorite });
    if (updated && activeReplay?.id === rec.id) {
      setActiveReplay((prev) => (prev ? { ...prev, favorite: updated.favorite } : prev));
    }
  };

  const handleDeleteReplay = async (id: string) => {
    await deleteSessionRecording(id);
    if (activeReplay?.id === id) {
      setActiveReplay(null);
    }
    if (lastSavedReplayId === id) {
      setLastSavedReplayId(null);
    }
    onShowToast('已刪除該筆直播回放檔案');
  };

  const filteredGallery = useMemo(() => {
    if (galleryFilter === 'all') return gallery;
    return gallery.filter((g) => g.category === galleryFilter);
  }, [gallery, galleryFilter]);

  const civicReplayCount = useMemo(
    () =>
      replays.filter(
        (r) =>
          r.sourceType === 'civic_live' ||
          r.sourceType === 'live_room' ||
          (r.roomId || '').startsWith('CIVIC-')
      ).length,
    [replays]
  );

  const filteredReplays = useMemo(() => {
    const kw = replaySearch.trim().toLowerCase();
    return replays.filter((r) => {
      if (replayFilter === 'civic') {
        const isCivic =
          r.sourceType === 'civic_live' ||
          r.sourceType === 'live_room' ||
          (r.roomId || '').startsWith('CIVIC-');
        if (!isCivic) return false;
      } else if (replayFilter === 'favorite' && !r.favorite) {
        return false;
      }
      if (!kw) return true;
      return (
        r.title.toLowerCase().includes(kw) ||
        r.hostName.toLowerCase().includes(kw) ||
        r.roomId.toLowerCase().includes(kw) ||
        (r.notes || '').toLowerCase().includes(kw)
      );
    });
  }, [replays, replayFilter, replaySearch]);

  const activeReplayChapters = useMemo(
    () => parseChaptersFromNotes(replayNotesDraft),
    [replayNotesDraft]
  );

  return (
    <section className="space-y-5">
      {/* Top Mode Switch Bar: Live Studio vs Dedicated Livestream Replay Center */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#10182A] p-3 sm:px-4">
        <div className="flex items-center gap-1.5 bg-[#090E1A] p-1 rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => setSubView('studio')}
            className={`h-9 px-3.5 rounded-md text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'studio'
                ? 'bg-[#E5A93B] text-[#0B0C0E]'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>現場拍照與直播台</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('replays')}
            className={`h-9 px-3.5 rounded-md text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              subView === 'replays'
                ? 'bg-sky-500 text-[#0B0C0E]'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <History className="w-4 h-4" />
            <span>直播回放中心（{civicReplayCount} 筆存檔）</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastSavedReplayId && subView === 'studio' && (
            <button
              type="button"
              onClick={() => void openReplayById(lastSavedReplayId)}
              className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>立即回放剛結束的直播</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => videoImportRef.current?.click()}
            className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            <span>匯入外部直播影片至回放庫</span>
          </button>
          <button
            type="button"
            onClick={() => setShowGlobalReplayModal(true)}
            className="h-9 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 text-[#E5A93B]" />
            <span>全平台回放總庫</span>
          </button>
        </div>
      </div>

      {/* Hidden inputs for photo watermark import & external video replay import */}
      <input
        ref={fileUploadRef}
        type="file"
        accept="image/*"
        onChange={handleImportPhotoFile}
        className="hidden"
      />
      <input
        ref={videoImportRef}
        type="file"
        accept="video/*"
        onChange={handleImportExternalVideo}
        className="hidden"
      />

      {/* ==================== SUB-VIEW A: LIVE PHOTO / VIDEO / BROADCAST STUDIO ==================== */}
      {subView === 'studio' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left 8 Cols: Live Broadcast / Camera Monitor */}
            <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#10182A] p-4 space-y-3.5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-white">
                    {roleMeta.shortLabel}專屬・活動拍照、攝影錄影與現場直播台
                  </h2>
                  <p className="text-xs text-slate-400">
                    開播自動全程錄影存檔，結束後即刻存入「直播回放中心」供重複觀看、倍速跳轉與下載
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                  {isLiveOnAir && (
                    <span className="px-2.5 py-1 rounded-md bg-rose-600 text-white font-bold">
                      LIVE {formatRecDuration(liveSeconds)}
                    </span>
                  )}
                  {isRecording && (
                    <span className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-bold">
                      REC {formatRecDuration(recordSeconds)}
                    </span>
                  )}
                </div>
              </div>

              {/* 16:9 Live Preview Canvas Container */}
              <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#060912] border border-slate-800">
                <video ref={videoRef} playsInline muted className="hidden" />
                <canvas
                  ref={canvasRef}
                  className={`w-full h-full object-contain ${cameraActive ? 'block' : 'hidden'}`}
                />

                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center">
                      <Camera className="w-7 h-7 text-[#E5A93B]" />
                    </div>
                    <div className="space-y-1 max-w-md">
                      <div className="text-base font-extrabold text-white">
                        準備開啟「{officeName || roleMeta.defaultOfficeName}」活動鏡頭
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        點選「開始現場直播」會自動啟動鏡頭並同步存檔至回放資料庫；結束後可隨時重播、倍速觀看或章節跳轉。
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void startMediaSource('camera', facingMode)}
                        className="h-11 px-5 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>啟動活動鏡頭</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleOnAir()}
                        className="h-11 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Radio className="w-4 h-4" />
                        <span>一鍵開播（自動錄影供回放）</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void startMediaSource('screen')}
                        className="h-11 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Monitor className="w-4 h-4 text-sky-400" />
                        <span>分享簡報／螢幕畫面</span>
                      </button>
                    </div>
                  </div>
                )}

                {shutterFlash && (
                  <div className="absolute inset-0 bg-white/80 pointer-events-none transition-opacity" />
                )}

                {countdownSec !== null && (
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center pointer-events-none">
                    <div className="text-7xl font-black text-[#E5A93B] tabular-nums drop-shadow-lg">
                      {countdownSec}
                    </div>
                  </div>
                )}
              </div>

              {cameraError && (
                <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
                  {cameraError}
                </div>
              )}

              {/* Primary Action Control Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  {!cameraActive ? (
                    <button
                      type="button"
                      onClick={() => void startMediaSource('camera', facingMode)}
                      className="h-10 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                      <span>開啟鏡頭</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopCurrentStream}
                      className="h-10 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <VideoOff className="w-4 h-4" />
                      <span>關閉鏡頭</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={capturePhotoNow}
                    disabled={!cameraActive}
                    className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>立即拍照</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTimerPhoto}
                    disabled={!cameraActive || countdownSec !== null}
                    className="h-10 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:text-slate-600 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Timer className="w-4 h-4 text-amber-400" />
                    <span>3秒合照</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleRecording}
                    disabled={!cameraActive}
                    className={`h-10 px-4 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 ${
                      isRecording
                        ? 'bg-amber-600 hover:bg-amber-500 text-white'
                        : 'bg-sky-600 hover:bg-sky-500 text-white'
                    }`}
                  >
                    {isRecording ? <Square className="w-3.5 h-3.5" /> : <Film className="w-4 h-4" />}
                    <span>{isRecording ? '停止並存回放庫' : '單獨錄影存檔'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleOnAir()}
                    className={`h-10 px-4 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                      isLiveOnAir
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'bg-rose-950/80 hover:bg-rose-900 border border-rose-500/60 text-rose-100'
                    }`}
                  >
                    <Radio className="w-4 h-4" />
                    <span>{isLiveOnAir ? '結束直播並儲存回放' : '開始現場直播'}</span>
                  </button>

                  {(isLiveOnAir || isRecording) && (
                    <button
                      type="button"
                      onClick={handleQuickMarkChapter}
                      className="h-10 px-3 rounded-lg bg-amber-950/75 hover:bg-amber-900/80 border border-amber-500/60 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookmarkPlus className="w-4 h-4" />
                      <span>標記回放重點</span>
                    </button>
                  )}
                </div>

                {/* Secondary Hardware Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSwitchCamera}
                    className="h-9 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <SwitchCamera className="w-3.5 h-3.5" />
                    <span>{facingMode === 'environment' ? '後鏡' : '前鏡'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      micEnabled
                        ? 'bg-slate-900 border-slate-700 text-slate-200'
                        : 'bg-rose-950/70 border-rose-500/60 text-rose-200'
                    }`}
                  >
                    {micEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                    <span>{micEnabled ? '收音中' : '已靜音'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMirrorPreview((m) => !m)}
                    className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      mirrorPreview
                        ? 'bg-amber-950/60 border-amber-500/60 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>鏡像</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileUploadRef.current?.click()}
                    className="h-9 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>匯入照片</span>
                  </button>
                </div>
              </div>

              {/* Lighting & Replay Auto-Save Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                <label className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                  <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="whitespace-nowrap">夜間／陰天補光</span>
                  <input
                    type="range"
                    min={80}
                    max={145}
                    value={brightnessBoost}
                    onChange={(e) => setBrightnessBoost(Number(e.target.value))}
                    className="flex-1 accent-[#E5A93B] cursor-pointer"
                  />
                  <span className="font-mono tabular-nums text-slate-200 w-10 text-right">
                    {brightnessBoost}%
                  </span>
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-emerald-300 font-semibold">
                    <input
                      type="checkbox"
                      checked={autoRecordOnLive}
                      onChange={(e) => setAutoRecordOnLive(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>開播自動存檔供回放</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-200">
                    <input
                      type="checkbox"
                      checked={showOverlay}
                      onChange={(e) => setShowOverlay(e.target.checked)}
                      className="accent-[#E5A93B]"
                    />
                    <span>新聞標題浮水印</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-200">
                    <input
                      type="checkbox"
                      checked={showTicker}
                      onChange={(e) => setShowTicker(e.target.checked)}
                      className="accent-[#E5A93B]"
                    />
                    <span>快報跑馬燈</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Right 4 Cols: Broadcast Overlay Settings + Multi-Viewer Live Room Launch */}
            <div className="lg:col-span-4 space-y-4 flex flex-col">
              <div className="rounded-xl border border-slate-800 bg-[#10182A] p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#E5A93B]" />
                  <span>直播標題條與拍照浮水印設定</span>
                </h3>

                <div className="space-y-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-400">
                      活動主題／新聞標題
                    </span>
                    <input
                      type="text"
                      value={activityTitle}
                      onChange={(e) => setActivityTitle(e.target.value)}
                      placeholder="例：中正路路燈增設現場會勘"
                      className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-400">活動分類</span>
                      <select
                        value={activityCategory}
                        onChange={(e) => setActivityCategory(e.target.value as CivicMediaCategory)}
                        className="w-full h-10 px-2.5 rounded-lg bg-white text-black border border-slate-300 text-xs font-bold"
                      >
                        {MEDIA_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-400">
                        拍攝／直播地點
                      </span>
                      <input
                        type="text"
                        value={activityLocation}
                        onChange={(e) => setActivityLocation(e.target.value)}
                        placeholder="例：幸福里活動中心"
                        className="w-full h-10 px-2.5 rounded-lg bg-white text-black border border-slate-300 text-xs font-semibold"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-400">
                      底部快報跑馬燈文字
                    </span>
                    <input
                      type="text"
                      value={tickerText}
                      onChange={(e) => setTickerText(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
                    />
                  </label>

                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_TICKER_PRESETS[role].map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setTickerText(preset)}
                        className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300 cursor-pointer"
                      >
                        套用範本 {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-rose-500/40 bg-[#10182A] p-4 space-y-3 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-rose-400" />
                    <span>線上多人互動直播間（含錄影回放）</span>
                  </h3>
                  <button
                    type="button"
                    onClick={handleRegenerateRoomId}
                    className="text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
                  >
                    更換房號
                  </button>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-lg bg-[#0B111E] border border-slate-800">
                  {qrDataUrl ? (
                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      title="點擊放大現場掃碼 QR Code"
                      className="shrink-0 bg-white p-1.5 rounded-lg cursor-pointer hover:opacity-90"
                    >
                      <img src={qrDataUrl} alt="直播間掃碼 QR Code" className="w-20 h-20 block" />
                    </button>
                  ) : (
                    <div className="w-20 h-20 rounded-lg bg-slate-900 flex items-center justify-center shrink-0">
                      <QrCode className="w-8 h-8 text-slate-500" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-[11px] text-slate-400">專屬直播間代碼</div>
                    <div className="font-mono text-sm font-extrabold text-[#E5A93B] tracking-wide truncate">
                      {roomId}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      鄉親免登入掃碼即可同步觀看；在直播間錄影的存檔也會自動同步到本區「直播回放中心」。
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                  {onOpenLiveRoom && (
                    <button
                      type="button"
                      onClick={() => {
                        stopCurrentStream();
                        onOpenLiveRoom(roomId);
                      }}
                      className="w-full h-11 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>一鍵開啟多人互動直播間</span>
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCopyLiveInvite}
                      className="h-10 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>複製 LINE 開播邀請</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      className="h-10 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#E5A93B]" />
                      <span>放大現場掃碼圖</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Live Field Q&A / Chapter Markers Quick Log */}
          <div className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  直播現場・鄉親提問與回放章節速記
                </h3>
                <p className="text-xs text-slate-400">
                  直播／錄影期間輸入速記會自動標上影片時間軸（例如 [01:25]），回放時點選即可直接跳轉到該秒數
                </p>
              </div>
              {liveNotes.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const summary = liveNotes
                      .map((n) => {
                        const t =
                          n.elapsedSec !== null
                            ? formatRecDuration(n.elapsedSec)
                            : n.clockTime;
                        return `[${t}] ${n.speaker}：${n.text}`;
                      })
                      .join('\n');
                    try {
                      await navigator.clipboard.writeText(
                        `【${officeName}｜${activityTitle} 現場紀錄】\n地點：${activityLocation}\n${summary}`
                      );
                      onShowToast('已複製現場提問與時間軸章節紀錄');
                    } catch {
                      // ignore
                    }
                  }}
                  className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>複製全部現場速記</span>
                </button>
              )}
            </div>

            <form onSubmit={handleAddLiveNote} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={noteSpeaker}
                onChange={(e) => setNoteSpeaker(e.target.value)}
                placeholder="發言者（如：第5鄰陳先生／工務局科長）"
                className="sm:col-span-3 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-semibold"
              />
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="輸入現場提問、會勘結論或鄉親建議（直播中會自動綁定時間點）..."
                className="sm:col-span-7 h-10 px-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium"
              />
              <button
                type="submit"
                className="sm:col-span-2 h-10 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold cursor-pointer"
              >
                加入章節速記
              </button>
            </form>

            {liveNotes.length > 0 && (
              <div className="divide-y divide-slate-800/80 border-t border-slate-800 pt-2">
                {liveNotes.map((n) => (
                  <div key={n.id} className="py-2 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <span className="font-mono text-sky-400 font-bold mr-2 tabular-nums">
                        {n.elapsedSec !== null ? `[${formatRecDuration(n.elapsedSec)}]` : n.clockTime}
                      </span>
                      <span className="font-bold text-[#E5A93B] mr-2">{n.speaker}</span>
                      <span className="text-slate-200">{n.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLiveNotes((prev) => prev.filter((x) => x.id !== n.id))}
                      className="text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                      title="刪除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Preview Strip of Saved Livestream Replays */}
          <div className="rounded-xl border border-sky-500/35 bg-[#10182A] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-sky-400" />
                  <span>最新直播回放存檔（永久保存於本機，重整網頁不遺失）</span>
                </h3>
                <p className="text-xs text-slate-400">
                  點選任一影片即可進入完整回放播放器，支援 0.75x–2x 倍速播放、章節時間點跳轉與下載
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubView('replays')}
                className="h-9 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>開啟完整直播回放中心（{civicReplayCount}）</span>
              </button>
            </div>

            {filteredReplays.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-700 bg-[#0B111E] py-6 px-4 text-center text-xs text-slate-400">
                尚無直播回放存檔。點選上方「開始現場直播」或「單獨錄影存檔」，結束後影片將自動出現在此供隨時回放。
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredReplays.slice(0, 3).map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => void openReplayById(rec.id)}
                    className="text-left rounded-xl border border-slate-800 hover:border-sky-500/60 bg-[#0B111E] overflow-hidden group cursor-pointer transition-colors"
                  >
                    <div className="relative aspect-video bg-black overflow-hidden">
                      {rec.thumbnailDataUrl ? (
                        <img
                          src={rec.thumbnailDataUrl}
                          alt={rec.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-950">
                          <Film className="w-8 h-8 text-slate-600" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/35 group-hover:bg-black/20 flex items-center justify-center">
                        <div className="w-11 h-11 rounded-full bg-sky-500/95 text-[#0B0C0E] flex items-center justify-center shadow-lg">
                          <Play className="w-5 h-5 ml-0.5" />
                        </div>
                      </div>
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono tabular-nums">
                        {formatRecDuration(rec.durationSec)}
                      </span>
                    </div>
                    <div className="p-3 space-y-1">
                      <div className="text-xs font-extrabold text-white line-clamp-1">
                        {rec.title}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {formatRecDateTime(rec.createdAt)} · {formatRecSize(rec.sizeBytes)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Captured Photos Archive Gallery */}
          <div className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  活動照片存證相簿（{gallery.length} 張）
                </h3>
                <p className="text-xs text-slate-400">
                  每張照片皆自動印有服務處抬頭、日期時間與地點浮水印；可直接下載或一鍵產出 FB／LINE 貼文與新聞稿
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', ...MEDIA_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGalleryFilter(cat)}
                    className={`h-8 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      galleryFilter === cat
                        ? 'bg-[#E5A93B] text-[#0B0C0E]'
                        : 'bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {cat === 'all' ? '全部' : cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredGallery.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 bg-[#0B111E] py-10 px-4 text-center space-y-2.5">
                <ImageIcon className="w-8 h-8 text-slate-500 mx-auto" />
                <div className="text-sm font-bold text-slate-200">尚未拍攝活動照片</div>
                <p className="text-xs text-slate-400">
                  請點擊上方「啟動活動鏡頭」即時拍照，或直接點「匯入照片」從手機相簿套用服務處浮水印。
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredGallery.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-[#0B111E] overflow-hidden flex flex-col"
                  >
                    <div
                      onClick={() => setPreviewItem(item)}
                      className="relative aspect-video bg-black cursor-pointer group overflow-hidden"
                    >
                      <img
                        src={item.dataUrl}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                      />
                    </div>

                    <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          <span className="text-[#E5A93B] font-bold">{item.category}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">{item.capturedAt}</span>
                        </div>
                        <h4 className="text-sm font-extrabold text-white line-clamp-1">
                          {item.title}
                        </h4>
                        <div className="text-xs text-slate-400 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{item.location}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
                        <button
                          type="button"
                          onClick={() => handleDownloadMedia(item)}
                          className="h-8 px-2.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>下載</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopySocialCaption(item)}
                          className="h-8 px-2.5 rounded-lg bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>複製貼文</span>
                        </button>
                        {onSendToAiDraft && (
                          <button
                            type="button"
                            onClick={() =>
                              onSendToAiDraft(
                                `${item.title}（${item.category}新聞稿與政績貼文）`,
                                `時間：${item.capturedAt}\n地點：${item.location}\n執行單位：${item.officeName}\n現場速記：${
                                  liveNotes.length > 0
                                    ? liveNotes.map((n) => `${n.speaker}：${n.text}`).join('；')
                                    : '已完成現場拍照與會勘存證，請撰寫親切誠懇的政績貼文與新聞稿。'
                                }`
                              )
                            }
                            className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>AI 寫新聞稿</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setGallery((prev) => prev.filter((x) => x.id !== item.id))
                          }
                          className="h-8 px-2 rounded-lg bg-slate-900 hover:bg-rose-950/70 text-slate-400 hover:text-rose-300 ml-auto cursor-pointer"
                          title="刪除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ==================== SUB-VIEW B: DEDICATED LIVESTREAM REPLAY CENTER ==================== */}
      {subView === 'replays' && (
        <div className="space-y-5">
          {/* Interactive Replay Theater Player */}
          {activeReplay && activeReplayUrl && (
            <div className="rounded-xl border border-sky-500/50 bg-[#10182A] overflow-hidden shadow-xl">
              <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {editingReplayTitle ? (
                    <div className="flex items-center gap-2 max-w-xl">
                      <input
                        type="text"
                        value={replayTitleDraft}
                        onChange={(e) => setReplayTitleDraft(e.target.value)}
                        className="flex-1 h-9 px-3 rounded-lg bg-white text-black border border-slate-300 text-sm font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveReplayMeta()}
                        disabled={savingReplayMeta}
                        className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        儲存
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplayTitleDraft(activeReplay.title);
                          setEditingReplayTitle(false);
                        }}
                        className="h-9 px-3 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-white truncate">
                        {activeReplay.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingReplayTitle(true)}
                        title="修改回放標題"
                        className="p-1 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                    <span>{activeReplay.hostName}</span>
                    <span>·</span>
                    <span>{formatRecDateTime(activeReplay.createdAt)}</span>
                    <span>·</span>
                    <span>長度 {formatRecDuration(activeReplay.durationSec)}</span>
                    <span>·</span>
                    <span>{formatRecSize(activeReplay.sizeBytes)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadSessionRecording(activeReplay)}
                    className="h-9 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>下載回放檔</span>
                  </button>
                  {onSendToAiDraft && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendToAiDraft(
                          `${activeReplay.title}（直播會後成果新聞稿）`,
                          `錄製時間：${formatRecDateTime(activeReplay.createdAt)}\n服務單位：${activeReplay.hostName}\n影片長度：${formatRecDuration(activeReplay.durationSec)}\n直播重點紀錄：\n${replayNotesDraft}`
                        )
                      }
                      className="h-9 px-3.5 rounded-lg bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AI 產出會後新聞稿</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveReplay(null)}
                    className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                    title="收合播放器"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Video Player + Speed & Seek Controls */}
                <div className="lg:col-span-8 bg-black flex flex-col">
                  <video
                    ref={replayVideoRef}
                    src={activeReplayUrl}
                    controls
                    playsInline
                    autoPlay
                    className="w-full aspect-video max-h-[540px] bg-black"
                  />
                  <div className="px-4 py-2.5 bg-[#0B111E] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => nudgeReplay(-10)}
                        className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>快退 10 秒</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => nudgeReplay(10)}
                        className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>快進 10 秒</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-slate-400 mr-1">播放倍速</span>
                      {PLAYBACK_SPEEDS.map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setReplayRate(sp)}
                          className={`h-7 px-2 rounded text-xs font-mono font-bold cursor-pointer ${
                            replayRate === sp
                              ? 'bg-[#E5A93B] text-[#0B0C0E]'
                              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Panel: Clickable Chapter Timeline + Editable Replay Notes */}
                <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#0D1424] p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold text-white flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#E5A93B]" />
                      <span>章節重點跳轉（點擊秒數即跳播）</span>
                    </h4>
                    <button
                      type="button"
                      onClick={handleInsertCurrentReplayTimestamp}
                      className="text-[11px] font-bold text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      + 插入目前播放秒數
                    </button>
                  </div>

                  {activeReplayChapters.length > 0 && (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {activeReplayChapters.map((ch, idx) => (
                        <button
                          key={`${ch.label}-${idx}`}
                          type="button"
                          onClick={() => seekReplayTo(ch.seconds)}
                          className="w-full text-left px-2.5 py-2 rounded-lg bg-[#10182A] hover:bg-slate-800 border border-slate-800 hover:border-sky-500/50 transition-colors flex items-start gap-2 cursor-pointer"
                        >
                          <span className="font-mono text-[11px] font-extrabold text-sky-400 tabular-nums shrink-0 mt-0.5">
                            {ch.label}
                          </span>
                          <span className="text-xs text-slate-200 leading-snug">{ch.text}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5 flex-1 flex flex-col">
                    <label className="text-[11px] font-semibold text-slate-400">
                      回放摘要與時間軸筆記（輸入 [01:30] 會自動變為可跳轉章節）
                    </label>
                    <textarea
                      rows={6}
                      value={replayNotesDraft}
                      onChange={(e) => setReplayNotesDraft(e.target.value)}
                      className="w-full flex-1 p-2.5 rounded-lg bg-white text-black border border-slate-300 text-xs font-medium leading-relaxed"
                    />
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              `【${activeReplay.title}｜直播回放重點】\n時間：${formatRecDateTime(activeReplay.createdAt)}\n${replayNotesDraft}`
                            );
                            onShowToast('已複製回放摘要與章節清單');
                          } catch {
                            // ignore
                          }
                        }}
                        className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>複製摘要</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveReplayMeta()}
                        disabled={savingReplayMeta}
                        className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingReplayMeta ? '儲存中...' : '儲存筆記與章節'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Replay Archive Search & Filter Grid */}
          <div className="rounded-xl border border-slate-800 bg-[#10182A] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'civic', label: '政務直播與攝影回放' },
                    { id: 'favorite', label: '精選收藏' },
                    { id: 'all', label: '全部系統存檔' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReplayFilter(opt.id)}
                    className={`h-9 px-3.5 rounded-lg text-xs font-bold cursor-pointer ${
                      replayFilter === opt.id
                        ? 'bg-sky-500 text-[#0B0C0E]'
                        : 'bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[240px] flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={replaySearch}
                  onChange={(e) => setReplaySearch(e.target.value)}
                  placeholder="搜尋直播標題、服務處或地點..."
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-white text-black border border-slate-300 text-xs font-semibold"
                />
              </div>
            </div>

            {replaysLoading ? (
              <div className="py-10 text-center text-xs text-slate-400">
                正在讀取本機直播回放資料庫...
              </div>
            ) : filteredReplays.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 bg-[#0B111E] py-12 px-4 text-center space-y-3">
                <History className="w-9 h-9 text-slate-500 mx-auto" />
                <div className="text-sm font-extrabold text-white">目前尚無直播回放存檔</div>
                <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                  您可以回到「現場拍照與直播台」點選開始直播（系統會自動錄影並存檔），或直接點下方匯入既有直播影片檔案進行回放管理。
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSubView('studio')}
                    className="h-10 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#d89928] text-[#0B0C0E] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Radio className="w-4 h-4" />
                    <span>前往開播並自動存檔</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => videoImportRef.current?.click()}
                    className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-sky-400" />
                    <span>匯入直播影片檔案</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredReplays.map((rec) => {
                  const isPlaying = activeReplay?.id === rec.id;
                  const chapterCount = parseChaptersFromNotes(rec.notes || '').length;
                  return (
                    <article
                      key={rec.id}
                      className={`rounded-xl border overflow-hidden flex flex-col bg-[#0B111E] transition-colors ${
                        isPlaying ? 'border-sky-400' : 'border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div
                        onClick={() => void openReplayById(rec.id)}
                        className="relative aspect-video bg-black cursor-pointer group overflow-hidden"
                      >
                        {rec.thumbnailDataUrl ? (
                          <img
                            src={rec.thumbnailDataUrl}
                            alt={rec.title}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-slate-950">
                            <Film className="w-9 h-9 text-slate-600" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/35 group-hover:bg-black/20 flex items-center justify-center transition-colors">
                          <div className="w-12 h-12 rounded-full bg-sky-500/95 text-[#0B0C0E] flex items-center justify-center shadow-xl">
                            <Play className="w-5 h-5 ml-0.5" />
                          </div>
                        </div>
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/85 text-white text-[11px] font-mono tabular-nums">
                          {formatRecDuration(rec.durationSec)}
                        </span>
                        {isPlaying && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-sky-500 text-[#0B0C0E] text-[11px] font-extrabold">
                            正在回放
                          </span>
                        )}
                      </div>

                      <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                        <div className="space-y-1">
                          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                            <span className="text-sky-400 font-bold">{rec.sourceLabel}</span>
                            <span>·</span>
                            <span className="font-mono tabular-nums">
                              {formatRecDateTime(rec.createdAt)}
                            </span>
                          </div>
                          <h4 className="text-sm font-extrabold text-white line-clamp-1">
                            {rec.title}
                          </h4>
                          <div className="text-xs text-slate-400 flex items-center justify-between gap-2">
                            <span className="truncate">{rec.hostName}</span>
                            <span className="font-mono tabular-nums text-[11px] shrink-0">
                              {formatRecSize(rec.sizeBytes)}
                              {chapterCount > 0 ? ` · ${chapterCount} 章節` : ''}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-2 border-t border-slate-800/80">
                          <button
                            type="button"
                            onClick={() => void openReplayById(rec.id)}
                            className="h-8 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            <span>立即回放</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const full = await getSessionRecordingById(rec.id);
                              if (full) {
                                downloadSessionRecording(full);
                                onShowToast('已開始下載回放影片檔');
                              }
                            }}
                            className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>下載</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleReplayFavorite(rec)}
                            className={`h-8 px-2 rounded-lg border cursor-pointer ${
                              rec.favorite
                                ? 'bg-amber-950/60 border-amber-500/60 text-amber-300'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-amber-300'
                            }`}
                            title={rec.favorite ? '取消收藏' : '加入精選收藏'}
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteReplay(rec.id)}
                            className="h-8 px-2 rounded-lg bg-slate-900 hover:bg-rose-950/70 text-slate-400 hover:text-rose-300 ml-auto cursor-pointer"
                            title="刪除存檔"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Photo Lightbox Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="max-w-4xl w-full rounded-2xl bg-[#10182A] border border-slate-700 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white truncate">
                  {previewItem.title}
                </div>
                <div className="text-xs text-slate-400">
                  {previewItem.officeName} · {previewItem.location} · {previewItem.capturedAt}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[70vh]">
              <img
                src={previewItem.dataUrl}
                alt={previewItem.title}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            <div className="px-4 py-3 border-t border-slate-800 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleCopySocialCaption(previewItem)}
                className="h-9 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>複製 FB／LINE 貼文</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadMedia(previewItem)}
                className="h-9 px-3.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>下載存檔</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen QR Code Modal for Field Events */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-[#10182A] border border-slate-700 p-6 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-white">
                現場活動直播・鄉親掃碼同步看
              </span>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-400">
              {officeName || roleMeta.defaultOfficeName} · {activityTitle}
            </div>
            {qrDataUrl && (
              <div className="bg-white p-4 rounded-2xl inline-block mx-auto">
                <img src={qrDataUrl} alt="現場直播 QR Code" className="w-60 h-60 block" />
              </div>
            )}
            <div className="font-mono text-sm font-extrabold text-[#E5A93B]">{roomId}</div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleCopyLiveInvite}
                className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>複製 LINE 開播邀請</span>
              </button>
              {onOpenLiveRoom && (
                <button
                  type="button"
                  onClick={() => {
                    setShowQrModal(false);
                    stopCurrentStream();
                    onOpenLiveRoom(roomId);
                  }}
                  className="h-10 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>進入多人直播間</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cross-Platform Global Replay Center Modal */}
      <SessionReplayCenter
        mode="modal"
        open={showGlobalReplayModal}
        onClose={() => setShowGlobalReplayModal(false)}
        defaultFilter="civic_live"
      />
    </section>
  );
};
