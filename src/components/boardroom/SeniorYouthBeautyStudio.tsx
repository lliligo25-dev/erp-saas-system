import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Eye,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

export type YouthBeautyPresetId = 'off' | 'natural' | 'youth10' | 'glow15';

export interface YouthBeautyPresetSpec {
  id: YouthBeautyPresetId;
  shortLabel: string;
  title: string;
  desc: string;
  cssFilter: string;
  softLayerOpacity: number;
  softLayerBlurPx: number;
  warmGlowOpacity: number;
}

export const YOUTH_BEAUTY_PRESETS: Record<YouthBeautyPresetId, YouthBeautyPresetSpec> = {
  off: {
    id: 'off',
    shortLabel: '原圖',
    title: '原圖（無濾鏡）',
    desc: '原始鏡頭畫面',
    cssFilter: '',
    softLayerOpacity: 0,
    softLayerBlurPx: 0,
    warmGlowOpacity: 0,
  },
  natural: {
    id: 'natural',
    shortLabel: '自然氣色',
    title: '自然氣色（微亮顏）',
    desc: '柔和補光、氣色紅潤',
    cssFilter: 'brightness(1.07) contrast(0.97) saturate(1.1) sepia(0.05)',
    softLayerOpacity: 0.16,
    softLayerBlurPx: 3.5,
    warmGlowOpacity: 0.14,
  },
  youth10: {
    id: 'youth10',
    shortLabel: '減齡柔膚',
    title: '減齡柔膚（淡紋亮顏）',
    desc: '雙層柔焦淡紋、自然紅潤',
    cssFilter: 'brightness(1.12) contrast(0.94) saturate(1.16) sepia(0.07)',
    softLayerOpacity: 0.3,
    softLayerBlurPx: 5.5,
    warmGlowOpacity: 0.24,
  },
  glow15: {
    id: 'glow15',
    shortLabel: '凍齡美顏',
    title: '凍齡美顏（全效柔光）',
    desc: '深度柔膚提亮、容光煥發',
    cssFilter: 'brightness(1.17) contrast(0.91) saturate(1.2) sepia(0.09)',
    softLayerOpacity: 0.44,
    softLayerBlurPx: 7.5,
    warmGlowOpacity: 0.34,
  },
};

export const YOUTH_BEAUTY_ORDER: YouthBeautyPresetId[] = [
  'off',
  'natural',
  'youth10',
  'glow15',
];

export function combineVideoFilters(
  baseFilter?: string,
  beautyPreset: YouthBeautyPresetId = 'off'
): string | undefined {
  const parts: string[] = [];
  if (baseFilter && baseFilter.trim() && baseFilter.trim() !== 'none') {
    parts.push(baseFilter.trim());
  }
  const beautyCss = YOUTH_BEAUTY_PRESETS[beautyPreset]?.cssFilter;
  if (beautyCss) {
    parts.push(beautyCss);
  }
  return parts.length > 0 ? parts.join(' ') : undefined;
}

type PhotoStyleId = 'gentle' | 'youth10' | 'radiant15' | 'nostalgic';
type PhotoTargetMode = 'self' | 'partner' | 'duo';

const PHOTO_STYLE_META: Record<
  PhotoStyleId,
  {
    label: string;
    subtitle: string;
    baseFilter: string;
    softBlur: number;
    softLightAlpha: number;
    lightenAlpha: number;
    rosyAlpha: number;
    vignetteAlpha: number;
  }
