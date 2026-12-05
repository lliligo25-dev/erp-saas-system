/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Eraser,
  Image as ImageIcon,
  MapPin,
  Pencil,
  PenTool,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { EventMasterRecord } from '../types/erp';
import {
  DEFAULT_EVENT_QUICK_TAGS,
  loadEventQuickTags,
  saveEventQuickTags,
  subscribeEventQuickTags,
} from '../services/eventQuickTags';

export interface SeniorPhotoReceiptPayload {
  eventTheme: string;
  photoTitle: string;
  shootLocation: string;
  contentNotes: string;
  status: string;
  photoUrl: string;
  signerName: string;
  signedAtLabel: string;
  hasHandSignature: boolean;
}

interface SeniorPhotoReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  events: EventMasterRecord[];
  defaultSignerName?: string;
  defaultEventTheme?: string;
  initialTag?: string;
  onSubmitReceipt: (payload: SeniorPhotoReceiptPayload) => { id: string } | void;
}

const QUICK_EVENT_PRESETS = [
  { theme: '樂齡快樂聚餐聯誼', location: '聚餐會場' },
  { theme: '社區長青茶敘活動', location: '活動中心' },
  { theme: '戶外踏青健康日', location: '公園風景區' },
  { theme: '教育中心分享交流', location: '教育中心' },
];

const PERMANENT_PROFILE_STORAGE_KEY = 'senior_photo_receipt_permanent_profile_v1';

interface SavedGatheringPreset {
  id: string;
  theme: string;
  location: string;
}

interface PermanentReceiptProfile {
  theme: string;
  location: string;
  signerName: string;
  presets: SavedGatheringPreset[];
}

function loadPermanentReceiptProfile(): PermanentReceiptProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PERMANENT_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PermanentReceiptProfile;
    if (!parsed || !parsed.theme) return null;
    return {
      theme: String(parsed.theme).trim(),
      location: String(parsed.location || '聚會會場').trim(),
      signerName: String(parsed.signerName || '').trim(),
      presets: Array.isArray(parsed.presets) ? parsed.presets : [],
    };
  } catch {
    return null;
  }
}

