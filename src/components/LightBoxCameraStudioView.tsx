/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Eye,
  EyeOff,
  FolderOpen,
  Images,
  KeyRound,
  Link2,
  Lock,
  Maximize2,
  Menu,
  Mic,
  MicOff,
  Palette,
  Pause,
  Play,
  Radio,
  Save,
  Settings,
  SlidersHorizontal,
  Square,
  SwitchCamera,
  Unlock,
  Video,
  X,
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
  composeWatermarkLines,
  HistogramMetrics,
  LightBoxWatermarkPosition,
  renderOpticalFrame,
  renderVirtualStudioSource,
} from '../services/lightBoxCanvasEngine';
import {
  DEFAULT_LIGHTBOX_BOTTOM_BAR_CONFIG,
  LightBoxBottomBarConfig,
  LightBoxLeftDrawer,
  LightBoxMainTab,
  LightBoxRightDrawer,
} from './lightbox/LightBoxSideDrawers';
import {
  BREAKFAST_POS_THEMES,
  BreakfastPosThemeId,
  DEFAULT_CRUD_PASSCODE,
} from '../services/breakfastPosEngine';
import {
  LightBoxMediaLibrary,
  LightBoxPreviewModal,
} from './lightbox/LightBoxMediaLibrary';
import {
  LightBoxAiSystemQuickTarget,
  LightBoxSettingsView,
  LightBoxStudioSettings,
} from './lightbox/LightBoxSettingsView';
import { LightBoxLiveRoomView } from './lightbox/LightBoxLiveRoomView';
import {
  LightBoxAutoPublishConfig,
  getDefaultOutlineForTarget,
  getSystemTargetMeta,
  loadLightBoxAutoPublishConfig,
  publishLightBoxMediaToNativeSystem,
  saveLightBoxAutoPublishConfig,
  saveSystemLightBoxAttachment,
  subscribeLightBoxAutoPublishConfig,
} from '../services/lightBoxErpRouter';

export interface LightBoxCameraStudioViewProps {
  initialContext?: Partial<LightBoxErpContext>;
  onAttachToErp?: LightBoxAttachCallback;
  onExit?: () => void;
  exitLabel?: string;
  returnTargetLabel?: string;
  autoReturnOnAttach?: boolean;
  asModal?: boolean;
  photoOnly?: boolean;
  initialCaptureKind?: 'photo' | 'video';
  initialTab?: LightBoxMainTab;
  defaultInterfaceMode?: LightBoxInterfaceMode;
}

