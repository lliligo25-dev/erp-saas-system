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

export type PhotoGridColsMode = 1 | 2;

const COLS_STORAGE_PREFIX = 'ai_erp_photo_grid_cols_v1';
const COLS_CHANGE_EVENT = 'ai-erp-photo-grid-cols-change';

function resolveColsStorageKey(scopeKey?: string): string {
  return scopeKey ? `${COLS_STORAGE_PREFIX}:${scopeKey}` : COLS_STORAGE_PREFIX;
}

function parseColsValue(raw: string | null): PhotoGridColsMode | null {
  if (raw === '1') return 1;
  if (raw === '2') return 2;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed === 1 || parsed === '1') return 1;
    if (parsed === 2 || parsed === '2') return 2;
  } catch {
    // ignore malformed values
  }
  return null;
}

export function hasSavedPhotoGridCols(scopeKey?: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return parseColsValue(window.localStorage.getItem(resolveColsStorageKey(scopeKey))) !== null;
  } catch {
    return false;
  }
}

export function loadPhotoGridCols(
  scopeKey?: string,
  fallback: PhotoGridColsMode = 2
): PhotoGridColsMode {
  if (typeof window === 'undefined') return fallback;
  try {
    const scoped = parseColsValue(window.localStorage.getItem(resolveColsStorageKey(scopeKey)));
    if (scoped !== null) return scoped;
    if (scopeKey) {
      const globalVal = parseColsValue(window.localStorage.getItem(COLS_STORAGE_PREFIX));
      if (globalVal !== null) return globalVal;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function savePhotoGridCols(cols: PhotoGridColsMode, scopeKey?: string): void {
  if (typeof window === 'undefined') return;
  const normalized: PhotoGridColsMode = cols === 1 ? 1 : 2;
  const key = resolveColsStorageKey(scopeKey);
  try {
    window.localStorage.setItem(key, String(normalized));
    window.localStorage.setItem(COLS_STORAGE_PREFIX, String(normalized));
    window.dispatchEvent(
      new CustomEvent<{ cols: PhotoGridColsMode; scopeKey?: string }>(COLS_CHANGE_EVENT, {
        detail: { cols: normalized, scopeKey },
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function subscribePhotoGridCols(
  listener: (cols: PhotoGridColsMode) => void,
  scopeKey?: string
): () => void {
  if (typeof window === 'undefined') return () => {};
  const targetKey = resolveColsStorageKey(scopeKey);
  const onCustom = (ev: Event) => {
    const detail = (ev as CustomEvent<{ cols?: PhotoGridColsMode; scopeKey?: string }>).detail;
    if (!detail || (detail.cols !== 1 && detail.cols !== 2)) return;
    if (!scopeKey || !detail.scopeKey || detail.scopeKey === scopeKey) {
      listener(detail.cols);
    }
  };
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === targetKey || ev.key === COLS_STORAGE_PREFIX) {
      const parsed = parseColsValue(ev.newValue);
      if (parsed !== null) listener(parsed);
    }
  };
  window.addEventListener(COLS_CHANGE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(COLS_CHANGE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

