import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ExternalLink,
  Grid2x2,
  Maximize2,
  Monitor,
  MonitorOff,
  Radio,
  ShoppingCart,
  Tv,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { loadLightBoxMediaById } from '../../services/lightBoxErpRouter';

export type MeetZoomSourceType = 'none' | 'screen' | 'camera';

export interface MeetZoomCaptureState {
  stream: MediaStream | null;
  sourceType: MeetZoomSourceType;
  sourceLabel: string;
  audioMuted: boolean;
  setAudioMuted: React.Dispatch<React.SetStateAction<boolean>>;
  errorMessage: string | null;
  clearError: () => void;
  startScreenCapture: () => Promise<boolean>;
  startCameraCapture: () => Promise<boolean>;
  stopCapture: () => void;
}

/**
 * 將 YouTube / YouTube Live / Shorts 網址轉為乾淨的自動播放靜音嵌入網址
 */
export function extractYouTubeEmbedUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    let videoId: string | null = null;
    if (host === 'youtu.be') {
      videoId = u.pathname.replace(/^\//, '').split('/')[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') {
        videoId = u.searchParams.get('v');
      } else if (
        u.pathname.startsWith('/live/') ||
        u.pathname.startsWith('/shorts/') ||
        u.pathname.startsWith('/embed/')
      ) {
        videoId = u.pathname.split('/')[2] || null;
      }
    }
    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return null;
    return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&playsinline=1&rel=0&controls=0&loop=1&playlist=${videoId}`;
  } catch {
    return null;
  }
}

export function isDirectVideoUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:video/')) return true;
  return /\.(mp4|webm|ogg|mov|m3u8)(\?.*)?$/i.test(trimmed);
}

/**
 * 擷取 Google Meet / Zoom 視窗或分頁畫面（getDisplayMedia）與本機現場鏡頭（getUserMedia）
 */
export function useMeetZoomCapture(): MeetZoomCaptureState {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [sourceType, setSourceType] = useState<MeetZoomSourceType>('none');
  const [sourceLabel, setSourceLabel] = useState('');
  const [audioMuted, setAudioMuted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCapture = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    setStream(null);
    setSourceType('none');
    setSourceLabel('');
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        streamRef.current = null;
      }
    };
  }, []);

  const attachStream = useCallback(
    (nextStream: MediaStream, nextType: MeetZoomSourceType, fallbackLabel: string) => {
      stopCapture();
      streamRef.current = nextStream;
      const videoTrack = nextStream.getVideoTracks()[0];
      const trackLabel = videoTrack?.label?.trim() || fallbackLabel;
      if (videoTrack) {
        try {
          if ('contentHint' in videoTrack) {
            videoTrack.contentHint = 'motion';
          }
        } catch {
          // ignore browsers that disallow setting contentHint
        }
        videoTrack.onended = () => {
          if (streamRef.current === nextStream) {
            stopCapture();
          }
        };
      }
      setStream(nextStream);
      setSourceType(nextType);
      setSourceLabel(trackLabel);
      setErrorMessage(null);
    },
    [stopCapture]
  );

  const startScreenCapture = useCallback(async (): Promise<boolean> => {
    setErrorMessage(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getDisplayMedia !== 'function'
    ) {
      setErrorMessage(
        '目前裝置瀏覽器不支援擷取分頁／視窗畫面（手機建議改按「現場鏡頭直播」，電腦 Chrome / Edge 可直接選取 Google Meet 或 Zoom 分頁）。'
      );
      return false;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 60, min: 30 },
        },
        audio: true,
      });
      attachStream(displayStream, 'screen', 'Google Meet / Zoom 高清畫面');
      return true;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'AbortError') {
        setErrorMessage('已取消畫面擷取；如需轉播 Meet / Zoom，請再按一次並選擇該分頁或視窗。');
      } else {
        setErrorMessage(
          '無法啟動螢幕擷取，請確認瀏覽器已允許共享分頁／視窗權限，或改用「現場鏡頭直播」。'
        );
      }
      return false;
    }
  }, [attachStream]);

  const startCameraCapture = useCallback(async (): Promise<boolean> => {
    setErrorMessage(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setErrorMessage('此裝置不支援開啟攝影機。');
      return false;
    }
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 60, min: 30 },
          facingMode: 'environment',
        },
        audio: false,
      });
      attachStream(camStream, 'camera', '現場鏡頭即時直播');
      return true;
    } catch {
      try {
        const hdFallback = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
        attachStream(hdFallback, 'camera', '現場鏡頭即時直播');
        return true;
      } catch {
        try {
          const fallbackCam = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
          attachStream(fallbackCam, 'camera', '現場鏡頭即時直播');
          return true;
        } catch {
          setErrorMessage('無法開啟攝影機，請確認瀏覽器已允許相機權限且鏡頭未被其他程式佔用。');
          return false;
        }
      }
    }
  }, [attachStream]);

  return {
    stream,
    sourceType,
    sourceLabel,
    audioMuted,
    setAudioMuted,
    errorMessage,
    clearError: () => setErrorMessage(null),
    startScreenCapture,
    startCameraCapture,
    stopCapture,
  };
}

interface LiveStreamVideoBoxProps {
  stream?: MediaStream | null;
  videoUrl?: string | null;
  lightBoxVideoId?: string | null;
  muted?: boolean;
  className?: string;
  objectFit?: 'cover' | 'contain';
  title?: string;
}

/**
 * 泛用即時視訊播放框：支援 MediaStream（Meet/Zoom 擷取或鏡頭）、YouTube Live 網址、MP4/WebM 網址、或光匣本機錄影 ID
 */
export const LiveStreamVideoBox: React.FC<LiveStreamVideoBoxProps> = ({
  stream,
  videoUrl,
  lightBoxVideoId,
  muted = true,
  className = 'w-full h-full',
  objectFit = 'cover',
  title = '即時直播畫面',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  const youtubeEmbed = extractYouTubeEmbedUrl(videoUrl);
  const directUrl = !youtubeEmbed && isDirectVideoUrl(videoUrl) ? videoUrl!.trim() : null;

  useEffect(() => {
    if (stream || youtubeEmbed || directUrl || !lightBoxVideoId) {
      setBlobUrl(null);
      return;
    }
    let cancelled = false;
    let createdUrl: string | null = null;
    loadLightBoxMediaById(lightBoxVideoId)
      .then((item) => {
        if (cancelled || !item?.blob) return;
        createdUrl = URL.createObjectURL(item.blob);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) setBlobUrl(null);
      });
    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [stream, youtubeEmbed, directUrl, lightBoxVideoId]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream) {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      el.muted = Boolean(muted);
      el.play().catch(() => {
        // autoplay muted fallback
      });
    } else if (el.srcObject) {
      el.srcObject = null;
    }
  }, [stream, muted]);

  const fitClass = objectFit === 'contain' ? 'object-contain object-center' : 'object-cover object-center';

  if (stream) {
    return (
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={Boolean(muted)}
        className={`${className} ${fitClass} bg-black block transform-gpu`}
      />
    );
  }

  if (youtubeEmbed) {
    return (
      <iframe
        src={youtubeEmbed}
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture"
        className={`${className} border-0 bg-black block pointer-events-none`}
      />
    );
  }

  const playableSrc = directUrl || blobUrl;
  if (playableSrc) {
    return (
      <video
        src={playableSrc}
        autoPlay
        loop
        playsInline
        muted={Boolean(muted)}
        className={`${className} ${fitClass} bg-black block transform-gpu`}
      />
    );
  }

  return null;
};

export type PosLiveCardMode = 'off' | 'selected' | 'all';

interface PosLiveBroadcastBarProps {
  capture: MeetZoomCaptureState;
  liveCardMode: PosLiveCardMode;
  onChangeLiveCardMode: (mode: PosLiveCardMode) => void;
  selectedDishCount: number;
  showTopStage: boolean;
  onToggleTopStage: () => void;
  autoPlayDishVideos: boolean;
  onToggleAutoPlayDishVideos: () => void;
  onExpandStage?: () => void;
}

/**
 * 早餐店 POS 菜單上方的「Meet / Zoom 畫面轉商品卡片直播」精簡控制列
 */
export const PosLiveBroadcastBar: React.FC<PosLiveBroadcastBarProps> = ({
  capture,
  liveCardMode,
  onChangeLiveCardMode,
  selectedDishCount,
  showTopStage,
  onToggleTopStage,
  autoPlayDishVideos,
  onToggleAutoPlayDishVideos,
  onExpandStage,
}) => {
  const isStreaming = Boolean(capture.stream);

  const handleStartMeetZoom = async () => {
    const ok = await capture.startScreenCapture();
    if (ok && liveCardMode === 'off') {
      onChangeLiveCardMode('all');
    }
  };

  const handleStartCamera = async () => {
    const ok = await capture.startCameraCapture();
    if (ok && liveCardMode === 'off') {
      onChangeLiveCardMode('all');
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Radio
            className={`w-4 h-4 shrink-0 ${isStreaming ? 'text-rose-500' : 'text-emerald-400'}`}
          />
          <span className="text-xs sm:text-sm font-extrabold text-slate-100 whitespace-nowrap">
            Meet／Zoom 轉產品卡片直播
          </span>
          <span className="hidden md:inline text-xs text-slate-400 truncate">
            {isStreaming
              ? `轉播中 · ${capture.sourceLabel}`
              : '擷取 Google Meet / Zoom 視窗或現場鏡頭，產品相片即刻變直播影片'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {!isStreaming ? (
            <>
              <button
                type="button"
                onClick={() => void handleStartMeetZoom()}
                className="min-h-[38px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>擷取 Meet／Zoom 畫面</span>
              </button>
              <button
                type="button"
                onClick={() => void handleStartCamera()}
                className="min-h-[38px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-amber-400" />
                <span>鏡頭直播</span>
              </button>
              <a
                href="https://meet.google.com/new"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                title="另開 Google Meet 後，再點「擷取 Meet／Zoom 畫面」即可同步至商品卡片"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>開 Meet</span>
              </a>
              <a
                href="https://zoom.us/start/videomeeting"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-indigo-300 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                title="另開 Zoom 後，再點「擷取 Meet／Zoom 畫面」即可同步至商品卡片"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>開 Zoom</span>
              </a>
            </>
          ) : (
            <>
              <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => onChangeLiveCardMode('all')}
                  className={`min-h-[34px] px-2.5 rounded-md font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                    liveCardMode === 'all'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Grid2x2 className="w-3.5 h-3.5" />
                  <span>全部卡片轉直播</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLiveCardMode('selected')}
                  className={`min-h-[34px] px-2.5 rounded-md font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                    liveCardMode === 'selected'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Tv className="w-3.5 h-3.5" />
                  <span>指定卡片({selectedDishCount})</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleTopStage}
                className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  showTopStage
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>{showTopStage ? '收合大畫面' : '顯示大畫面'}</span>
              </button>

              <button
                type="button"
                onClick={() => capture.setAudioMuted((v) => !v)}
                className="min-h-[38px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title={capture.audioMuted ? '開啟直播聲音' : '靜音直播聲音'}
              >
                {capture.audioMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span className="hidden sm:inline">{capture.audioMuted ? '已靜音' : '聲音開'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  capture.stopCapture();
                  onChangeLiveCardMode('off');
                }}
                className="min-h-[38px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <MonitorOff className="w-3.5 h-3.5" />
                <span>結束轉播</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleAutoPlayDishVideos}
            className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              autoPlayDishVideos
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
            title="自動在商品卡片相片框直接循環播放該餐點的實拍影片或 YouTube 直播"
          >
            <Video className="w-3.5 h-3.5" />
            <span>品項影片自動播：{autoPlayDishVideos ? '開' : '關'}</span>
          </button>
        </div>
      </div>

      {capture.errorMessage && (
        <div className="px-3 py-2 rounded-lg bg-amber-950/50 border border-amber-500/50 text-xs text-amber-200 flex items-center justify-between gap-2">
          <span>{capture.errorMessage}</span>
          <button
            type="button"
            onClick={capture.clearError}
            className="text-amber-300 hover:text-white font-bold cursor-pointer shrink-0"
          >
            關閉
          </button>
        </div>
      )}

      {/* Optional Crisp Live Stage Preview right above POS product grid */}
      {isStreaming && showTopStage && (
        <div className="rounded-xl border border-slate-800 bg-black overflow-hidden relative">
          <div className="w-full max-w-[460px] mx-auto aspect-video bg-black relative">
            <LiveStreamVideoBox
              stream={capture.stream}
              muted={capture.audioMuted}
              objectFit="contain"
              className="w-full h-full"
              title="Meet / Zoom 即時轉播主畫面"
            />
            {onExpandStage && (
              <button
                type="button"
                onClick={onExpandStage}
                className="absolute bottom-2.5 right-2.5 min-h-[36px] px-3 rounded-lg bg-black/75 hover:bg-black/90 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>6 吋聚焦放大</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface LiveProductTheaterModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  price?: number;
  subtitle?: string;
  stream?: MediaStream | null;
  videoUrl?: string | null;
  lightBoxVideoId?: string | null;
  audioMuted?: boolean;
  onToggleAudioMuted?: () => void;
  onOrderNow?: () => void;
}

/**
 * 6 吋清晰直播視窗：點擊任一直播商品卡片的「放大」即可聚焦觀看並直接點餐下單
 */
export const LiveProductTheaterModal: React.FC<LiveProductTheaterModalProps> = ({
  open,
  onClose,
  title,
  price,
  subtitle,
  stream,
  videoUrl,
  lightBoxVideoId,
  audioMuted = false,
  onToggleAudioMuted,
  onOrderNow,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-2xl bg-slate-950 border border-slate-700 overflow-hidden shadow-2xl flex flex-col"
      >
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-extrabold text-slate-100 truncate">
              {title}
            </div>
            {subtitle && (
              <div className="text-xs text-slate-400 truncate mt-0.5">{subtitle}</div>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {stream && onToggleAudioMuted && (
              <button
                type="button"
                onClick={onToggleAudioMuted}
                aria-label={audioMuted ? '開啟聲音' : '靜音'}
                className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 flex items-center justify-center cursor-pointer"
              >
                {audioMuted ? <VolumeX className="w-4 h-4 text-amber-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉直播視窗"
              className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="w-full aspect-[4/3] sm:aspect-video bg-black relative">
          <LiveStreamVideoBox
            stream={stream}
            videoUrl={videoUrl}
            lightBoxVideoId={lightBoxVideoId}
            muted={audioMuted}
            objectFit="contain"
            className="w-full h-full"
            title={title}
          />
        </div>

        {onOrderNow && (
          <div className="p-3.5 border-t border-slate-800 flex items-center justify-between gap-3 bg-slate-900">
            <div>
              {typeof price === 'number' && (
                <div className="text-lg font-extrabold font-mono tabular-nums text-emerald-400">
                  NT$ {price}
                </div>
              )}
              <div className="text-xs text-slate-400">邊看即時直播邊快速點餐</div>
            </div>
            <button
              type="button"
              onClick={() => {
                onOrderNow();
                onClose();
              }}
              className="min-h-[46px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer shadow"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>立即點餐加入</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
