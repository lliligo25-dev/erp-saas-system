/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Download, Play, Trash2, Video, X } from 'lucide-react';
import {
  listSystemLightBoxAttachments,
  loadLightBoxMediaById,
  removeSystemLightBoxAttachment,
  subscribeSystemLightBoxAttachments,
  SystemLightBoxAttachment,
} from '../../services/lightBoxErpRouter';
import {
  formatBytes,
  formatDuration,
  formatMediaTime,
  triggerBlobDownload,
} from '../../services/lightBoxMediaStore';

interface SystemLightBoxShowcaseStripProps {
  systemId: string;
  systemLabel: string;
  onOpenLightBox: () => void;
  isLightTheme?: boolean;
  compact?: boolean;
}

export const SystemLightBoxShowcaseStrip: React.FC<SystemLightBoxShowcaseStripProps> = ({
  systemId,
  systemLabel,
  onOpenLightBox,
  isLightTheme = false,
  compact = false,
}) => {
  const [items, setItems] = useState<SystemLightBoxAttachment[]>(() =>
    listSystemLightBoxAttachments(systemId)
  );
  const [previewAttachment, setPreviewAttachment] = useState<SystemLightBoxAttachment | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);

  useEffect(() => {
    const refresh = () => setItems(listSystemLightBoxAttachments(systemId));
    refresh();
    return subscribeSystemLightBoxAttachments(refresh);
  }, [systemId]);

  useEffect(() => {
    if (!previewAttachment) {
      setPreviewObjectUrl(null);
      setPreviewBlob(null);
      return;
    }
    let active = true;
    let createdUrl: string | null = null;
    loadLightBoxMediaById(previewAttachment.mediaId).then((fullItem) => {
      if (!active) return;
      if (fullItem?.blob) {
        createdUrl = URL.createObjectURL(fullItem.blob);
        setPreviewObjectUrl(createdUrl);
        setPreviewBlob(fullItem.blob);
      } else {
        setPreviewObjectUrl(previewAttachment.thumbnailDataUrl);
        setPreviewBlob(null);
      }
    });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [previewAttachment]);

  useEffect(() => {
    if (!previewAttachment) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewAttachment(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewAttachment]);

  const cardSurface = isLightTheme
    ? 'bg-[#ffffff] border-[#cbd5e1] text-[#000000] font-sans'
    : 'bg-[#15181F] border-[#262B36] text-[#F3F4F6]';

  const mutedText = isLightTheme ? 'text-[#334155] font-bold' : 'text-[#9CA3AF]';

  return (
    <>
      <section className={`rounded-xl border ${cardSurface} ${compact ? 'p-3' : 'p-3.5 sm:p-4'} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-black">
              <Camera className="w-4 h-4 text-[#b45309] shrink-0" />
              <span className="truncate">{systemLabel}・光匣實拍與錄影牆</span>
              <span className={`font-mono tabular-nums text-xs ${mutedText}`}>
                ({items.length} 件)
              </span>
            </div>
            {items.length === 0 && (
              <p className={`text-[11px] mt-0.5 ${mutedText}`}>
                使用「光匣」拍攝照片或錄影後，按下回傳將自動顯示於此系統主頁並支援高畫質播放。
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenLightBox}
            className="h-9 px-3.5 rounded-lg bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Camera className="w-3.5 h-3.5 text-[#000000]" />
            <span>光匣拍照／錄影</span>
          </button>
        </div>

        {items.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {items.map((att) => (
              <div
                key={att.id}
                className={`rounded-lg border overflow-hidden flex flex-col ${
                  isLightTheme ? 'bg-[#f8fafc] border-[#cbd5e1] text-[#000000]' : 'bg-[#0B0C0E] border-[#262B36]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(att)}
                  className="relative aspect-[4/3] w-full bg-black overflow-hidden block cursor-pointer group"
                >
                  <img
                    src={att.thumbnailDataUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="salon-photo-img w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform"
                  />
                  {att.kind === 'video' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <span className="w-9 h-9 rounded-full bg-[#E11D48] text-white flex items-center justify-center">
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      </span>
                    </div>
                  )}
                  {att.kind === 'video' && (
                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#E11D48] text-white text-[10px] font-mono tabular-nums inline-flex items-center gap-1">
                      <Video className="w-2.5 h-2.5" />
                      {formatDuration(att.durationSec ?? 0)}
                    </span>
                  )}
                </button>

                <div className="px-2 py-1.5 flex items-center justify-between gap-1.5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold truncate">{att.name}</div>
                    <div className={`text-[10px] font-mono tabular-nums truncate ${mutedText}`}>
                      {att.aspectLabel} · {formatMediaTime(att.createdAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSystemLightBoxAttachment(att.id)}
                    aria-label="移除此項目"
                    className={`p-1 rounded hover:bg-[#E11D48] hover:text-white cursor-pointer shrink-0 transition-colors ${mutedText}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {previewAttachment &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${systemLabel} 光匣媒體檢視`}
            className="fixed inset-0 z-[95] bg-[#0B0C0E]/96 text-[#F3F4F6] flex flex-col"
          >
            <div className="h-14 px-4 border-b border-[#262B36] bg-[#15181F] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-white truncate">
                  {previewAttachment.name}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[#9CA3AF] truncate">
                  {previewAttachment.systemLabel} · {previewAttachment.aspectLabel} ·{' '}
                  {previewAttachment.width}×{previewAttachment.height} ·{' '}
                  {formatBytes(previewAttachment.sizeBytes)}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewBlob && (
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(previewBlob, previewAttachment.name)}
                    className="h-9 px-3 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#E5A93B]" />
                    <span>下載</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  aria-label="關閉預覽"
                  className="w-9 h-9 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-hidden">
              {previewAttachment.kind === 'video' && previewObjectUrl ? (
                <video
                  src={previewObjectUrl}
                  controls
                  autoPlay
                  playsInline
                  className="max-w-full max-h-full rounded-lg border border-[#262B36] bg-black"
                />
              ) : (
                <img
                  src={previewObjectUrl || previewAttachment.thumbnailDataUrl}
                  alt={previewAttachment.name}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-full object-contain rounded-lg border border-[#262B36] bg-black"
                />
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
