/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  LightBoxAspectId,
  LightBoxMediaItem,
  listLightBoxMedia,
} from './lightBoxMediaStore';

export interface SystemLightBoxAttachment {
  id: string;
  systemId: string; // e.g. 'breakfast_pos', 'hair_salon_pos', 'workspace:EVENT_M', 'workspace:NAIL_M'
  systemLabel: string; // e.g. '早餐店 POS 主頁', '美髮沙龍 POS 主頁', '活動花絮主頁'
  mediaId: string; // references IndexedDB media_items.id for full-res photo/video playback
  kind: 'photo' | 'video';
  name: string;
  mimeType: string;
  aspectId: LightBoxAspectId;
  aspectLabel: string;
  width: number;
  height: number;
  sizeBytes: number;
  durationSec?: number;
  watermarked: boolean;
  createdAt: string;
  thumbnailDataUrl: string;
  operatorName?: string;
  erpRecordRef?: string;
}

const STORAGE_KEY = 'erp_system_lightbox_media_v1';
const UPDATE_EVENT = 'erp-system-lightbox-media-updated';
const MAX_STORED_ATTACHMENTS = 160;

function readAllAttachments(): SystemLightBoxAttachment[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SystemLightBoxAttachment[]) : [];
  } catch {
    return [];
  }
}

function writeAllAttachments(items: SystemLightBoxAttachment[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_STORED_ATTACHMENTS)));
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  } catch {
    // If localStorage is tight, trim oldest items and retry once
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 40)));
      window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
    } catch {
      // ignore quota failure
    }
  }
}

export function listSystemLightBoxAttachments(systemId?: string): SystemLightBoxAttachment[] {
  const all = readAllAttachments();
  if (!systemId) return all;
  return all.filter((item) => item.systemId === systemId);
}

export function saveSystemLightBoxAttachment(
  systemId: string,
  systemLabel: string,
  mediaItem: LightBoxMediaItem,
  options?: { operatorName?: string; erpRecordRef?: string }
): SystemLightBoxAttachment {
  const entry: SystemLightBoxAttachment = {
    id: `sysatt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    systemId,
    systemLabel,
    mediaId: mediaItem.id,
    kind: mediaItem.kind,
    name: mediaItem.name,
    mimeType: mediaItem.mimeType,
    aspectId: mediaItem.aspectId,
    aspectLabel: mediaItem.aspectLabel,
    width: mediaItem.width,
    height: mediaItem.height,
    sizeBytes: mediaItem.sizeBytes,
    durationSec: mediaItem.durationSec,
    watermarked: mediaItem.watermarked,
    createdAt: mediaItem.createdAt || new Date().toISOString(),
    thumbnailDataUrl: mediaItem.thumbnailDataUrl,
    operatorName: options?.operatorName,
    erpRecordRef: options?.erpRecordRef || mediaItem.erpRecordRef,
  };

  const existing = readAllAttachments().filter(
    (item) => !(item.systemId === systemId && item.mediaId === mediaItem.id)
  );
  writeAllAttachments([entry, ...existing]);
  return entry;
}

export function removeSystemLightBoxAttachment(attachmentId: string): void {
  const next = readAllAttachments().filter((item) => item.id !== attachmentId);
  writeAllAttachments(next);
}

export function subscribeSystemLightBoxAttachments(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = () => listener();
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  window.addEventListener(UPDATE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(UPDATE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Hydrates the original high-res photo or playable video Blob from IndexedDB by mediaId.
 */
export async function loadLightBoxMediaById(mediaId: string): Promise<LightBoxMediaItem | null> {
  const all = await listLightBoxMedia();
  return all.find((item) => item.id === mediaId) || null;
}

/**
 * Converts a LightBox photo Blob into a crisp, Google-Sheets & localStorage safe JPEG Data URL
 * (default <= 42,000 chars) so purchased systems can save it directly into product/service/event records.
 */
export async function compressLightBoxPhotoToDataUrl(
  blob: Blob,
  maxLongEdge = 960,
  maxChars = 42000
): Promise<string> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('無法讀取光匣照片'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxLongEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    let w = Math.max(160, Math.round((img.naturalWidth || 800) * scale));
    let h = Math.max(120, Math.round((img.naturalHeight || 600) * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 不可用');

    let quality = 0.84;
    let result = '';

    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      result = canvas.toDataURL('image/jpeg', quality);
      if (result.length <= maxChars) return result;
      quality = Math.max(0.45, quality - 0.12);
      w = Math.max(240, Math.round(w * 0.84));
      h = Math.max(180, Math.round(h * 0.84));
    }

    return result;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
