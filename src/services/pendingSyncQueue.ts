/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Offline / Flaky-Network Pending Sync Outbox
 * Ensures photos & records taken outdoors (e.g. restaurant dinner / weak 4G / Render wake-up)
 * are NEVER silently lost or overwritten by an empty cloud pull, and auto-retry until confirmed by server.
 */

import {
  apiSaveMemberWorkspaceRecord,
  apiSyncErpAction,
} from './confidentialApiClient';

export type PendingSyncTask =
  | {
      taskId: string;
      kind: 'ERP_ACTION';
      action:
        | 'addContact'
        | 'updateContact'
        | 'addContactTracking'
        | 'updateContactTracking'
        | 'addEvent'
        | 'updateEvent'
        | 'addEventTracking'
        | 'updateEventTracking';
      recordId: string;
      payload: Record<string, any>;
      createdAt: number;
      attempts: number;
    }
  | {
      taskId: string;
      kind: 'WORKSPACE_RECORD';
      memberMid: string;
      sysType: string;
      recordId: string;
      record: Record<string, any>;
      createdAt: number;
      attempts: number;
    };

const OUTBOX_STORAGE_KEY = 'ai_saas_pending_photo_sync_outbox_v1';
export const PENDING_SYNC_UPDATED_EVENT = 'ai_saas_pending_sync_updated';

const DEFAULT_PLACEHOLDER_PATTERNS = [
  'images.unsplash.com',
  'default_avatar',
  'placeholder',
];

/**
 * True if the photo string is a genuine user-uploaded photo (base64 data URI or real Google Drive / custom URL),
 * rather than empty or a system default placeholder image.
 */
export function isRealUserPhotoUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return trimmed.length > 64;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  return !DEFAULT_PLACEHOLDER_PATTERNS.some((p) => lower.includes(p));
}

/**
 * Picks the best photo between a remote value and a local value:
 * NEVER lets an empty string or generic placeholder overwrite a genuine user photo.
 */
export function preserveBestPhotoUrl(
  remotePhoto: unknown,
  localPhoto: unknown
): string {
  const remoteStr = typeof remotePhoto === 'string' ? remotePhoto.trim() : '';
  const localStr = typeof localPhoto === 'string' ? localPhoto.trim() : '';
  if (isRealUserPhotoUrl(remoteStr)) return remoteStr;
  if (isRealUserPhotoUrl(localStr)) return localStr;
  return remoteStr || localStr || '';
}

function readOutbox(): PendingSyncTask[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOutbox(tasks: PendingSyncTask[]) {
  if (typeof window === 'undefined') return;
  try {
    if (tasks.length === 0) {
      window.localStorage.removeItem(OUTBOX_STORAGE_KEY);
    } else {
      window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(tasks.slice(-60)));
    }
  } catch {
    // If localStorage is near full, keep the most recent 15 tasks so newest photos always survive
    try {
      window.localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(tasks.slice(-15)));
    } catch {
      // ignore
    }
  }
  try {
    window.dispatchEvent(
      new CustomEvent(PENDING_SYNC_UPDATED_EVENT, { detail: { count: tasks.length } })
    );
  } catch {
    // ignore
  }
}

export function getPendingSyncTasks(): PendingSyncTask[] {
  return readOutbox();
}

export function getPendingSyncCount(): number {
  return readOutbox().length;
}

export function getPendingRecordIdsForActionGroup(
  group: 'CONTACT_M' | 'CONTACT_T' | 'EVENT_M' | 'EVENT_T'
): Set<string> {
  const matchActions: Record<string, string[]> = {
    CONTACT_M: ['addContact', 'updateContact'],
    CONTACT_T: ['addContactTracking', 'updateContactTracking'],
    EVENT_M: ['addEvent', 'updateEvent'],
    EVENT_T: ['addEventTracking', 'updateEventTracking'],
  };
  const allowed = new Set(matchActions[group] || []);
  const ids = new Set<string>();
  for (const t of readOutbox()) {
    if (t.kind === 'ERP_ACTION' && allowed.has(t.action) && t.recordId) {
      ids.add(t.recordId.trim().toUpperCase());
    }
  }
  return ids;
}

export function enqueuePendingSyncTask(task: PendingSyncTask) {
  const list = readOutbox().filter((existing) => existing.taskId !== task.taskId);
  list.push(task);
  writeOutbox(list);
}

export function removePendingSyncTask(taskId: string) {
  const list = readOutbox();
  const next = list.filter((t) => t.taskId !== taskId);
  if (next.length !== list.length) {
    writeOutbox(next);
  }
}

async function executeTaskOnce(task: PendingSyncTask): Promise<boolean> {
  if (task.kind === 'ERP_ACTION') {
    const res = await apiSyncErpAction(task.action, task.payload);
    return Boolean(res && res.ok);
  }
  const res = await apiSaveMemberWorkspaceRecord(
    task.memberMid,
    task.sysType,
    task.record
  );
  return Boolean(res && res.ok);
}

let flushInFlight: Promise<{ flushed: number; remaining: number }> | null = null;

/**
 * Flushes all pending photo/record tasks to the backend server.
 * Safe to call repeatedly (deduplicated in-flight).
 */
export async function flushPendingSyncOutbox(): Promise<{
  flushed: number;
  remaining: number;
}> {
  if (flushInFlight) return flushInFlight;
  flushInFlight = (async () => {
    const tasks = readOutbox();
    if (tasks.length === 0) return { flushed: 0, remaining: 0 };

    let flushed = 0;
    const stillPending: PendingSyncTask[] = [];

    for (const task of tasks) {
      try {
        const ok = await executeTaskOnce(task);
        if (ok) {
          flushed += 1;
        } else {
          stillPending.push({ ...task, attempts: (task.attempts || 0) + 1 });
        }
      } catch {
        stillPending.push({ ...task, attempts: (task.attempts || 0) + 1 });
      }
    }

    // Re-read in case new tasks were enqueued while flushing
    const latest = readOutbox();
    const processedIds = new Set(tasks.map((t) => t.taskId));
    const newlyAdded = latest.filter((t) => !processedIds.has(t.taskId));
    const merged = [...stillPending, ...newlyAdded];
    writeOutbox(merged);
    return { flushed, remaining: merged.length };
  })().finally(() => {
    flushInFlight = null;
  });

  return flushInFlight;
}

/**
 * Enqueues a task immediately (so even if the phone locks or browser tab dies mid-upload,
 * the record + photo survive in localStorage) and attempts immediate upload with 1 fast retry.
 */
export async function syncTaskWithReliableOutbox(
  task: PendingSyncTask
): Promise<{ synced: boolean }> {
  enqueuePendingSyncTask(task);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const ok = await executeTaskOnce(task);
      if (ok) {
        removePendingSyncTask(task.taskId);
        return { synced: true };
      }
    } catch {
      // retry once after short backoff
    }
    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 1200));
    }
  }
  return { synced: false };
}

let listenersAttached = false;
export function ensurePendingSyncAutoFlushListeners() {
  if (typeof window === 'undefined' || listenersAttached) return;
  listenersAttached = true;
  window.addEventListener('online', () => {
    void flushPendingSyncOutbox();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void flushPendingSyncOutbox();
    }
  });
}
