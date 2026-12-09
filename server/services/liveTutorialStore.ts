/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type TutorialCategory =
  | 'tri_engine'
  | 'quality_1080p'
  | 'cohost'
  | 'qrcode_mall'
  | 'boardroom_ai'
  | 'compliance';

export type TutorialSourceType = 'youtube' | 'mp4';

export interface CustomTutorialVideo {
  videoId: string;
  title: string;
  category: TutorialCategory;
  sourceType: TutorialSourceType;
  sourceUrl: string;
  embedUrl: string;
  youtubeId?: string;
  durationLabel: string;
  summary: string;
  pinned: boolean;
  publishedBy: string;
  createdAt: string;
  updatedAt: string;
}

interface PersistedTutorialsState {
  videos: CustomTutorialVideo[];
}

const VALID_CATEGORIES: ReadonlySet<TutorialCategory> = new Set([
  'tri_engine',
  'quality_1080p',
  'cohost',
  'qrcode_mall',
  'boardroom_ai',
  'compliance',
]);

const SAFE_YT_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const DATA_DIR = path.resolve(process.cwd(), '.erp-server-data');
const DATA_FILE = path.join(DATA_DIR, 'live-tutorial-videos.json');

function sanitizeText(raw: unknown, maxLen: number): string {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(lower) || /^192\.168\./.test(lower) || /^169\.254\./.test(lower)) {
    return true;
  }
  const m172 = lower.match(/^172\.(\d{1,3})\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function parseSafeTutorialMediaUrl(rawUrl: unknown):
  | {
      ok: true;
      sourceType: TutorialSourceType;
      sourceUrl: string;
      embedUrl: string;
      youtubeId?: string;
    }
  | { ok: false; error: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: '請輸入 YouTube 影片網址或 HTTPS MP4／WebM 影片連結' };
  }

  // Allow pasting a raw 11-char YouTube ID directly
  if (SAFE_YT_ID_REGEX.test(trimmed)) {
    return {
      ok: true,
      sourceType: 'youtube',
      sourceUrl: `https://www.youtube.com/watch?v=${trimmed}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${trimmed}?rel=0&modestbranding=1`,
      youtubeId: trimmed,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: '網址格式不正確，請貼上完整的 https:// 影片網址' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: '基於瀏覽器安全規範，影片連結必須為 https:// 加密網址' };
  }

  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { ok: false, error: '不允許填入本機或內網位址作為公開教學影片來源' };
  }

  const host = parsed.hostname.toLowerCase();
  if (ALLOWED_YT_HOSTS.has(host)) {
    let ytId = '';
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      ytId = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/watch')) {
      ytId = parsed.searchParams.get('v') || '';
    } else {
      const segs = parsed.pathname.split('/').filter(Boolean);
      if (
        segs.length >= 2 &&
        (segs[0] === 'embed' || segs[0] === 'shorts' || segs[0] === 'live')
      ) {
        ytId = segs[1];
      }
    }

    if (!SAFE_YT_ID_REGEX.test(ytId)) {
      return {
        ok: false,
        error: '無法辨識 YouTube 影片代碼，請貼上標準 watch?v=、youtu.be/ 或 live/ 連結',
      };
    }

    return {
      ok: true,
      sourceType: 'youtube',
      sourceUrl: `https://www.youtube.com/watch?v=${ytId}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1`,
      youtubeId: ytId,
    };
  }

  // Otherwise validate direct MP4 / WebM / M4V / OGG / MOV video URL
  const pathnameLower = parsed.pathname.toLowerCase();
  const looksLikeDirectVideo =
    /\.(mp4|webm|m4v|mov|ogg)(\?.*)?$/i.test(pathnameLower) ||
    parsed.searchParams.get('format') === 'mp4';

  if (!looksLikeDirectVideo) {
    return {
      ok: false,
      error: '僅支援 YouTube 網址或 .mp4 / .webm / .mov 直連影片網址（https://）',
    };
  }

  return {
    ok: true,
    sourceType: 'mp4',
    sourceUrl: parsed.toString(),
    embedUrl: parsed.toString(),
  };
}

class LiveTutorialStore {
  private videos: CustomTutorialVideo[] = [];

  constructor() {
    this.loadFromDisk();
  }

  private loadFromDisk() {
    try {
      if (!fs.existsSync(DATA_FILE)) return;
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedTutorialsState>;
      if (Array.isArray(parsed.videos)) {
        this.videos = parsed.videos.filter(
          (v): v is CustomTutorialVideo =>
            Boolean(v) &&
            typeof v.videoId === 'string' &&
            typeof v.title === 'string' &&
            typeof v.embedUrl === 'string'
        );
      }
    } catch {
      this.videos = [];
    }
  }