> = {
  gentle: {
    label: '溫和美肌',
    subtitle: '自然好氣色',
    baseFilter: 'brightness(1.08) contrast(0.98) saturate(1.1) sepia(0.05)',
    softBlur: 5,
    softLightAlpha: 0.26,
    lightenAlpha: 0.1,
    rosyAlpha: 0.14,
    vignetteAlpha: 0.08,
  },
  youth10: {
    label: '減齡 10 歲',
    subtitle: '淡紋柔膚亮眼',
    baseFilter: 'brightness(1.14) contrast(0.94) saturate(1.16) sepia(0.07)',
    softBlur: 8,
    softLightAlpha: 0.4,
    lightenAlpha: 0.16,
    rosyAlpha: 0.22,
    vignetteAlpha: 0.1,
  },
  radiant15: {
    label: '凍齡柔光',
    subtitle: '棚拍級白皙紅潤',
    baseFilter: 'brightness(1.2) contrast(0.9) saturate(1.22) sepia(0.09)',
    softBlur: 11,
    softLightAlpha: 0.52,
    lightenAlpha: 0.22,
    rosyAlpha: 0.28,
    vignetteAlpha: 0.12,
  },
  nostalgic: {
    label: '青春膠片',
    subtitle: '溫潤懷舊寫真',
    baseFilter: 'brightness(1.15) contrast(0.95) saturate(1.08) sepia(0.18)',
    softBlur: 9,
    softLightAlpha: 0.44,
    lightenAlpha: 0.18,
    rosyAlpha: 0.2,
    vignetteAlpha: 0.18,
  },
};

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  mirror = false
) {
  const sw = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const sh = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  if (!sw || !sh) return;

  const srcAspect = sw / sh;
  const dstAspect = dw / dh;
  let sx = 0;
  let sy = 0;
  let sWidth = sw;
  let sHeight = sh;

  if (srcAspect > dstAspect) {
    sWidth = sh * dstAspect;
    sx = (sw - sWidth) / 2;
  } else {
    sHeight = sw / dstAspect;
    sy = (sh - sHeight) / 2;
  }

  ctx.save();
  if (mirror) {
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(source, sx, sy, sWidth, sHeight, 0, 0, dw, dh);
  } else {
    ctx.drawImage(source, sx, sy, sWidth, sHeight, dx, dy, dw, dh);
  }
  ctx.restore();
}

function renderPortraitRejuvenation(
  rawCanvas: HTMLCanvasElement,
  styleId: PhotoStyleId,
  options: {
    showFrame: boolean;
    caption: string;
    namesLine: string;
  }
): string {
  const spec = PHOTO_STYLE_META[styleId];
  const width = rawCanvas.width;
  const height = rawCanvas.height;
  const out = document.createElement('canvas');
  const framePad = options.showFrame ? Math.round(width * 0.045) : 0;
  const bottomBar = options.showFrame ? Math.round(height * 0.15) : 0;
  out.width = width + framePad * 2;
  out.height = height + framePad + bottomBar;
  const ctx = out.getContext('2d');
  if (!ctx) return rawCanvas.toDataURL('image/jpeg', 0.94);

  // Elegant warm ivory commemorative frame background if enabled
  if (options.showFrame) {
    ctx.fillStyle = '#faf7f2';
    ctx.fillRect(0, 0, out.width, out.height);
  } else {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, out.width, out.height);
  }

  // Work canvas for multi-pass skin-smoothing rejuvenation
  const work = document.createElement('canvas');
  work.width = width;
  work.height = height;
  const wctx = work.getContext('2d');
  if (!wctx) return rawCanvas.toDataURL('image/jpeg', 0.94);

  // Pass 1: Brightened & warm base portrait
  wctx.save();
  wctx.filter = spec.baseFilter;
  wctx.drawImage(rawCanvas, 0, 0, width, height);
  wctx.restore();

  // Pass 2: Frequency-separation style soft-light skin smoothing (reduces wrinkles & harsh shadows)
  const softBuf = document.createElement('canvas');
  softBuf.width = width;
  softBuf.height = height;
  const sctx = softBuf.getContext('2d');
  if (sctx) {
    sctx.filter = `blur(${spec.softBlur}px) brightness(1.08) saturate(1.08)`;
    sctx.drawImage(rawCanvas, 0, 0, width, height);

    wctx.save();
    wctx.globalCompositeOperation = 'soft-light';
    wctx.globalAlpha = spec.softLightAlpha;
    wctx.drawImage(softBuf, 0, 0, width, height);
    wctx.restore();

    // Pass 3: Gentle highlight lift to soften under-eye shadows & smile lines
    wctx.save();
    wctx.globalCompositeOperation = 'lighten';
    wctx.globalAlpha = spec.lightenAlpha;
    wctx.drawImage(softBuf, 0, 0, width, height);
    wctx.restore();
  }

  // Pass 4: Studio portrait warm rosy center glow (youthful complexion)
  const centerGlow = wctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    width * 0.08,
    width * 0.5,
    height * 0.45,
    width * 0.65
  );
  centerGlow.addColorStop(0, `rgba(255, 224, 210, ${spec.rosyAlpha})`);
  centerGlow.addColorStop(0.55, `rgba(255, 236, 220, ${spec.rosyAlpha * 0.45})`);
  centerGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  wctx.save();
  wctx.globalCompositeOperation = 'screen';
  wctx.fillStyle = centerGlow;
  wctx.fillRect(0, 0, width, height);
  wctx.restore();

  // Pass 5: Subtle studio depth vignette so the face pops naturally
  const vignette = wctx.createRadialGradient(
    width * 0.5,
    height * 0.46,
    width * 0.34,
    width * 0.5,
    height * 0.5,
    width * 0.78
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, `rgba(28, 16, 12, ${spec.vignetteAlpha})`);
  wctx.fillStyle = vignette;
  wctx.fillRect(0, 0, width, height);

  // Draw processed portrait into output frame
  ctx.drawImage(work, framePad, framePad, width, height);

  if (options.showFrame) {
    // Subtle hairline border around photo
    ctx.strokeStyle = 'rgba(120, 100, 80, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(framePad, framePad, width, height);

    const todayStr = new Date().toLocaleDateString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });

    const textY = framePad + height + Math.round(bottomBar * 0.44);
    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.max(24, Math.round(width * 0.036))}px "Noto Sans TC", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      (options.caption || '青春不老・幸福留念').trim().slice(0, 32),
      out.width / 2,
      textY
    );

    ctx.fillStyle = '#64748b';
    ctx.font = `600 ${Math.max(18, Math.round(width * 0.024))}px "Noto Sans TC", sans-serif`;
    const subLine = [options.namesLine, todayStr, spec.label].filter(Boolean).join(' · ');
    ctx.fillText(subLine, out.width / 2, textY + Math.round(bottomBar * 0.34));
  }

  return out.toDataURL('image/jpeg', 0.94);
}

