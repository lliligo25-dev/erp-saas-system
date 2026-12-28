/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Free 100% Client-Side Session Recording Engine & IndexedDB Replay Archive Store.
 * Supports multi-stream Canvas composition (local + remote WebRTC streams) +
 * Web Audio API mixing + MediaRecorder + local IndexedDB persistence.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export type SessionRecordingSourceType =
  | 'boardroom'
  | 'live_room'
  | 'shopping_live'
  | 'senior_call'
  | 'civic_live';

export interface SessionRecordingRecord {
  id: string;
  title: string;
  sourceType: SessionRecordingSourceType;
  sourceLabel: string;
  roomId: string;
  hostName: string;
  participantNames: string[];
  createdAt: string; // ISO string
  durationSec: number;
  sizeBytes: number;
  mimeType: string;
  width: number;
  height: number;
  qualityLabel?: string;
  favorite: boolean;
  notes: string;
  thumbnailDataUrl: string;
  blob: Blob;
}

export type SessionRecordingMeta = Omit<SessionRecordingRecord, 'blob'>;

export interface RecordingVideoSource {
  id: string;
  label: string;
  stream: MediaStream;
  mirror?: boolean;
  isPrimary?: boolean;
}

export interface StartSessionRecordingOptions {
  title: string;
  sourceType: SessionRecordingSourceType;
  roomId: string;
  hostName: string;
  participantNames?: string[];
}

const DB_NAME = 'ais_session_recordings_v1';
const DB_VERSION = 1;
const STORE_NAME = 'recordings';
const RECORDINGS_EVENT = 'ais:session-recordings-updated';

export const SOURCE_TYPE_LABELS: Record<SessionRecordingSourceType, string> = {
  boardroom: '視訊通話會議',
  live_room: '即時直播間',
  shopping_live: '購物直播間',
  senior_call: '親友視訊通話',
  civic_live: '政務活動直播',
};

function notifyRecordingsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(RECORDINGS_EVENT));
  }
}

export function subscribeSessionRecordings(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener();
  window.addEventListener(RECORDINGS_EVENT, handler);
  return () => window.removeEventListener(RECORDINGS_EVENT, handler);
}

function openRecordingsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('此瀏覽器不支援本機 IndexedDB 存檔'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('sourceType', 'sourceType', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('無法開啟錄影資料庫'));
  });
}

export async function saveSessionRecording(record: SessionRecordingRecord): Promise<void> {
  const db = await openRecordingsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('儲存錄影檔失敗'));
  });
  db.close();
  notifyRecordingsChanged();
}

export async function listSessionRecordings(): Promise<SessionRecordingMeta[]> {
  try {
    const db = await openRecordingsDb();
    const rows = await new Promise<SessionRecordingRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result || []) as SessionRecordingRecord[]);
      req.onerror = () => reject(req.error || new Error('讀取錄影清單失敗'));
    });
    db.close();
    return rows
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map(({ blob: _blob, ...meta }) => meta);
  } catch {
    return [];
  }
}

export async function getSessionRecordingById(
  id: string
): Promise<SessionRecordingRecord | null> {
  try {
    const db = await openRecordingsDb();
    const row = await new Promise<SessionRecordingRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as SessionRecordingRecord | undefined);
      req.onerror = () => reject(req.error || new Error('讀取錄影檔失敗'));
    });
    db.close();
    return row || null;
  } catch {
    return null;
  }
}

export async function updateSessionRecordingMeta(
  id: string,
  patch: Partial<Pick<SessionRecordingRecord, 'title' | 'favorite' | 'notes'>>
): Promise<SessionRecordingMeta | null> {
  const existing = await getSessionRecordingById(id);
  if (!existing) return null;
  const updated: SessionRecordingRecord = {
    ...existing,
    ...patch,
    title: patch.title !== undefined ? patch.title.trim() || existing.title : existing.title,
  };
  await saveSessionRecording(updated);
  const { blob: _blob, ...meta } = updated;
  return meta;
}

export async function deleteSessionRecording(id: string): Promise<void> {
  const db = await openRecordingsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('刪除錄影檔失敗'));
  });
  db.close();
  notifyRecordingsChanged();
}

