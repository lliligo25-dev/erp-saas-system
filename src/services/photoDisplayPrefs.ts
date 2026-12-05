/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type PhotoAspectMode = '16/9' | '3/4' | '4/3' | '1/1' | 'detail';

export interface PhotoAspectOption {
  id: PhotoAspectMode;
  label: string;
  shortLabel: string;
}

export const PHOTO_ASPECT_OPTIONS: PhotoAspectOption[] = [
  { id: '16/9', label: 'YouTube 16:9', shortLabel: 'YouTube 16:9' },
  { id: '3/4', label: '海報 3:4', shortLabel: '海報 3:4' },
  { id: '4/3', label: '簡報 4:3', shortLabel: '簡報 4:3' },
  { id: '1/1', label: '方形 1:1', shortLabel: '方形 1:1' },
  { id: 'detail', label: '照片明細 (可滾動)', shortLabel: '照片明細 (可滾動)' },
];

const STORAGE_KEY = 'ai_erp_photo_aspect_mode_v1';
const CHANGE_EVENT = 'ai-erp-photo-aspect-change';

const VALID_MODES: ReadonlySet<string> = new Set(['16/9', '3/4', '4/3', '1/1', 'detail']);

export function loadPhotoAspectMode(fallback: PhotoAspectMode = '4/3'): PhotoAspectMode {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw && VALID_MODES.has(raw)) {
      return raw as PhotoAspectMode;
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
  return fallback;
}

export function savePhotoAspectMode(mode: PhotoAspectMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
    window.dispatchEvent(new CustomEvent<PhotoAspectMode>(CHANGE_EVENT, { detail: mode }));
  } catch {
    // ignore storage errors
  }
}

export function subscribePhotoAspectMode(listener: (mode: PhotoAspectMode) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<PhotoAspectMode>;
    if (custom.detail && VALID_MODES.has(custom.detail)) {
      listener(custom.detail);
    }
  };
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

export function getPhotoAspectLabel(mode: PhotoAspectMode): string {
  const found = PHOTO_ASPECT_OPTIONS.find((o) => o.id === mode);
  return found ? found.label : mode;
}

export function getPhotoAspectCssRatio(mode: PhotoAspectMode): string {
  if (mode === '16/9') return '16 / 9';
  if (mode === '3/4') return '3 / 4';
  if (mode === '1/1') return '1 / 1';
  return '4 / 3';
}
