/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type LightBoxInterfaceMode = 'senior' | 'standard' | 'cinema';

export type LightBoxDevicePreview = 'desktop' | 'tablet' | 'laptop' | 'mobile';

export type LightBoxAspectId = '16:9' | '3:4' | '4:3' | '1:1' | '9:16';

export type LightBoxGridOverlay = 'none' | 'thirds' | 'golden' | 'crosshair';

export type LightBoxColorPresetId =
  | 'standard'
  | 'warm-film'
  | 'airy-jp'
  | 'silver-bw'
  | 'cinema-teal'
  | 'street-doc';

export type LightBoxErpScenario =
  | 'product_catalog'
  | 'logistics_proof'
  | 'distributor_promo'
  | 'general';

export interface LightBoxGrading {
  exposure: number; // -50 to +50
  contrast: number; // -50 to +50
  saturation: number; // -100 to +100
  temperature: number; // -50 (cool) to +50 (warm)
  vignette: number; // 0 to 100
}

export interface LightBoxCinemaAssists {
  zebra92: boolean;
  focusPeaking: boolean;
  cinemascope239: boolean;
  spiritLevel: boolean;
}

export interface LightBoxErpContext {
  scenario: LightBoxErpScenario;
  tenantId?: string;
  targetTable?: 'products' | 'shipments' | 'distributors' | 'events';
  recordId?: string;
  orderCode?: string;
  productSku?: string;
  distributorId?: string;
  operatorName?: string;
  role?: string;
  autoWatermark?: boolean;
  recommendedAspect?: LightBoxAspectId;
}

export interface LightBoxMediaItem {
  id: string;
  name: string;
  kind: 'photo' | 'video';
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  aspectId: LightBoxAspectId;
  aspectLabel: string;
  colorPresetId: LightBoxColorPresetId;
  colorPresetLabel: string;
  createdAt: string; // ISO string
  durationSec?: number;
  favorite: boolean;
  watermarked: boolean;
  erpScenario?: LightBoxErpScenario;
  erpAttachedTarget?: string;
  erpRecordRef?: string;
  tenantId?: string;
  blob: Blob;
  thumbnailDataUrl: string;
}

export type LightBoxAttachCallback = (
  mediaItem: LightBoxMediaItem,
  context: LightBoxErpContext
) => void | Promise<void>;

export interface AspectPresetSpec {
  id: LightBoxAspectId;
  label: string;
  shortLabel: string;
  ratio: number;
  outputWidth: number;
  outputHeight: number;
  usageHint: string;
  primaryCard: boolean;
}

export const LIGHTBOX_ASPECT_SPECS: AspectPresetSpec[] = [
  {
    id: '16:9',
    label: 'YouTube 16:9',
    shortLabel: 'YouTube 16:9',
    ratio: 16 / 9,
    outputWidth: 1920,
    outputHeight: 1080,
    usageHint: '產地介紹影片・橫式影音',
    primaryCard: true,
  },
  {
    id: '3:4',
    label: '海報 3:4',
    shortLabel: '海報 3:4',
    ratio: 3 / 4,
    outputWidth: 1200,
    outputHeight: 1600,
    usageHint: '直銷推廣海報・活動宣傳',
    primaryCard: true,
  },
  {
    id: '4:3',
    label: '簡報 4:3',
    shortLabel: '簡報 4:3',
    ratio: 4 / 3,
    outputWidth: 1600,
    outputHeight: 1200,
    usageHint: '商品建檔・物流驗收存證',
    primaryCard: true,
  },
  {
    id: '1:1',
    label: '方形 1:1',
    shortLabel: '方形 1:1',
    ratio: 1,
    outputWidth: 1440,
    outputHeight: 1440,
    usageHint: '電商商品主圖・方形縮圖',
    primaryCard: true,
  },
  {
    id: '9:16',
    label: '直式 9:16',
    shortLabel: '直式 9:16',
    ratio: 9 / 16,
    outputWidth: 1080,
    outputHeight: 1920,
    usageHint: '短影音見證・LINE 限動',
    primaryCard: false,
  },
];

export function getAspectSpec(id: LightBoxAspectId): AspectPresetSpec {
  return LIGHTBOX_ASPECT_SPECS.find((s) => s.id === id) || LIGHTBOX_ASPECT_SPECS[2];
}

export interface ColorPresetSpec {
  id: LightBoxColorPresetId;
  label: string;
  subtitle: string;
  baseGrading: LightBoxGrading;
  tintRgb?: [number, number, number, number]; // r, g, b, alpha
  grayscale?: boolean;
  sepia?: number;
}

export const LIGHTBOX_COLOR_PRESETS: ColorPresetSpec[] = [
  {
    id: 'standard',
    label: '原生標準',
    subtitle: '忠實還原色彩',
    baseGrading: { exposure: 0, contrast: 4, saturation: 4, temperature: 0, vignette: 0 },
  },
  {
    id: 'warm-film',
    label: '暖調膠片',
    subtitle: '琥珀底片顆粒',
    baseGrading: { exposure: 4, contrast: 10, saturation: 8, temperature: 22, vignette: 24 },
    tintRgb: [229, 169, 59, 0.08],
    sepia: 0.14,
  },
  {
    id: 'airy-jp',
    label: '清透日系',
    subtitle: '高明度低反差',
    baseGrading: { exposure: 14, contrast: -10, saturation: -8, temperature: -10, vignette: 0 },
    tintRgb: [210, 232, 245, 0.07],
  },
  {
    id: 'silver-bw',
    label: '銀鹽黑白',
    subtitle: '暗房高反差單色',
    baseGrading: { exposure: 2, contrast: 24, saturation: -100, temperature: 0, vignette: 28 },
    grayscale: true,
  },
  {
    id: 'cinema-teal',
    label: '電影青橙',
    subtitle: '冷影暖膚電影調',
    baseGrading: { exposure: -2, contrast: 16, saturation: 12, temperature: -14, vignette: 30 },
    tintRgb: [22, 118, 134, 0.1],
  },
  {
    id: 'street-doc',
    label: '紀實街拍',
    subtitle: '硬朗線條紀實感',
    baseGrading: { exposure: -4, contrast: 20, saturation: -16, temperature: 6, vignette: 18 },
  },
];

