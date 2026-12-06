/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Clock,
  FolderOpen,
  Images,
  Link2,
  Menu,
  Mic,
  MicOff,
  Pause,
  Play,
  Settings,
  Square,
  Video,
  ZoomIn,
} from 'lucide-react';
import {
  clearLightBoxMediaVault,
  DEFAULT_GRADING,
  deleteLightBoxMediaBatch,
  formatDuration,
  generateMediaFileName,
  getAspectSpec,
  getColorPresetSpec,
  LIGHTBOX_DEVICE_SPECS,
  LIGHTBOX_ERP_SCENARIO_PRESETS,
  LightBoxAspectId,
  LightBoxAttachCallback,
  LightBoxCinemaAssists,
  LightBoxColorPresetId,
  LightBoxDevicePreview,
  LightBoxErpContext,
  LightBoxErpScenario,
  LightBoxGrading,
  LightBoxGridOverlay,
  LightBoxInterfaceMode,
  LightBoxMediaItem,
  listLightBoxMedia,
  saveLightBoxMedia,
  speakSeniorGuidance,
  updateLightBoxMedia,
} from '../services/lightBoxMediaStore';
import {
  analyzeCanvasHistogram,
  HistogramMetrics,
  renderOpticalFrame,
  renderVirtualStudioSource,
} from '../services/lightBoxCanvasEngine';
import {
  LightBoxLeftDrawer,
  LightBoxMainTab,
  LightBoxRightDrawer,
} from './lightbox/LightBoxSideDrawers';
import {
  LightBoxMediaLibrary,
  LightBoxPreviewModal,
} from './lightbox/LightBoxMediaLibrary';
import {
  LightBoxSettingsView,
  LightBoxStudioSettings,
} from './lightbox/LightBoxSettingsView';

export interface LightBoxCameraStudioViewProps {
  initialContext?: Partial<LightBoxErpContext>;
  onAttachToErp?: LightBoxAttachCallback;
  onExit?: () => void;
  exitLabel?: string;
  defaultInterfaceMode?: LightBoxInterfaceMode;
}

