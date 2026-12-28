/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * 主導覽浮貼 AI 產品照片卡片：
 * 1. 永存紀錄帳本（已購買 / 免費體驗中 / 已過期・可查詢永存），過期絕不自動刪除
 * 2. 卡片自訂位置排序（支援拖曳與一鍵前移/後移/置頂，永久儲存於 localStorage）
 * 3. 跨元件即時同步事件（工作區主導覽與全站空白處連點 3 下浮貼共用同一份排序與帳本）
 */

export type FloatingAiCardStatus = 'purchased' | 'trial' | 'expired';

export interface FloatingAiCardLedgerEntry {
  cardId: string;
  title: string;
  desc: string;
  status: FloatingAiCardStatus;
  purchasedAt?: string; // ISO date string or YYYY-MM-DD
  expiresAt?: string; // ISO date string or YYYY-MM-DD
  priceLabel?: string;
  planNote?: string;
  imageKey?: string;
  moduleKey?: string; // e.g., 'BOOKING', 'TODO', 'ATOMY', etc.
  isCustom?: boolean;
  updatedAt: string;
}

export interface FloatingAiProductCardData {
  id: string;
  title: string;
  desc: string;
  badgeLabel: string;
  priceTag?: string;
  statusType: FloatingAiCardStatus;
  imageUrl: string;
  isActive?: boolean;
  purchasedAt?: string;
  expiresAt?: string;
  planNote?: string;
  moduleKey?: string;
  isCustom?: boolean;
  recordCount?: number;
  onClick: () => void;
}

const LEDGER_STORAGE_KEY_PREFIX = 'ais_floating_ai_cards_ledger_v1_';
const ORDER_STORAGE_KEY_PREFIX = 'ais_floating_ai_cards_order_v1_';
export const FLOATING_AI_CARDS_UPDATED_EVENT = 'ais-floating-ai-cards-updated';

function getScopeKey(memberMid?: string): string {
  const cleaned = (memberMid || '').trim().toUpperCase();
  return cleaned || 'GLOBAL';
}

export function formatShortDate(isoOrDate?: string): string {
  if (!isoOrDate) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isIsoDateExpired(isoOrDate?: string): boolean {
  if (!isoOrDate) return false;
  // Treat YYYY-MM-DD as end of that local day
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)
    ? new Date(`${isoOrDate}T23:59:59`).getTime()
    : new Date(isoOrDate).getTime();
  if (Number.isNaN(parsed)) return false;
  return parsed < Date.now();
}

export function calcRemainingDays(isoOrDate?: string): number | null {
  if (!isoOrDate) return null;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)
    ? new Date(`${isoOrDate}T23:59:59`).getTime()
    : new Date(isoOrDate).getTime();
  if (Number.isNaN(parsed)) return null;
  const diff = parsed - Date.now();
  return Math.ceil(diff / (24 * 3600 * 1000));
}

export function resolveEffectiveLedgerStatus(
  entry: FloatingAiCardLedgerEntry
): FloatingAiCardStatus {
  if (entry.status === 'expired') return 'expired';
  if (entry.expiresAt && isIsoDateExpired(entry.expiresAt)) {
    return 'expired';
  }
  return entry.status;
}

export function notifyFloatingAiCardsUpdated(memberMid?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(FLOATING_AI_CARDS_UPDATED_EVENT, {
      detail: { scope: getScopeKey(memberMid) },
    })
  );
}