export const DEFAULT_GRADING: LightBoxGrading = {
  exposure: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  vignette: 0,
};

export function getColorPresetSpec(id: LightBoxColorPresetId): ColorPresetSpec {
  return LIGHTBOX_COLOR_PRESETS.find((p) => p.id === id) || LIGHTBOX_COLOR_PRESETS[0];
}

export interface DevicePreviewSpec {
  id: LightBoxDevicePreview;
  label: string;
  widthPx: number;
  isCompactLayout: boolean;
}

export const LIGHTBOX_DEVICE_SPECS: DevicePreviewSpec[] = [
  { id: 'desktop', label: '桌機版', widthPx: 1440, isCompactLayout: false },
  { id: 'tablet', label: '平板', widthPx: 820, isCompactLayout: true },
  { id: 'laptop', label: '手提版', widthPx: 1160, isCompactLayout: false },
  { id: 'mobile', label: '手機版', widthPx: 412, isCompactLayout: true },
];

export const LIGHTBOX_ERP_SCENARIO_PRESETS: Array<{
  id: LightBoxErpScenario;
  label: string;
  targetTable: 'products' | 'shipments' | 'distributors' | 'events';
  description: string;
  recommendedAspect: LightBoxAspectId;
  secondaryAspect?: LightBoxAspectId;
  autoWatermark: boolean;
  suggestSeniorMode?: boolean;
}> = [
  {
    id: 'product_catalog',
    label: '產銷商品建檔',
    targetTable: 'products',
    description: '套用方形 1:1／簡報 4:3 上傳商品主圖，YouTube 16:9 拍攝產地介紹影片。',
    recommendedAspect: '1:1',
    secondaryAspect: '4:3',
    autoWatermark: false,
  },
  {
    id: 'logistics_proof',
    label: '物流出貨／驗收／退貨存證',
    targetTable: 'shipments',
    description: '自動開啟「照片時間戳記浮水印」，即時綁定訂單編號／物流單號存證。',
    recommendedAspect: '4:3',
    autoWatermark: true,
  },
  {
    id: 'distributor_promo',
    label: '直銷單軌轉雙軌推廣',
    targetTable: 'distributors',
    description: '海報 3:4 或直式 9:16 拍攝見證素材，可結合「樂齡大字」降低高齡夥伴操作門檻。',
    recommendedAspect: '3:4',
    secondaryAspect: '9:16',
    autoWatermark: false,
    suggestSeniorMode: true,
  },
];

// ================= IndexedDB Offline Media Vault =================

const DB_NAME = 'erp_lightbox_studio_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'media_items';

const memoryFallbackStore = new Map<string, LightBoxMediaItem>();

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listLightBoxMedia(): Promise<LightBoxMediaItem[]> {
  const db = await openMediaDb();
  if (!db) {
    return Array.from(memoryFallbackStore.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as LightBoxMediaItem[]) || [];
        rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(rows);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveLightBoxMedia(item: LightBoxMediaItem): Promise<void> {
  memoryFallbackStore.set(item.id, item);
  const db = await openMediaDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function updateLightBoxMedia(
  id: string,
  patch: Partial<Omit<LightBoxMediaItem, 'id' | 'blob'>>
): Promise<LightBoxMediaItem | null> {
  const existingMem = memoryFallbackStore.get(id);
  const db = await openMediaDb();
  if (!db) {
    if (!existingMem) return null;
    const updated = { ...existingMem, ...patch };
    memoryFallbackStore.set(id, updated);
    return updated;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const current = getReq.result as LightBoxMediaItem | undefined;
        if (!current) {
          resolve(null);
          return;
        }
        const updated: LightBoxMediaItem = { ...current, ...patch };
        memoryFallbackStore.set(id, updated);
        store.put(updated);
        tx.oncomplete = () => resolve(updated);
      };
      getReq.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteLightBoxMediaBatch(ids: string[]): Promise<void> {
  for (const id of ids) {
    memoryFallbackStore.delete(id);
  }
  const db = await openMediaDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const id of ids) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearLightBoxMediaVault(): Promise<void> {
  memoryFallbackStore.clear();
  const db = await openMediaDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ================= Formatters & Senior Voice Guidance =================

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMediaTime(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('zh-TW', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return iso;
  }
}

export function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function generateMediaFileName(
  kind: 'photo' | 'video',
  aspectId: LightBoxAspectId,
  ext: string,
  suffix?: string
): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(
    now.getHours()
  )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const ratioSlug = aspectId.replace(':', 'x');
  const prefix = kind === 'photo' ? 'LBX_IMG' : 'LBX_VID';
  const extra = suffix ? `_${suffix}` : '';
  return `${prefix}_${stamp}_${ratioSlug}${extra}.${ext}`;
}

export function speakSeniorGuidance(text: string, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-TW';
    utter.rate = 0.96;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis restrictions
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
