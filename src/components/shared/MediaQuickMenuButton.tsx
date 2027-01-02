import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, ChevronDown, Radio, Video, X } from 'lucide-react';

export interface MediaQuickMenuButtonProps {
  /** System/panel name shown in the floating card header and aria-labels */
  contextLabel?: string;
  onOpenLive: () => void;
  onOpenPhoto: () => void;
  onOpenVideo: () => void;
  /** 'floating' opens a high-contrast solid white backed floating card; 'inline' expands directly underneath (for drawers) */
  variant?: 'floating' | 'inline';
  /** Optional custom trigger label (defaults to 直播/拍錄) */
  label?: string;
  /** Optional extra classes on trigger button */
  buttonClassName?: string;
}

export const MediaQuickMenuButton: React.FC<MediaQuickMenuButtonProps> = ({
  contextLabel,
  onOpenLive,
  onOpenPhoto,
  onOpenVideo,
  variant = 'floating',
  label = '直播/拍錄',
  buttonClassName = '',
}) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const portalTarget =
    typeof document !== 'undefined'
      ? (triggerRef.current?.closest('.ais-viewport-frame') as HTMLElement | null) || document.body
      : null;

  const handleSelect = (action: () => void) => {
    setOpen(false);
    action();
  };

  const titlePrefix = contextLabel ? `${contextLabel} ` : '';

  if (variant === 'inline') {
    return (
      <div data-no-triple-tap="true" className="w-full space-y-1.5 font-sans">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={`${titlePrefix}開啟或收合 直播/視訊、拍照、攝影選單`}
          className={`w-full h-10 px-3 rounded-xl border-2 text-xs sm:text-sm font-black inline-flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer shadow-xs transition-colors ${
            open
              ? 'bg-[#fde68a] border-[#0f172a] text-[#000000]'
              : 'bg-[#fef3c7] hover:bg-[#fde68a] border-[#b45309] text-[#000000]'
          } ${buttonClassName}`}
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <Camera className="w-4 h-4 text-[#000000] shrink-0" />
            <span className="truncate">{label}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#000000] shrink-0">
            <span>{open ? '收合' : '展開'}</span>
            <ChevronDown
              className={`w-4 h-4 text-[#000000] transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </span>
        </button>

        {open && (
          <div
            role="menu"
            aria-label={`${titlePrefix}直播/視訊、拍照、攝影選單`}
            className="rounded-2xl bg-[#ffffff] border-2 border-[#0f172a] p-2 space-y-1.5 shadow-lg text-[#000000]"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => handleSelect(onOpenLive)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#e9d5ff] hover:bg-[#d8b4fe] border-2 border-[#7e22ce] text-[#000000] text-sm font-black flex items-center gap-2.5 cursor-pointer transition-colors"
            >
              <Radio className="w-4 h-4 text-[#000000] shrink-0" />
              <span>直播/視訊</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handleSelect(onOpenPhoto)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] text-sm font-black flex items-center gap-2.5 cursor-pointer transition-colors"
            >
              <Camera className="w-4 h-4 text-[#000000] shrink-0" />
              <span>拍照</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => handleSelect(onOpenVideo)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#fecdd3] hover:bg-[#fda4af] border-2 border-[#e11d48] text-[#000000] text-sm font-black flex items-center gap-2.5 cursor-pointer transition-colors"
            >
              <Video className="w-4 h-4 text-[#000000] shrink-0" />
              <span>攝影</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-no-triple-tap="true"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${titlePrefix}開啟或收合 直播/視訊、拍照、攝影選單`}
        title="點一下展開或收合：直播/視訊、拍照、攝影"
        className={`h-9 px-2.5 sm:px-3 rounded-xl border-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs transition-colors font-sans ${
          open
            ? 'bg-[#fde68a] border-[#0f172a] text-[#000000]'
            : 'bg-[#fef3c7] hover:bg-[#fde68a] border-[#b45309] text-[#000000]'
        } ${buttonClassName}`}
      >
        <Camera className="w-4 h-4 text-[#000000] shrink-0" />
        <span>{label}</span>
        <ChevronDown
          className={`w-4 h-4 text-[#000000] shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        portalTarget &&
        createPortal(
          <div
            data-no-triple-tap="true"
            role="dialog"
            aria-modal="true"
            aria-label={`${titlePrefix}直播/視訊、拍照、攝影開合選單`}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[140] bg-slate-950/55 flex items-center justify-center p-4"
          >
            <div
              data-no-triple-tap="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[330px] rounded-2xl bg-[#ffffff] border-2 border-[#0f172a] shadow-2xl p-3.5 space-y-2.5 text-[#000000] font-sans"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#e2e8f0]">
                <div className="min-w-0">
                  <div className="text-base font-black text-[#000000] truncate">
                    {contextLabel ? `${contextLabel}` : '直播 / 拍照 / 攝影'}
                  </div>
                  <div className="text-xs font-extrabold text-[#000000]">
                    請選擇要開啟的影音功能
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="收合影音選單"
                  className="h-9 px-2.5 rounded-xl bg-[#f1f5f9] hover:bg-[#e2e8f0] border-2 border-[#0f172a] text-[#000000] text-xs font-black inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4 text-[#000000]" />
                  <span>收合</span>
                </button>
              </div>

              <div role="menu" className="space-y-2">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleSelect(onOpenLive)}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#e9d5ff] hover:bg-[#d8b4fe] border-2 border-[#7e22ce] text-[#000000] flex items-center gap-3 text-left cursor-pointer shadow-xs transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#ffffff] border-2 border-[#7e22ce] flex items-center justify-center shrink-0">
                    <Radio className="w-5 h-5 text-[#000000]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-black text-[#000000] leading-tight">
                      直播/視訊
                    </span>
                    <span className="block text-xs font-extrabold text-[#000000] mt-0.5">
                      即時直播・雙向視訊通話
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleSelect(onOpenPhoto)}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] flex items-center gap-3 text-left cursor-pointer shadow-xs transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#ffffff] border-2 border-[#b45309] flex items-center justify-center shrink-0">
                    <Camera className="w-5 h-5 text-[#000000]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-black text-[#000000] leading-tight">
                      拍照
                    </span>
                    <span className="block text-xs font-extrabold text-[#000000] mt-0.5">
                      全螢幕拍照・按 V 自動回傳存檔
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleSelect(onOpenVideo)}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#fecdd3] hover:bg-[#fda4af] border-2 border-[#e11d48] text-[#000000] flex items-center gap-3 text-left cursor-pointer shadow-xs transition-colors"
                >
                  <span className="w-10 h-10 rounded-xl bg-[#ffffff] border-2 border-[#e11d48] flex items-center justify-center shrink-0">
                    <Video className="w-5 h-5 text-[#000000]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-black text-[#000000] leading-tight">
                      攝影
                    </span>
                    <span className="block text-xs font-extrabold text-[#000000] mt-0.5">
                      全螢幕錄影・按 V 自動回傳存檔
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </div>,
          portalTarget,
        )}
    </>
  );
};