export function loadFloatingCardLedger(
  memberMid?: string
): Record<string, FloatingAiCardLedgerEntry> {
  if (typeof window === 'undefined') return {};
  const scope = getScopeKey(memberMid);
  try {
    const raw = window.localStorage.getItem(`${LEDGER_STORAGE_KEY_PREFIX}${scope}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, FloatingAiCardLedgerEntry>;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export function saveFloatingCardLedger(
  ledger: Record<string, FloatingAiCardLedgerEntry>,
  memberMid?: string
): void {
  if (typeof window === 'undefined') return;
  const scope = getScopeKey(memberMid);
  try {
    window.localStorage.setItem(`${LEDGER_STORAGE_KEY_PREFIX}${scope}`, JSON.stringify(ledger));
  } catch {
    // ignore storage errors
  }
  notifyFloatingAiCardsUpdated(memberMid);
}

export function upsertFloatingCardLedgerEntry(
  entry: Omit<FloatingAiCardLedgerEntry, 'updatedAt'>,
  memberMid?: string
): FloatingAiCardLedgerEntry {
  const ledger = loadFloatingCardLedger(memberMid);
  const fullEntry: FloatingAiCardLedgerEntry = {
    ...entry,
    updatedAt: new Date().toISOString(),
  };
  ledger[entry.cardId] = fullEntry;
  saveFloatingCardLedger(ledger, memberMid);
  return fullEntry;
}

export function loadFloatingCardOrder(memberMid?: string): string[] {
  if (typeof window === 'undefined') return [];
  const scope = getScopeKey(memberMid);
  try {
    const raw = window.localStorage.getItem(`${ORDER_STORAGE_KEY_PREFIX}${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is string => typeof id === 'string');
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveFloatingCardOrder(order: string[], memberMid?: string): void {
  if (typeof window === 'undefined') return;
  const scope = getScopeKey(memberMid);
  const deduped = Array.from(new Set(order));
  try {
    window.localStorage.setItem(`${ORDER_STORAGE_KEY_PREFIX}${scope}`, JSON.stringify(deduped));
  } catch {
    // ignore storage errors
  }
  notifyFloatingAiCardsUpdated(memberMid);
}

export function resetFloatingCardOrder(memberMid?: string): void {
  if (typeof window === 'undefined') return;
  const scope = getScopeKey(memberMid);
  try {
    window.localStorage.removeItem(`${ORDER_STORAGE_KEY_PREFIX}${scope}`);
  } catch {
    // ignore storage errors
  }
  notifyFloatingAiCardsUpdated(memberMid);
}

export function applyFloatingCardOrder<T extends { id: string }>(
  cards: T[],
  savedOrder: string[]
): T[] {
  if (!savedOrder || savedOrder.length === 0) return cards;
  const rank = new Map<string, number>();
  savedOrder.forEach((id, idx) => rank.set(id, idx));
  return [...cards].sort((a, b) => {
    const ra = rank.has(a.id) ? (rank.get(a.id) as number) : Number.MAX_SAFE_INTEGER;
    const rb = rank.has(b.id) ? (rank.get(b.id) as number) : Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    return 0;
  });
}

export function moveFloatingCardById(
  currentIds: string[],
  sourceId: string,
  targetId: string
): string[] {
  if (sourceId === targetId) return currentIds;
  const next = [...currentIds];
  const fromIdx = next.indexOf(sourceId);
  const toIdx = next.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1) return currentIds;
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function stepMoveFloatingCard(
  currentIds: string[],
  cardId: string,
  action: 'prev' | 'next' | 'top'
): string[] {
  const next = [...currentIds];
  const idx = next.indexOf(cardId);
  if (idx === -1) return currentIds;
  if (action === 'top') {
    if (idx === 0) return currentIds;
    const [moved] = next.splice(idx, 1);
    next.unshift(moved);
    return next;
  }
  if (action === 'prev') {
    if (idx === 0) return currentIds;
    const tmp = next[idx - 1];
    next[idx - 1] = next[idx];
    next[idx] = tmp;
    return next;
  }
  if (idx >= next.length - 1) return currentIds;
  const tmp = next[idx + 1];
  next[idx + 1] = next[idx];
  next[idx] = tmp;
  return next;
}

/**
 * Merge persisted ledger overrides & custom permanent purchases into base cards.
 * - Any card recorded in ledger gets its latest purchased/trial/expired status, dates, price, and memo.
 * - Any custom added product (or archived expired product not present in baseCards) is appended permanently so it can ALWAYS be queried in the main floating nav.
 */
export function mergeCardsWithPermanentLedger(
  baseCards: FloatingAiProductCardData[],
  ledger: Record<string, FloatingAiCardLedgerEntry>,
  resolveImage: (imageKey?: string) => string,
  onOpenCustomCard: (entry: FloatingAiCardLedgerEntry) => void
): FloatingAiProductCardData[] {
  const seenIds = new Set<string>();

  const mergedBase = baseCards.map((card) => {
    seenIds.add(card.id);
    const entry = ledger[card.id];
    if (!entry) return card;

    const effectiveStatus = resolveEffectiveLedgerStatus(entry);
    const remain = calcRemainingDays(entry.expiresAt);
    const shortExp = formatShortDate(entry.expiresAt);

    let badgeLabel = card.badgeLabel;
    let priceTag = entry.priceLabel || card.priceTag;

    if (effectiveStatus === 'purchased') {
      badgeLabel = '已購買・直達首頁';
      if (shortExp) {
        priceTag = entry.priceLabel
          ? `${entry.priceLabel}・至 ${shortExp}`
          : `正式版・至 ${shortExp}`;
      } else if (entry.priceLabel) {
        priceTag = `正式版・${entry.priceLabel}`;
      } else {
        priceTag = '正式版・永久有效';
      }
    } else if (effectiveStatus === 'trial') {
      badgeLabel = '免費體驗中・直達首頁';
      if (remain !== null) {
        priceTag = entry.priceLabel
          ? `剩 ${Math.max(0, remain)} 天・${entry.priceLabel}`
          : `免費體驗・剩 ${Math.max(0, remain)} 天`;
      }
    } else {
      badgeLabel = '已過期・永存可查詢';
      priceTag = shortExp ? `已於 ${shortExp} 到期` : '已過期・可查詢';
    }

    return {
      ...card,
      title: entry.title || card.title,
      desc: entry.desc || card.desc,
      statusType: effectiveStatus,
      badgeLabel,
      priceTag,
      purchasedAt: entry.purchasedAt || card.purchasedAt,
      expiresAt: entry.expiresAt || card.expiresAt,
      planNote: entry.planNote ?? card.planNote,
    };
  });

  const extraPermanentCards: FloatingAiProductCardData[] = Object.values(ledger)
    .filter((entry) => !seenIds.has(entry.cardId))
    .map((entry) => {
      const effectiveStatus = resolveEffectiveLedgerStatus(entry);
      const remain = calcRemainingDays(entry.expiresAt);
      const shortExp = formatShortDate(entry.expiresAt);
      const badgeLabel =
        effectiveStatus === 'purchased'
          ? '已購買・永存直達'
          : effectiveStatus === 'trial'
            ? '免費體驗中・永存'
            : '已過期・永存可查詢';
      const priceTag =
        effectiveStatus === 'expired'
          ? shortExp
            ? `已於 ${shortExp} 到期`
            : '已過期・可查詢'
          : effectiveStatus === 'purchased'
            ? entry.priceLabel
              ? `${entry.priceLabel}${shortExp ? `・至 ${shortExp}` : ''}`
              : shortExp
                ? `正式版・至 ${shortExp}`
                : '正式版・永存'
            : remain !== null
              ? `剩 ${Math.max(0, remain)} 天`
              : entry.priceLabel || '免費體驗中';

      return {
        id: entry.cardId,
        title: entry.title,
        desc: entry.desc || '永存主導覽浮貼 AI 產品紀錄',
        badgeLabel,
        priceTag,
        statusType: effectiveStatus,
        imageUrl: resolveImage(entry.imageKey || entry.moduleKey || 'ALL'),
        purchasedAt: entry.purchasedAt,
        expiresAt: entry.expiresAt,
        planNote: entry.planNote,
        moduleKey: entry.moduleKey,
        isCustom: true,
        onClick: () => onOpenCustomCard(entry),
      };
    });

  return [...mergedBase, ...extraPermanentCards];
}

export function addDaysToDateInput(days: number): string {
  const d = new Date(Date.now() + days * 24 * 3600 * 1000);
  return formatShortDate(d.toISOString());
}

export function todayDateInput(): string {
  return formatShortDate(new Date().toISOString());
}