export function formatRecDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatRecSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatRecDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}/${mm}/${dd} ${hh}:${min}`;
  } catch {
    return iso;
  }
}

export function getExtensionFromMime(mimeType: string): string {
  const lower = (mimeType || '').toLowerCase();
  if (lower.includes('mp4')) return 'mp4';
  if (lower.includes('ogg')) return 'ogv';
  return 'webm';
}

export function downloadSessionRecording(record: Pick<SessionRecordingRecord, 'title' | 'roomId' | 'createdAt' | 'mimeType' | 'blob'>): void {
  const ext = getExtensionFromMime(record.mimeType);
  const safeTitle = (record.title || 'session-replay')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .slice(0, 42);
  const dateTag = record.createdAt.slice(0, 16).replace('T', '_').replace(/:/g, '-');
  const filename = `${safeTitle}_${record.roomId || 'room'}_${dateTag}.${ext}`;
  const url = URL.createObjectURL(record.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function pickBestRecordingMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/webm;codecs=vp8,opus',
    'video/mp4',
    'video/webm',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // ignore unsupported check
    }
  }
  return '';
}

function resolveHdCanvasDimensions(sources: RecordingVideoSource[]): {
  width: number;
  height: number;
  qualityLabel: string;
} {
  // Single portrait stream (e.g. mobile/tablet vertical live) -> crisp 1080x1920 Vertical Full HD
  if (sources.length === 1) {
    const vTrack = sources[0].stream.getVideoTracks().find((t) => t.readyState === 'live');
    const settings = vTrack?.getSettings ? vTrack.getSettings() : undefined;
    const sw = settings?.width || 0;
    const sh = settings?.height || 0;
    if (sh > sw && sh > 0 && sw > 0) {
      return { width: 1080, height: 1920, qualityLabel: '1080p 直式高清' };
    }
  }
  // Desktop, Laptop, Tablet, or Multi-Stream Call -> crisp 1920x1080 Full HD
  return { width: 1920, height: 1080, qualityLabel: '1080p Full HD 高清' };
}

function captureHdThumbnail(canvas: HTMLCanvasElement): string {
  try {
    const isPortrait = canvas.height > canvas.width;
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = isPortrait ? 540 : 960;
    thumbCanvas.height = isPortrait ? 960 : 540;
    const tctx = thumbCanvas.getContext('2d');
    if (!tctx) return '';
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    return thumbCanvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return '';
  }
}

function drawCoverVideo(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  mirror: boolean
): void {
  const vw = video.videoWidth || 0;
  const vh = video.videoHeight || 0;
  if (vw <= 0 || vh <= 0) return;

  const srcRatio = vw / vh;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (srcRatio > dstRatio) {
    sw = vh * dstRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / dstRatio;
    sy = (vh - sh) / 2;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  if (mirror) {
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, dw, dh);
  } else {
    ctx.drawImage(video, sx, sy, sw, sh, dx, dy, dw, dh);
  }
  ctx.restore();
}

export interface UseSessionRecorderReturn {
  isRecording: boolean;
  isPaused: boolean;
  elapsedSec: number;
  saving: boolean;
  error: string | null;
  lastSaved: SessionRecordingMeta | null;
  clearLastSaved: () => void;
  clearError: () => void;
  startRecording: (options: StartSessionRecordingOptions) => Promise<boolean>;
  pauseOrResumeRecording: () => void;
  stopAndSaveRecording: () => Promise<SessionRecordingMeta | null>;
}

/**
 * Multi-stream live recorder hook:
 * Continuously composites up to 6 active WebRTC video streams onto a 1280x720 HD canvas
 * and mixes all local + remote audio tracks via Web Audio API into a single downloadable
 * and locally-archived replay file in IndexedDB.
 */
export function useSessionRecorder(
  getSources: () => RecordingVideoSource[]
): UseSessionRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<SessionRecordingMeta | null>(null);

  const getSourcesRef = useRef(getSources);
  getSourcesRef.current = getSources;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const metaRef = useRef<StartSessionRecordingOptions | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedAccumRef = useRef<number>(0);
  const pauseStartedAtRef = useRef<number | null>(null);
  const rafTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElementsRef = useRef<Map<string, { video: HTMLVideoElement; streamId: string }>>(
    new Map()
  );
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const connectedAudioTrackIdsRef = useRef<Set<string>>(new Set());
  const posterDataUrlRef = useRef<string>('');
  const qualityLabelRef = useRef<string>('1080p Full HD 高清');
  const stopPromiseResolveRef = useRef<((saved: SessionRecordingMeta | null) => void) | null>(null);

  const cleanupInternals = useCallback(() => {
    if (rafTimerRef.current !== null) {
      window.clearInterval(rafTimerRef.current);
      rafTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    videoElementsRef.current.forEach(({ video }) => {
      try {
        video.pause();
        video.srcObject = null;
      } catch {
        // ignore
      }
    });
    videoElementsRef.current.clear();
    connectedAudioTrackIdsRef.current.clear();
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    audioDestRef.current = null;
    canvasRef.current = null;
    recorderRef.current = null;
  }, []);

  const syncAudioTracks = useCallback((sources: RecordingVideoSource[]) => {
    const audioCtx = audioCtxRef.current;
    const dest = audioDestRef.current;
    if (!audioCtx || !dest) return;

    for (const src of sources) {
      const audioTracks = src.stream.getAudioTracks().filter((t) => t.readyState === 'live');
      for (const track of audioTracks) {
        if (connectedAudioTrackIdsRef.current.has(track.id)) continue;
        try {
          const singleAudioStream = new MediaStream([track]);
          const node = audioCtx.createMediaStreamSource(singleAudioStream);
          node.connect(dest);
          connectedAudioTrackIdsRef.current.add(track.id);
        } catch {
          // ignore track connect error
        }
      }
    }
  }, []);

  const renderCompositeFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const sources = getSourcesRef
      .current()
      .filter((s) => s.stream && s.stream.getTracks().some((t) => t.readyState === 'live'))
      .slice(0, 6);

    syncAudioTracks(sources);

    // Sync hidden <video> elements
    const activeIds = new Set(sources.map((s) => s.id));
    videoElementsRef.current.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        try {
          entry.video.pause();
          entry.video.srcObject = null;
        } catch {
          // ignore
        }
        videoElementsRef.current.delete(id);
      }
    });

    for (const src of sources) {
      const existing = videoElementsRef.current.get(src.id);
      if (!existing || existing.streamId !== src.stream.id) {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.autoplay = true;
        video.srcObject = src.stream;
        void video.play().catch(() => {});
        videoElementsRef.current.set(src.id, { video, streamId: src.stream.id });
      }
    }

    // Background slate
    ctx.fillStyle = '#0B0F19';
    ctx.fillRect(0, 0, W, H);

    const count = sources.length;
    if (count === 0) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Full HD 高清錄影進行中 · 等待畫面訊號...', W / 2, H / 2);
      ctx.textAlign = 'left';
    } else {
      const isPortraitCanvas = H > W;
      const cols = count === 1 ? 1 : isPortraitCanvas ? (count <= 2 ? 1 : 2) : count <= 4 ? 2 : 3;
      const rows = Math.ceil(count / cols);
      const gap = count === 1 ? 0 : 10;
      const cellW = Math.floor((W - gap * (cols + 1)) / cols);
      const cellH = Math.floor((H - gap * (rows + 1)) / rows);

      sources.forEach((src, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = gap + col * (cellW + gap);
        const y = gap + row * (cellH + gap);

        ctx.fillStyle = '#111827';
        ctx.fillRect(x, y, cellW, cellH);

        const entry = videoElementsRef.current.get(src.id);
        const hasLiveVideo =
          entry &&
          entry.video.readyState >= 2 &&
          entry.video.videoWidth > 0 &&
          src.stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled);

        if (hasLiveVideo && entry) {
          drawCoverVideo(ctx, entry.video, x, y, cellW, cellH, Boolean(src.mirror));
        } else {
          // Audio-only / camera-off avatar tile
          ctx.fillStyle = '#1E293B';
          ctx.beginPath();
          ctx.arc(x + cellW / 2, y + cellH / 2 - 18, 56, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F8FAFC';
          ctx.font = '700 44px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText((src.label || '來').slice(0, 1), x + cellW / 2, y + cellH / 2 - 2);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '500 22px system-ui, -apple-system, sans-serif';
          ctx.fillText('高清語音收音中', x + cellW / 2, y + cellH / 2 + 68);
          ctx.textAlign = 'left';
        }

        // Subtle label scrim at bottom-left of tile
        const labelText = src.label || '與會者';
        ctx.font = '600 24px system-ui, -apple-system, sans-serif';
        const tw = Math.min(cellW - 36, ctx.measureText(labelText).width + 28);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.fillRect(x + 16, y + cellH - 54, tw, 38);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(labelText, x + 30, y + cellH - 27, cellW - 56);
      });
    }

    // Subtle top-right timestamp watermark
    const nowStr = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    const titleStr = metaRef.current?.title || '高清錄影存檔';
    const stamp = `${titleStr.slice(0, 18)} · HD 1080p · ${nowStr}`;
    ctx.font = '600 20px monospace';
    const sw = ctx.measureText(stamp).width + 28;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.fillRect(W - sw - 18, 16, sw, 34);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(stamp, W - sw - 4, 40);

    // Capture crisp HD thumbnail once real video frame renders
    if (!posterDataUrlRef.current && count > 0) {
      const anyReady = sources.some((s) => {
        const entry = videoElementsRef.current.get(s.id);
        return entry && entry.video.readyState >= 2 && entry.video.videoWidth > 0;
      });
      if (anyReady) {
        posterDataUrlRef.current = captureHdThumbnail(canvas);
      }
    }
  }, [syncAudioTracks]);

  const startRecording = useCallback(
    async (options: StartSessionRecordingOptions): Promise<boolean> => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        return true;
      }
      setError(null);
      if (typeof MediaRecorder === 'undefined') {
        setError('目前瀏覽器不支援錄影功能，請使用 Chrome、Edge 或最新版 Safari。');
        return false;
      }

      const initialSources = getSourcesRef
        .current()
        .filter((s) => s.stream && s.stream.getTracks().some((t) => t.readyState === 'live'));
      if (initialSources.length === 0) {
        setError('目前尚無可錄製的鏡頭或音訊串流，請先開啟鏡頭或進入現場後再按錄影。');
        return false;
      }

      try {
        const hdSpec = resolveHdCanvasDimensions(initialSources);
        const canvas = document.createElement('canvas');
        canvas.width = hdSpec.width;
        canvas.height = hdSpec.height;
        canvasRef.current = canvas;
        qualityLabelRef.current = hdSpec.qualityLabel;
        metaRef.current = options;
        posterDataUrlRef.current = '';
        chunksRef.current = [];

        // Setup Web Audio API mixer (collects both local + remote voices)
        const AudioCtxCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtxCtor) {
          const audioCtx = new AudioCtxCtor();
          if (audioCtx.state === 'suspended') {
            await audioCtx.resume().catch(() => {});
          }
          const dest = audioCtx.createMediaStreamDestination();
          audioCtxRef.current = audioCtx;
          audioDestRef.current = dest;
          connectedAudioTrackIdsRef.current.clear();
          syncAudioTracks(initialSources);
        }

        // Draw first Full HD frame immediately before captureStream
        renderCompositeFrame();

        // 30fps Full HD capture across Mobile, Tablet, Laptop, Desktop
        const canvasStream = canvas.captureStream(30);
        const mixedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
        if (audioDestRef.current) {
          mixedTracks.push(...audioDestRef.current.stream.getAudioTracks());
        } else {
          const fallbackAudio = initialSources
            .flatMap((s) => s.stream.getAudioTracks())
            .filter((t) => t.readyState === 'live')[0];
          if (fallbackAudio) mixedTracks.push(fallbackAudio);
        }

        const combinedStream = new MediaStream(mixedTracks);
        const mimeType = pickBestRecordingMimeType();
        const isMobileScreen =
          typeof window !== 'undefined' && window.innerWidth < 768;
        const targetVideoBps = isMobileScreen ? 5_000_000 : 6_000_000;

        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(
            combinedStream,
            mimeType
              ? {
                  mimeType,
                  videoBitsPerSecond: targetVideoBps,
                  audioBitsPerSecond: 192_000,
                }
              : { videoBitsPerSecond: targetVideoBps, audioBitsPerSecond: 192_000 }
          );
        } catch {
          // Graceful fallback if mobile Safari/browser rejects custom bitrate options
          recorder = mimeType
            ? new MediaRecorder(combinedStream, { mimeType })
            : new MediaRecorder(combinedStream);
        }

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = async () => {
          setSaving(true);
          const finalMime = recorder.mimeType || mimeType || 'video/webm';
          const blob = new Blob(chunksRef.current, { type: finalMime });
          const finalDuration = Math.max(
            1,
            Math.round(
              (Date.now() - startTimeRef.current - pausedAccumRef.current) / 1000
            )
          );

          // Final fallback HD thumbnail from last frame if none captured earlier
          if (!posterDataUrlRef.current && canvasRef.current) {
            posterDataUrlRef.current = captureHdThumbnail(canvasRef.current);
          }

          const finalW = canvasRef.current?.width || hdSpec.width;
          const finalH = canvasRef.current?.height || hdSpec.height;
          const opt = metaRef.current || options;
          const record: SessionRecordingRecord = {
            id: `REC-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            title: opt.title.trim() || `${SOURCE_TYPE_LABELS[opt.sourceType]}高清錄影`,
            sourceType: opt.sourceType,
            sourceLabel: SOURCE_TYPE_LABELS[opt.sourceType],
            roomId: opt.roomId || 'LOCAL',
            hostName: opt.hostName || '主持人',
            participantNames: opt.participantNames || [],
            createdAt: new Date().toISOString(),
            durationSec: finalDuration,
            sizeBytes: blob.size,
            mimeType: finalMime,
            width: finalW,
            height: finalH,
            qualityLabel: qualityLabelRef.current || '1080p Full HD 高清',
            favorite: false,
            notes: '',
            thumbnailDataUrl: posterDataUrlRef.current,
            blob,
          };

          cleanupInternals();
          setIsRecording(false);
          setIsPaused(false);
          setElapsedSec(0);

          let savedMeta: SessionRecordingMeta | null = null;
          if (blob.size > 0) {
            try {
              await saveSessionRecording(record);
              const { blob: _b, ...meta } = record;
              savedMeta = meta;
              setLastSaved(meta);
            } catch (err) {
              setError(
                err instanceof Error ? err.message : '本機儲存空間不足，無法存檔錄影。'
              );
            }
          } else {
            setError('錄影時間過短，未擷取到有效畫面。');
          }

          setSaving(false);
          if (stopPromiseResolveRef.current) {
            stopPromiseResolveRef.current(savedMeta);
            stopPromiseResolveRef.current = null;
          }
        };

        recorder.onerror = () => {
          setError('錄影過程發生編碼錯誤，請重新開始錄影。');
          cleanupInternals();
          setIsRecording(false);
          setIsPaused(false);
          setElapsedSec(0);
        };

        recorderRef.current = recorder;
        startTimeRef.current = Date.now();
        pausedAccumRef.current = 0;
        pauseStartedAtRef.current = null;
        setElapsedSec(0);
        setIsPaused(false);
        setIsRecording(true);

        // 30fps HD compositor loop (uses setInterval so recording stays steady even in background tabs)
        rafTimerRef.current = window.setInterval(() => {
          if (recorderRef.current?.state === 'recording') {
            renderCompositeFrame();
          }
        }, 33);

        tickTimerRef.current = window.setInterval(() => {
          if (recorderRef.current?.state === 'recording') {
            const secs = Math.max(
              0,
              Math.floor((Date.now() - startTimeRef.current - pausedAccumRef.current) / 1000)
            );
            setElapsedSec(secs);
          }
        }, 500);

        recorder.start(1000);
        return true;
      } catch (err) {
        cleanupInternals();
        setIsRecording(false);
        setError(err instanceof Error ? err.message : '無法啟動錄影，請確認瀏覽器權限。');
        return false;
      }
    },
    [cleanupInternals, renderCompositeFrame, syncAudioTracks]
  );

  const pauseOrResumeRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec) return;
    try {
      if (rec.state === 'recording') {
        rec.pause();
        pauseStartedAtRef.current = Date.now();
        setIsPaused(true);
      } else if (rec.state === 'paused') {
        rec.resume();
        if (pauseStartedAtRef.current !== null) {
          pausedAccumRef.current += Date.now() - pauseStartedAtRef.current;
          pauseStartedAtRef.current = null;
        }
        setIsPaused(false);
      }
    } catch {
      // ignore if browser doesn't support pause
    }
  }, []);

  const stopAndSaveRecording = useCallback(async (): Promise<SessionRecordingMeta | null> => {
    const rec = recorderRef.current;
    if (!rec || rec.state === 'inactive') return null;
    if (pauseStartedAtRef.current !== null) {
      pausedAccumRef.current += Date.now() - pauseStartedAtRef.current;
      pauseStartedAtRef.current = null;
    }
    return new Promise<SessionRecordingMeta | null>((resolve) => {
      stopPromiseResolveRef.current = resolve;
      try {
        rec.stop();
      } catch {
        stopPromiseResolveRef.current = null;
        cleanupInternals();
        setIsRecording(false);
        setIsPaused(false);
        resolve(null);
      }
    });
  }, [cleanupInternals]);

  useEffect(() => {
    return () => {
      const rec = recorderRef.current;
      if (rec && rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      } else {
        cleanupInternals();
      }
    };
  }, [cleanupInternals]);

  return {
    isRecording,
    isPaused,
    elapsedSec,
    saving,
    error,
    lastSaved,
    clearLastSaved: () => setLastSaved(null),
    clearError: () => setError(null),
    startRecording,
    pauseOrResumeRecording,
    stopAndSaveRecording,
  };
}
