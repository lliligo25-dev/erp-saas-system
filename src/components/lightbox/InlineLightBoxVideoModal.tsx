/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Download, Maximize2, Play, Sparkles, Video, X } from 'lucide-react';
import {
  formatBytes,
  formatDuration,
  LightBoxMediaItem,
  triggerBlobDownload,
} from '../../services/lightBoxMediaStore';
import { loadLightBoxMediaById } from '../../services/lightBoxErpRouter';

interface InlineLightBoxVideoModalProps {
  videoMediaId: string | null;
  title?: string;
  onClose: () => void;
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 2];

/**
 * Full-HD cross-device video player modal (Mobile / Tablet / Laptop / Desktop)
 * that hydrates a LightBox video Blob directly from local IndexedDB.
 */
export const InlineLightBoxVideoModal: React.FC<InlineLightBoxVideoModalProps> = ({
  videoMediaId,
  title,
  onClose,
}) => {
  const [item, setItem] = useState<LightBoxMediaItem | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [hdClarityBoost, setHdClarityBoost] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!videoMediaId) {
      setItem(null);
      setObjectUrl(null);
      setNotFound(false);
      return;
    }

    let alive = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setNotFound(false);
    setPlaybackRate(1);

    loadLightBoxMediaById(videoMediaId)
      .then((found) => {
        if (!alive) return;
        setLoading(false);
        if (!found || !found.blob) {
          setNotFound(true);
          return;
        }
        setItem(found);
        createdUrl = URL.createObjectURL(found.blob);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (!alive) return;
        setLoading(false);
        setNotFound(true);
      });

    return () => {
      alive = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [videoMediaId]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, objectUrl]);

  useEffect(() => {
    if (!videoMediaId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [videoMediaId, onClose]);

  const handleFullscreen = () => {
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

  if (!videoMediaId) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ? `播放高清影片：${title}` : '播放光匣高清影片'}
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/90 flex items-center justify-center p-2 sm:p-4 lg:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl rounded-2xl bg-[#15181F] border border-[#262B36] overflow-hidden shadow-2xl flex flex-col"
      >
        <div className="px-3.5 sm:px-4 py-3 border-b border-[#262B36] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-rose-600/20 text-rose-400 flex items-center justify-center shrink-0">
              <Video className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                {title || item?.name || '光匣高清影片播放'}
              </div>
              {item && (
                <div className="text-[11px] font-mono tabular-nums text-[#9CA3AF]">
                  {formatDuration(item.durationSec ?? 0)} · {item.width}×{item.height} 高清 ·{' '}
                  {item.aspectLabel} · {formatBytes(item.sizeBytes)}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setHdClarityBoost((v) => !v)}
              className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                hdClarityBoost
                  ? 'bg-emerald-600/25 border-emerald-400/70 text-emerald-200'
                  : 'bg-[#0B0C0E] border-[#262B36] text-slate-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{hdClarityBoost ? '高清增強' : '原片'}</span>
            </button>

            <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0B0C0E] border border-[#262B36]">
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setPlaybackRate(spd)}
                  className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums cursor-pointer ${
                    playbackRate === spd
                      ? 'bg-[#E5A93B] text-[#0B0C0E] font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            {objectUrl && (
              <button
                type="button"
                onClick={handleFullscreen}
                className="h-9 px-2.5 rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>全銀幕</span>
              </button>
            )}

            {item && (
              <button
                type="button"
                onClick={() => triggerBlobDownload(item.blob, item.name)}
                className="h-9 px-3 rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>下載高清檔</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉播放器"
              className="w-9 h-9 rounded-lg bg-[#0B0C0E] hover:bg-rose-600 border border-[#262B36] text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-black flex items-center justify-center min-h-[260px] max-h-[78dvh] p-1 sm:p-2">
          {loading ? (
            <div className="text-xs text-[#9CA3AF] flex items-center gap-2 py-12">
              <Play className="w-4 h-4 text-[#E5A93B] animate-pulse" />
              <span>正在載入高清影片檔案...</span>
            </div>
          ) : notFound || !objectUrl ? (
            <div className="text-center p-6 space-y-1.5">
              <div className="text-sm font-bold text-white">本機暫存已找不到此原始影片檔</div>
              <p className="text-xs text-[#9CA3AF]">
                影片原始檔儲存在拍攝當下這台裝置的瀏覽器離線暫存庫中，若已清空暫存或更換裝置則僅保留縮圖。
              </p>
            </div>
          ) : (
            <video
              ref={videoRef}
              src={objectUrl}
              controls
              autoPlay
              playsInline
              preload="auto"
              style={
                hdClarityBoost
                  ? { filter: 'contrast(1.05) saturate(1.05) brightness(1.01)' }
                  : undefined
              }
              className="w-full max-h-[72dvh] sm:max-h-[75vh] object-contain rounded-lg bg-black"
            />
          )}
        </div>
      </div>
    </div>
  );
};