  private saveToDisk() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const payload: PersistedTutorialsState = { videos: this.videos };
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tmp, DATA_FILE);
    } catch {
      // Ignore disk write failure in read-only environments
    }
  }

  listVideos(): CustomTutorialVideo[] {
    return [...this.videos].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  createVideo(input: {
    title: unknown;
    category: unknown;
    url: unknown;
    durationLabel: unknown;
    summary: unknown;
    pinned?: unknown;
    publishedBy: string;
  }): { ok: true; video: CustomTutorialVideo } | { ok: false; error: string } {
    const title = sanitizeText(input.title, 80);
    if (title.length < 2) {
      return { ok: false, error: '請填寫教學影片標題（至少 2 個字）' };
    }

    const rawCat = String(input.category || 'tri_engine') as TutorialCategory;
    const category: TutorialCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : 'tri_engine';

    const parsedMedia = parseSafeTutorialMediaUrl(input.url);
    if (!parsedMedia.ok) {
      return parsedMedia;
    }

    const durationLabel = sanitizeText(input.durationLabel, 24) || '自訂影片';
    const summary =
      sanitizeText(input.summary, 240) ||
      '總部官方實錄教學影片，直播主與高管會員可直接線上播放觀看。';

    const now = new Date().toISOString();
    const video: CustomTutorialVideo = {
      videoId: `TUT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      title,
      category,
      sourceType: parsedMedia.sourceType,
      sourceUrl: parsedMedia.sourceUrl,
      embedUrl: parsedMedia.embedUrl,
      youtubeId: parsedMedia.youtubeId,
      durationLabel,
      summary,
      pinned: Boolean(input.pinned),
      publishedBy: sanitizeText(input.publishedBy, 40) || '總部教育中心',
      createdAt: now,
      updatedAt: now,
    };

    this.videos.unshift(video);
    if (this.videos.length > 100) {
      this.videos = this.videos.slice(0, 100);
    }
    this.saveToDisk();
    return { ok: true, video };
  }

  updateVideo(
    videoId: string,
    patch: {
      title?: unknown;
      category?: unknown;
      url?: unknown;
      durationLabel?: unknown;
      summary?: unknown;
      pinned?: unknown;
    }
  ): { ok: true; video: CustomTutorialVideo } | { ok: false; error: string } {
    const idx = this.videos.findIndex((v) => v.videoId === videoId);
    if (idx < 0) {
      return { ok: false, error: '找不到指定的教學影片' };
    }
    const current = this.videos[idx];
    const next: CustomTutorialVideo = { ...current };

    if (patch.title !== undefined) {
      const title = sanitizeText(patch.title, 80);
      if (title.length < 2) return { ok: false, error: '標題至少需要 2 個字' };
      next.title = title;
    }
    if (patch.category !== undefined) {
      const rawCat = String(patch.category) as TutorialCategory;
      if (VALID_CATEGORIES.has(rawCat)) next.category = rawCat;
    }
    if (patch.url !== undefined && String(patch.url).trim()) {
      const parsedMedia = parseSafeTutorialMediaUrl(patch.url);
      if (!parsedMedia.ok) return parsedMedia;
      next.sourceType = parsedMedia.sourceType;
      next.sourceUrl = parsedMedia.sourceUrl;
      next.embedUrl = parsedMedia.embedUrl;
      next.youtubeId = parsedMedia.youtubeId;
    }
    if (patch.durationLabel !== undefined) {
      next.durationLabel = sanitizeText(patch.durationLabel, 24) || '自訂影片';
    }
    if (patch.summary !== undefined) {
      next.summary = sanitizeText(patch.summary, 240);
    }
    if (patch.pinned !== undefined) {
      next.pinned = Boolean(patch.pinned);
    }

    next.updatedAt = new Date().toISOString();
    this.videos[idx] = next;
    this.saveToDisk();
    return { ok: true, video: next };
  }

  deleteVideo(videoId: string): { ok: true } | { ok: false; error: string } {
    const idx = this.videos.findIndex((v) => v.videoId === videoId);
    if (idx < 0) {
      return { ok: false, error: '找不到指定的教學影片' };
    }
    this.videos.splice(idx, 1);
    this.saveToDisk();
    return { ok: true };
  }
}

export const liveTutorialStore = new LiveTutorialStore();
