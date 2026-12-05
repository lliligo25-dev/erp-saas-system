/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const DEFAULT_EVENT_QUICK_TAGS: string[] = [
  '已報到出席',
  '開心聚餐合照',
  '領取活動物資',
  '攜伴好友同樂',
  '平安快樂賦歸',
];

const STORAGE_KEY = 'event_quick_status_tags_v1';
const CHANGE_EVENT = 'event-quick-tags-change';

function sanitizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_EVENT_QUICK_TAGS];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    const label = String(item ?? '').trim();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    cleaned.push(label);
  }
  return cleaned.length > 0 ? cleaned : [...DEFAULT_EVENT_QUICK_TAGS];
}

export function loadEventQuickTags(): string[] {
  if (typeof window === 'undefined') return [...DEFAULT_EVENT_QUICK_TAGS];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT_EVENT_QUICK_TAGS];
    return sanitizeTags(JSON.parse(raw));
  } catch {
    return [...DEFAULT_EVENT_QUICK_TAGS];
  }
}

export function saveEventQuickTags(tags: string[]): string[] {
  const cleaned = sanitizeTags(tags);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
      window.dispatchEvent(new CustomEvent<string[]>(CHANGE_EVENT, { detail: cleaned }));
    } catch {
      // ignore storage errors
    }
  }
  return cleaned;
}

export function subscribeEventQuickTags(listener: (tags: string[]) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<string[]>;
    if (Array.isArray(custom.detail)) {
      listener(sanitizeTags(custom.detail));
    }
  };
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}
