/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Download, Play, Video, X } from 'lucide-react';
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

/**
 * Lightweight fullscreen video player modal that hydrates a LightBox video Blob
 * directly from local IndexedDB when a user taps a Play button on any system card
 * (Breakfast POS dish, Hair Salon service, or Member FiveStar workspace card).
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
    if (!videoMediaId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [videoMediaId, onClose]);

  if (!videoMediaId) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ? `播放影片：${title}` : '播放光匣影片'}
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/90 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl bg-[#15181F] border border-[#262B36] overflow-hidden shadow-2xl flex flex-col"
      >
        <div className="px-4 py-3 border-b border-[#262B36] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-rose-600/20 text-rose-400 flex items-center justify-center shrink-0">
              <Video className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                {title || item?.name || '光匣實拍影片播放'}
              </div>
              {item && (
                <div className="text-[11px] font-mono text-[#9CA3AF]">
                  {formatDuration(item.durationSec ?? 0)} · {item.aspectLabel} · {formatBytes(item.sizeBytes)}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {item && (
              <button
                type="button"
                onClick={() => triggerBlobDownload(item.blob, item.name)}
                className="h-9 px-3 rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#E5A93B]" />
                <span>下載影片</span>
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

        <div className="bg-black flex items-center justify-center min-h-[260px] max-h-[72vh] p-2">
          {loading ? (
            <div className="text-xs text-[#9CA3AF] flex items-center gap-2 py-12">
              <Play className="w-4 h-4 text-[#E5A93B] animate-pulse" />
              <span>正在載入影片檔案...</span>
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
              src={objectUrl}
              controls
              autoPlay
              playsInline
              className="max-w-full max-h-[68vh] rounded-lg bg-black"
            />
          )}
        </div>
      </div>
    </div>
  );
};