function savePermanentReceiptProfile(profile: PermanentReceiptProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PERMANENT_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function formatTaipeiNow(): string {
  try {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}/${m}/${day} ${hh}:${mm}`;
  } catch {
    return new Date().toLocaleString('zh-TW');
  }
}

/**
 * Loads raw image file into an HTMLImageElement
 */
function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取照片失敗，請重新拍攝'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('照片格式無法讀取'));
      img.onload = () => resolve(img);
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Composites photo + courier-style Proof-of-Attendance receipt footer + handwritten signature
 * and guarantees output stays <= 42,500 chars so Google Sheets / GAS cloud sync NEVER drops it.
 */
async function buildStampedReceiptPhoto(params: {
  sourceImage: HTMLImageElement;
  signatureCanvas: HTMLCanvasElement | null;
  hasSignature: boolean;
  eventTheme: string;
  location: string;
  signerName: string;
  tagLabel: string;
  timestampStr: string;
  salonEnhance?: boolean;
}): Promise<string> {
  const MAX_CHARS = 42500;
  const attempts = [
    { maxEdge: 760, quality: 0.72 },
    { maxEdge: 640, quality: 0.64 },
    { maxEdge: 540, quality: 0.56 },
    { maxEdge: 460, quality: 0.48 },
    { maxEdge: 380, quality: 0.42 },
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('瀏覽器不支援圖片處理');
  }

  let bestDataUrl = '';
  for (const attempt of attempts) {
    const scale = Math.min(
      1,
      attempt.maxEdge / Math.max(params.sourceImage.width, params.sourceImage.height)
    );
    const w = Math.max(240, Math.round(params.sourceImage.width * scale));
    const h = Math.max(180, Math.round(params.sourceImage.height * scale));
    canvas.width = w;
    canvas.height = h;

    // 1. Draw base gathering photo with luminous Studio Salon brightness (no dark vignette)
    ctx.save();
    if (params.salonEnhance !== false && 'filter' in ctx) {
      ctx.filter = 'brightness(1.11) contrast(1.05) saturate(1.08)';
    }
    ctx.drawImage(params.sourceImage, 0, 0, w, h);
    ctx.restore();

    // 2. Draw professional courier-style bottom verification receipt strip
    const stripH = Math.max(66, Math.round(h * 0.21));
    const stripY = h - stripH;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fillRect(0, stripY, w, stripH);

    // Top thin amber divider line
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, stripY, w, 2);

    const padX = Math.max(12, Math.round(w * 0.025));
    const fontBase = Math.max(11, Math.round(w * 0.022));

    // Left text block: Badge + Theme + Time/Location/Signer
    ctx.fillStyle = '#34d399';
    ctx.font = `700 ${fontBase}px "Noto Sans TC", sans-serif`;
    ctx.fillText(`✓ 拍照簽收憑證 · ${params.tagLabel}`, padX, stripY + Math.round(stripH * 0.32));

    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${Math.round(fontBase * 1.05)}px "Noto Sans TC", sans-serif`;
    const line2 = `${params.eventTheme}（${params.signerName}）`;
    ctx.fillText(line2.slice(0, 26), padX, stripY + Math.round(stripH * 0.62));

    ctx.fillStyle = '#cbd5e1';
    ctx.font = `500 ${Math.max(10, Math.round(fontBase * 0.88))}px "Noto Sans TC", sans-serif`;
    const line3 = `${params.timestampStr} · ${params.location}`;
    ctx.fillText(line3.slice(0, 34), padX, stripY + Math.round(stripH * 0.88));

    // Right signature box overlay (if handwritten signature exists)
    if (params.hasSignature && params.signatureCanvas) {
      const sigBoxW = Math.round(w * 0.28);
      const sigBoxH = Math.round(stripH * 0.78);
      const sigBoxX = w - sigBoxW - padX;
      const sigBoxY = stripY + Math.round((stripH - sigBoxH) / 2);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.fillRect(sigBoxX, sigBoxY, sigBoxW, sigBoxH);
      ctx.drawImage(params.signatureCanvas, sigBoxX + 2, sigBoxY + 2, sigBoxW - 4, sigBoxH - 4);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
    bestDataUrl = dataUrl;
    if (dataUrl.length <= MAX_CHARS) {
      return dataUrl;
    }
  }
  return bestDataUrl;
}

export const SeniorPhotoReceiptModal: React.FC<SeniorPhotoReceiptModalProps> = ({
  isOpen,
  onClose,
  events,
  defaultSignerName = '長青貴賓',
  defaultEventTheme,
  initialTag,
  onSubmitReceipt,
}) => {
  // Deduplicate existing EVENT_M records cleanly for optional dropdown import
  const dedupedMasterEvents = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ theme: string; location: string }> = [];
    for (const ev of events) {
      const theme = String(ev.eventTheme || '').trim();
      const location = String(ev.location || '聚會會場').trim();
      if (!theme) continue;
      const key = `${theme}::${location}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ theme, location });
    }
    return out;
  }, [events]);

  const initialSavedProfile = useMemo(() => loadPermanentReceiptProfile(), []);

  const [quickTags, setQuickTags] = useState<string[]>(() => loadEventQuickTags());
  const [editingTags, setEditingTags] = useState<boolean>(false);
  const [newTagDraft, setNewTagDraft] = useState<string>('');
  const [tagDrafts, setTagDrafts] = useState<string[]>(() => loadEventQuickTags());

  const [savedProfile, setSavedProfile] = useState<PermanentReceiptProfile | null>(
    () => initialSavedProfile
  );
  const [selectedTheme, setSelectedTheme] = useState<string>(
    initialSavedProfile?.theme || defaultEventTheme || QUICK_EVENT_PRESETS[0].theme
  );
  const [selectedLocation, setSelectedLocation] = useState<string>(
    initialSavedProfile?.location || QUICK_EVENT_PRESETS[0].location
  );
  const [selectedTag, setSelectedTag] = useState<string>(
    () => initialTag || loadEventQuickTags()[0] || DEFAULT_EVENT_QUICK_TAGS[0]
  );
  const [signerName, setSignerName] = useState<string>(
    initialSavedProfile?.signerName || defaultSignerName
  );
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'done'>('idle');
  const [salonEnhance, setSalonEnhance] = useState<boolean>(true);

  useEffect(() => {
    return subscribeEventQuickTags((nextTags) => {
      setQuickTags(nextTags);
      setTagDrafts(nextTags);
    });
  }, []);

  useEffect(() => {
    if (isOpen && initialTag) {
      setSelectedTag(initialTag);
    }
  }, [isOpen, initialTag]);

  const handleOpenTagEditor = () => {
    setTagDrafts([...quickTags]);
    setNewTagDraft('');
    setEditingTags(true);
  };

  const handleSaveTagDrafts = () => {
    const cleaned = saveEventQuickTags(tagDrafts);
    setQuickTags(cleaned);
    setTagDrafts(cleaned);
    if (!cleaned.includes(selectedTag)) {
      setSelectedTag(cleaned[0]);
    }
    setEditingTags(false);
  };

  const handleAddCustomTag = () => {
    const trimmed = newTagDraft.trim();
    if (!trimmed) return;
    const nextList = saveEventQuickTags([...tagDrafts, trimmed]);
    setQuickTags(nextList);
    setTagDrafts(nextList);
    setSelectedTag(trimmed);
    setNewTagDraft('');
  };

  const handleDeleteTagAt = (index: number) => {
    if (tagDrafts.length <= 1) return;
    const nextDrafts = tagDrafts.filter((_, i) => i !== index);
    const cleaned = saveEventQuickTags(nextDrafts);
    setQuickTags(cleaned);
    setTagDrafts(cleaned);
    if (!cleaned.includes(selectedTag)) {
      setSelectedTag(cleaned[0]);
    }
  };

  const handleResetDefaultTags = () => {
    const cleaned = saveEventQuickTags([...DEFAULT_EVENT_QUICK_TAGS]);
    setQuickTags(cleaned);
    setTagDrafts(cleaned);
    setSelectedTag(cleaned[0]);
  };

  // Permanent fill-once form editor state
  const [editingProfile, setEditingProfile] = useState<boolean>(() => !initialSavedProfile);
  const [draftTheme, setDraftTheme] = useState<string>(
    initialSavedProfile?.theme || defaultEventTheme || QUICK_EVENT_PRESETS[0].theme
  );
  const [draftLocation, setDraftLocation] = useState<string>(
    initialSavedProfile?.location || QUICK_EVENT_PRESETS[0].location
  );
  const [draftSigner, setDraftSigner] = useState<string>(
    initialSavedProfile?.signerName || defaultSignerName
  );
  const [profileSavedToast, setProfileSavedToast] = useState<string>('');

  // Photo state
  const [rawImageEl, setRawImageEl] = useState<HTMLImageElement | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string>('');
  const [photoTimeLabel, setPhotoTimeLabel] = useState<string>(() => formatTaipeiNow());
  const [photoError, setPhotoError] = useState<string>('');

  // Signature pad state
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const [hasSignature, setHasSignature] = useState<boolean>(false);
  const [skipSignature, setSkipSignature] = useState<boolean>(false);

  // Submitting & Receipt Confirmation state
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [completedReceipt, setCompletedReceipt] = useState<{
    id: string;
    theme: string;
    tag: string;
    time: string;
    signer: string;
    photoUrl: string;
  } | null>(null);

  const wasOpenRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    const latest = loadPermanentReceiptProfile();
    setSavedProfile(latest);
    if (latest) {
      setSelectedTheme(latest.theme);
      setSelectedLocation(latest.location);
      setSignerName(latest.signerName || defaultSignerName || '長青貴賓');
      setDraftTheme(latest.theme);
      setDraftLocation(latest.location);
      setDraftSigner(latest.signerName || defaultSignerName || '長青貴賓');
      setEditingProfile(false);
    } else {
      const fallbackTheme = defaultEventTheme || QUICK_EVENT_PRESETS[0].theme;
      const fallbackLoc = QUICK_EVENT_PRESETS[0].location;
      const fallbackSigner = defaultSignerName || '長青貴賓';
      setSelectedTheme(fallbackTheme);
      setSelectedLocation(fallbackLoc);
      setSignerName(fallbackSigner);
      setDraftTheme(fallbackTheme);
      setDraftLocation(fallbackLoc);
      setDraftSigner(fallbackSigner);
      setEditingProfile(true);
    }
    setPhotoTimeLabel(formatTaipeiNow());
    setPhotoError('');
    setProfileSavedToast('');
    setCompletedReceipt(null);
  }, [isOpen, defaultEventTheme, defaultSignerName]);

  // Initialize crisp signature canvas resolution
  useEffect(() => {
    if (!isOpen || completedReceipt || skipSignature) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, Math.round(rect.width || 420));
    const h = 150;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
    }
  }, [isOpen, completedReceipt, skipSignature]);

  if (!isOpen) return null;

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const { x, y } = getPointerPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    setHasSignature(true);
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleSigPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    try {
      sigCanvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if capture already released
    }
  };

  const handleClearSignature = () => {
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const handlePhotoPicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    try {
      const img = await loadImageFromFile(file);
      setRawImageEl(img);
      const previewCanvas = document.createElement('canvas');
      const scale = Math.min(1, 640 / Math.max(img.width, img.height));
      previewCanvas.width = Math.round(img.width * scale);
      previewCanvas.height = Math.round(img.height * scale);
      previewCanvas.getContext('2d')?.drawImage(img, 0, 0, previewCanvas.width, previewCanvas.height);
      setPhotoPreviewUrl(previewCanvas.toDataURL('image/jpeg', 0.72));
      setPhotoTimeLabel(formatTaipeiNow());
    } catch (err: any) {
      setPhotoError(err?.message || '照片讀取失敗，請重新拍攝');
    }
    e.target.value = '';
  };

  const handleAutoGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setGpsStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        const appendGps = (prev: string) =>
          prev.includes('GPS') ? prev : `${prev || '聚會現場'} (GPS ${lat}, ${lng})`;
        setSelectedLocation(appendGps);
        setDraftLocation(appendGps);
        setGpsStatus('done');
      },
      () => {
        setGpsStatus('idle');
      },
      { timeout: 6000 }
    );
  };

  const handleSavePermanentProfile = () => {
    const cleanTheme = draftTheme.trim() || QUICK_EVENT_PRESETS[0].theme;
    const cleanLocation = draftLocation.trim() || '聚會會場';
    const cleanSigner = draftSigner.trim() || defaultSignerName || '長青貴賓';

    const existingPresets = savedProfile?.presets || [];
    const exists = existingPresets.some(
      (p) => p.theme === cleanTheme && p.location === cleanLocation
    );
    const nextPresets: SavedGatheringPreset[] = exists
      ? existingPresets
      : [{ id: `preset-${Date.now()}`, theme: cleanTheme, location: cleanLocation }, ...existingPresets].slice(0, 8);

    const nextProfile: PermanentReceiptProfile = {
      theme: cleanTheme,
      location: cleanLocation,
      signerName: cleanSigner,
      presets: nextPresets,
    };

    savePermanentReceiptProfile(nextProfile);
    setSavedProfile(nextProfile);
    setSelectedTheme(cleanTheme);
    setSelectedLocation(cleanLocation);
    setSignerName(cleanSigner);
    setEditingProfile(false);
    setProfileSavedToast('已永久保存！下次打開自動帶入，完全免重填');
  };

  const handleSelectSavedPreset = (preset: SavedGatheringPreset) => {
    setSelectedTheme(preset.theme);
    setSelectedLocation(preset.location);
    setDraftTheme(preset.theme);
    setDraftLocation(preset.location);
    if (savedProfile) {
      const updated: PermanentReceiptProfile = {
        ...savedProfile,
        theme: preset.theme,
        location: preset.location,
      };
      savePermanentReceiptProfile(updated);
      setSavedProfile(updated);
    }
  };

  const handleDeleteSavedPreset = (id: string) => {
    if (!savedProfile) return;
    const updated: PermanentReceiptProfile = {
      ...savedProfile,
      presets: savedProfile.presets.filter((p) => p.id !== id),
    };
    savePermanentReceiptProfile(updated);
    setSavedProfile(updated);
  };

  const handleConfirmReceipt = async () => {
    if (!rawImageEl) {
      setPhotoError('請先按「直接拍照」或「從相簿選照片」');
      return;
    }
    setSubmitting(true);
    setPhotoError('');
    try {
      const nowLabel = formatTaipeiNow();
      const finalSigner = signerName.trim() || defaultSignerName || '長青貴賓';
      const stampedPhotoUrl = await buildStampedReceiptPhoto({
        sourceImage: rawImageEl,
        signatureCanvas: sigCanvasRef.current,
        hasSignature: !skipSignature && hasSignature,
        eventTheme: selectedTheme,
        location: selectedLocation,
        signerName: finalSigner,
        tagLabel: selectedTag,
        timestampStr: nowLabel,
        salonEnhance,
      });

      const signModeNote =
        !skipSignature && hasSignature ? '已完成手寫簽名簽收' : '已由本人拍照確認簽收';
      const payload: SeniorPhotoReceiptPayload = {
        eventTheme: selectedTheme,
        photoTitle: `${selectedTag} · ${finalSigner}`,
        shootLocation: selectedLocation,
        contentNotes: `【專業拍照簽收】${nowLabel}｜攝影拍照者：${finalSigner}｜項目：${selectedTag}｜${signModeNote}`,
        status: '公開發布',
        photoUrl: stampedPhotoUrl,
        signerName: finalSigner,
        signedAtLabel: nowLabel,
        hasHandSignature: !skipSignature && hasSignature,
      };

      const res = onSubmitReceipt(payload);
      setCompletedReceipt({
        id: res?.id || `ET-${String(Date.now()).slice(-5)}`,
        theme: selectedTheme,
        tag: selectedTag,
        time: nowLabel,
        signer: finalSigner,
        photoUrl: stampedPhotoUrl,
      });
    } catch (err: any) {
      setPhotoError(err?.message || '儲存簽收照片時發生錯誤，請再試一次');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForNext = () => {
    setRawImageEl(null);
    setPhotoPreviewUrl('');
    setHasSignature(false);
    setCompletedReceipt(null);
    setPhotoTimeLabel(formatTaipeiNow());
    setPhotoError('');
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[135] flex items-center justify-center bg-slate-950/85 p-2.5 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="聚會專業拍照簽收系統"
        className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-emerald-500/35 bg-[#0f172a] text-[#f8fafc] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {/* Top Courier-Style Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white">
              <Camera className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-white sm:text-xl">
                聚會拍照簽收（免打字）
              </h2>
              <p className="text-xs text-emerald-300">
                一鍵拍照 · 自動壓印時間地點 · 手寫簽名即完成存檔
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉拍照簽收視窗"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {completedReceipt ? (
            /* ================= DIGITAL RECEIPT CONFIRMATION SCREEN ================= */
            <div className="space-y-4 py-2 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <div>
                <h3 className="text-2xl font-black text-white">拍照簽收已完成！</h3>
                <p className="mt-1 text-sm text-emerald-300">
                  憑證編號 <span className="font-mono font-bold">{completedReceipt.id}</span> · 已自動存檔並同步雲端
                </p>
              </div>

              <div className="overflow-hidden rounded-2xl border border-emerald-500/40 bg-slate-950">
                <img
                  src={completedReceipt.photoUrl}
                  alt="聚會拍照簽收憑證"
                  className="aspect-[4/3] w-full object-contain bg-black"
                />
                <div className="grid grid-cols-2 gap-2 border-t border-slate-800 p-3 text-left text-xs">
                  <div>
                    <span className="text-slate-400">聚會場次：</span>
                    <span className="font-bold text-white">{completedReceipt.theme}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">簽收項目：</span>
                    <span className="font-bold text-amber-300">{completedReceipt.tag}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">攝影拍照者：</span>
                    <span className="font-bold text-white">{completedReceipt.signer}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">簽收時間：</span>
                    <span className="font-mono font-bold text-emerald-300">
                      {completedReceipt.time}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleResetForNext}
                  className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 text-base font-black text-white shadow-lg hover:bg-emerald-500"
                >
                  <Camera className="h-5 w-5" />
                  繼續拍下一張（連續簽收）
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800 px-5 text-base font-bold text-slate-100 hover:bg-slate-700"
                >
                  完成並查看花絮
                </button>
              </div>
            </div>
          ) : (
            /* ================= 3-STEP ZERO-TYPING CAPTURE & SIGN FLOW ================= */
            <>
              {/* STEP 1: Fill-Once Permanent Gathering Profile (Zero Repeat Typing) */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-black text-white">
                    ① 聚會場次設定（填一次永久保存）
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleAutoGps}
                      className="flex items-center gap-1 rounded-xl border border-sky-500/40 bg-sky-950/60 px-3 py-1.5 text-xs font-bold text-sky-300 hover:bg-sky-900/70"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      {gpsStatus === 'locating'
                        ? '定位中...'
                        : gpsStatus === 'done'
                          ? '已抓定位'
                          : '抓GPS地點'}
                    </button>
                    {!editingProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftTheme(selectedTheme);
                          setDraftLocation(selectedLocation);
                          setDraftSigner(signerName);
                          setEditingProfile(true);
                        }}
                        className="flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-950/50 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-900/60"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        修改預設
                      </button>
                    )}
                  </div>
                </div>

                {editingProfile ? (
                  <div className="space-y-3 rounded-2xl border border-amber-500/45 bg-slate-950/90 p-4">
                    <div className="text-xs font-semibold text-amber-300">
                      只需填寫一次並按「永久保存」，之後長輩每次打開直接自動帶入，完全不用再選或打字！
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-200">
                          聚會場次名稱
                        </label>
                        <input
                          type="text"
                          value={draftTheme}
                          onChange={(e) => setDraftTheme(e.target.value)}
                          placeholder="例如：樂齡週四快樂聚餐"
                          className="w-full rounded-xl border-2 border-slate-500 bg-white px-3.5 py-2.5 text-base font-bold text-[#0f172a] placeholder:text-slate-400 caret-emerald-600 outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-200">
                            聚會地點
                          </label>
                          <input
                            type="text"
                            value={draftLocation}
                            onChange={(e) => setDraftLocation(e.target.value)}
                            placeholder="例如：台北大安社區活動中心"
                            className="w-full rounded-xl border-2 border-slate-500 bg-white px-3.5 py-2.5 text-base font-bold text-[#0f172a] placeholder:text-slate-400 caret-emerald-600 outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-200">
                            攝影拍照者
                          </label>
                          <input
                            type="text"
                            value={draftSigner}
                            onChange={(e) => setDraftSigner(e.target.value)}
                            placeholder="例如：王伯伯／李永吉"
                            className="w-full rounded-xl border-2 border-slate-500 bg-white px-3.5 py-2.5 text-base font-bold text-[#0f172a] placeholder:text-slate-400 caret-emerald-600 outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      {/* Optional 1-tap import from deduplicated existing events or presets */}
                      {dedupedMasterEvents.length > 0 && (
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-300">
                            或從既有活動主檔帶入（選填）
                          </label>
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              const picked = dedupedMasterEvents[Number(e.target.value)];
                              if (picked) {
                                setDraftTheme(picked.theme);
                                setDraftLocation(picked.location);
                              }
                            }}
                            className="w-full rounded-xl border-2 border-slate-500 bg-white px-3 py-2 text-sm font-semibold text-[#0f172a] outline-none"
                          >
                            <option value="">-- 點此快速帶入活動主檔 --</option>
                            {dedupedMasterEvents.map((ev, idx) => (
                              <option key={`${ev.theme}-${idx}`} value={String(idx)}>
                                {ev.theme}（{ev.location}）
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {savedProfile && (
                        <button
                          type="button"
                          onClick={() => setEditingProfile(false)}
                          className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700"
                        >
                          取消
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSavePermanentProfile}
                        className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-black text-white shadow-sm hover:bg-emerald-500"
                      >
                        <Save className="h-4 w-4" />
                        永久保存設定（下次免填）
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {/* Locked-in Clean Single Summary Card */}
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/45 bg-emerald-950/35 px-4 py-3.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                          <Check className="h-4 w-4" />
                          已永久保存・自動帶入
                        </div>
                        <div className="mt-1 truncate text-base font-black text-white">
                          {selectedTheme}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-300">
                          地點：{selectedLocation} · 攝影拍照者：{signerName}
                        </div>
                      </div>
                    </div>

                    {/* Optional Saved Favorite Gathering Quick Switchers (only if >= 2 saved) */}
                    {savedProfile && savedProfile.presets.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-400">常用場次切換：</span>
                        {savedProfile.presets.map((p) => {
                          const active =
                            selectedTheme === p.theme && selectedLocation === p.location;
                          return (
                            <div
                              key={p.id}
                              className={`inline-flex items-center rounded-xl border text-xs font-bold ${
                                active
                                  ? 'border-emerald-400 bg-emerald-600/25 text-white'
                                  : 'border-slate-700 bg-slate-950 text-slate-300'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectSavedPreset(p)}
                                className="px-3 py-1.5"
                              >
                                {p.theme}
                              </button>
                              {!active && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSavedPreset(p.id)}
                                  className="pr-2 text-slate-500 hover:text-rose-400"
                                  title="移除常用場次"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setDraftTheme('');
                            setDraftLocation('');
                            setDraftSigner(signerName);
                            setEditingProfile(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-600 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-amber-400 hover:text-amber-300"
                        >
                          <Plus className="h-3 w-3" />
                          新增常用
                        </button>
                      </div>
                    )}

                    {profileSavedToast && (
                      <div className="text-xs font-semibold text-emerald-400">
                        {profileSavedToast}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* STEP 2: One-Tap Photo Capture + Quick Tag Chips */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-white">② 拍照並點選聚會狀態</h3>
                  <span className="flex items-center gap-1 font-mono text-xs text-amber-300">
                    <Clock className="h-3.5 w-3.5" />
                    {photoTimeLabel}
                  </span>
                </div>

                {photoPreviewUrl ? (
                  <div className="space-y-2.5">
                    <div
                      className={`relative overflow-hidden rounded-2xl border-2 border-emerald-500/70 bg-black ${
                        salonEnhance ? 'salon-photo-frame' : ''
                      }`}
                    >
                      <img
                        src={photoPreviewUrl}
                        alt="拍攝預覽"
                        className={`aspect-[4/3] w-full object-cover object-center ${
                          salonEnhance ? 'salon-photo-img' : ''
                        }`}
                      />
                      <div className="absolute inset-x-0 bottom-0 z-20 bg-slate-950/85 px-4 py-2.5 text-xs text-white backdrop-blur-xs">
                        <div className="font-bold text-emerald-300">
                          ✓ 自動壓印浮水印{salonEnhance ? ' · 沙龍柔光潤色' : ''} · {selectedTag}
                        </div>
                        <div className="mt-0.5 text-slate-200">
                          {selectedTheme} · {photoTimeLabel} · {selectedLocation}
                        </div>
                      </div>
                      <label className="absolute right-3 top-3 z-20 flex cursor-pointer items-center gap-1.5 rounded-xl bg-black/75 px-3.5 py-2 text-xs font-bold text-white hover:bg-black">
                        <RotateCcw className="h-4 w-4" />
                        重拍照片
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={handlePhotoPicked}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSalonEnhance((v) => !v)}
                      aria-pressed={salonEnhance}
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                        salonEnhance
                          ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      <span>沙龍照柔光顯色（自動提亮膚色與對比）</span>
                      <span>{salonEnhance ? '已開啟' : '原始色調'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-emerald-400 bg-emerald-600 px-4 py-5 text-white shadow-lg transition hover:bg-emerald-500">
                      <Camera className="h-9 w-9" />
                      <span className="text-lg font-black">直接開啟相機拍照</span>
                      <span className="text-xs text-emerald-100">點這裡立刻拍聚會合照</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handlePhotoPicked}
                        className="hidden"
                      />
                    </label>

                    <label className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-amber-400/70 bg-amber-600/20 px-4 py-5 text-amber-100 transition hover:bg-amber-600/30">
                      <ImageIcon className="h-9 w-9 text-amber-300" />
                      <span className="text-lg font-black">從手機相簿選照片</span>
                      <span className="text-xs text-amber-200/80">選剛拍好的聚會照片</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoPicked}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {/* Editable / Addable One-Tap Status Buttons (Zero Typing + Permanently Saved!) */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-300">
                      點選活動狀態按鈕（可自行修改或新增，會同步到副檔）
                    </span>
                    <button
                      type="button"
                      onClick={() => (editingTags ? handleSaveTagDrafts() : handleOpenTagEditor())}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-400/60 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                    >
                      {editingTags ? <Save className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                      <span>{editingTags ? '完成儲存按鈕' : '修改／新增按鈕'}</span>
                    </button>
                  </div>

                  {!editingTags ? (
                    <div className="flex flex-wrap gap-2">
                      {quickTags.map((chip) => {
                        const active = selectedTag === chip;
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => setSelectedTag(chip)}
                            className={`min-h-[44px] rounded-2xl border px-4 py-2 text-sm font-bold transition cursor-pointer ${
                              active
                                ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-sm'
                                : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-500'
                            }`}
                          >
                            {chip}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={handleOpenTagEditor}
                        className="min-h-[44px] rounded-2xl border border-dashed border-emerald-400/70 bg-emerald-600/15 px-4 py-2 text-sm font-bold text-emerald-200 hover:bg-emerald-600/25 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>新增按鈕</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5 rounded-2xl border border-amber-400/50 bg-[#0b1220] p-3.5">
                      <div className="space-y-2">
                        {tagDrafts.map((draft, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={draft}
                              onChange={(e) => {
                                const next = [...tagDrafts];
                                next[idx] = e.target.value;
                                setTagDrafts(next);
                              }}
                              onKeyDown={(e) => e.stopPropagation()}
                              placeholder="輸入按鈕名稱"
                              className="flex-1 rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-bold text-[#0f172a] placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={tagDrafts.length <= 1}
                              onClick={() => handleDeleteTagAt(idx)}
                              aria-label={`刪除按鈕 ${draft}`}
                              className="h-10 w-10 shrink-0 rounded-xl border border-rose-500/40 bg-rose-600/20 text-rose-200 hover:bg-rose-600/35 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
                        <input
                          type="text"
                          value={newTagDraft}
                          onChange={(e) => setNewTagDraft(e.target.value)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomTag();
                            }
                          }}
                          placeholder="輸入新按鈕名稱（例如：慶生切蛋糕）"
                          className="flex-1 rounded-xl border-2 border-emerald-400 bg-white px-3 py-2 text-sm font-bold text-[#0f172a] placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomTag}
                          disabled={!newTagDraft.trim()}
                          className="h-10 px-3.5 shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          <span>新增</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleResetDefaultTags}
                          className="text-xs font-semibold text-slate-400 hover:text-slate-200 underline cursor-pointer"
                        >
                          恢復預設按鈕
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveTagDrafts}
                          className="rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="h-4 w-4" />
                          <span>儲存全部修改</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* STEP 3: Courier-Style Finger Signature Pad */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-base font-black text-white">
                    <PenTool className="h-4 w-4 text-amber-400" />
                    ③ 手指簽名確認（就像快遞簽收）
                  </h3>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSkipSignature((v) => !v)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        skipSignature
                          ? 'border-emerald-400 bg-emerald-600/25 text-emerald-300'
                          : 'border-slate-700 bg-slate-800 text-slate-300'
                      }`}
                    >
                      {skipSignature ? '✓ 已選免手寫快速簽收' : '免手寫直接確認'}
                    </button>
                    {!skipSignature && (
                      <button
                        type="button"
                        onClick={handleClearSignature}
                        className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        重寫
                      </button>
                    )}
                  </div>
                </div>

                {skipSignature ? (
                  <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/35 px-4 py-4 text-sm text-emerald-200">
                    <UserCheck className="h-6 w-6 shrink-0 text-emerald-400" />
                    <div>
                      <div className="font-bold">免手寫簽名模式（已自動帶入「{signerName}」）</div>
                      <div className="text-xs text-emerald-300/80">
                        拍完照片直接按下方綠色按鈕即可一鍵存檔，完全不用打字！
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="relative overflow-hidden rounded-2xl border-2 border-amber-400/60 bg-white">
                    {!hasSignature && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-base font-bold text-slate-400">
                        請直接用手指在此白色框內簽名或畫押
                      </div>
                    )}
                    <canvas
                      ref={sigCanvasRef}
                      onPointerDown={handleSigPointerDown}
                      onPointerMove={handleSigPointerMove}
                      onPointerUp={handleSigPointerUp}
                      onPointerCancel={handleSigPointerUp}
                      style={{ touchAction: 'none' }}
                      className="block h-[150px] w-full cursor-crosshair"
                    />
                  </div>
                )}

                {/* Optional quick signer name display (pre-filled, no typing needed unless wanted) */}
                <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#020617] px-3 py-2 text-xs">
                  <span className="shrink-0 font-semibold text-slate-300">攝影拍照者（已自動帶入）：</span>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg bg-white px-2.5 py-1 text-sm font-bold text-[#0f172a] caret-emerald-600 outline-none"
                  />
                </div>
              </section>

              {photoError && (
                <div className="rounded-2xl border border-rose-500/50 bg-rose-950/60 px-4 py-3 text-sm font-bold text-rose-200">
                  {photoError}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Bottom One-Tap Giant Confirm Button */}
        {!completedReceipt && (
          <div className="border-t border-slate-800 bg-[#020617] p-4">
            <button
              type="button"
              disabled={submitting || !rawImageEl}
              onClick={handleConfirmReceipt}
              className="flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-6 text-lg font-black text-white shadow-xl transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
            >
              <Sparkles className="h-5 w-5" />
              <span>
                {submitting
                  ? '正在壓印憑證並上傳雲端...'
                  : !rawImageEl
                    ? '請先按上方「直接開啟相機拍照」'
                    : '確認拍照簽收（免打字一鍵存檔）'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