export const LightBoxCameraStudioView: React.FC<LightBoxCameraStudioViewProps> = ({
  initialContext,
  onAttachToErp,
  onExit,
  exitLabel = '返回 ERP',
  defaultInterfaceMode = 'standard',
}) => {
  // Navigation & Drawers
  const [activeTab, setActiveTab] = useState<LightBoxMainTab>('studio');
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);

  // Interface Mode & 4-Device Preview
  const [interfaceMode, setInterfaceMode] = useState<LightBoxInterfaceMode>(defaultInterfaceMode);
  const [devicePreview, setDevicePreview] = useState<LightBoxDevicePreview>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) return 'mobile';
    return 'desktop';
  });
  const [windowWidth, setWindowWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  // Camera & Optical Controls
  const [captureKind, setCaptureKind] = useState<'photo' | 'video'>('photo');
  const [cameraSource, setCameraSource] = useState<'hardware' | 'virtual'>('virtual');
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [mirror, setMirror] = useState<boolean>(false);
  const [micEnabled, setMicEnabled] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1.0);

  // Center-Lock Aspect & Guides
  const [centerLock, setCenterLock] = useState<boolean>(true);
  const [aspectId, setAspectId] = useState<LightBoxAspectId>(
    initialContext?.recommendedAspect || '4:3'
  );
  const [gridOverlay, setGridOverlay] = useState<LightBoxGridOverlay>('thirds');
  const [timerSec, setTimerSec] = useState<0 | 3 | 5 | 10>(0);
  const [countdownVal, setCountdownVal] = useState<number | null>(null);

  // Right Drawer: Cinema Assists, Histogram & Color Grading
  const [cinemaAssists, setCinemaAssists] = useState<LightBoxCinemaAssists>({
    zebra92: false,
    focusPeaking: false,
    cinemascope239: false,
    spiritLevel: true,
  });
  const [colorPresetId, setColorPresetId] = useState<LightBoxColorPresetId>('standard');
  const [grading, setGrading] = useState<LightBoxGrading>({ ...DEFAULT_GRADING });
  const [histogram, setHistogram] = useState<HistogramMetrics | null>(null);
  const [rollDegrees, setRollDegrees] = useState<number>(0);

  // ERP Context & Settings
  const [erpContext, setErpContext] = useState<LightBoxErpContext>({
    scenario: initialContext?.scenario || 'general',
    tenantId: initialContext?.tenantId || 'TENANT-HQ-01',
    targetTable: initialContext?.targetTable || 'products',
    recordId: initialContext?.recordId || '',
    orderCode: initialContext?.orderCode || '',
    productSku: initialContext?.productSku || '',
    distributorId: initialContext?.distributorId || '',
    operatorName: initialContext?.operatorName || '系統操作員',
    role: initialContext?.role || 'HQ_STAFF',
    autoWatermark: Boolean(initialContext?.autoWatermark),
    recommendedAspect: initialContext?.recommendedAspect,
  });

  const [settings, setSettings] = useState<LightBoxStudioSettings>({
    photoFormat: 'image/jpeg',
    photoQuality: 0.9,
    videoBitrateMbps: 4,
    timelapseIntervalSec: 5,
    watermarkEnabled: Boolean(initialContext?.autoWatermark || initialContext?.scenario === 'logistics_proof'),
    watermarkOrderCode: initialContext?.orderCode || initialContext?.productSku || '',
    watermarkOperator: initialContext?.operatorName || '系統操作員',
    seniorVoiceEnabled: true,
  });

  // Capture & Recording States
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordPaused, setIsRecordPaused] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isBurstRunning, setIsBurstRunning] = useState(false);
  const [timelapseActive, setTimelapseActive] = useState(false);
  const [timelapseCount, setTimelapseCount] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // IndexedDB Media Vault & Lightbox
  const [mediaItems, setMediaItems] = useState<LightBoxMediaItem[]>([]);
  const [lightboxItem, setLightboxItem] = useState<LightBoxMediaItem | null>(null);

  // DOM & Engine Refs
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const virtualCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const histScratchRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordStartTimeRef = useRef<number>(0);
  const recordSecondsRef = useRef<number>(0);
  const timelapseTimerRef = useRef<number | null>(null);

  // Latest render parameters in a ref for smooth 60fps requestAnimationFrame loop
  const renderParamsRef = useRef({
    aspectId,
    centerLock,
    zoom,
    mirror,
    colorPresetId,
    grading,
    gridOverlay,
    cinemaMode: interfaceMode === 'cinema',
    cinemaAssists,
    rollDegrees,
    watermarkEnabled: settings.watermarkEnabled,
    watermarkOrderCode: settings.watermarkOrderCode,
    watermarkOperator: settings.watermarkOperator,
    tenantId: erpContext.tenantId || '',
    isRecording,
    cameraSource,
  });

  useEffect(() => {
    renderParamsRef.current = {
      aspectId,
      centerLock,
      zoom,
      mirror,
      colorPresetId,
      grading,
      gridOverlay,
      cinemaMode: interfaceMode === 'cinema',
      cinemaAssists,
      rollDegrees,
      watermarkEnabled: settings.watermarkEnabled,
      watermarkOrderCode: settings.watermarkOrderCode,
      watermarkOperator: settings.watermarkOperator,
      tenantId: erpContext.tenantId || '',
      isRecording,
      cameraSource,
    };
  }, [
    aspectId,
    centerLock,
    zoom,
    mirror,
    colorPresetId,
    grading,
    gridOverlay,
    interfaceMode,
    cinemaAssists,
    rollDegrees,
    settings.watermarkEnabled,
    settings.watermarkOrderCode,
    settings.watermarkOperator,
    erpContext.tenantId,
    isRecording,
    cameraSource,
  ]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Listen for window resize (narrow viewport overflow guard)
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Load offline IndexedDB media on mount
  useEffect(() => {
    let alive = true;
    listLightBoxMedia().then((rows) => {
      if (alive) setMediaItems(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Device orientation listener for real electronic spirit level
  useEffect(() => {
    const handler = (ev: DeviceOrientationEvent) => {
      if (typeof ev.gamma === 'number' && !Number.isNaN(ev.gamma)) {
        const clamped = Math.max(-35, Math.min(35, ev.gamma));
        setRollDegrees(Number(clamped.toFixed(1)));
      }
    };
    window.addEventListener('deviceorientation', handler);
    return () => window.removeEventListener('deviceorientation', handler);
  }, []);

  // Hardware WebRTC Camera Manager (auto-fallback to Virtual Studio)
  const stopHardwareStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
  }, []);

  const startHardwareCamera = useCallback(
    async (nextFacing: 'environment' | 'user', withAudio: boolean, silentFallback = false) => {
      stopHardwareStream();
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraSource('virtual');
        if (!silentFallback) {
          setCameraNotice('目前環境不支援實體鏡頭，已自動切換為虛擬攝影棚預覽');
        }
        return false;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: nextFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: withAudio,
        });
        mediaStreamRef.current = stream;
        if (!videoElRef.current) {
          const v = document.createElement('video');
          v.playsInline = true;
          v.muted = true;
          v.autoplay = true;
          videoElRef.current = v;
        }
        videoElRef.current.srcObject = stream;
        await videoElRef.current.play().catch(() => {});
        setCameraSource('hardware');
        setCameraNotice(null);
        return true;
      } catch {
        setCameraSource('virtual');
        if (!silentFallback) {
          setCameraNotice('未偵測到鏡頭或權限未開啟，已自動降級為虛擬攝影棚預覽');
        }
        return false;
      }
    },
    [stopHardwareStream]
  );

  // Attempt hardware camera once on mount; seamlessly fall back to virtual studio if unavailable
  useEffect(() => {
    startHardwareCamera(facingMode, micEnabled, true);
    return () => {
      stopHardwareStream();
      if (timelapseTimerRef.current !== null) {
        window.clearInterval(timelapseTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update audio track mute state when mic toggle changes
  useEffect(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = micEnabled;
      });
    }
  }, [micEnabled]);

  const handleToggleCameraSource = useCallback(async () => {
    if (cameraSource === 'hardware') {
      stopHardwareStream();
      setCameraSource('virtual');
      setCameraNotice(null);
      showToast('已切換為虛擬攝影棚預覽');
    } else {
      const ok = await startHardwareCamera(facingMode, micEnabled, false);
      if (ok) {
        showToast('已啟用實體光學鏡頭');
      }
    }
  }, [cameraSource, facingMode, micEnabled, showToast, startHardwareCamera, stopHardwareStream]);

  const handleSwitchFacingMode = useCallback(async () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    setMirror(next === 'user');
    if (cameraSource === 'hardware') {
      await startHardwareCamera(next, micEnabled, false);
    } else {
      showToast(next === 'user' ? '已預設前置鏡頭（自拍鏡像）' : '已預設後置主鏡頭');
    }
  }, [cameraSource, facingMode, micEnabled, showToast, startHardwareCamera]);

  // Build dynamic watermark lines
  const buildWatermarkLines = useCallback(
    (orderCode: string, operatorName: string, tenantId: string): string[] => {
      const nowStr = new Intl.DateTimeFormat('zh-TW', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date());
      const lines = [`光匣存證 · ${nowStr}`];
      const refParts: string[] = [];
      if (orderCode.trim()) refParts.push(`單號 ${orderCode.trim()}`);
      if (operatorName.trim()) refParts.push(`人員 ${operatorName.trim()}`);
      if (tenantId.trim()) refParts.push(tenantId.trim());
      if (refParts.length > 0) {
        lines.push(refParts.join(' · '));
      }
      return lines;
    },
    []
  );

  // Main 60fps Optical Render Loop (Viewfinder + Clean Recording Canvas + 10fps Histogram)
  useEffect(() => {
    if (!virtualCanvasRef.current) {
      const vc = document.createElement('canvas');
      vc.width = 1280;
      vc.height = 960;
      virtualCanvasRef.current = vc;
    }
    if (!recordCanvasRef.current) {
      recordCanvasRef.current = document.createElement('canvas');
    }
    if (!histScratchRef.current) {
      histScratchRef.current = document.createElement('canvas');
    }

    let rafId = 0;
    let lastHistTime = 0;

    const tick = (nowMs: number) => {
      const p = renderParamsRef.current;
      const spec = getAspectSpec(p.aspectId);
      const previewCanvas = previewCanvasRef.current;

      if (previewCanvas) {
        // Choose crisp preview canvas dimensions proportional to active aspect ratio
        const targetLongEdge = 960;
        const previewW =
          spec.ratio >= 1 ? targetLongEdge : Math.round(targetLongEdge * spec.ratio);
        const previewH =
          spec.ratio >= 1 ? Math.round(targetLongEdge / spec.ratio) : targetLongEdge;

        if (previewCanvas.width !== previewW || previewCanvas.height !== previewH) {
          previewCanvas.width = previewW;
          previewCanvas.height = previewH;
        }

        const videoEl = videoElRef.current;
        const hasHardwareFrame =
          p.cameraSource === 'hardware' &&
          videoEl &&
          videoEl.readyState >= 2 &&
          videoEl.videoWidth > 0 &&
          videoEl.videoHeight > 0;

        let srcEl: HTMLVideoElement | HTMLCanvasElement;
        let srcW: number;
        let srcH: number;

        if (hasHardwareFrame && videoEl) {
          srcEl = videoEl;
          srcW = videoEl.videoWidth;
          srcH = videoEl.videoHeight;
        } else {
          const vc = virtualCanvasRef.current!;
          const vctx = vc.getContext('2d');
          if (vctx) {
            renderVirtualStudioSource(vctx, vc.width, vc.height, nowMs);
          }
          srcEl = vc;
          srcW = vc.width;
          srcH = vc.height;
        }

        const wmLines = p.watermarkEnabled
          ? buildWatermarkLines(p.watermarkOrderCode, p.watermarkOperator, p.tenantId)
          : [];

        // 1. Render HUD-assisted live viewfinder canvas
        renderOpticalFrame(previewCanvas, srcEl, srcW, srcH, {
          aspectId: p.aspectId,
          centerLock: p.centerLock,
          zoom: p.zoom,
          mirror: p.mirror,
          colorPresetId: p.colorPresetId,
          grading: p.grading,
          gridOverlay: p.gridOverlay,
          cinemaMode: p.cinemaMode,
          cinemaAssists: p.cinemaAssists,
          rollDegrees: p.rollDegrees,
          watermarkEnabled: p.watermarkEnabled,
          watermarkLines: wmLines,
          includeHudOverlays: true,
        });

        // 2. If actively recording, also render clean output frame (no zebra/grid HUD) onto recordCanvas
        if (p.isRecording && recordCanvasRef.current) {
          const rc = recordCanvasRef.current;
          const recLong = p.cinemaMode ? 1280 : 960;
          const recW = spec.ratio >= 1 ? recLong : Math.round(recLong * spec.ratio);
          const recH = spec.ratio >= 1 ? Math.round(recLong / spec.ratio) : recLong;
          if (rc.width !== recW || rc.height !== recH) {
            rc.width = recW;
            rc.height = recH;
          }
          renderOpticalFrame(rc, srcEl, srcW, srcH, {
            aspectId: p.aspectId,
            centerLock: p.centerLock,
            zoom: p.zoom,
            mirror: p.mirror,
            colorPresetId: p.colorPresetId,
            grading: p.grading,
            gridOverlay: 'none',
            cinemaMode: p.cinemaMode,
            cinemaAssists: p.cinemaAssists,
            rollDegrees: p.rollDegrees,
            watermarkEnabled: p.watermarkEnabled,
            watermarkLines: wmLines,
            includeHudOverlays: false,
          });
        }

        // 3. Throttled 10fps RGB/Luma Histogram update
        if (nowMs - lastHistTime >= 110 && histScratchRef.current) {
          lastHistTime = nowMs;
          setHistogram(analyzeCanvasHistogram(previewCanvas, histScratchRef.current));
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [buildWatermarkLines]);

  // Capture a clean full-resolution photo to IndexedDB
  const capturePhotoNow = useCallback(
    async (suffix?: string): Promise<LightBoxMediaItem | null> => {
      const p = renderParamsRef.current;
      const spec = getAspectSpec(p.aspectId);
      const preset = getColorPresetSpec(p.colorPresetId);

      const videoEl = videoElRef.current;
      const hasHardwareFrame =
        p.cameraSource === 'hardware' &&
        videoEl &&
        videoEl.readyState >= 2 &&
        videoEl.videoWidth > 0 &&
        videoEl.videoHeight > 0;

      let srcEl: HTMLVideoElement | HTMLCanvasElement;
      let srcW: number;
      let srcH: number;

      if (hasHardwareFrame && videoEl) {
        srcEl = videoEl;
        srcW = videoEl.videoWidth;
        srcH = videoEl.videoHeight;
      } else {
        const vc = virtualCanvasRef.current;
        if (!vc) return null;
        srcEl = vc;
        srcW = vc.width;
        srcH = vc.height;
      }

      const outCanvas = document.createElement('canvas');
      outCanvas.width = spec.outputWidth;
      outCanvas.height = spec.outputHeight;

      const wmLines = p.watermarkEnabled
        ? buildWatermarkLines(p.watermarkOrderCode, p.watermarkOperator, p.tenantId)
        : [];

      renderOpticalFrame(outCanvas, srcEl, srcW, srcH, {
        aspectId: p.aspectId,
        centerLock: p.centerLock,
        zoom: p.zoom,
        mirror: p.mirror,
        colorPresetId: p.colorPresetId,
        grading: p.grading,
        gridOverlay: 'none',
        cinemaMode: p.cinemaMode,
        cinemaAssists: p.cinemaAssists,
        rollDegrees: p.rollDegrees,
        watermarkEnabled: p.watermarkEnabled,
        watermarkLines: wmLines,
        includeHudOverlays: false,
      });

      // Flash feedback
      setShutterFlash(true);
      window.setTimeout(() => setShutterFlash(false), 120);

      const mimeType = settings.photoFormat;
      const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';

      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob((b) => resolve(b), mimeType, settings.photoQuality)
      );
      if (!blob) return null;

      // Compact thumbnail for fast IndexedDB library & left-drawer list rendering
      const thumbCanvas = document.createElement('canvas');
      const thumbW = 320;
      const thumbH = Math.max(180, Math.round(thumbW / spec.ratio));
      thumbCanvas.width = thumbW;
      thumbCanvas.height = thumbH;
      const tctx = thumbCanvas.getContext('2d');
      if (tctx) {
        tctx.drawImage(outCanvas, 0, 0, thumbW, thumbH);
      }
      const thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.78);

      const item: LightBoxMediaItem = {
        id: `lbx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: generateMediaFileName('photo', p.aspectId, ext, suffix),
        kind: 'photo',
        mimeType,
        sizeBytes: blob.size,
        width: spec.outputWidth,
        height: spec.outputHeight,
        aspectId: p.aspectId,
        aspectLabel: spec.label,
        colorPresetId: p.colorPresetId,
        colorPresetLabel: preset.label,
        createdAt: new Date().toISOString(),
        favorite: false,
        watermarked: p.watermarkEnabled,
        erpScenario: erpContext.scenario,
        erpRecordRef: settings.watermarkOrderCode.trim() || undefined,
        tenantId: erpContext.tenantId,
        blob,
        thumbnailDataUrl,
      };

      await saveLightBoxMedia(item);
      setMediaItems((prev) => [item, ...prev]);
      return item;
    },
    [
      buildWatermarkLines,
      erpContext.scenario,
      erpContext.tenantId,
      settings.photoFormat,
      settings.photoQuality,
      settings.watermarkOrderCode,
    ]
  );

  // Trigger single photo (with optional self-timer countdown)
  const triggerPhotoShutter = useCallback(() => {
    if (countdownVal !== null) return;
    const isSeniorVoice = interfaceMode === 'senior' && settings.seniorVoiceEnabled;

    if (timerSec === 0) {
      capturePhotoNow().then((saved) => {
        if (saved) {
          showToast(`已儲存：${saved.name}`);
          speakSeniorGuidance('拍照完成，已存進媒體庫', isSeniorVoice);
        }
      });
      return;
    }

    let remaining = timerSec;
    setCountdownVal(remaining);
    speakSeniorGuidance(`倒數 ${remaining} 秒拍照`, isSeniorVoice);

    const intervalId = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(intervalId);
        setCountdownVal(null);
        capturePhotoNow().then((saved) => {
          if (saved) {
            showToast(`倒數拍攝完成：${saved.name}`);
            speakSeniorGuidance('拍照完成，已存進媒體庫', isSeniorVoice);
          }
        });
      } else {
        setCountdownVal(remaining);
        if (remaining <= 3) speakSeniorGuidance(String(remaining), isSeniorVoice);
      }
    }, 1000);
  }, [
    capturePhotoNow,
    countdownVal,
    interfaceMode,
    settings.seniorVoiceEnabled,
    showToast,
    timerSec,
  ]);

  // 3-Shot Burst
  const handleBurstCapture = useCallback(async () => {
    if (isBurstRunning || isRecording) return;
    setIsBurstRunning(true);
    const isSeniorVoice = interfaceMode === 'senior' && settings.seniorVoiceEnabled;
    speakSeniorGuidance('開始三連拍', isSeniorVoice);
    for (let i = 1; i <= 3; i++) {
      await capturePhotoNow(`B${i}`);
      if (i < 3) {
        await new Promise((r) => window.setTimeout(r, 260));
      }
    }
    setIsBurstRunning(false);
    showToast('三連拍已完成（已存入 3 張高畫質照片）');
    speakSeniorGuidance('三連拍完成', isSeniorVoice);
  }, [capturePhotoNow, interfaceMode, isBurstRunning, isRecording, settings.seniorVoiceEnabled, showToast]);

  // Timelapse Toggle (Professional Cinema Mode)
  const handleToggleTimelapse = useCallback(() => {
    if (timelapseActive) {
      if (timelapseTimerRef.current !== null) {
        window.clearInterval(timelapseTimerRef.current);
        timelapseTimerRef.current = null;
      }
      setTimelapseActive(false);
      showToast(`縮時連拍已停止（累計 ${timelapseCount} 張）`);
      return;
    }
    setTimelapseActive(true);
    setTimelapseCount(1);
    capturePhotoNow('TL01');
    let count = 1;
    timelapseTimerRef.current = window.setInterval(() => {
      count += 1;
      setTimelapseCount(count);
      capturePhotoNow(`TL${String(count).padStart(2, '0')}`);
    }, settings.timelapseIntervalSec * 1000);
    showToast(`已啟動縮時連拍（每 ${settings.timelapseIntervalSec} 秒拍攝 1 張）`);
  }, [capturePhotoNow, settings.timelapseIntervalSec, showToast, timelapseActive, timelapseCount]);

  // Recording Timer Ticker
  useEffect(() => {
    if (!isRecording || isRecordPaused) return;
    const id = window.setInterval(() => {
      setRecordSeconds((prev) => {
        const next = prev + 1;
        recordSecondsRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording, isRecordPaused]);

  // Start / Stop Video Recording (100% client-side MediaRecorder)
  const startRecording = useCallback(() => {
    const rc = recordCanvasRef.current;
    if (!rc || typeof MediaRecorder === 'undefined') {
      showToast('目前瀏覽器不支援 MediaRecorder 錄影');
      return;
    }

    const spec = getAspectSpec(aspectId);
    const recLong = interfaceMode === 'cinema' ? 1280 : 960;
    rc.width = spec.ratio >= 1 ? recLong : Math.round(recLong * spec.ratio);
    rc.height = spec.ratio >= 1 ? Math.round(recLong / spec.ratio) : recLong;

    // Draw initial frame immediately before capturing stream
    const previewCanvas = previewCanvasRef.current;
    const rctx = rc.getContext('2d');
    if (previewCanvas && rctx) {
      rctx.drawImage(previewCanvas, 0, 0, rc.width, rc.height);
    }

    const canvasStream = rc.captureStream(30);
    const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    if (micEnabled && mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach((tr) => {
        if (tr.readyState === 'live') tracks.push(tr);
      });
    }

    const combinedStream = new MediaStream(tracks);
    const preferredTypes = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4',
    ];
    const mimeType =
      preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';

    const bitrateBps =
      (interfaceMode === 'cinema' ? Math.max(8, settings.videoBitrateMbps) : settings.videoBitrateMbps) *
      1_000_000;

    try {
      const recorder = new MediaRecorder(combinedStream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: bitrateBps,
      });

      recordChunksRef.current = [];
      recordStartTimeRef.current = Date.now();
      recordSecondsRef.current = 0;
      setRecordSeconds(0);
      setIsRecordPaused(false);
      setIsRecording(true);

      const capturedAspectId = aspectId;
      const capturedPresetId = colorPresetId;
      const capturedW = rc.width;
      const capturedH = rc.height;
      const capturedWatermarked = settings.watermarkEnabled;
      const posterThumb = rc.toDataURL('image/jpeg', 0.78);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        setIsRecording(false);
        setIsRecordPaused(false);
        const finalType = recorder.mimeType || 'video/webm';
        const ext = finalType.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(recordChunksRef.current, { type: finalType });
        const dur = Math.max(1, recordSecondsRef.current);
        const aspectSpec = getAspectSpec(capturedAspectId);
        const presetSpec = getColorPresetSpec(capturedPresetId);

        const item: LightBoxMediaItem = {
          id: `lbx_vid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: generateMediaFileName('video', capturedAspectId, ext),
          kind: 'video',
          mimeType: finalType,
          sizeBytes: blob.size,
          width: capturedW,
          height: capturedH,
          aspectId: capturedAspectId,
          aspectLabel: aspectSpec.label,
          colorPresetId: capturedPresetId,
          colorPresetLabel: presetSpec.label,
          createdAt: new Date().toISOString(),
          durationSec: dur,
          favorite: false,
          watermarked: capturedWatermarked,
          erpScenario: erpContext.scenario,
          erpRecordRef: settings.watermarkOrderCode.trim() || undefined,
          tenantId: erpContext.tenantId,
          blob,
          thumbnailDataUrl: posterThumb,
        };

        await saveLightBoxMedia(item);
        setMediaItems((prev) => [item, ...prev]);
        showToast(`錄影已完成並存檔（${formatDuration(dur)}）`);
        speakSeniorGuidance(
          '錄影結束，影片已存進媒體庫',
          interfaceMode === 'senior' && settings.seniorVoiceEnabled
        );
      };

      recorderRef.current = recorder;
      recorder.start(250);
      speakSeniorGuidance(
        '開始錄影',
        interfaceMode === 'senior' && settings.seniorVoiceEnabled
      );
    } catch {
      setIsRecording(false);
      showToast('無法啟動瀏覽器錄影編碼，請檢查權限或瀏覽器版本');
    }
  }, [
    aspectId,
    colorPresetId,
    erpContext.scenario,
    erpContext.tenantId,
    interfaceMode,
    micEnabled,
    settings.seniorVoiceEnabled,
    settings.videoBitrateMbps,
    settings.watermarkEnabled,
    settings.watermarkOrderCode,
    showToast,
  ]);

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  }, []);

  const togglePauseRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      setIsRecordPaused(true);
      showToast('錄影已暫停');
    } else if (rec.state === 'paused') {
      rec.resume();
      setIsRecordPaused(false);
      showToast('已繼續錄影');
    }
  }, [showToast]);

  const handleVideoSnapshot = useCallback(async () => {
    const saved = await capturePhotoNow('SNAP');
    if (saved) {
      showToast(`錄影截圖已儲存：${saved.name}`);
    }
  }, [capturePhotoNow, showToast]);

  // Apply ERP Scenario Quick Preset
  const handleApplyErpScenario = useCallback(
    (scenario: LightBoxErpScenario) => {
      const preset = LIGHTBOX_ERP_SCENARIO_PRESETS.find((s) => s.id === scenario);
      if (!preset) return;
      setErpContext((prev) => ({
        ...prev,
        scenario,
        targetTable: preset.targetTable,
        autoWatermark: preset.autoWatermark,
        recommendedAspect: preset.recommendedAspect,
      }));
      setAspectId(preset.recommendedAspect);
      setSettings((prev) => ({
        ...prev,
        watermarkEnabled: preset.autoWatermark,
      }));
      if (preset.suggestSeniorMode && interfaceMode !== 'senior') {
        showToast(`已套用「${preset.label}」（${preset.recommendedAspect}），可於左側選單切換樂齡大字`);
      } else {
        showToast(
          `已套用「${preset.label}」· 比例 ${preset.recommendedAspect}${
            preset.autoWatermark ? ' · 已自動開啟時間戳浮水印' : ''
          }`
        );
      }
    },
    [interfaceMode, showToast]
  );

  // Media Library & ERP Attachment Handlers
  const handleToggleFavorite = useCallback(async (item: LightBoxMediaItem) => {
    const nextFav = !item.favorite;
    const updated = await updateLightBoxMedia(item.id, { favorite: nextFav });
    if (updated) {
      setMediaItems((prev) => prev.map((m) => (m.id === item.id ? updated : m)));
      setLightboxItem((curr) => (curr?.id === item.id ? updated : curr));
    }
  }, []);

  const handleRenameItem = useCallback(
    async (item: LightBoxMediaItem, nextName: string) => {
      const updated = await updateLightBoxMedia(item.id, { name: nextName });
      if (updated) {
        setMediaItems((prev) => prev.map((m) => (m.id === item.id ? updated : m)));
        setLightboxItem((curr) => (curr?.id === item.id ? updated : curr));
        showToast(`已重新命名為：${nextName}`);
      }
    },
    [showToast]
  );

  const handleDeleteItems = useCallback(
    async (ids: string[]) => {
      await deleteLightBoxMediaBatch(ids);
      const idSet = new Set(ids);
      setMediaItems((prev) => prev.filter((m) => !idSet.has(m.id)));
      setLightboxItem((curr) => (curr && idSet.has(curr.id) ? null : curr));
      showToast(`已刪除 ${ids.length} 件媒體作品`);
    },
    [showToast]
  );

  const handleClearVault = useCallback(async () => {
    await clearLightBoxMediaVault();
    setMediaItems([]);
    setLightboxItem(null);
    showToast('已清空本機 IndexedDB 離線媒體暫存庫');
  }, [showToast]);

  const handleAttachToErp = useCallback(
    async (item: LightBoxMediaItem, scenario: LightBoxErpScenario) => {
      const preset = LIGHTBOX_ERP_SCENARIO_PRESETS.find((s) => s.id === scenario);
      const targetLabel = preset?.label || 'ERP 業務模組';
      const nextContext: LightBoxErpContext = {
        ...erpContext,
        scenario,
        targetTable: preset?.targetTable || erpContext.targetTable || 'products',
        orderCode: settings.watermarkOrderCode || erpContext.orderCode,
        operatorName: settings.watermarkOperator || erpContext.operatorName,
      };

      const updated = await updateLightBoxMedia(item.id, {
        erpScenario: scenario,
        erpAttachedTarget: targetLabel,
        erpRecordRef: nextContext.orderCode || nextContext.productSku || nextContext.distributorId || nextContext.targetTable,
      });

      const finalItem = updated || item;
      setMediaItems((prev) => prev.map((m) => (m.id === item.id ? finalItem : m)));
      setLightboxItem((curr) => (curr?.id === item.id ? finalItem : curr));

      if (onAttachToErp) {
        await onAttachToErp(finalItem, nextContext);
      }
      showToast(`已成功掛載至「${targetLabel}」（資料表：${nextContext.targetTable}）`);
    },
    [erpContext, onAttachToErp, settings.watermarkOperator, settings.watermarkOrderCode, showToast]
  );

  // Derived Layout Values
  const activeDeviceSpec = useMemo(
    () => LIGHTBOX_DEVICE_SPECS.find((d) => d.id === devicePreview) || LIGHTBOX_DEVICE_SPECS[0],
    [devicePreview]
  );
  const isCompactViewport = activeDeviceSpec.isCompactLayout || windowWidth < 840;
  const isSenior = interfaceMode === 'senior';
  const isCinema = interfaceMode === 'cinema';
  const latestItem = mediaItems[0] || null;
  const totalStorageBytes = useMemo(
    () => mediaItems.reduce((sum, m) => sum + m.sizeBytes, 0),
    [mediaItems]
  );
  const activeAspectSpec = getAspectSpec(aspectId);

  // Outer Frame Width for 4-Device Live Preview Switcher
  const frameStyle = useMemo<React.CSSProperties>(() => {
    if (devicePreview === 'desktop') {
      return { width: '100%', maxWidth: '100%' };
    }
    return {
      width: '100%',
      maxWidth: `${activeDeviceSpec.widthPx}px`,
    };
  }, [activeDeviceSpec.widthPx, devicePreview]);

  return (
    <div className="h-[100dvh] w-full bg-[#060708] text-[#F3F4F6] flex flex-col items-center justify-center overflow-hidden select-none">
      {/* Device-Responsive Darkroom Workstation Shell */}
      <div
        style={frameStyle}
        className={`relative h-full bg-[#0B0C0E] flex flex-col overflow-hidden transition-[max-width] duration-200 ${
          devicePreview !== 'desktop' ? 'border-x border-[#262B36]' : ''
        }`}
      >
        {/* ================= TOP BAR ================= */}
        <header
          className={`shrink-0 bg-[#15181F] border-b border-[#262B36] px-3 sm:px-4 flex items-center justify-between gap-2 ${
            isSenior ? 'h-16' : 'h-14'
          }`}
        >
          {/* Left Zone: Left Three-Line (≡) + Brand Name (+ Exit back to ERP) */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => {
                setRightDrawerOpen(false);
                setLeftDrawerOpen((v) => !v);
              }}
              aria-label="開啟左側拍攝控制選單"
              className={`${
                isSenior ? 'w-12 h-12' : 'w-10 h-10'
              } rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors`}
            >
              <Menu className={isSenior ? 'w-5 h-5' : 'w-4 h-4'} />
            </button>

            {onExit && !isCompactViewport && (
              <button
                type="button"
                onClick={onExit}
                className="h-9 px-2.5 rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] text-[#D1D5DB] hover:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{exitLabel}</span>
              </button>
            )}

            {!isCompactViewport && (
              <div className="flex items-center gap-2 min-w-0">
                <span className={`${isSenior ? 'text-lg' : 'text-base'} font-bold tracking-tight text-white whitespace-nowrap`}>
                  光匣
                </span>
                <span className="hidden lg:inline text-xs text-[#9CA3AF] whitespace-nowrap">
                  專業拍照與錄影模組
                </span>
              </div>
            )}
          </div>

          {/* Center Zone: Desktop/Laptop 3-Tab Navigation OR Compact Centered Brand */}
          {isCompactViewport ? (
            <div className="flex items-center gap-2 min-w-0">
              {onExit && (
                <button
                  type="button"
                  onClick={onExit}
                  aria-label={exitLabel}
                  className="w-9 h-9 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-[#D1D5DB] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <span className={`${isSenior ? 'text-lg' : 'text-base'} font-bold tracking-tight text-white whitespace-nowrap truncate`}>
                光匣
              </span>
            </div>
          ) : (
            <nav aria-label="光匣主分頁" className="flex items-center gap-5 sm:gap-7 shrink-0">
              {(
                [
                  { id: 'studio' as const, label: '拍攝工作台' },
                  { id: 'library' as const, label: `媒體庫 (${mediaItems.length})` },
                  { id: 'settings' as const, label: '拍攝設定' },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative py-1.5 ${
                      isSenior ? 'text-base' : 'text-sm'
                    } font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active ? 'text-[#E5A93B]' : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span className="absolute left-0 right-0 -bottom-[15px] h-[2px] bg-[#E5A93B]" />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right Zone: Camera Source Toggle + Right Three-Line (≡) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleCameraSource}
              className={`${
                isSenior ? 'h-11 px-3 text-sm' : 'h-9 px-2.5 sm:px-3 text-xs'
              } rounded-lg border font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                cameraSource === 'hardware'
                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                  : 'bg-[#0B0C0E] border-[#262B36] text-[#E5E7EB] hover:border-[#E5A93B]'
              }`}
            >
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span className={isCompactViewport && windowWidth < 460 ? 'hidden sm:inline' : ''}>
                {cameraSource === 'hardware' ? '實體鏡頭' : '啟用實體鏡頭'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLeftDrawerOpen(false);
                setRightDrawerOpen((v) => !v);
              }}
              aria-label="開啟右側光學監看與調色選單"
              className={`${
                isSenior ? 'w-12 h-12' : 'w-10 h-10'
              } rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors`}
            >
              <Menu className={isSenior ? 'w-5 h-5' : 'w-4 h-4'} />
            </button>
          </div>
        </header>

        {/* ================= MAIN WORKSPACE BODY ================= */}
        {activeTab === 'studio' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#0B0C0E]">
            {/* Center Optical Viewfinder Stage (fits cleanly inside single screen without scroll) */}
            <div className="flex-1 min-h-0 relative flex items-center justify-center p-2 sm:p-3 overflow-hidden bg-[#0B0C0E]">
              <canvas
                ref={previewCanvasRef}
                className="max-w-full max-h-full object-contain border border-[#262B36] bg-black block"
              />

              {/* Shutter Flash Feedback */}
              {shutterFlash && (
                <div className="pointer-events-none absolute inset-0 bg-white/80 z-20" />
              )}

              {/* Subtle Top-Left Optical Readout (clean unboxed text, no pill clutter) */}
              <div className="pointer-events-none absolute top-3 left-4 right-4 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#E5E7EB]/90">
                <div className="bg-[#0B0C0E]/75 px-2 py-1 rounded flex items-center gap-2 min-w-0 truncate">
                  <span className="text-[#E5A93B] font-sans font-semibold">{activeAspectSpec.label}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeAspectSpec.outputWidth}×{activeAspectSpec.outputHeight}
                  </span>
                  <span className="hidden sm:inline" aria-hidden="true">·</span>
                  <span className="hidden sm:inline font-sans">
                    {cameraSource === 'hardware' ? '實體鏡頭' : '虛擬攝影棚'}
                  </span>
                  {centerLock && (
                    <>
                      <span className="hidden md:inline" aria-hidden="true">·</span>
                      <span className="hidden md:inline font-sans text-[#E5A93B]">正中鎖定</span>
                    </>
                  )}
                </div>

                {/* Real Recording or Timelapse Active Indicator */}
                <div className="flex items-center gap-2 shrink-0">
                  {isRecording && (
                    <div className="bg-[#E11D48] text-white px-2.5 py-1 rounded font-mono font-bold flex items-center gap-1.5">
                      <span>{isRecordPaused ? 'PAUSED' : 'REC'}</span>
                      <span>{formatDuration(recordSeconds)}</span>
                    </div>
                  )}
                  {timelapseActive && (
                    <div className="bg-[#E5A93B] text-[#0B0C0E] px-2.5 py-1 rounded font-mono font-bold">
                      縮時 #{timelapseCount}
                    </div>
                  )}
                </div>
              </div>

              {/* Self-Timer Big Countdown Overlay */}
              {countdownVal !== null && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 z-20">
                  <span className="text-7xl sm:text-8xl font-mono font-bold tabular-nums text-[#E5A93B]">
                    {countdownVal}
                  </span>
                </div>
              )}

              {/* Graceful Camera Fallback Notice */}
              {cameraNotice && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[92%] bg-[#15181F]/95 border border-[#262B36] px-3 py-1.5 rounded-lg text-xs text-[#E5E7EB] flex items-center gap-2 z-20">
                  <span className="truncate">{cameraNotice}</span>
                  <button
                    type="button"
                    onClick={() => setCameraNotice(null)}
                    className="text-[#E5A93B] font-semibold shrink-0 cursor-pointer"
                  >
                    知道了
                  </button>
                </div>
              )}
            </div>

            {/* ================= BOTTOM SHOOTING CONTROL DECK ================= */}
            <div
              className={`shrink-0 bg-[#15181F] border-t border-[#262B36] ${
                isCompactViewport ? 'px-3 py-2.5 space-y-2' : 'px-4 py-3'
              }`}
            >
              {isCompactViewport ? (
                /* Tablet & Mobile One-Hand Ergonomic Shutter Layout */
                <div className="space-y-2">
                  {/* Row 1: Zoom Slider + Mic + Quick Mode */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <ZoomIn className="w-3.5 h-3.5 text-[#E5A93B] shrink-0" />
                      <input
                        type="range"
                        min={1}
                        max={3}
                        step={0.1}
                        value={zoom}
                        aria-label="數位變焦倍率"
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="flex-1 min-w-0 accent-[#E5A93B] cursor-pointer"
                      />
                      <span className="font-mono tabular-nums text-xs text-[#E5A93B] w-9 text-right shrink-0">
                        {zoom.toFixed(1)}×
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setMicEnabled((v) => !v)}
                      aria-label={micEnabled ? '關閉麥克風' : '開啟麥克風'}
                      className={`h-8 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0 ${
                        micEnabled
                          ? 'bg-[#0B0C0E] border-[#262B36] text-white'
                          : 'bg-[#E11D48]/20 border-[#E11D48] text-[#FCA5A5]'
                      }`}
                    >
                      {micEnabled ? <Mic className="w-3.5 h-3.5 text-[#E5A93B]" /> : <MicOff className="w-3.5 h-3.5" />}
                      <span>{micEnabled ? '麥克風開' : '靜音'}</span>
                    </button>
                  </div>

                  {/* Row 2: Thumbnail (Left) | Shutter & Mode (Center) | Burst/Timelapse or Rec Controls (Right) */}
                  <div className="grid grid-cols-3 items-center gap-2">
                    {/* Left: Latest Thumb */}
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          latestItem ? setLightboxItem(latestItem) : setActiveTab('library')
                        }
                        aria-label="檢視最新拍攝作品"
                        className="w-11 h-11 rounded-lg overflow-hidden bg-[#0B0C0E] border border-[#262B36] shrink-0 flex items-center justify-center cursor-pointer"
                      >
                        {latestItem ? (
                          <img
                            src={latestItem.thumbnailDataUrl}
                            alt={latestItem.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Images className="w-4 h-4 text-[#6B7280]" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('library')}
                        className="min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-[11px] font-semibold text-white truncate">
                          媒體庫 · {mediaItems.length} 件
                        </div>
                        <div className="text-[10px] text-[#9CA3AF] truncate font-mono">
                          {latestItem ? latestItem.aspectLabel : '尚無作品'}
                        </div>
                      </button>
                    </div>

                    {/* Center: Main Shutter + Photo/Video Switch */}
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="flex items-center bg-[#0B0C0E] border border-[#262B36] rounded-md p-0.5">
                        <button
                          type="button"
                          disabled={isRecording}
                          onClick={() => setCaptureKind('photo')}
                          className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                            captureKind === 'photo'
                              ? 'bg-[#E5A93B] text-[#0B0C0E]'
                              : 'text-[#9CA3AF]'
                          }`}
                        >
                          拍照
                        </button>
                        <button
                          type="button"
                          disabled={isRecording}
                          onClick={() => setCaptureKind('video')}
                          className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                            captureKind === 'video'
                              ? 'bg-[#E11D48] text-white'
                              : 'text-[#9CA3AF]'
                          }`}
                        >
                          錄影
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (captureKind === 'photo') {
                            triggerPhotoShutter();
                          } else if (isRecording) {
                            stopRecording();
                          } else {
                            startRecording();
                          }
                        }}
                        aria-label={
                          captureKind === 'photo'
                            ? '按下快門拍照'
                            : isRecording
                              ? '停止錄影'
                              : '開始錄影'
                        }
                        className={`${
                          isSenior ? 'w-16 h-16' : 'w-14 h-14'
                        } rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
                          captureKind === 'photo'
                            ? 'border-[#E5A93B] bg-[#0B0C0E]'
                            : 'border-[#E11D48] bg-[#0B0C0E]'
                        }`}
                      >
                        {captureKind === 'photo' ? (
                          <span
                            className={`${
                              isSenior ? 'w-12 h-12' : 'w-10 h-10'
                            } rounded-full bg-white block`}
                          />
                        ) : isRecording ? (
                          <span className="w-5 h-5 rounded-sm bg-[#E11D48] block" />
                        ) : (
                          <span
                            className={`${
                              isSenior ? 'w-12 h-12' : 'w-10 h-10'
                            } rounded-full bg-[#E11D48] block`}
                          />
                        )}
                      </button>
                    </div>

                    {/* Right: Burst / Timelapse OR Recording Pause & Snapshot */}
                    <div className="flex flex-col items-end gap-1.5">
                      {isRecording ? (
                        <>
                          <button
                            type="button"
                            onClick={togglePauseRecording}
                            className="h-8 px-2.5 rounded-lg bg-[#0B0C0E] border border-[#262B36] text-xs font-semibold text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            {isRecordPaused ? (
                              <>
                                <Play className="w-3.5 h-3.5 text-[#E5A93B]" />
                                <span>繼續</span>
                              </>
                            ) : (
                              <>
                                <Pause className="w-3.5 h-3.5 text-[#E5A93B]" />
                                <span>暫停</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={handleVideoSnapshot}
                            className="h-8 px-2.5 rounded-lg bg-[#0B0C0E] border border-[#E5A93B] text-xs font-semibold text-[#E5A93B] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>錄影截圖</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBurstRunning}
                            onClick={handleBurstCapture}
                            className={`${
                              isSenior ? 'h-10 px-3 text-sm' : 'h-8 px-2.5 text-xs'
                            } rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] font-semibold text-[#E5E7EB] cursor-pointer whitespace-nowrap`}
                          >
                            {isBurstRunning ? '連拍中...' : '三連拍'}
                          </button>
                          {isCinema && (
                            <button
                              type="button"
                              onClick={handleToggleTimelapse}
                              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                                timelapseActive
                                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                                  : 'bg-[#0B0C0E] border-[#262B36] text-[#E5A93B]'
                              }`}
                            >
                              <Clock className="w-3 h-3" />
                              <span>{timelapseActive ? '停縮時' : '縮時連拍'}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* Desktop & Laptop 3-Column Darkroom Control Bar */
                <div className="grid grid-cols-12 items-center gap-4">
                  {/* Left: Latest Thumbnail + Filename + Media Library Count */}
                  <div className="col-span-4 flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        latestItem ? setLightboxItem(latestItem) : setActiveTab('library')
                      }
                      aria-label="開啟最新拍攝大圖燈箱"
                      className={`${
                        isSenior ? 'w-14 h-14' : 'w-12 h-12'
                      } rounded-lg overflow-hidden bg-[#0B0C0E] border border-[#262B36] hover:border-[#E5A93B] shrink-0 flex items-center justify-center cursor-pointer transition-colors`}
                    >
                      {latestItem ? (
                        <img
                          src={latestItem.thumbnailDataUrl}
                          alt={latestItem.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-center"
                        />
                      ) : (
                        <Images className="w-5 h-5 text-[#6B7280]" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          latestItem ? setLightboxItem(latestItem) : setActiveTab('library')
                        }
                        className={`block max-w-full text-left ${
                          isSenior ? 'text-sm' : 'text-xs'
                        } font-semibold text-white hover:text-[#E5A93B] truncate cursor-pointer`}
                      >
                        {latestItem ? latestItem.name : '尚無拍攝作品'}
                      </button>
                      <div className="flex items-center gap-2 mt-0.5">
                        <button
                          type="button"
                          onClick={() => setActiveTab('library')}
                          className="text-xs text-[#9CA3AF] hover:text-white font-mono tabular-nums cursor-pointer"
                        >
                          媒體庫 · {mediaItems.length} 件
                        </button>
                        {latestItem && onAttachToErp && (
                          <button
                            type="button"
                            onClick={() =>
                              handleAttachToErp(
                                latestItem,
                                erpContext.scenario === 'general'
                                  ? 'product_catalog'
                                  : erpContext.scenario
                              )
                            }
                            className="text-[11px] font-semibold text-[#E5A93B] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Link2 className="w-3 h-3" />
                            <span>掛載 ERP</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Center: Mode Switch + Shutter/Record + Burst / Timelapse / Recording Controls */}
                  <div className="col-span-4 flex items-center justify-center gap-3">
                    {/* Photo / Video Switch */}
                    <div className="flex items-center bg-[#0B0C0E] border border-[#262B36] rounded-lg p-1 shrink-0">
                      <button
                        type="button"
                        disabled={isRecording}
                        onClick={() => setCaptureKind('photo')}
                        className={`${
                          isSenior ? 'px-3.5 py-2 text-sm' : 'px-2.5 py-1.5 text-xs'
                        } rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          captureKind === 'photo'
                            ? 'bg-[#E5A93B] text-[#0B0C0E]'
                            : 'text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        拍照
                      </button>
                      <button
                        type="button"
                        disabled={isRecording}
                        onClick={() => setCaptureKind('video')}
                        className={`${
                          isSenior ? 'px-3.5 py-2 text-sm' : 'px-2.5 py-1.5 text-xs'
                        } rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          captureKind === 'video'
                            ? 'bg-[#E11D48] text-white'
                            : 'text-[#9CA3AF] hover:text-white'
                        }`}
                      >
                        錄影
                      </button>
                    </div>

                    {/* Primary Shutter / Record Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (captureKind === 'photo') {
                          triggerPhotoShutter();
                        } else if (isRecording) {
                          stopRecording();
                        } else {
                          startRecording();
                        }
                      }}
                      aria-label={
                        captureKind === 'photo'
                          ? '按下主快門拍照'
                          : isRecording
                            ? '停止錄影'
                            : '開始錄影'
                      }
                      className={`${
                        isSenior ? 'w-16 h-16' : 'w-14 h-14'
                      } rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 ${
                        captureKind === 'photo'
                          ? 'border-[#E5A93B] bg-[#0B0C0E] hover:border-white'
                          : 'border-[#E11D48] bg-[#0B0C0E]'
                      }`}
                    >
                      {captureKind === 'photo' ? (
                        <span
                          className={`${
                            isSenior ? 'w-12 h-12' : 'w-10 h-10'
                          } rounded-full bg-white block`}
                        />
                      ) : isRecording ? (
                        <Square className="w-5 h-5 fill-[#E11D48] text-[#E11D48]" />
                      ) : (
                        <span
                          className={`${
                            isSenior ? 'w-12 h-12' : 'w-10 h-10'
                          } rounded-full bg-[#E11D48] block`}
                        />
                      )}
                    </button>

                    {/* Secondary Action: Recording Pause + Snapshot OR Burst + Cinema Timelapse */}
                    <div className="flex items-center gap-2 shrink-0">
                      {isRecording ? (
                        <>
                          <button
                            type="button"
                            onClick={togglePauseRecording}
                            className="h-10 px-3 rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            {isRecordPaused ? (
                              <>
                                <Play className="w-3.5 h-3.5 text-[#E5A93B]" />
                                <span>繼續</span>
                              </>
                            ) : (
                              <>
                                <Pause className="w-3.5 h-3.5 text-[#E5A93B]" />
                                <span>暫停</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={handleVideoSnapshot}
                            className="h-10 px-3 rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#E5A93B] text-xs font-semibold text-[#E5A93B] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>錄影截圖</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBurstRunning}
                            onClick={handleBurstCapture}
                            className={`${
                              isSenior ? 'h-12 px-4 text-sm' : 'h-10 px-3 text-xs'
                            } rounded-lg bg-[#0B0C0E] hover:bg-[#1E232D] border border-[#262B36] font-semibold text-[#E5E7EB] cursor-pointer whitespace-nowrap`}
                          >
                            {isBurstRunning ? '連拍中...' : '三連拍'}
                          </button>

                          {isCinema && (
                            <button
                              type="button"
                              onClick={handleToggleTimelapse}
                              className={`h-10 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                                timelapseActive
                                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                                  : 'bg-[#0B0C0E] border-[#262B36] hover:border-[#E5A93B] text-[#E5A93B]'
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>{timelapseActive ? '停止縮時' : '縮時連拍'}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right: Digital Zoom Slider (1.0× - 3.0×) + Mic Switch */}
                  <div className="col-span-4 flex items-center justify-end gap-3 min-w-0">
                    <div className="flex items-center gap-2 min-w-0 max-w-[200px] flex-1">
                      <span className="text-[11px] text-[#9CA3AF] whitespace-nowrap">變焦</span>
                      <input
                        type="range"
                        min={1}
                        max={3}
                        step={0.1}
                        value={zoom}
                        aria-label="數位變焦倍率"
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="flex-1 min-w-[70px] accent-[#E5A93B] cursor-pointer"
                      />
                      <span className="font-mono tabular-nums text-xs text-[#E5A93B] font-semibold w-9 text-right shrink-0">
                        {zoom.toFixed(1)}×
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setMicEnabled((v) => !v)}
                      aria-label={micEnabled ? '關閉麥克風' : '開啟麥克風'}
                      className={`${
                        isSenior ? 'h-11 px-3.5 text-sm' : 'h-10 px-3 text-xs'
                      } rounded-lg border font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        micEnabled
                          ? 'bg-[#0B0C0E] border-[#262B36] text-white hover:border-[#4B5563]'
                          : 'bg-[#E11D48]/20 border-[#E11D48] text-[#FCA5A5]'
                      }`}
                    >
                      {micEnabled ? (
                        <Mic className="w-4 h-4 text-[#E5A93B]" />
                      ) : (
                        <MicOff className="w-4 h-4" />
                      )}
                      <span>{micEnabled ? '麥克風開' : '已靜音'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'library' && (
          <LightBoxMediaLibrary
            items={mediaItems}
            onOpenLightbox={setLightboxItem}
            onToggleFavorite={handleToggleFavorite}
            onRenameItem={handleRenameItem}
            onDeleteItems={handleDeleteItems}
            onAttachItem={handleAttachToErp}
            erpContext={erpContext}
            isSenior={isSenior}
          />
        )}

        {activeTab === 'settings' && (
          <LightBoxSettingsView
            settings={settings}
            onChangeSettings={setSettings}
            erpContext={erpContext}
            onApplyErpScenario={handleApplyErpScenario}
            totalMediaCount={mediaItems.length}
            totalStorageBytes={totalStorageBytes}
            onClearVault={handleClearVault}
            isCinemaMode={isCinema}
          />
        )}

        {/* ================= TABLET & MOBILE BOTTOM 3-TAB NAVIGATION ================= */}
        {isCompactViewport && (
          <nav
            aria-label="光匣行動底部導覽"
            className="shrink-0 h-14 bg-[#0B0C0E] border-t border-[#262B36] grid grid-cols-3"
          >
            {(
              [
                { id: 'studio' as const, label: '拍攝工作台', icon: Camera },
                { id: 'library' as const, label: `媒體庫 (${mediaItems.length})`, icon: FolderOpen },
                { id: 'settings' as const, label: '拍攝設定', icon: Settings },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                    active ? 'text-[#E5A93B]' : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* ================= LEFT & RIGHT THREE-LINE DRAWERS ================= */}
        <LightBoxLeftDrawer
          open={leftDrawerOpen}
          onClose={() => setLeftDrawerOpen(false)}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          mediaItems={mediaItems}
          onOpenLightbox={setLightboxItem}
          interfaceMode={interfaceMode}
          onChangeInterfaceMode={(m) => {
            setInterfaceMode(m);
            if (m === 'senior') {
              speakSeniorGuidance('已切換至樂齡大字模式', settings.seniorVoiceEnabled);
            }
          }}
          devicePreview={devicePreview}
          onChangeDevicePreview={setDevicePreview}
          cameraSource={cameraSource}
          onToggleCameraSource={handleToggleCameraSource}
          facingMode={facingMode}
          onSwitchFacingMode={handleSwitchFacingMode}
          mirror={mirror}
          onToggleMirror={() => setMirror((v) => !v)}
          centerLock={centerLock}
          onToggleCenterLock={() => setCenterLock((v) => !v)}
          aspectId={aspectId}
          onChangeAspectId={setAspectId}
          gridOverlay={gridOverlay}
          onChangeGridOverlay={setGridOverlay}
          timerSec={timerSec}
          onChangeTimerSec={setTimerSec}
        />

        <LightBoxRightDrawer
          open={rightDrawerOpen}
          onClose={() => setRightDrawerOpen(false)}
          interfaceMode={interfaceMode}
          onEnableCinemaMode={() => {
            setInterfaceMode('cinema');
            showToast('已解鎖「專業電影」監看輔助與高碼率錄影');
          }}
          cinemaAssists={cinemaAssists}
          onChangeCinemaAssists={setCinemaAssists}
          histogram={histogram}
          colorPresetId={colorPresetId}
          onChangeColorPresetId={setColorPresetId}
          grading={grading}
          onChangeGrading={setGrading}
        />

        {/* Subtle Non-Intrusive Toast Banner */}
        {toastMsg && (
          <div
            role="status"
            className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-[60] max-w-[90%] bg-[#15181F] border border-[#E5A93B] text-white px-3.5 py-2 rounded-lg text-xs font-semibold truncate"
          >
            {toastMsg}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Preview Modal */}
      <LightBoxPreviewModal
        item={lightboxItem}
        onClose={() => setLightboxItem(null)}
        onToggleFavorite={handleToggleFavorite}
        onRenameItem={handleRenameItem}
        onDeleteItem={(id) => handleDeleteItems([id])}
        onAttachItem={handleAttachToErp}
        defaultScenario={erpContext.scenario}
      />
    </div>
  );
};