async function captureStreamToCanvas(
  stream: MediaStream | null
): Promise<HTMLCanvasElement | null> {
  if (!stream) return null;
  const vt = stream.getVideoTracks()[0];
  if (!vt || vt.readyState !== 'live' || !vt.enabled) return null;

  const video = document.createElement('video');
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;

  try {
    await video.play();
  } catch {
    // ignore autoplay error if metadata is already ready
  }

  // Wait up to 800ms for video dimensions to become available
  const start = Date.now();
  while ((video.videoWidth === 0 || video.videoHeight === 0) && Date.now() - start < 800) {
    await new Promise((r) => window.setTimeout(r, 40));
  }

  if (!video.videoWidth || !video.videoHeight) {
    video.srcObject = null;
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  }
  video.pause();
  video.srcObject = null;
  return canvas;
}

export interface SeniorYouthPhotoModalProps {
  open: boolean;
  onClose: () => void;
  localStream: MediaStream | null;
  myName: string;
  partnerStream: MediaStream | null;
  partnerName: string | null;
  isRearShoppingCamera?: boolean;
}

export const SeniorYouthPhotoModal: React.FC<SeniorYouthPhotoModalProps> = ({
  open,
  onClose,
  localStream,
  myName,
  partnerStream,
  partnerName,
  isRearShoppingCamera = false,
}) => {
  const hasPartnerVideo = Boolean(
    partnerStream &&
      partnerStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)
  );
  const [targetMode, setTargetMode] = useState<PhotoTargetMode>(
    hasPartnerVideo ? 'duo' : 'self'
  );
  const [styleId, setStyleId] = useState<PhotoStyleId>('youth10');
  const [showFrame, setShowFrame] = useState(true);
  const [caption, setCaption] = useState('青春不老・幸福留念');
  const [showBeforeOriginal, setShowBeforeOriginal] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const rawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rawPreviewUrl, setRawPreviewUrl] = useState<string | null>(null);
  const [styledPreviewUrl, setStyledPreviewUrl] = useState<string | null>(null);

  const namesLine =
    targetMode === 'duo' && partnerName
      ? `${myName} ＆ ${partnerName}`
      : targetMode === 'partner' && partnerName
      ? partnerName
      : myName;

  const rebuildStyledOutput = useCallback(
    (
      nextStyle: PhotoStyleId,
      nextFrame: boolean,
      nextCaption: string,
      nextNamesLine: string
    ) => {
      const rawCanvas = rawCanvasRef.current;
      if (!rawCanvas) return;
      const styled = renderPortraitRejuvenation(rawCanvas, nextStyle, {
        showFrame: nextFrame,
        caption: nextCaption,
        namesLine: nextNamesLine,
      });
      setStyledPreviewUrl(styled);
    },
    []
  );

  const handleCaptureNow = useCallback(
    async (modeOverride?: PhotoTargetMode) => {
      const mode = modeOverride ?? targetMode;
      setCapturing(true);
      setCaptureError(null);
      setSavedNotice(false);
      try {
        const composed = document.createElement('canvas');
        const ctx = composed.getContext('2d');
        if (!ctx) throw new Error('無法初始化畫布');

        if (mode === 'duo' && partnerStream) {
          const [selfSnap, partnerSnap] = await Promise.all([
            captureStreamToCanvas(localStream),
            captureStreamToCanvas(partnerStream),
          ]);
          if (!selfSnap && !partnerSnap) {
            throw new Error('目前尚未偵測到開啟中的鏡頭畫面，請先開啟鏡頭再拍照。');
          }
          composed.width = 1280;
          composed.height = 840;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, composed.width, composed.height);
          if (partnerSnap && selfSnap) {
            drawCoverImage(ctx, partnerSnap, 0, 0, 638, 840, false);
            drawCoverImage(ctx, selfSnap, 642, 0, 638, 840, false);
            ctx.fillStyle = '#faf7f2';
            ctx.fillRect(638, 0, 4, 840);
          } else {
            const single = partnerSnap || selfSnap!;
            drawCoverImage(ctx, single, 0, 0, 1280, 840, false);
          }
        } else {
          const targetStream = mode === 'partner' && partnerStream ? partnerStream : localStream;
          const snap = await captureStreamToCanvas(targetStream);
          if (!snap) {
            throw new Error(
              mode === 'partner'
                ? '對方目前沒有開啟鏡頭畫面，請先改拍自己或等待對方開鏡頭。'
                : '您的鏡頭目前未開啟，請先按下「鏡頭開」再拍回春美照。'
            );
          }
          composed.width = 960;
          composed.height = 1140;
          drawCoverImage(ctx, snap, 0, 0, 960, 1140, false);
        }

        rawCanvasRef.current = composed;
        setRawPreviewUrl(composed.toDataURL('image/jpeg', 0.92));
        const activeNames =
          mode === 'duo' && partnerName
            ? `${myName} ＆ ${partnerName}`
            : mode === 'partner' && partnerName
            ? partnerName
            : myName;
        rebuildStyledOutput(styleId, showFrame, caption, activeNames);
      } catch (err: any) {
        setCaptureError(err?.message || '擷取鏡頭畫面失敗，請稍後再試。');
      } finally {
        setCapturing(false);
      }
    },
    [
      targetMode,
      partnerStream,
      localStream,
      partnerName,
      myName,
      styleId,
      showFrame,
      caption,
      rebuildStyledOutput,
    ]
  );

  // Capture immediately on open
  useEffect(() => {
    if (!open) return;
    const defaultMode: PhotoTargetMode = isRearShoppingCamera
      ? 'self'
      : hasPartnerVideo
      ? 'duo'
      : 'self';
    setTargetMode(defaultMode);
    setCaption(isRearShoppingCamera ? '幫家人現場挑選・商品確認照' : '青春不老・幸福留念');
    setShowBeforeOriginal(isRearShoppingCamera);
    void handleCaptureNow(defaultMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isRearShoppingCamera]);

  // Re-render styled image instantly when presets / frame / caption change
  useEffect(() => {
    if (!open || !rawCanvasRef.current) return;
    rebuildStyledOutput(styleId, showFrame, caption, namesLine);
  }, [open, styleId, showFrame, caption, namesLine, rebuildStyledOutput]);

  if (!open) return null;

  const handleDownload = () => {
    const url = showBeforeOriginal ? rawPreviewUrl : styledPreviewUrl;
    if (!url) return;
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.href = url;
    a.download = `回春紀念照_${PHOTO_STYLE_META[styleId].label}_${stamp}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3200);
  };

  const activePreviewUrl = showBeforeOriginal ? rawPreviewUrl : styledPreviewUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="回春美顏紀念照拍照館"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-3xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
              <Camera className="w-6 h-6 text-amber-300 shrink-0" />
              <span className="truncate">
                {isRearShoppingCamera ? '商品現場確認照' : '回春美顏紀念照'}
              </span>
            </h2>
            <p className="text-sm text-slate-300 mt-0.5">
              {isRearShoppingCamera
                ? '預設保留商品最清晰原圖，存進相簿就能傳 LINE 給家人確認價錢與款式。'
                : '本機免費即時柔膚美顏、免付費金鑰，拍好直接存相簿傳給親友。'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉紀念照視窗"
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Photo Preview */}
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <div className="w-full rounded-2xl border border-slate-700 bg-black overflow-hidden flex items-center justify-center min-h-[280px] sm:min-h-[380px] max-h-[54dvh]">
              {capturing ? (
                <div className="py-16 text-center space-y-2">
                  <RefreshCw className="w-8 h-8 text-amber-300 animate-spin mx-auto" />
                  <div className="text-base font-bold text-white">正在擷取鏡頭並柔膚美化...</div>
                </div>
              ) : captureError ? (
                <div className="p-6 text-center space-y-3">
                  <div className="text-base font-bold text-amber-300">{captureError}</div>
                  <button
                    type="button"
                    onClick={() => void handleCaptureNow()}
                    className="min-h-[46px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-base font-extrabold cursor-pointer"
                  >
                    重新嘗試拍照
                  </button>
                </div>
              ) : activePreviewUrl ? (
                <img
                  src={activePreviewUrl}
                  alt={showBeforeOriginal ? '美顏前原圖' : '回春美顏紀念照'}
                  referrerPolicy="no-referrer"
                  className="max-h-[54dvh] w-auto object-contain"
                />
              ) : null}
            </div>

            {/* Quick Before/After & Retake row */}
            <div className="w-full flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowBeforeOriginal((v) => !v)}
                disabled={!rawPreviewUrl}
                className={`min-h-[46px] px-4 rounded-xl border text-base font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-40 ${
                  showBeforeOriginal
                    ? 'bg-amber-500 border-amber-300 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-white'
                }`}
              >
                <Eye className="w-5 h-5 shrink-0" />
                <span>{showBeforeOriginal ? '正在看原圖（點此回美顏）' : '點我看原圖對比'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCaptureNow()}
                disabled={capturing}
                className="min-h-[46px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-base font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-5 h-5 shrink-0 ${capturing ? 'animate-spin' : ''}`} />
                <span>重新拍一張</span>
              </button>
            </div>
          </div>

          {/* Right: Simple Large Controls */}
          <div className="lg:col-span-5 space-y-4">
            {/* Capture Mode Selector (only if partner video is available) */}
            {hasPartnerVideo && partnerName && (
              <div className="space-y-2">
                <div className="text-base font-extrabold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>要拍誰？</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'duo', label: '雙人合照' },
                      { id: 'self', label: '拍我自己' },
                      { id: 'partner', label: '拍親友' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setTargetMode(opt.id);
                        void handleCaptureNow(opt.id);
                      }}
                      className={`min-h-[46px] px-2 rounded-xl border text-sm sm:text-base font-extrabold cursor-pointer transition-colors ${
                        targetMode === opt.id
                          ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                          : 'bg-slate-950 border-slate-700 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 4 Rejuvenation Levels */}
            <div className="space-y-2">
              <div className="text-base font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
                <span>選擇減齡美顏風格</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(PHOTO_STYLE_META) as PhotoStyleId[]).map((key) => {
                  const meta = PHOTO_STYLE_META[key];
                  const active = styleId === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setStyleId(key);
                        setShowBeforeOriginal(false);
                      }}
                      className={`min-h-[60px] px-3 py-2 rounded-2xl border-2 text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-base font-extrabold leading-tight">{meta.label}</div>
                      <div className="text-xs text-slate-300 mt-0.5">{meta.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Frame & Custom Caption */}
            <div className="space-y-2.5 pt-1 border-t border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-extrabold text-white">加上相框與日期留念</span>
                <button
                  type="button"
                  onClick={() => setShowFrame((v) => !v)}
                  className={`min-h-[42px] px-4 rounded-xl text-sm font-extrabold cursor-pointer transition-colors ${
                    showFrame
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200 border border-slate-700'
                  }`}
                >
                  {showFrame ? '已開啟相框' : '關閉相框'}
                </button>
              </div>

              {showFrame && (
                <div className="space-y-1.5">
                  <label className="block text-sm font-bold text-slate-300">
                    照片下方祝福標題（可自由修改）
                  </label>
                  <input
                    type="text"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    maxLength={32}
                    placeholder="例如：青春不老・幸福留念"
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-white text-black font-bold text-base border-2 border-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}
            </div>

            {/* Primary Save Button */}
            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={handleDownload}
                disabled={!activePreviewUrl || capturing}
                className="w-full min-h-[56px] px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-lg font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-[0.99] transition-transform"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-6 h-6 shrink-0" />
                    <span>已儲存到您的相簿／下載夾！</span>
                  </>
                ) : (
                  <>
                    <Download className="w-6 h-6 shrink-0" />
                    <span>下載存相簿（分享給親友）</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