export const LightBoxCameraStudioView: React.FC<LightBoxCameraStudioViewProps> = ({
  initialContext,
  onAttachToErp,
  onExit,
  exitLabel = '返回 ERP',
  returnTargetLabel,
  autoReturnOnAttach,
  asModal = false,
  photoOnly = false,
  initialCaptureKind = 'photo',
  initialTab = 'studio',
  defaultInterfaceMode = 'standard',
}) => {
  // Navigation & Drawers
  const [activeTab, setActiveTab] = useState<LightBoxMainTab>(initialTab);
  const [livePhase, setLivePhase] = useState<'lobby' | 'connecting' | 'live'>('lobby');
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (activeTab !== 'live') {
      setLivePhase('lobby');
    }
  }, [activeTab]);

  // 24-Color Background Theme (12 Dark + 12 Light, default: 極簡純白)
  const [bgThemeId, setBgThemeId] = useState<BreakfastPosThemeId>(() => {
    if (typeof window === 'undefined') return 'snow';
    try {
      const saved = window.localStorage.getItem('erp_lightbox_bg_theme_v1') as BreakfastPosThemeId | null;
      if (saved && BREAKFAST_POS_THEMES.some((t) => t.id === saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'snow';
  });

  // Password-Protected Page Modification (CRUD) & Bottom Control Visibility
  const [crudMode, setCrudMode] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [crudThemeTone, setCrudThemeTone] = useState<'dark' | 'light'>('light');
  const [bottomConfig, setBottomConfig] = useState<LightBoxBottomBarConfig>(() => {
    if (typeof window === 'undefined') return { ...DEFAULT_LIGHTBOX_BOTTOM_BAR_CONFIG };
    try {
      const raw = window.localStorage.getItem('erp_lightbox_bottom_bar_cfg_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LightBoxBottomBarConfig>;
        return { ...DEFAULT_LIGHTBOX_BOTTOM_BAR_CONFIG, ...parsed };
      }
    } catch {
      // ignore
    }
    return { ...DEFAULT_LIGHTBOX_BOTTOM_BAR_CONFIG };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('erp_lightbox_bg_theme_v1', bgThemeId);
    } catch {
      // ignore
    }
  }, [bgThemeId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('erp_lightbox_bottom_bar_cfg_v1', JSON.stringify(bottomConfig));
    } catch {
      // ignore
    }
  }, [bottomConfig]);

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
  const [captureKind, setCaptureKind] = useState<'photo' | 'video'>(
    photoOnly ? 'photo' : initialCaptureKind
  );
  useEffect(() => {
    setCaptureKind(photoOnly ? 'photo' : initialCaptureKind);
  }, [photoOnly, initialCaptureKind]);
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

  const [settings, setSettings] = useState<LightBoxStudioSettings>(() => {
    const defaultEnabled = Boolean(
      initialContext?.autoWatermark || initialContext?.scenario === 'logistics_proof'
    );
    const defaults: LightBoxStudioSettings = {
      photoFormat: 'image/jpeg',
      photoQuality: 0.9,
      videoBitrateMbps: 4,
      timelapseIntervalSec: 5,
      watermarkEnabled: defaultEnabled,
      watermarkPosition: 'bottom-left',
      watermarkOpacity: 0.85,
      watermarkShowTimestamp: true,
      watermarkShowOrderCode: true,
      watermarkShowLocation: true,
      watermarkOrderCode: initialContext?.orderCode || initialContext?.productSku || '',
      watermarkLocation: '',
      watermarkOperator: initialContext?.operatorName || '系統操作員',
      seniorVoiceEnabled: true,
    };

    if (typeof window === 'undefined') return defaults;
    try {
      const raw = window.localStorage.getItem('erp_lightbox_watermark_layer_v1');
      if (raw) {
        const saved = JSON.parse(raw) as Partial<LightBoxStudioSettings>;
        const validPos: LightBoxWatermarkPosition =
          saved.watermarkPosition === 'bottom-right' || saved.watermarkPosition === 'center'
            ? saved.watermarkPosition
            : 'bottom-left';
        const validOpacity =
          typeof saved.watermarkOpacity === 'number' && Number.isFinite(saved.watermarkOpacity)
            ? Math.max(0.15, Math.min(1, saved.watermarkOpacity))
            : 0.85;
        return {
          ...defaults,
          watermarkEnabled:
            initialContext?.autoWatermark || initialContext?.scenario === 'logistics_proof'
              ? true
              : typeof saved.watermarkEnabled === 'boolean'
              ? saved.watermarkEnabled
              : defaults.watermarkEnabled,
          watermarkPosition: validPos,
          watermarkOpacity: validOpacity,
          watermarkShowTimestamp:
            typeof saved.watermarkShowTimestamp === 'boolean' ? saved.watermarkShowTimestamp : true,
          watermarkShowOrderCode:
            typeof saved.watermarkShowOrderCode === 'boolean' ? saved.watermarkShowOrderCode : true,
          watermarkShowLocation:
            typeof saved.watermarkShowLocation === 'boolean' ? saved.watermarkShowLocation : true,
          watermarkOrderCode:
            initialContext?.orderCode ||
            initialContext?.productSku ||
            (typeof saved.watermarkOrderCode === 'string' ? saved.watermarkOrderCode : ''),
          watermarkLocation:
            typeof saved.watermarkLocation === 'string' ? saved.watermarkLocation : '',
          watermarkOperator:
            initialContext?.operatorName ||
            (typeof saved.watermarkOperator === 'string' && saved.watermarkOperator.trim()
              ? saved.watermarkOperator
              : defaults.watermarkOperator),
        };
      }
    } catch {
      // ignore storage errors
    }
    return defaults;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        'erp_lightbox_watermark_layer_v1',
        JSON.stringify({
          watermarkEnabled: settings.watermarkEnabled,
          watermarkPosition: settings.watermarkPosition,
          watermarkOpacity: settings.watermarkOpacity,
          watermarkShowTimestamp: settings.watermarkShowTimestamp,
          watermarkShowOrderCode: settings.watermarkShowOrderCode,
          watermarkShowLocation: settings.watermarkShowLocation,
          watermarkOrderCode: settings.watermarkOrderCode,
          watermarkLocation: settings.watermarkLocation,
          watermarkOperator: settings.watermarkOperator,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    settings.watermarkEnabled,
    settings.watermarkPosition,
    settings.watermarkOpacity,
    settings.watermarkShowTimestamp,
    settings.watermarkShowOrderCode,
    settings.watermarkShowLocation,
    settings.watermarkOrderCode,
    settings.watermarkLocation,
    settings.watermarkOperator,
  ]);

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

  // Uniform Form Outline Auto-Publish State (每拍一張自動原生排版上架)
  const [autoPublishConfig, setAutoPublishConfig] = useState<LightBoxAutoPublishConfig>(() =>
    loadLightBoxAutoPublishConfig()
  );
  const autoPublishConfigRef = useRef<LightBoxAutoPublishConfig>(autoPublishConfig);
  useEffect(() => {
    autoPublishConfigRef.current = autoPublishConfig;
  }, [autoPublishConfig]);
  useEffect(() => {
    return subscribeLightBoxAutoPublishConfig(() => {
      setAutoPublishConfig(loadLightBoxAutoPublishConfig());
    });
  }, []);

  // Elder Ultra-Clean Mode: Triple-tap anywhere on viewfinder to hide ALL chrome except 拍照 / 攝影; triple-tap again to restore
  const [elderPureMode, setElderPureMode] = useState(false);
  const tapTimestampsRef = useRef<number[]>([]);

  // Full-Screen Capture Mode (拍照 & 攝影共用：畫面全開 + 點一下浮貼【拍照/攝影・V・X・自拍】按鈕 + 按 V 自動回傳該系統存檔)
  const [fullscreenPhotoMode, setFullscreenPhotoMode] = useState<boolean>(
    () => initialTab === 'studio'
  );
  const [floatingPhotoDockOpen, setFloatingPhotoDockOpen] = useState<boolean>(false);
  const [pendingPhotoDraft, setPendingPhotoDraft] = useState<{
    item: LightBoxMediaItem;
    previewUrl: string;
  } | null>(null);
  const pendingPhotoUrlRef = useRef<string | null>(null);
  const discardVideoOnStopRef = useRef<boolean>(false);
  const autoConfirmVideoOnStopRef = useRef<boolean>(false);
  const handleAttachToErpRef = useRef<
    ((item: LightBoxMediaItem, scenario: LightBoxErpScenario) => Promise<void>) | null
  >(null);

  useEffect(() => {
    pendingPhotoUrlRef.current = pendingPhotoDraft?.previewUrl || null;
  }, [pendingPhotoDraft]);

  useEffect(() => {
    return () => {
      if (pendingPhotoUrlRef.current) {
        URL.revokeObjectURL(pendingPhotoUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (initialTab === 'studio') {
      setFullscreenPhotoMode(true);
      setFloatingPhotoDockOpen(false);
    } else {
      setFullscreenPhotoMode(false);
    }
  }, [initialTab, initialCaptureKind]);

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
    rightDrawerOpen,
    cinemaAssists,
    rollDegrees,
    watermarkEnabled: settings.watermarkEnabled,
    watermarkPosition: settings.watermarkPosition,
    watermarkOpacity: settings.watermarkOpacity,
    watermarkShowTimestamp: settings.watermarkShowTimestamp,
    watermarkShowOrderCode: settings.watermarkShowOrderCode,
    watermarkShowLocation: settings.watermarkShowLocation,
    watermarkOrderCode: settings.watermarkOrderCode,
    watermarkLocation: settings.watermarkLocation,
    watermarkOperator: settings.watermarkOperator,
    tenantId: erpContext.tenantId || '',
    isRecording,
    cameraSource,
    fullscreenPhotoMode,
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
      rightDrawerOpen,
      cinemaAssists,
      rollDegrees,
      watermarkEnabled: settings.watermarkEnabled,
      watermarkPosition: settings.watermarkPosition,
      watermarkOpacity: settings.watermarkOpacity,
      watermarkShowTimestamp: settings.watermarkShowTimestamp,
      watermarkShowOrderCode: settings.watermarkShowOrderCode,
      watermarkShowLocation: settings.watermarkShowLocation,
      watermarkOrderCode: settings.watermarkOrderCode,
      watermarkLocation: settings.watermarkLocation,
      watermarkOperator: settings.watermarkOperator,
      tenantId: erpContext.tenantId || '',
      isRecording,
      cameraSource,
      fullscreenPhotoMode,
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
    rightDrawerOpen,
    cinemaAssists,
    rollDegrees,
    settings.watermarkEnabled,
    settings.watermarkPosition,
    settings.watermarkOpacity,
    settings.watermarkShowTimestamp,
    settings.watermarkShowOrderCode,
    settings.watermarkShowLocation,
    settings.watermarkOrderCode,
    settings.watermarkLocation,
    settings.watermarkOperator,
    erpContext.tenantId,
    isRecording,
    cameraSource,
    fullscreenPhotoMode,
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
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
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

  // Manage hardware camera lifecycle strictly when Studio tab is active (prevents competing with Live Room webcam!)
  useEffect(() => {
    if (activeTab === 'studio') {
      const requestAudio = !photoOnly && initialCaptureKind === 'video' && micEnabled;
      void startHardwareCamera(facingMode, requestAudio, true);
    } else {
      stopHardwareStream();
    }
    return () => {
      stopHardwareStream();
      if (timelapseTimerRef.current !== null) {
        window.clearInterval(timelapseTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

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
      const requestAudio = !photoOnly && captureKind === 'video' && micEnabled;
      const ok = await startHardwareCamera(facingMode, requestAudio, false);
      if (ok) {
        showToast('已啟用實體光學鏡頭');
      }
    }
  }, [cameraSource, captureKind, facingMode, micEnabled, photoOnly, showToast, startHardwareCamera, stopHardwareStream]);

  const handleSwitchFacingMode = useCallback(async () => {
    if (isRecording) {
      showToast('錄影中無法切換前後鏡頭，請先停止錄影');
      return;
    }
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    setMirror(next === 'user');
    setPendingPhotoDraft((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
    const requestAudio = !photoOnly && captureKind === 'video' && micEnabled;
    const ok = await startHardwareCamera(next, requestAudio, true);
    if (ok) {
      showToast(next === 'user' ? '已切換為自拍前鏡頭' : '已切換為後置主鏡頭');
    } else {
      showToast(next === 'user' ? '已切換為自拍鏡像模式' : '已切換為後置主鏡頭模式');
    }
  }, [captureKind, facingMode, isRecording, micEnabled, photoOnly, showToast, startHardwareCamera]);

  // Build dynamic watermark lines from the Watermark Layer Editor settings
  const buildWatermarkLines = useCallback(
    (p: {
      watermarkShowTimestamp: boolean;
      watermarkShowOrderCode: boolean;
      watermarkShowLocation: boolean;
      watermarkOrderCode: string;
      watermarkLocation: string;
      watermarkOperator: string;
      tenantId: string;
    }): string[] =>
      composeWatermarkLines({
        showTimestamp: p.watermarkShowTimestamp,
        showOrderCode: p.watermarkShowOrderCode,
        showLocation: p.watermarkShowLocation,
        orderCode: p.watermarkOrderCode,
        location: p.watermarkLocation,
        operatorName: p.watermarkOperator,
        tenantId: p.tenantId,
      }),
    []
  );

  // Main Optical Render Loop (active only on Studio tab; crisp 1280px desktop preview)
  useEffect(() => {
    if (activeTab !== 'studio') return;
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
        // Use crisp 1280px long-edge on desktop (1:1 native 720p/HD pixels, no soft upscaling)
        const targetLongEdge =
          typeof window !== 'undefined' && window.innerWidth >= 1024 ? 1280 : 960;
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

        const wmLines = p.watermarkEnabled ? buildWatermarkLines(p) : [];

        // 1. Render HUD-assisted live viewfinder canvas (clean edge-to-edge in Full-Screen Photo Mode)
        renderOpticalFrame(previewCanvas, srcEl, srcW, srcH, {
          aspectId: p.aspectId,
          centerLock: p.centerLock,
          zoom: p.zoom,
          mirror: p.mirror,
          colorPresetId: p.colorPresetId,
          grading: p.grading,
          gridOverlay: p.fullscreenPhotoMode ? 'none' : p.gridOverlay,
          cinemaMode: p.cinemaMode,
          cinemaAssists: p.cinemaAssists,
          rollDegrees: p.rollDegrees,
          watermarkEnabled: p.watermarkEnabled,
          watermarkLines: wmLines,
          watermarkPosition: p.watermarkPosition,
          watermarkOpacity: p.watermarkOpacity,
          includeHudOverlays: !p.fullscreenPhotoMode,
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
            watermarkPosition: p.watermarkPosition,
            watermarkOpacity: p.watermarkOpacity,
            includeHudOverlays: false,
          });
        }

        // 3. Lightweight 4Hz RGB/Luma Histogram update ONLY when Cinema Mode + Right Drawer are open
        // (avoids unnecessary 10Hz GPU->CPU getImageData readback stalls & full-tree re-renders)
        if (
          p.cinemaMode &&
          p.rightDrawerOpen &&
          nowMs - lastHistTime >= 250 &&
          histScratchRef.current
        ) {
          lastHistTime = nowMs;
          setHistogram(analyzeCanvasHistogram(previewCanvas, histScratchRef.current));
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeTab, buildWatermarkLines]);

  // Render a clean full-resolution photo draft (does NOT commit to IndexedDB/ERP until confirmed)
  const renderPhotoDraft = useCallback(
    async (
      suffix?: string
    ): Promise<{ item: LightBoxMediaItem; previewUrl: string } | null> => {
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

      const wmLines = p.watermarkEnabled ? buildWatermarkLines(p) : [];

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
        watermarkPosition: p.watermarkPosition,
        watermarkOpacity: p.watermarkOpacity,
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

      const previewUrl = URL.createObjectURL(blob);
      return { item, previewUrl };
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

  // Commit a photo item to IndexedDB + optional auto-publish
  const commitPhotoItem = useCallback(
    async (item: LightBoxMediaItem): Promise<LightBoxMediaItem> => {
      await saveLightBoxMedia(item);
      setMediaItems((prev) => [item, ...prev]);

      // If uniform Form Outline auto-publish is locked ON, automatically publish native card to target system main page
      const currentAutoCfg = autoPublishConfigRef.current;
      if (currentAutoCfg.enabled) {
        try {
          const pubResult = await publishLightBoxMediaToNativeSystem(item, currentAutoCfg, {
            memberMid: erpContext.distributorId || 'A-00064',
            operatorName: settings.watermarkOperator || erpContext.operatorName,
          });
          autoPublishConfigRef.current = pubResult.nextConfig;
          setAutoPublishConfig(pubResult.nextConfig);
          showToast(
            `已自動上架至「${pubResult.targetMeta.label}」：${pubResult.createdTitle}（有空再回主頁微調）`
          );
          if (elderPureMode || interfaceMode === 'senior') {
            speakSeniorGuidance(
              `已拍照並自動傳到${pubResult.targetMeta.label}`,
              settings.seniorVoiceEnabled
            );
          }
        } catch {
          // keep local capture even if auto-publish encounters quota issues
        }
      }
      return item;
    },
    [
      elderPureMode,
      erpContext.distributorId,
      erpContext.operatorName,
      interfaceMode,
      settings.seniorVoiceEnabled,
      settings.watermarkOperator,
      showToast,
    ]
  );

  // Capture a clean full-resolution photo to IndexedDB immediately
  const capturePhotoNow = useCallback(
    async (suffix?: string): Promise<LightBoxMediaItem | null> => {
      const draft = await renderPhotoDraft(suffix);
      if (!draft) return null;
      URL.revokeObjectURL(draft.previewUrl);
      return commitPhotoItem(draft.item);
    },
    [commitPhotoItem, renderPhotoDraft]
  );

  // Trigger single photo (with optional self-timer countdown)
  const triggerPhotoShutter = useCallback(() => {
    if (countdownVal !== null) return;
    const isSeniorVoice = (interfaceMode === 'senior' || elderPureMode) && settings.seniorVoiceEnabled;

    if (timerSec === 0) {
      capturePhotoNow().then((saved) => {
        if (saved && !autoPublishConfigRef.current.enabled) {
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
          if (saved && !autoPublishConfigRef.current.enabled) {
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
    elderPureMode,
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
        const shouldDiscard = discardVideoOnStopRef.current;
        const shouldAutoConfirm = autoConfirmVideoOnStopRef.current;
        discardVideoOnStopRef.current = false;
        autoConfirmVideoOnStopRef.current = false;

        if (shouldDiscard) {
          recordChunksRef.current = [];
          showToast('已取消本次錄影');
          return;
        }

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

        // Full-Screen Video Mode: either auto-save & return on V press, or freeze full-screen preview for V/X decision
        if (renderParamsRef.current.fullscreenPhotoMode) {
          if (shouldAutoConfirm) {
            await saveLightBoxMedia(item);
            setMediaItems((prev) => [item, ...prev]);
            const currentAutoCfg = autoPublishConfigRef.current;
            if (currentAutoCfg.enabled) {
              try {
                const pubResult = await publishLightBoxMediaToNativeSystem(item, currentAutoCfg, {
                  memberMid: erpContext.distributorId || 'A-00064',
                  operatorName: settings.watermarkOperator || erpContext.operatorName,
                });
                autoPublishConfigRef.current = pubResult.nextConfig;
                setAutoPublishConfig(pubResult.nextConfig);
              } catch {
                // ignore auto-publish errors
              }
            }
            speakSeniorGuidance(
              `影片已自動回傳${returnTargetLabel || '系統'}存檔`,
              settings.seniorVoiceEnabled
            );
            if (handleAttachToErpRef.current) {
              await handleAttachToErpRef.current(
                item,
                erpContext.scenario === 'general' ? 'product_catalog' : erpContext.scenario
              );
            }
            return;
          }

          const previewUrl = URL.createObjectURL(blob);
          setPendingPhotoDraft((prev) => {
            if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
            return { item, previewUrl };
          });
          setFloatingPhotoDockOpen(true);
          speakSeniorGuidance('錄影完成，按 V 即可自動回傳該系統存檔', settings.seniorVoiceEnabled);
          return;
        }

        await saveLightBoxMedia(item);
        setMediaItems((prev) => [item, ...prev]);
        // Automatically open fullscreen video player preview immediately upon recording stop
        setLightboxItem(item);

        const currentAutoCfg = autoPublishConfigRef.current;
        if (currentAutoCfg.enabled) {
          try {
            const pubResult = await publishLightBoxMediaToNativeSystem(item, currentAutoCfg, {
              memberMid: erpContext.distributorId || 'A-00064',
              operatorName: settings.watermarkOperator || erpContext.operatorName,
            });
            autoPublishConfigRef.current = pubResult.nextConfig;
            setAutoPublishConfig(pubResult.nextConfig);
            showToast(
              `錄影完成（${formatDuration(dur)}），已自動上架至「${pubResult.targetMeta.label}」：${pubResult.createdTitle}`
            );
            speakSeniorGuidance(
              `錄影結束，已自動傳送到${pubResult.targetMeta.label}`,
              (interfaceMode === 'senior' || elderPureMode) && settings.seniorVoiceEnabled
            );
          } catch {
            showToast(`錄影已完成並存檔（${formatDuration(dur)}）`);
          }
        } else {
          showToast(`錄影已完成並存檔（${formatDuration(dur)}）`);
          speakSeniorGuidance(
            '錄影結束，影片已存進媒體庫',
            (interfaceMode === 'senior' || elderPureMode) && settings.seniorVoiceEnabled
          );
        }
      };

      recorderRef.current = recorder;
      recorder.start(250);
      speakSeniorGuidance(
        '開始錄影',
        (interfaceMode === 'senior' || elderPureMode) && settings.seniorVoiceEnabled
      );
    } catch {
      setIsRecording(false);
      showToast('無法啟動瀏覽器錄影編碼，請檢查權限或瀏覽器版本');
    }
  }, [
    aspectId,
    colorPresetId,
    elderPureMode,
    erpContext.distributorId,
    erpContext.operatorName,
    erpContext.scenario,
    erpContext.tenantId,
    interfaceMode,
    micEnabled,
    returnTargetLabel,
    settings.seniorVoiceEnabled,
    settings.videoBitrateMbps,
    settings.watermarkEnabled,
    settings.watermarkOperator,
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

  const [attachingReturn, setAttachingReturn] = useState(false);

  const handleAttachToErp = useCallback(
    async (item: LightBoxMediaItem, scenario: LightBoxErpScenario) => {
      if (attachingReturn) return;
      setAttachingReturn(true);
      try {
        const preset = LIGHTBOX_ERP_SCENARIO_PRESETS.find((s) => s.id === scenario);
        const targetLabel = returnTargetLabel || preset?.label || 'ERP 業務模組';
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
          erpRecordRef:
            nextContext.orderCode ||
            nextContext.productSku ||
            nextContext.distributorId ||
            nextContext.targetTable,
        });

        const finalItem = updated || item;
        setMediaItems((prev) => prev.map((m) => (m.id === item.id ? finalItem : m)));
        setLightboxItem((curr) => (curr?.id === item.id ? finalItem : curr));

        if (onAttachToErp) {
          await onAttachToErp(finalItem, nextContext);
        }

        const shouldAutoReturn = autoReturnOnAttach ?? Boolean(returnTargetLabel);
        if (shouldAutoReturn && onExit) {
          setLightboxItem(null);
          stopHardwareStream();
          onExit();
          return;
        }
        showToast(`已成功掛載至「${targetLabel}」`);
      } finally {
        setAttachingReturn(false);
      }
    },
    [
      attachingReturn,
      autoReturnOnAttach,
      erpContext,
      onAttachToErp,
      onExit,
      returnTargetLabel,
      settings.watermarkOperator,
      settings.watermarkOrderCode,
      showToast,
      stopHardwareStream,
    ]
  );

  useEffect(() => {
    handleAttachToErpRef.current = handleAttachToErp;
  }, [handleAttachToErp]);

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

  const activeTheme = useMemo(
    () =>
      BREAKFAST_POS_THEMES.find((t) => t.id === bgThemeId) ||
      BREAKFAST_POS_THEMES.find((t) => t.id === 'snow') ||
      BREAKFAST_POS_THEMES[0],
    [bgThemeId]
  );
  const isLightTheme = activeTheme.isLight;
  const shellBorder = isLightTheme ? 'border-slate-200' : 'border-[#262B36]';
  const shellText = isLightTheme ? 'text-slate-900' : 'text-[#F3F4F6]';
  const shellMuted = isLightTheme ? 'text-slate-500' : 'text-[#9CA3AF]';
  const ctrlBtnCls = isLightTheme
    ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-900'
    : 'bg-[#0B0C0E] hover:bg-[#1E232D] border-[#262B36] text-white';

  const handleOpenCrudUnlock = useCallback(() => {
    setPasscodeInput('');
    setPasscodeError('');
    setShowPasscode(false);
    setPasswordModalOpen(true);
  }, []);

  const handleSubmitCrudPasscode = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (passcodeInput.trim() === DEFAULT_CRUD_PASSCODE) {
        setCrudMode(true);
        setPasswordModalOpen(false);
        setPasscodeInput('');
        setPasscodeError('');
        showToast('已解鎖光匣頁面修改（CRUD）模式，可自訂底色主題與底部顯示按鈕');
      } else {
        setPasscodeError(`密碼錯誤，請輸入管理密碼（預設 ${DEFAULT_CRUD_PASSCODE}）`);
      }
    },
    [passcodeInput, showToast]
  );

  const handleSaveAndLockCrud = useCallback(() => {
    setCrudMode(false);
    showToast(
      bottomConfig.hideExtraControlsInDrawers
        ? '已存檔並鎖定：底部只保留拍照・攝影與左右三條線'
        : '已存檔並鎖定光匣頁面設定'
    );
  }, [bottomConfig.hideExtraControlsInDrawers, showToast]);

  const handleReturnLatestToErp = useCallback(() => {
    if (!latestItem || !onAttachToErp) return;
    handleAttachToErp(
      latestItem,
      erpContext.scenario === 'general' ? 'product_catalog' : erpContext.scenario
    );
  }, [erpContext.scenario, handleAttachToErp, latestItem, onAttachToErp]);

  const handleQuickSendToAiSystem = useCallback(
    (target: LightBoxAiSystemQuickTarget) => {
      if (latestItem) {
        saveSystemLightBoxAttachment(target.systemId, target.label, latestItem, {
          operatorName: erpContext.operatorName || settings.watermarkOperator,
          erpRecordRef: target.badge,
        });
      }
      if (typeof window !== 'undefined') {
        if (target.workspaceSysKey) {
          try {
            window.sessionStorage.setItem('erp_fivestar_pending_sys_v1', target.workspaceSysKey);
          } catch {
            // ignore storage errors
          }
        }
        window.dispatchEvent(
          new CustomEvent('erp-lightbox-jump-system', {
            detail: {
              ...target,
              sentMediaName: latestItem?.name || null,
            },
          })
        );
      }
      showToast(
        latestItem
          ? `已將「${latestItem.name}」傳送至「${target.label}」並立即前往！`
          : `正在前往「${target.label}」...`
      );
      if (onExit) {
        onExit();
      }
    },
    [erpContext.operatorName, latestItem, onExit, settings.watermarkOperator, showToast]
  );

  const handleUpdateAutoPublishConfig = useCallback((next: LightBoxAutoPublishConfig) => {
    autoPublishConfigRef.current = next;
    setAutoPublishConfig(next);
    saveLightBoxAutoPublishConfig(next);
  }, []);

  const handleConfirmOutlineAndShoot = useCallback(() => {
    const next: LightBoxAutoPublishConfig = {
      ...autoPublishConfigRef.current,
      enabled: true,
    };
    handleUpdateAutoPublishConfig(next);
    const meta = getSystemTargetMeta(next.activeTargetId);
    setActiveTab('studio');
    showToast(`已鎖定「${meta.label}」表單大綱！每拍一張將自動原生排版上架`);
    speakSeniorGuidance(
      `已鎖定${meta.label}表單大綱，現在每拍一張都會自動回傳上架`,
      settings.seniorVoiceEnabled
    );
  }, [handleUpdateAutoPublishConfig, settings.seniorVoiceEnabled, showToast]);

  const handleToggleElderPureMode = useCallback(
    (forceValue?: boolean) => {
      setElderPureMode((prev) => {
        const next = typeof forceValue === 'boolean' ? forceValue : !prev;
        if (next) {
          setLeftDrawerOpen(false);
          setRightDrawerOpen(false);
          setActiveTab('studio');
          showToast('已隱藏全部畫面，只留拍照與攝影 · 連點畫面 3 下恢復');
          speakSeniorGuidance(
            '已開啟極簡純拍畫面，只保留拍照與攝影；畫面連點三下即可恢復全部功能',
            settings.seniorVoiceEnabled
          );
        } else {
          showToast('已恢復光匣完整操作畫面');
          speakSeniorGuidance('已恢復完整功能畫面', settings.seniorVoiceEnabled);
        }
        return next;
      });
    },
    [settings.seniorVoiceEnabled, showToast]
  );

  // Triple-tap gesture handler on viewfinder canvas area (works smoothly for touch & mouse)
  const handleViewfinderTap = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && targetEl.closest('button, a, input, select')) {
        return;
      }
      const now = Date.now();
      const recent = tapTimestampsRef.current.filter((ts) => now - ts <= 850);
      recent.push(now);
      if (recent.length >= 3) {
        tapTimestampsRef.current = [];
        handleToggleElderPureMode();
      } else {
        tapTimestampsRef.current = recent;
      }
    },
    [handleToggleElderPureMode]
  );

  const clearPendingPhotoDraft = useCallback(() => {
    setPendingPhotoDraft((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
  }, []);

  const handleFullscreenPrimaryCapture = useCallback(async () => {
    if (attachingReturn) return;
    if (captureKind === 'video' && !photoOnly) {
      if (isRecording) {
        stopRecording();
        return;
      }
      if (pendingPhotoDraft) {
        clearPendingPhotoDraft();
        setFloatingPhotoDockOpen(true);
        showToast('已切回即時畫面，按「攝影」開始重新錄影');
        return;
      }
      startRecording();
      return;
    }

    if (pendingPhotoDraft) {
      clearPendingPhotoDraft();
      setFloatingPhotoDockOpen(true);
      showToast('已切回即時取景，請按「拍照」重新拍攝');
      return;
    }
    const draft = await renderPhotoDraft();
    if (!draft) {
      showToast('相機尚未就緒，請稍候再拍');
      return;
    }
    setPendingPhotoDraft(draft);
    setFloatingPhotoDockOpen(true);
    speakSeniorGuidance('已拍照，按 V 即可自動回傳該系統存檔', settings.seniorVoiceEnabled);
  }, [
    attachingReturn,
    captureKind,
    clearPendingPhotoDraft,
    isRecording,
    pendingPhotoDraft,
    photoOnly,
    renderPhotoDraft,
    settings.seniorVoiceEnabled,
    showToast,
    startRecording,
    stopRecording,
  ]);

  const handleFullscreenConfirmSave = useCallback(async () => {
    if (attachingReturn) return;

    if (captureKind === 'video' && !photoOnly) {
      if (isRecording) {
        autoConfirmVideoOnStopRef.current = true;
        discardVideoOnStopRef.current = false;
        stopRecording();
        return;
      }
      if (!pendingPhotoDraft) {
        showToast('請先按「攝影」開始錄影，錄完再按「V」自動回傳存檔');
        return;
      }
      const saved = await commitPhotoItem(pendingPhotoDraft.item);
      clearPendingPhotoDraft();
      speakSeniorGuidance(
        `影片已自動回傳${returnTargetLabel || '系統'}存檔`,
        settings.seniorVoiceEnabled
      );
      await handleAttachToErp(
        saved,
        erpContext.scenario === 'general' ? 'product_catalog' : erpContext.scenario
      );
      return;
    }

    let targetItem = pendingPhotoDraft?.item || null;
    if (!targetItem) {
      const draft = await renderPhotoDraft();
      if (!draft) {
        showToast('無法取得畫面，請再試一次');
        return;
      }
      URL.revokeObjectURL(draft.previewUrl);
      targetItem = draft.item;
    }
    const saved = await commitPhotoItem(targetItem);
    clearPendingPhotoDraft();
    speakSeniorGuidance(
      `照片已自動回傳${returnTargetLabel || '系統'}存檔`,
      settings.seniorVoiceEnabled
    );
    await handleAttachToErp(
      saved,
      erpContext.scenario === 'general' ? 'product_catalog' : erpContext.scenario
    );
  }, [
    attachingReturn,
    captureKind,
    clearPendingPhotoDraft,
    commitPhotoItem,
    erpContext.scenario,
    handleAttachToErp,
    isRecording,
    pendingPhotoDraft,
    photoOnly,
    renderPhotoDraft,
    returnTargetLabel,
    settings.seniorVoiceEnabled,
    showToast,
    stopRecording,
  ]);

  const handleFullscreenCancelOrClose = useCallback(() => {
    if (isRecording) {
      discardVideoOnStopRef.current = true;
      autoConfirmVideoOnStopRef.current = false;
      stopRecording();
      setFloatingPhotoDockOpen(true);
      return;
    }
    if (pendingPhotoDraft) {
      const wasVideo = pendingPhotoDraft.item.kind === 'video';
      clearPendingPhotoDraft();
      setFloatingPhotoDockOpen(true);
      showToast(wasVideo ? '已取消該段影片，請重新攝影' : '已取消該張照片，請重新拍照');
      return;
    }
    stopHardwareStream();
    if (onExit) {
      onExit();
    } else {
      setFullscreenPhotoMode(false);
    }
  }, [clearPendingPhotoDraft, isRecording, onExit, pendingPhotoDraft, showToast, stopHardwareStream, stopRecording]);

  const handleFullscreenStageTap = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const targetEl = e.target as HTMLElement | null;
    if (
      targetEl &&
      targetEl.closest('button, a, input, select, [data-floating-photo-dock="true"]')
    ) {
      return;
    }
    setFloatingPhotoDockOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    if (!fullscreenPhotoMode || activeTab !== 'studio') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleFullscreenCancelOrClose();
      } else if (e.key === 'Enter' && pendingPhotoDraft) {
        e.preventDefault();
        void handleFullscreenConfirmSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    fullscreenPhotoMode,
    handleFullscreenCancelOrClose,
    handleFullscreenConfirmSave,
    pendingPhotoDraft,
  ]);

  const activeAutoTargetMeta = useMemo(
    () => getSystemTargetMeta(autoPublishConfig.activeTargetId),
    [autoPublishConfig.activeTargetId]
  );
  const activeAutoOutline = useMemo(
    () =>
      autoPublishConfig.outlines[activeAutoTargetMeta.id] ||
      getDefaultOutlineForTarget(activeAutoTargetMeta.id),
    [activeAutoTargetMeta.id, autoPublishConfig.outlines]
  );
  const activeNextAutoTitle = useMemo(() => {
    const base = activeAutoOutline.titlePrefix.trim() || activeAutoTargetMeta.label;
    const seq = Math.max(1, Number(activeAutoOutline.nextSeq) || 1);
    return activeAutoOutline.autoSequence ? `${base} #${String(seq).padStart(2, '0')}` : base;
  }, [activeAutoOutline.autoSequence, activeAutoOutline.nextSeq, activeAutoOutline.titlePrefix, activeAutoTargetMeta.label]);

  const showOnlyPhotoVideoBottom = bottomConfig.hideExtraControlsInDrawers;
  const isFullscreenPhotoActive = activeTab === 'studio' && fullscreenPhotoMode;
  const hideOuterChromeForMobileLive =
    activeTab === 'live' &&
    livePhase === 'live' &&
    (isCompactViewport || (devicePreview === 'desktop' && windowWidth < 1024));
  const hideOuterHeader = elderPureMode || hideOuterChromeForMobileLive || isFullscreenPhotoActive;

  const studioContent = (
    <div
      style={{ backgroundColor: isFullscreenPhotoActive ? '#000000' : activeTheme.canvasHex }}
      className={`h-[100dvh] w-full ${shellText} flex flex-col items-center justify-center overflow-hidden select-none transition-colors duration-200`}
    >
      {/* Device-Responsive Workstation Shell */}
      <div
        style={{
          ...(isFullscreenPhotoActive ? { width: '100%', maxWidth: '100%' } : frameStyle),
          backgroundColor: isFullscreenPhotoActive ? '#000000' : activeTheme.canvasHex,
        }}
        className={`relative h-full flex flex-col overflow-hidden transition-[max-width] duration-200 ${
          !isFullscreenPhotoActive && devicePreview !== 'desktop' ? `border-x ${shellBorder}` : ''
        }`}
      >
        {/* ================= TOP BAR (Hidden in Elder Pure Mode or Active Mobile Live Room) ================= */}
        {!hideOuterHeader && (
        <header
          style={{ backgroundColor: activeTheme.cardHex }}
          className={`shrink-0 border-b ${shellBorder} px-3 sm:px-4 flex items-center justify-between gap-2 ${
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
              } rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${ctrlBtnCls}`}
            >
              <Menu className={isSenior ? 'w-5 h-5' : 'w-4 h-4'} />
            </button>

            {onExit && !isCompactViewport && (
              <button
                type="button"
                onClick={onExit}
                className={`h-9 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${ctrlBtnCls}`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{exitLabel}</span>
              </button>
            )}

            {!isCompactViewport && (
              <div className="flex items-center gap-2 min-w-0">
                <span className={`${isSenior ? 'text-lg' : 'text-base'} font-bold tracking-tight whitespace-nowrap`}>
                  光匣
                </span>
                <span className={`hidden lg:inline text-xs whitespace-nowrap ${shellMuted}`}>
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
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 ${ctrlBtnCls}`}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <span className={`${isSenior ? 'text-lg' : 'text-base'} font-bold tracking-tight whitespace-nowrap truncate`}>
                光匣
              </span>
            </div>
          ) : (
            <nav aria-label="光匣主分頁" className="flex items-center gap-5 sm:gap-7 shrink-0">
              {(
                [
                  { id: 'studio' as const, label: '拍攝工作台' },
                  { id: 'live' as const, label: '直播・視訊通話' },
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
                    } font-semibold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? 'text-[#E5A93B]'
                        : tab.id === 'live'
                        ? 'text-rose-400 hover:text-rose-300'
                        : `${shellMuted} hover:text-[#E5A93B]`
                    }`}
                  >
                    {tab.id === 'live' && <Radio className="w-3.5 h-3.5 text-rose-500 animate-pulse" />}
                    <span>{tab.label}</span>
                    {active && (
                      <span className="absolute left-0 right-0 -bottom-[15px] h-[2px] bg-[#E5A93B]" />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right Zone: Fullscreen Photo + Return-to-Origin + CRUD Unlock + Camera Source Toggle + Right Three-Line (≡) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {activeTab === 'studio' && !isRecording && (
              <button
                type="button"
                onClick={() => {
                  setLeftDrawerOpen(false);
                  setRightDrawerOpen(false);
                  setFullscreenPhotoMode(true);
                  setFloatingPhotoDockOpen(false);
                }}
                title="切換為畫面全開模式（點一下浮貼 拍照/攝影・V・X・自拍）"
                className="h-9 px-2.5 rounded-lg bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#000000] shrink-0" />
                <span>{captureKind === 'video' && !photoOnly ? '全螢幕攝影' : '全螢幕拍照'}</span>
              </button>
            )}

            {latestItem && returnTargetLabel && onAttachToErp && (
              <button
                type="button"
                disabled={attachingReturn}
                onClick={handleReturnLatestToErp}
                className="h-9 px-2.5 sm:px-3 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[120px] truncate">
                  {attachingReturn ? '回傳中...' : `回傳${returnTargetLabel}`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => (crudMode ? handleSaveAndLockCrud() : handleOpenCrudUnlock())}
              title={crudMode ? '存檔並鎖定頁面修改（CRUD）' : '解鎖頁面修改（CRUD）自訂底色與底部按鈕'}
              className={`h-9 px-2 sm:px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                crudMode
                  ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                  : ctrlBtnCls
              }`}
            >
              {crudMode ? (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">存檔鎖定</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-[#E5A93B]" />
                  <span className="hidden md:inline">頁面修改</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleCameraSource}
              className={`${
                isSenior ? 'h-11 px-3 text-sm' : 'h-9 px-2.5 sm:px-3 text-xs'
              } rounded-lg border font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                cameraSource === 'hardware'
                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                  : ctrlBtnCls
              }`}
            >
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span className={isCompactViewport && windowWidth < 520 ? 'hidden sm:inline' : ''}>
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
              } rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${ctrlBtnCls}`}
            >
              <Menu className={isSenior ? 'w-5 h-5' : 'w-4 h-4'} />
            </button>
          </div>
        </header>
        )}

        {/* ================= CRUD UNLOCKED INLINE PANEL ================= */}
        {!hideOuterHeader && crudMode && (
          <div
            style={{ backgroundColor: activeTheme.cardHex }}
            className={`shrink-0 border-b ${shellBorder} px-3 sm:px-4 py-2.5 space-y-2.5 text-xs`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-[#E5A93B]">
                <Unlock className="w-4 h-4 shrink-0" />
                <span>頁面修改（CRUD）已解鎖 · 底色主題：{activeTheme.label}</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setBottomConfig({
                      hideExtraControlsInDrawers: true,
                      showThumbLibrary: false,
                      showBurst: false,
                      showTimelapse: false,
                      showZoom: false,
                      showMic: false,
                      showReturnBtn: false,
                    })
                  }
                  className={`px-2.5 py-1 rounded-md border font-bold cursor-pointer ${
                    bottomConfig.hideExtraControlsInDrawers
                      ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                      : ctrlBtnCls
                  }`}
                >
                  只留拍照・攝影（隱藏其餘進三條線）
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBottomConfig({
                      hideExtraControlsInDrawers: false,
                      showThumbLibrary: true,
                      showBurst: true,
                      showTimelapse: true,
                      showZoom: true,
                      showMic: true,
                      showReturnBtn: true,
                    })
                  }
                  className={`px-2.5 py-1 rounded-md border font-bold cursor-pointer ${
                    !bottomConfig.hideExtraControlsInDrawers
                      ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                      : ctrlBtnCls
                  }`}
                >
                  展開全部底部功能鈕
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndLockCrud}
                  className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>存檔並鎖定</span>
                </button>
              </div>
            </div>

            {/* Quick 24-Color Theme Switcher (12 Dark / 12 Light) */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 shrink-0">
                <Palette className="w-3.5 h-3.5 text-[#E5A93B]" />
                <button
                  type="button"
                  onClick={() => setCrudThemeTone('dark')}
                  className={`px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer ${
                    crudThemeTone === 'dark'
                      ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                      : ctrlBtnCls
                  }`}
                >
                  深色系（12 色）
                </button>
                <button
                  type="button"
                  onClick={() => setCrudThemeTone('light')}
                  className={`px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer ${
                    crudThemeTone === 'light'
                      ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                      : ctrlBtnCls
                  }`}
                >
                  淺色系（12 色）
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1 min-w-0">
                {BREAKFAST_POS_THEMES.filter((t) =>
                  crudThemeTone === 'dark' ? !t.isLight : t.isLight
                ).map((t) => {
                  const selected = t.id === activeTheme.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBgThemeId(t.id)}
                      className={`px-2 py-1 rounded-md border text-[11px] whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                        selected
                          ? 'border-[#E5A93B] ring-1 ring-[#E5A93B] font-bold'
                          : ctrlBtnCls
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-slate-400/50 shrink-0"
                        style={{ backgroundColor: t.canvasHex }}
                      />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ================= MAIN WORKSPACE BODY ================= */}
        {activeTab === 'studio' && (
          <div
            style={{ backgroundColor: isFullscreenPhotoActive ? '#000000' : activeTheme.canvasHex }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {/* Center Optical Viewfinder Stage */}
            <div
              onClick={isFullscreenPhotoActive ? handleFullscreenStageTap : handleViewfinderTap}
              className={`flex-1 min-h-0 relative flex items-center justify-center overflow-hidden cursor-pointer ${
                isFullscreenPhotoActive || elderPureMode ? 'p-0 bg-black' : 'p-2 sm:p-3'
              }`}
            >
              <canvas
                ref={previewCanvasRef}
                className={
                  isFullscreenPhotoActive
                    ? 'w-full h-full object-cover bg-black block'
                    : `max-w-full max-h-full object-contain bg-black block ${
                        elderPureMode ? '' : 'border border-[#262B36]'
                      }`
                }
              />

              {/* Frozen Full-Screen Media Review Overlay (Photo or Looping Video — Confirm V to auto-save & return, X to retake) */}
              {isFullscreenPhotoActive && pendingPhotoDraft && (
                pendingPhotoDraft.item.kind === 'video' ? (
                  <video
                    src={pendingPhotoDraft.previewUrl}
                    autoPlay
                    loop
                    playsInline
                    className="absolute inset-0 z-10 w-full h-full object-contain bg-black"
                  />
                ) : (
                  <img
                    src={pendingPhotoDraft.previewUrl}
                    alt="已拍攝照片預覽"
                    className="absolute inset-0 z-10 w-full h-full object-contain bg-black"
                  />
                )
              )}

              {/* Active Recording Pill in Full-Screen Video Mode */}
              {isFullscreenPhotoActive && isRecording && (
                <div className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 z-30 bg-[#ffffff] border-2 border-[#e11d48] text-[#000000] px-4 py-1.5 rounded-2xl shadow-2xl text-sm sm:text-base font-black flex items-center gap-2 font-mono tabular-nums">
                  <span className="w-3 h-3 rounded-full bg-[#e11d48] animate-pulse shrink-0" />
                  <span className="font-sans">錄影中</span>
                  <span>{formatDuration(recordSeconds)}</span>
                </div>
              )}

              {/* Shutter Flash Feedback */}
              {shutterFlash && (
                <div className="pointer-events-none absolute inset-0 bg-white/80 z-20" />
              )}

              {/* Full-Screen Mode: Tap-Once Hint OR Floating High-Contrast Solid White Card [拍照/攝影 | V | X | 自拍] */}
              {isFullscreenPhotoActive && !floatingPhotoDockOpen && (
                <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 z-30 max-w-[92vw]">
                  <div className="bg-[#ffffff]/95 border-2 border-[#0f172a] text-[#000000] px-4 py-2.5 rounded-2xl shadow-2xl text-sm sm:text-base font-black tracking-wide whitespace-nowrap flex items-center gap-2">
                    {captureKind === 'video' && !photoOnly ? (
                      <Video className="w-4 h-4 text-[#000000] shrink-0" />
                    ) : (
                      <Camera className="w-4 h-4 text-[#000000] shrink-0" />
                    )}
                    <span>
                      {captureKind === 'video' && !photoOnly
                        ? isRecording
                          ? `錄影中 ${formatDuration(recordSeconds)}・點一下浮貼【停止・V・X】`
                          : pendingPhotoDraft
                            ? '點一下畫面・浮貼【V 回傳存檔・X 重錄】'
                            : '點一下畫面・浮貼【攝影・V・X・自拍】'
                        : pendingPhotoDraft
                          ? '點一下畫面・浮貼【V 回傳存檔・X 重拍】'
                          : '點一下畫面・浮貼【拍照・V・X・自拍】'}
                    </span>
                  </div>
                </div>
              )}

              {isFullscreenPhotoActive && floatingPhotoDockOpen && (
                <div
                  data-floating-photo-dock="true"
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-5 sm:bottom-7 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,470px)] bg-[#ffffff] border-2 border-[#0f172a] rounded-3xl p-3 sm:p-4 shadow-2xl text-[#000000] font-sans space-y-2.5"
                >
                  {/* Compact Destination & Status Header */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#e2e8f0]">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-black text-[#000000] truncate">
                        {captureKind === 'video' && !photoOnly
                          ? isRecording
                            ? `錄影中 ${formatDuration(recordSeconds)}・按「停止」或「V」自動回傳存檔`
                            : pendingPhotoDraft
                              ? `已錄好（${formatDuration(pendingPhotoDraft.item.durationSec || 1)}）！按 V 自動回傳「${returnTargetLabel || '該系統'}」存檔`
                              : `攝影回傳：${returnTargetLabel || '目前系統'}（${
                                  facingMode === 'user' ? '自拍前鏡' : '後置主鏡'
                                }）`
                          : pendingPhotoDraft
                            ? `已拍好！按 V 自動回傳「${returnTargetLabel || '該系統'}」存檔`
                            : `回傳目標：${returnTargetLabel || '目前系統'}（${
                                facingMode === 'user' ? '自拍前鏡' : '後置主鏡'
                              }）`}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {cameraSource !== 'hardware' && !isRecording && (
                        <button
                          type="button"
                          onClick={handleToggleCameraSource}
                          className="px-2.5 py-1 rounded-xl bg-[#fef3c7] hover:bg-[#fde68a] border-2 border-[#b45309] text-[#000000] text-[11px] font-black cursor-pointer whitespace-nowrap"
                        >
                          啟用鏡頭
                        </button>
                      )}
                      {!isRecording && (
                        <button
                          type="button"
                          onClick={() => {
                            clearPendingPhotoDraft();
                            setFullscreenPhotoMode(false);
                          }}
                          className="px-2.5 py-1 rounded-xl bg-[#f1f5f9] hover:bg-[#e2e8f0] border-2 border-[#64748b] text-[#000000] text-[11px] font-black cursor-pointer whitespace-nowrap"
                        >
                          完整光匣
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4 High-Contrast Bold-Black Floating Buttons: 拍照/攝影 | V | X | 自拍 */}
                  <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
                    {captureKind === 'video' && !photoOnly ? (
                      <button
                        type="button"
                        disabled={attachingReturn}
                        onClick={() => void handleFullscreenPrimaryCapture()}
                        aria-label={
                          isRecording ? '停止攝影' : pendingPhotoDraft ? '重新攝影' : '開始攝影'
                        }
                        className={`rounded-2xl py-3 px-1 active:scale-95 border-2 text-[#000000] flex flex-col items-center justify-center gap-1 cursor-pointer shadow-sm transition-transform disabled:opacity-50 ${
                          isRecording
                            ? 'bg-[#fca5a5] hover:bg-[#f87171] border-[#dc2626] ring-4 ring-[#dc2626]/40'
                            : 'bg-[#fde68a] hover:bg-[#fcd34d] border-[#b45309]'
                        }`}
                      >
                        {isRecording ? (
                          <Square className="w-6 h-6 fill-[#000000] text-[#000000] shrink-0" />
                        ) : (
                          <Video className="w-6 h-6 text-[#000000] shrink-0" />
                        )}
                        <span className="text-base sm:text-lg font-black leading-none text-[#000000]">
                          {isRecording ? '停止' : '攝影'}
                        </span>
                        <span className="text-[11px] font-extrabold leading-none text-[#000000] font-mono tabular-nums">
                          {isRecording
                            ? formatDuration(recordSeconds)
                            : pendingPhotoDraft
                              ? '重新錄影'
                              : '開始錄影'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={attachingReturn}
                        onClick={() => void handleFullscreenPrimaryCapture()}
                        aria-label={pendingPhotoDraft ? '重新拍照' : '拍照'}
                        className="rounded-2xl py-3 px-1 bg-[#fde68a] hover:bg-[#fcd34d] active:scale-95 border-2 border-[#b45309] text-[#000000] flex flex-col items-center justify-center gap-1 cursor-pointer shadow-sm transition-transform disabled:opacity-50"
                      >
                        <Camera className="w-6 h-6 text-[#000000] shrink-0" />
                        <span className="text-base sm:text-lg font-black leading-none text-[#000000]">
                          拍照
                        </span>
                        <span className="text-[11px] font-extrabold leading-none text-[#000000]">
                          {pendingPhotoDraft ? '再拍一張' : '點擊快門'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={attachingReturn}
                      onClick={() => void handleFullscreenConfirmSave()}
                      aria-label={
                        captureKind === 'video' && !photoOnly
                          ? 'V 確認影片並自動回傳該系統存檔'
                          : 'V 確認照片並自動回傳該系統存檔'
                      }
                      className={`rounded-2xl py-3 px-1 bg-[#86efac] hover:bg-[#4ade80] active:scale-95 border-2 border-[#059669] text-[#000000] flex flex-col items-center justify-center gap-1 cursor-pointer shadow-sm transition-transform disabled:opacity-50 ${
                        pendingPhotoDraft || isRecording ? 'ring-4 ring-[#059669]/50' : ''
                      }`}
                    >
                      <Check className="w-6 h-6 stroke-[3] text-[#000000] shrink-0" />
                      <span className="text-lg sm:text-xl font-black leading-none text-[#000000]">
                        V
                      </span>
                      <span className="text-[11px] font-extrabold leading-none text-[#000000]">
                        {attachingReturn
                          ? '回傳中...'
                          : isRecording
                            ? '停並存檔'
                            : '回傳存檔'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={attachingReturn}
                      onClick={handleFullscreenCancelOrClose}
                      aria-label={
                        isRecording
                          ? 'X 取消錄影'
                          : pendingPhotoDraft
                            ? captureKind === 'video'
                              ? 'X 取消重錄'
                              : 'X 取消重拍'
                            : 'X 關閉返回系統'
                      }
                      className="rounded-2xl py-3 px-1 bg-[#fecdd3] hover:bg-[#fda4af] active:scale-95 border-2 border-[#e11d48] text-[#000000] flex flex-col items-center justify-center gap-1 cursor-pointer shadow-sm transition-transform disabled:opacity-50"
                    >
                      <X className="w-6 h-6 stroke-[3] text-[#000000] shrink-0" />
                      <span className="text-lg sm:text-xl font-black leading-none text-[#000000]">
                        X
                      </span>
                      <span className="text-[11px] font-extrabold leading-none text-[#000000]">
                        {isRecording
                          ? '取消錄影'
                          : pendingPhotoDraft
                            ? captureKind === 'video'
                              ? '取消重錄'
                              : '取消重拍'
                            : '關閉返回'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={attachingReturn || isRecording}
                      onClick={() => void handleSwitchFacingMode()}
                      aria-label="自拍切換前後鏡頭"
                      className="rounded-2xl py-3 px-1 bg-[#bae6fd] hover:bg-[#7dd3fc] active:scale-95 border-2 border-[#0284c7] text-[#000000] flex flex-col items-center justify-center gap-1 cursor-pointer shadow-sm transition-transform disabled:opacity-45"
                    >
                      <SwitchCamera className="w-6 h-6 text-[#000000] shrink-0" />
                      <span className="text-base sm:text-lg font-black leading-none text-[#000000]">
                        自拍
                      </span>
                      <span className="text-[11px] font-extrabold leading-none text-[#000000]">
                        {facingMode === 'user' ? '目前前鏡' : '切換前鏡'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Subtle Top-Left Optical Readout (Hidden in Full-Screen Photo Mode and Elder Pure Mode except active REC) */}
              {!isFullscreenPhotoActive && !elderPureMode ? (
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
                    <span className="hidden lg:inline" aria-hidden="true">·</span>
                    <span className="hidden lg:inline font-sans text-[#9CA3AF]">
                      連點畫面 3 下切換極簡純拍
                    </span>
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
              ) : (
                !isFullscreenPhotoActive &&
                isRecording && (
                  <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 bg-[#E11D48] text-white px-4 py-1.5 rounded-full font-mono text-base font-bold flex items-center gap-2 z-20">
                    <span>錄影中</span>
                    <span>{formatDuration(recordSeconds)}</span>
                  </div>
                )
              )}

              {/* Locked Form Outline Auto-Publish Live Ribbon (Hidden in Full-Screen Photo Mode & Elder Pure Mode) */}
              {!isFullscreenPhotoActive && !elderPureMode && autoPublishConfig.enabled && (
                <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 bg-[#0B0C0E]/88 border border-emerald-500/70 text-white px-3 py-1.5 rounded-lg text-xs z-20">
                  <div className="flex items-center gap-2 min-w-0">
                    <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate font-semibold">
                      每拍自動上架 → <span className="text-[#E5A93B]">{activeAutoTargetMeta.label}</span>
                      <span className="hidden sm:inline text-slate-300 font-normal">
                        {' '}· 下張：{activeNextAutoTitle}（{activeAutoOutline.category}
                        {activeAutoOutline.price > 0 ? ` · $${activeAutoOutline.price}` : ''}）
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveTab('settings');
                      }}
                      className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                    >
                      改大綱
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleQuickSendToAiSystem({
                          id: activeAutoTargetMeta.id,
                          label: activeAutoTargetMeta.label,
                          badge: activeAutoTargetMeta.badge,
                          description: activeAutoTargetMeta.description,
                          systemId: activeAutoTargetMeta.systemId,
                          route: activeAutoTargetMeta.route,
                          workspaceSysKey: activeAutoTargetMeta.workspaceSysKey,
                        });
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                    >
                      去主頁微調 ({autoPublishConfig.publishedCount})
                    </button>
                  </div>
                </div>
              )}

              {/* Self-Timer Big Countdown Overlay */}
              {countdownVal !== null && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 z-20">
                  <span className="text-7xl sm:text-8xl font-mono font-bold tabular-nums text-[#E5A93B]">
                    {countdownVal}
                  </span>
                </div>
              )}

              {/* Graceful Camera Fallback Notice */}
              {!isFullscreenPhotoActive && !elderPureMode && cameraNotice && (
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

            {/* ================= BOTTOM SHOOTING CONTROL DECK (Hidden in Full-Screen Photo Mode) ================= */}
            {!isFullscreenPhotoActive && (elderPureMode ? (
              /* Elder Triple-Tap Ultra-Clean Mode: ONLY Giant 拍照 & 攝影 buttons, zero menus/chrome */
              <div className="shrink-0 bg-black px-4 pt-3 pb-4 flex flex-col items-center justify-center gap-2">
                <div className="w-full max-w-md flex items-center justify-center gap-4">
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => {
                      setCaptureKind('photo');
                      triggerPhotoShutter();
                    }}
                    aria-label="立即拍照"
                    className="flex-1 h-20 sm:h-24 rounded-full bg-[#E5A93B] hover:bg-[#D4972C] active:scale-95 text-[#0B0C0E] text-2xl sm:text-3xl font-black flex items-center justify-center gap-3 cursor-pointer transition-transform disabled:opacity-40"
                  >
                    <Camera className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
                    <span>拍照</span>
                  </button>

                  {!photoOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setCaptureKind('video');
                        if (isRecording) stopRecording();
                        else startRecording();
                      }}
                      aria-label={isRecording ? '停止攝影' : '開始攝影'}
                      className="flex-1 h-20 sm:h-24 rounded-full bg-[#E11D48] hover:bg-[#BE123C] active:scale-95 text-white text-2xl sm:text-3xl font-black flex items-center justify-center gap-3 cursor-pointer transition-transform"
                    >
                      {isRecording ? (
                        <>
                          <Square className="w-7 h-7 fill-white text-white shrink-0" />
                          <span>停止</span>
                        </>
                      ) : (
                        <>
                          <Video className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
                          <span>攝影</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <div className="text-[11px] text-white/45 tracking-wide select-none">
                  畫面任意處連點 3 下恢復全部功能
                </div>
              </div>
            ) : (
            <div
              style={{ backgroundColor: activeTheme.cardHex }}
              className={`shrink-0 border-t ${shellBorder} ${
                isCompactViewport ? 'px-3 py-2.5 space-y-2' : 'px-4 py-3'
              }`}
            >
              {showOnlyPhotoVideoBottom ? (
                /* Minimal Pure Deck: [Bottom-Left ≡]  [拍照] [攝影]  [Bottom-Right ≡] */
                <div className="flex items-center justify-between gap-3">
                  {/* Bottom-Left Three-Line Button (≡) */}
                  <button
                    type="button"
                    onClick={() => {
                      setRightDrawerOpen(false);
                      setLeftDrawerOpen((v) => !v);
                    }}
                    aria-label="開啟底部左側功能與底色選單"
                    title="左側三條線選單（24色底色主題、比例、媒體庫、CRUD）"
                    className={`${
                      isSenior ? 'w-13 h-13' : 'w-11 h-11'
                    } rounded-xl border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${ctrlBtnCls}`}
                  >
                    <Menu className={isSenior ? 'w-6 h-6' : 'w-5 h-5'} />
                  </button>

                  {/* Center: Dedicated Photo Shutter + Dedicated Video Record Button */}
                  <div className="flex items-center justify-center gap-3 sm:gap-5 flex-1 min-w-0">
                    {/* Photo Button */}
                    <button
                      type="button"
                      disabled={isRecording}
                      onClick={() => {
                        setCaptureKind('photo');
                        triggerPhotoShutter();
                      }}
                      aria-label="立即拍照"
                      className={`${
                        isSenior ? 'h-14 px-6 text-base' : 'h-12 px-5 sm:px-7 text-sm'
                      } rounded-full bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] font-bold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-95 disabled:opacity-45 shrink-0`}
                    >
                      <Camera className={isSenior ? 'w-5 h-5' : 'w-4 h-4'} />
                      <span>拍照</span>
                    </button>

                    {/* Video Record Button (hidden only in photoOnly mode) */}
                    {!photoOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setCaptureKind('video');
                          if (isRecording) {
                            stopRecording();
                          } else {
                            startRecording();
                          }
                        }}
                        aria-label={isRecording ? '停止攝影' : '開始攝影'}
                        className={`${
                          isSenior ? 'h-14 px-6 text-base' : 'h-12 px-5 sm:px-7 text-sm'
                        } rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-95 shrink-0 ${
                          isRecording
                            ? 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                            : 'bg-[#E11D48] hover:bg-[#BE123C] text-white'
                        }`}
                      >
                        {isRecording ? (
                          <>
                            <Square className="w-4 h-4 fill-white text-white" />
                            <span className="font-mono tabular-nums">
                              停止 {formatDuration(recordSeconds)}
                            </span>
                          </>
                        ) : (
                          <>
                            <Video className={isSenior ? 'w-5 h-5' : 'w-4 h-4'} />
                            <span>攝影</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Bottom-Right Three-Line Button (≡) */}
                  <button
                    type="button"
                    onClick={() => {
                      setLeftDrawerOpen(false);
                      setRightDrawerOpen((v) => !v);
                    }}
                    aria-label="開啟底部右側變焦、收音與調色選單"
                    title="右側三條線選單（變焦、麥克風、監看波形、色彩調光）"
                    className={`${
                      isSenior ? 'w-13 h-13' : 'w-11 h-11'
                    } rounded-xl border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${ctrlBtnCls}`}
                  >
                    <Menu className={isSenior ? 'w-6 h-6' : 'w-5 h-5'} />
                  </button>
                </div>
              ) : (
                /* Expanded CRUD-Configurable Deck (still flanked by Bottom-Left ≡ and Bottom-Right ≡) */
                <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                  {/* Bottom-Left Three-Line Button (≡) */}
                  <button
                    type="button"
                    onClick={() => {
                      setRightDrawerOpen(false);
                      setLeftDrawerOpen((v) => !v);
                    }}
                    aria-label="開啟底部左側功能與底色選單"
                    className={`${
                      isSenior ? 'w-12 h-12' : 'w-10 h-10'
                    } rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${ctrlBtnCls}`}
                  >
                    <Menu className={isSenior ? 'w-5 h-5' : 'w-4 h-4'} />
                  </button>

                  {/* Configurable Inner Controls */}
                  <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2.5">
                    {/* Optional Thumb & Library + Return */}
                    {(bottomConfig.showThumbLibrary || bottomConfig.showReturnBtn) && (
                      <div className="flex items-center gap-2 min-w-0">
                        {bottomConfig.showThumbLibrary && (
                          <button
                            type="button"
                            onClick={() =>
                              latestItem ? setLightboxItem(latestItem) : setActiveTab('library')
                            }
                            aria-label="檢視最新拍攝作品"
                            className={`w-10 h-10 rounded-lg overflow-hidden border shrink-0 flex items-center justify-center cursor-pointer ${ctrlBtnCls}`}
                          >
                            {latestItem ? (
                              <img
                                src={latestItem.thumbnailDataUrl}
                                alt={latestItem.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Images className="w-4 h-4 opacity-60" />
                            )}
                          </button>
                        )}
                        {bottomConfig.showReturnBtn && latestItem && onAttachToErp && (
                          <button
                            type="button"
                            disabled={attachingReturn}
                            onClick={handleReturnLatestToErp}
                            className="h-9 px-2.5 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-60"
                          >
                            {returnTargetLabel ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Link2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {attachingReturn
                                ? '回傳中...'
                                : returnTargetLabel
                                  ? `回傳${returnTargetLabel}`
                                  : '掛載 ERP'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Center: Photo + Video + Optional Burst/Timelapse/Rec controls */}
                    <div className="flex items-center justify-center gap-2 sm:gap-3 mx-auto">
                      <button
                        type="button"
                        disabled={isRecording}
                        onClick={() => {
                          setCaptureKind('photo');
                          triggerPhotoShutter();
                        }}
                        className="h-11 px-4 rounded-full bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <Camera className="w-4 h-4" />
                        <span>拍照</span>
                      </button>

                      {!photoOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setCaptureKind('video');
                            if (isRecording) stopRecording();
                            else startRecording();
                          }}
                          className="h-11 px-4 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {isRecording ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-white" />
                              <span className="font-mono tabular-nums">
                                停止 {formatDuration(recordSeconds)}
                              </span>
                            </>
                          ) : (
                            <>
                              <Video className="w-4 h-4" />
                              <span>攝影</span>
                            </>
                          )}
                        </button>
                      )}

                      {isRecording ? (
                        <>
                          <button
                            type="button"
                            onClick={togglePauseRecording}
                            className={`h-9 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${ctrlBtnCls}`}
                          >
                            {isRecordPaused ? (
                              <Play className="w-3.5 h-3.5 text-[#E5A93B]" />
                            ) : (
                              <Pause className="w-3.5 h-3.5 text-[#E5A93B]" />
                            )}
                            <span>{isRecordPaused ? '繼續' : '暫停'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleVideoSnapshot}
                            className="h-9 px-2.5 rounded-lg border border-[#E5A93B] text-[#E5A93B] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>截圖</span>
                          </button>
                        </>
                      ) : (
                        <>
                          {bottomConfig.showBurst && (
                            <button
                              type="button"
                              disabled={isBurstRunning}
                              onClick={handleBurstCapture}
                              className={`h-9 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${ctrlBtnCls}`}
                            >
                              {isBurstRunning ? '連拍中...' : '三連拍'}
                            </button>
                          )}
                          {bottomConfig.showTimelapse && (
                            <button
                              type="button"
                              onClick={handleToggleTimelapse}
                              className={`h-9 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                                timelapseActive
                                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                                  : ctrlBtnCls
                              }`}
                            >
                              <Clock className="w-3.5 h-3.5 text-[#E5A93B]" />
                              <span>{timelapseActive ? '停縮時' : '縮時'}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    {/* Optional Zoom + Mic */}
                    {(bottomConfig.showZoom || bottomConfig.showMic) && (
                      <div className="flex items-center gap-2 shrink-0">
                        {bottomConfig.showZoom && (
                          <div className="flex items-center gap-1.5 w-28 sm:w-36">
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
                            <span className="font-mono tabular-nums text-[11px] text-[#E5A93B] w-8 text-right">
                              {zoom.toFixed(1)}×
                            </span>
                          </div>
                        )}
                        {bottomConfig.showMic && (
                          <button
                            type="button"
                            onClick={() => setMicEnabled((v) => !v)}
                            className={`h-9 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                              micEnabled
                                ? ctrlBtnCls
                                : 'bg-[#E11D48]/15 border-[#E11D48] text-[#E11D48]'
                            }`}
                          >
                            {micEnabled ? (
                              <Mic className="w-3.5 h-3.5 text-[#E5A93B]" />
                            ) : (
                              <MicOff className="w-3.5 h-3.5" />
                            )}
                            <span>{micEnabled ? '麥克風開' : '靜音'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bottom-Right Three-Line Button (≡) */}
                  <button
                    type="button"
                    onClick={() => {
                      setLeftDrawerOpen(false);
                      setRightDrawerOpen((v) => !v);
                    }}
                    aria-label="開啟底部右側變焦、收音與調色選單"
                    className={`${
                      isSenior ? 'w-12 h-12' : 'w-10 h-10'
                    } rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${ctrlBtnCls}`}
                  >
                    <Menu className={isSenior ? 'w-5 h-5' : 'w-4 h-4'} />
                  </button>
                </div>
              )}
            </div>
            ))}
          </div>
        )}

        {activeTab === 'live' && (
          <LightBoxLiveRoomView
            accountKey={erpContext.distributorId || 'MEMBER-DEMO-01'}
            defaultDisplayName={settings.watermarkOperator || erpContext.operatorName || '主播'}
            latestItem={latestItem}
            onExit={() => {
              if (initialTab === 'live' && onExit) {
                onExit();
              } else {
                setActiveTab('studio');
              }
            }}
            onPhaseChange={setLivePhase}
            exitLabel={initialTab === 'live' && onExit ? exitLabel : '回到拍攝工作台'}
            isSenior={isSenior}
          />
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
            activeTheme={activeTheme}
            latestItem={latestItem}
            onQuickSendToAiSystem={handleQuickSendToAiSystem}
            autoPublishConfig={autoPublishConfig}
            onChangeAutoPublishConfig={handleUpdateAutoPublishConfig}
            onConfirmOutlineAndShoot={handleConfirmOutlineAndShoot}
            onEnterElderPureMode={() => handleToggleElderPureMode(true)}
          />
        )}

        {/* ================= TABLET & MOBILE BOTTOM 4-TAB NAVIGATION ================= */}
        {!hideOuterHeader && isCompactViewport && !showOnlyPhotoVideoBottom && (
          <nav
            aria-label="光匣行動底部導覽"
            style={{ backgroundColor: activeTheme.cardHex }}
            className={`shrink-0 h-14 border-t ${shellBorder} grid grid-cols-4`}
          >
            {(
              [
                { id: 'studio' as const, label: '拍攝', icon: Camera },
                { id: 'live' as const, label: '直播視訊', icon: Radio },
                { id: 'library' as const, label: `媒體庫(${mediaItems.length})`, icon: FolderOpen },
                { id: 'settings' as const, label: '設定', icon: Settings },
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
                    active
                      ? 'text-[#E5A93B]'
                      : tab.id === 'live'
                      ? 'text-rose-400 hover:text-rose-300'
                      : `${shellMuted} hover:text-[#E5A93B]`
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
          activeTheme={activeTheme}
          onChangeTheme={(id) => {
            setBgThemeId(id);
            const found = BREAKFAST_POS_THEMES.find((t) => t.id === id);
            if (found) showToast(`已切換底色主題：${found.label}`);
          }}
          crudMode={crudMode}
          onRequestCrudUnlock={handleOpenCrudUnlock}
          onSaveAndLockCrud={handleSaveAndLockCrud}
          bottomConfig={bottomConfig}
          onChangeBottomConfig={setBottomConfig}
          latestItem={latestItem}
          returnTargetLabel={returnTargetLabel}
          attachingReturn={attachingReturn}
          onReturnLatestToErp={onAttachToErp ? handleReturnLatestToErp : undefined}
          isRecording={isRecording}
          isRecordPaused={isRecordPaused}
          onTogglePauseRecording={togglePauseRecording}
          onVideoSnapshot={handleVideoSnapshot}
          isBurstRunning={isBurstRunning}
          onBurstCapture={handleBurstCapture}
          timelapseActive={timelapseActive}
          onToggleTimelapse={handleToggleTimelapse}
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
          activeTheme={activeTheme}
          zoom={zoom}
          onChangeZoom={setZoom}
          micEnabled={micEnabled}
          onToggleMic={() => setMicEnabled((v) => !v)}
          isBurstRunning={isBurstRunning}
          onBurstCapture={handleBurstCapture}
          timelapseActive={timelapseActive}
          onToggleTimelapse={handleToggleTimelapse}
        />

        {/* Password Modal for Page Modification (CRUD) Unlock */}
        {passwordModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="解鎖光匣頁面修改（CRUD）"
            className="absolute inset-0 z-[70] bg-black/75 flex items-center justify-center p-4"
            onClick={() => setPasswordModalOpen(false)}
          >
            <form
              onSubmit={handleSubmitCrudPasscode}
              onClick={(e) => e.stopPropagation()}
              style={{ backgroundColor: activeTheme.cardHex }}
              className={`w-full max-w-sm rounded-2xl border ${shellBorder} ${shellText} p-5 space-y-4 shadow-2xl`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-[#E5A93B]" />
                  <h3 className="text-sm font-bold">解鎖頁面修改（CRUD）</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(false)}
                  aria-label="關閉視窗"
                  className={`p-1.5 rounded-lg cursor-pointer ${shellMuted}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className={`text-xs ${shellMuted}`}>
                輸入管理密碼解鎖後，可切換 24 色底色主題，並自由隱藏或展開底部功能按鈕（只留拍照・攝影與左右三條線）。
              </p>

              <div className="space-y-1.5">
                <div className="relative">
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    autoFocus
                    value={passcodeInput}
                    onChange={(e) => {
                      setPasscodeInput(e.target.value);
                      if (passcodeError) setPasscodeError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setPasswordModalOpen(false);
                    }}
                    placeholder={`請輸入管理密碼（預設 ${DEFAULT_CRUD_PASSCODE}）`}
                    className={`w-full rounded-xl border pl-3.5 pr-10 py-2.5 text-sm font-mono tracking-widest focus:outline-none focus:border-[#E5A93B] ${ctrlBtnCls}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? '隱藏密碼' : '顯示密碼'}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer ${shellMuted}`}
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {passcodeError ? (
                  <div className="text-xs text-[#E11D48] font-semibold">{passcodeError}</div>
                ) : (
                  <div className={`text-[11px] ${shellMuted}`}>
                    預設密碼：<span className="font-mono font-bold text-[#E5A93B]">{DEFAULT_CRUD_PASSCODE}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(false)}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${ctrlBtnCls}`}
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>驗證並解鎖</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Subtle Non-Intrusive Toast Banner */}
        {toastMsg && (
          <div
            role="status"
            className={
              isFullscreenPhotoActive
                ? 'pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] bg-[#ffffff] border-2 border-[#0f172a] text-[#000000] px-4 py-2 rounded-2xl text-xs sm:text-sm font-black shadow-2xl truncate'
                : 'pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-[60] max-w-[90%] bg-[#15181F] border border-[#E5A93B] text-white px-3.5 py-2 rounded-lg text-xs font-semibold truncate'
            }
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

  if (asModal && typeof document !== 'undefined') {
    return createPortal(
      <div className="fixed inset-0 z-[90]">{studioContent}</div>,
      document.body
    );
  }

  return studioContent;
};
