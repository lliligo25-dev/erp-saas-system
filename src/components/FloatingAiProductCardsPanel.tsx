/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpToLine,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  GripVertical,
  History,
  LayoutGrid,
  Move,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  FLOATING_AI_CARDS_UPDATED_EVENT,
  FloatingAiCardLedgerEntry,
  FloatingAiCardStatus,
  FloatingAiProductCardData,
  addDaysToDateInput,
  applyFloatingCardOrder,
  calcRemainingDays,
  formatShortDate,
  loadFloatingCardLedger,
  loadFloatingCardOrder,
  mergeCardsWithPermanentLedger,
  moveFloatingCardById,
  resetFloatingCardOrder,
  saveFloatingCardOrder,
  stepMoveFloatingCard,
  todayDateInput,
  upsertFloatingCardLedgerEntry,
} from '../services/floatingAiCardStore';
import { ORDERABLE_SOFTWARE_CATALOG } from '../services/memberFiveStarConfig';
import { renewMemberModuleNow } from '../services/memberCloudVaultService';
import {
  notifyNodesUpdated,
  syncMemberPurchasedProductsToNodes,
} from '../services/softwareNodeSync';
import { resolveAiModuleCoverImage } from './MemberAiMenuCardGrid';

export interface FloatingAiProductCardsPanelProps {
  cards: FloatingAiProductCardData[];
  memberMid?: string;
  searchTerm: string;
  onClearSearch?: () => void;
  onCardNavigate: (card: FloatingAiProductCardData) => void;
  onOpenFullOrderStore?: () => void;
  onAfterPurchaseOrSync?: () => void;
  onNotify?: (msg: string) => void;
  floatingMenuOpen?: boolean;
  onCloseFloatingMenu?: () => void;
  overlayHostRef?: React.RefObject<HTMLDivElement | null>;
  viewTabs?: Array<{
    id: string;
    label: string;
    active: boolean;
    onSelect: () => void;
  }>;
}

type StatusFilter = 'all' | 'purchased' | 'trial' | 'expired';

interface QuickFormState {
  mode: 'existing' | 'custom';
  selectedCardId: string;
  title: string;
  desc: string;
  status: FloatingAiCardStatus;
  purchasedAt: string;
  expiresAt: string;
  isPermanent: boolean;
  priceLabel: string;
  planNote: string;
  imageKey: string;
  moduleKey?: string;
}

const IMAGE_KEY_OPTIONS = [
  { key: 'ALL', label: '智慧企業總覽' },
  { key: 'BOOKING', label: '個人預約系統' },
  { key: 'TODO', label: '待辦任務管理' },
  { key: 'GROCERY', label: '家庭收支與進銷存' },
  { key: 'BREAKFAST', label: '餐飲 POS 點餐' },
  { key: 'EVENT', label: '活動與節慶圖卡' },
  { key: 'CONTACT', label: '通訊與媒體工具' },
  { key: 'ELDER', label: '長者關懷與直播' },
  { key: 'TCM', label: '專業服務與選服' },
];

export const FloatingAiProductCardsPanel: React.FC<FloatingAiProductCardsPanelProps> = ({
  cards,
  memberMid,
  searchTerm,
  onClearSearch,
  onCardNavigate,
  onOpenFullOrderStore,
  onAfterPurchaseOrSync,
  onNotify,
  floatingMenuOpen = false,
  onCloseFloatingMenu,
  overlayHostRef,
  viewTabs,
}) => {
  const [ledger, setLedger] = useState<Record<string, FloatingAiCardLedgerEntry>>(() =>
    loadFloatingCardLedger(memberMid)
  );
  const [savedOrder, setSavedOrder] = useState<string[]>(() => loadFloatingCardOrder(memberMid));
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [moveMode, setMoveMode] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [quickFormOpen, setQuickFormOpen] = useState(false);
  const [inspectEntry, setInspectEntry] = useState<FloatingAiCardLedgerEntry | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [selectedActionCardId, setSelectedActionCardId] = useState<string>('');
  const [gridLayout, setGridLayout] = useState<'single' | 'multi'>('multi');
  const panelRootRef = useRef<HTMLDivElement | null>(null);

  const [form, setForm] = useState<QuickFormState>(() => ({
    mode: 'existing',
    selectedCardId: cards[0]?.id || '',
    title: cards[0]?.title || '',
    desc: cards[0]?.desc || '',
    status: 'purchased',
    purchasedAt: todayDateInput(),
    expiresAt: addDaysToDateInput(30),
    isPermanent: false,
    priceLabel: '$100/月',
    planNote: '',
    imageKey: 'ALL',
    moduleKey: cards[0]?.moduleKey,
  }));

  // Reload when memberMid changes or when another floating panel updates ledger/order
  useEffect(() => {
    const sync = () => {
      setLedger(loadFloatingCardLedger(memberMid));
      setSavedOrder(loadFloatingCardOrder(memberMid));
    };
    sync();
    window.addEventListener(FLOATING_AI_CARDS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(FLOATING_AI_CARDS_UPDATED_EVENT, sync);
  }, [memberMid]);

  useEffect(() => {
    if (!bannerMsg) return;
    const t = window.setTimeout(() => setBannerMsg(null), 4000);
    return () => window.clearTimeout(t);
  }, [bannerMsg]);

  // Esc closes the transparent floating buttons overlay before closing the parent modal
  useEffect(() => {
    if (!floatingMenuOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        onCloseFloatingMenu?.();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [floatingMenuOpen, onCloseFloatingMenu]);

  const showFeedback = (msg: string) => {
    setBannerMsg(msg);
    onNotify?.(msg);
  };

  // All selectable products for the quick purchase / permanent archive dropdown
  const purchasableOptions = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        title: string;
        desc: string;
        priceLabel: string;
        imageKey: string;
        moduleKey?: string;
      }
    >();

    cards.forEach((c) => {
      map.set(c.id, {
        id: c.id,
        title: c.title,
        desc: c.desc,
        priceLabel: c.priceTag || '$100/月',
        imageKey: c.moduleKey || 'ALL',
        moduleKey: c.moduleKey,
      });
    });

    // Also allow purchasing any catalog module that isn't currently active yet
    ORDERABLE_SOFTWARE_CATALOG.forEach((cat) => {
      const id = `sw-${cat.key}`;
      if (!map.has(id)) {
        map.set(id, {
          id,
          title: cat.title,
          desc: cat.masterDesc,
          priceLabel: `$${cat.monthlyRentNtd}/月`,
          imageKey: cat.key,
          moduleKey: cat.key,
        });
      }
    });

    return Array.from(map.values());
  }, [cards]);

  // Merge base cards + permanent ledger overrides + archived custom cards, then apply saved position order
  const orderedCards = useMemo<FloatingAiProductCardData[]>(() => {
    const merged = mergeCardsWithPermanentLedger(
      cards,
      ledger,
      (imageKey) => resolveAiModuleCoverImage(imageKey || 'ALL'),
      (entry) => {
        setInspectEntry(entry);
      }
    );

    const statusRank = (s: FloatingAiCardStatus) =>
      s === 'purchased' ? 0 : s === 'trial' ? 1 : 2;
    const defaultSorted = [...merged].sort(
      (a, b) => statusRank(a.statusType) - statusRank(b.statusType)
    );

    return applyFloatingCardOrder(defaultSorted, savedOrder);
  }, [cards, ledger, savedOrder]);

  const counts = useMemo(() => {
    let purchased = 0;
    let trial = 0;
    let expired = 0;
    orderedCards.forEach((c) => {
      if (c.statusType === 'purchased') purchased += 1;
      else if (c.statusType === 'trial') trial += 1;
      else expired += 1;
    });
    return {
      all: orderedCards.length,
      purchased,
      trial,
      expired,
    };
  }, [orderedCards]);

  const normalizedQuery = searchTerm.trim().toLowerCase();

  const filteredCards = useMemo(() => {
    return orderedCards.filter((card) => {
      if (statusFilter !== 'all' && card.statusType !== statusFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      const statusKw =
        card.statusType === 'purchased'
          ? '已購買 正式版'
          : card.statusType === 'trial'
            ? '免費體驗 體驗中'
            : '已過期 過期 永存 可查詢';
      return (
        card.title.toLowerCase().includes(normalizedQuery) ||
        card.desc.toLowerCase().includes(normalizedQuery) ||
        card.badgeLabel.toLowerCase().includes(normalizedQuery) ||
        (card.priceTag || '').toLowerCase().includes(normalizedQuery) ||
        (card.purchasedAt || '').toLowerCase().includes(normalizedQuery) ||
        (card.expiresAt || '').toLowerCase().includes(normalizedQuery) ||
        (card.planNote || '').toLowerCase().includes(normalizedQuery) ||
        statusKw.includes(normalizedQuery)
      );
    });
  }, [orderedCards, statusFilter, normalizedQuery]);

  const openQuickPurchaseForCard = (
    card?: FloatingAiProductCardData,
    defaultStatus: FloatingAiCardStatus = 'purchased'
  ) => {
    setInspectEntry(null);
    if (card) {
      const existingLedger = ledger[card.id];
      const nextExpires =
        defaultStatus === 'expired'
          ? formatShortDate(card.expiresAt) || addDaysToDateInput(-1)
          : defaultStatus === 'trial'
            ? addDaysToDateInput(30)
            : addDaysToDateInput(30);
      setForm({
        mode: card.isCustom ? 'custom' : 'existing',
        selectedCardId: card.id,
        title: card.title,
        desc: card.desc,
        status: defaultStatus,
        purchasedAt: formatShortDate(existingLedger?.purchasedAt || card.purchasedAt) || todayDateInput(),
        expiresAt: nextExpires,
        isPermanent: false,
        priceLabel: existingLedger?.priceLabel || card.priceTag || '$100/月',
        planNote: existingLedger?.planNote || card.planNote || '',
        imageKey: existingLedger?.imageKey || card.moduleKey || 'ALL',
        moduleKey: card.moduleKey,
      });
    } else {
      const first = purchasableOptions[0];
      setForm({
        mode: first ? 'existing' : 'custom',
        selectedCardId: first?.id || '',
        title: first?.title || '',
        desc: first?.desc || '',
        status: 'purchased',
        purchasedAt: todayDateInput(),
        expiresAt: addDaysToDateInput(30),
        isPermanent: false,
        priceLabel: first?.priceLabel || '$100/月',
        planNote: '',
        imageKey: first?.imageKey || 'ALL',
        moduleKey: first?.moduleKey,
      });
    }
    setQuickFormOpen(true);
  };

  const handleSelectOptionInForm = (optionId: string) => {
    if (optionId === '__CUSTOM__') {
      setForm((prev) => ({
        ...prev,
        mode: 'custom',
        selectedCardId: '__CUSTOM__',
        title: '',
        desc: '',
        moduleKey: undefined,
      }));
      return;
    }
    const found = purchasableOptions.find((o) => o.id === optionId);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      mode: 'existing',
      selectedCardId: found.id,
      title: found.title,
      desc: found.desc,
      priceLabel: found.priceLabel,
      imageKey: found.imageKey,
      moduleKey: found.moduleKey,
    }));
  };

  const handleSaveQuickPurchase = (ev: React.FormEvent) => {
    ev.preventDefault();
    const cleanTitle = form.title.trim();
    if (!cleanTitle) {
      showFeedback('請輸入 AI 產品名稱');
      return;
    }

    const isCustomNew =
      form.mode === 'custom' &&
      (!form.selectedCardId || form.selectedCardId === '__CUSTOM__');
    const targetCardId = isCustomNew
      ? `custom-ai-${Date.now()}`
      : form.selectedCardId || `custom-ai-${Date.now()}`;

    const finalExpiresAt =
      form.status === 'purchased' && form.isPermanent ? '' : form.expiresAt.trim();

    // Sync real ERP subscription when purchasing/renewing an orderable catalog module
    if (form.status === 'purchased' && form.moduleKey && memberMid) {
      try {
        renewMemberModuleNow(memberMid, form.moduleKey);
        syncMemberPurchasedProductsToNodes(memberMid);
        notifyNodesUpdated(memberMid);
      } catch {
        // Fallback to local ledger persistence even if engine call has no active member
      }
    }

    upsertFloatingCardLedgerEntry(
      {
        cardId: targetCardId,
        title: cleanTitle,
        desc: form.desc.trim() || 'AI 產品永存主導覽浮貼卡片',
        status: form.status,
        purchasedAt: form.purchasedAt || todayDateInput(),
        expiresAt: finalExpiresAt || undefined,
        priceLabel: form.priceLabel.trim() || undefined,
        planNote: form.planNote.trim() || undefined,
        imageKey: form.imageKey || form.moduleKey || 'ALL',
        moduleKey: form.moduleKey,
        isCustom: isCustomNew || form.mode === 'custom',
      },
      memberMid
    );

    // If user has custom card order and this is a brand-new card, place it at position #1 so it's immediately visible
    if (savedOrder.length > 0 && !savedOrder.includes(targetCardId)) {
      const nextOrder = [targetCardId, ...savedOrder];
      setSavedOrder(nextOrder);
      saveFloatingCardOrder(nextOrder, memberMid);
    }

    setLedger(loadFloatingCardLedger(memberMid));
    setQuickFormOpen(false);
    onAfterPurchaseOrSync?.();

    const statusText =
      form.status === 'purchased'
        ? '已購買正式版'
        : form.status === 'trial'
          ? '免費體驗中'
          : '已過期・永存可查詢紀錄';
    showFeedback(`已儲存「${cleanTitle}」（${statusText}），永久保存於主導覽浮貼卡片！`);
  };

  const commitOrderChange = (nextOrder: string[], feedbackText?: string) => {
    setSavedOrder(nextOrder);
    saveFloatingCardOrder(nextOrder, memberMid);
    if (feedbackText) showFeedback(feedbackText);
  };

  const handleDragStart = (ev: React.DragEvent, cardId: string) => {
    setDraggingId(cardId);
    ev.dataTransfer.effectAllowed = 'move';
    try {
      ev.dataTransfer.setData('text/plain', cardId);
    } catch {
      // ignore
    }
  };

  const handleDragOver = (ev: React.DragEvent, cardId: string) => {
    ev.preventDefault();
    ev.dataTransfer.dropEffect = 'move';
    if (dragOverId !== cardId) {
      setDragOverId(cardId);
    }
  };

  const handleDrop = (ev: React.DragEvent, targetId: string) => {
    ev.preventDefault();
    const sourceId = draggingId || ev.dataTransfer.getData('text/plain');
    setDraggingId(null);
    setDragOverId(null);
    if (!sourceId || sourceId === targetId) return;
    const allIds = orderedCards.map((c) => c.id);
    const nextOrder = moveFloatingCardById(allIds, sourceId, targetId);
    commitOrderChange(nextOrder, '已移動並儲存照片卡片位置！');
  };

  const handleStepMove = (cardId: string, action: 'prev' | 'next' | 'top') => {
    const allIds = orderedCards.map((c) => c.id);
    const nextOrder = stepMoveFloatingCard(allIds, cardId, action);
    if (nextOrder === allIds) return;
    const label = action === 'top' ? '已置頂卡片位置' : action === 'prev' ? '已前移卡片位置' : '已後移卡片位置';
    commitOrderChange(nextOrder, label);
  };

  const handleResetOrder = () => {
    resetFloatingCardOrder(memberMid);
    setSavedOrder([]);
    showFeedback('已還原照片卡片預設排序');
  };

  const navigateCardNow = (prod: FloatingAiProductCardData) => {
    if (prod.isCustom) {
      const entry = ledger[prod.id];
      if (entry) {
        setInspectEntry(entry);
        return;
      }
    }
    onCardNavigate(prod);
  };

  // Clicking a product photo card directly enters that system (不是點購買卡片彈出浮貼按鈕)
  const handleCardTap = (ev: React.MouseEvent, prod: FloatingAiProductCardData) => {
    if (moveMode) return;
    ev.stopPropagation();
    setSelectedActionCardId(prod.id);
    navigateCardNow(prod);
  };

  // Keep target card for floating action buttons valid (default: active card or first card)
  const targetActionCard = useMemo(() => {
    if (selectedActionCardId) {
      const found = orderedCards.find((c) => c.id === selectedActionCardId);
      if (found) return found;
    }
    return orderedCards.find((c) => c.isActive) || orderedCards[0] || null;
  }, [selectedActionCardId, orderedCards]);

  const targetActionIndex = targetActionCard
    ? orderedCards.findIndex((c) => c.id === targetActionCard.id)
    : -1;

  const closeFloatingMenu = () => {
    onCloseFloatingMenu?.();
  };

  const hostEl = overlayHostRef?.current || null;
  const fallbackPortalTarget =
    typeof document !== 'undefined'
      ? (panelRootRef.current?.closest('.ais-viewport-frame') as HTMLElement | null) ||
        document.body
      : null;

  const renderFloatingMenuCard = () => (
    <div
      data-no-triple-tap="true"
      onClick={(e) => e.stopPropagation()}
      className="w-full max-w-[400px] max-h-full overflow-y-auto rounded-2xl bg-[#ffffff] border-2 border-[#059669] shadow-2xl text-[#000000] font-sans"
    >
      {/* Backed Card Header Bar */}
      <div className="sticky top-0 z-10 px-3.5 py-2.5 bg-[#ecfdf5] border-b-2 border-[#a7f3d0] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm sm:text-base font-black text-[#000000] truncate">
            AI 產品（已購買與免費體驗）功能選單
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            closeFloatingMenu();
          }}
          aria-label="隱藏浮貼功能卡片"
          className="h-8 px-3 rounded-lg bg-[#e2e8f0] hover:bg-[#cbd5e1] border-2 border-[#334155] text-[#000000] text-xs sm:text-sm font-black inline-flex items-center gap-1 cursor-pointer shrink-0 shadow-xs"
        >
          <X className="w-4 h-4 text-[#000000]" />
          <span>隱藏</span>
        </button>
      </div>

      {/* Backed Card Body */}
      <div className="p-3.5 space-y-3 bg-[#ffffff] text-[#000000]">
        {/* Optional View Tabs (原標題列下方的 已購／免費體驗・核心導覽・主檔・副檔 收納於此背板卡片內) */}
        {viewTabs && viewTabs.length > 0 && (
          <div className="grid grid-cols-2 gap-1.5 pb-2.5 border-b-2 border-[#e2e8f0]">
            {viewTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeFloatingMenu();
                  tab.onSelect();
                }}
                className={`min-h-[40px] px-2.5 rounded-xl border-2 text-xs sm:text-sm font-black tabular-nums truncate cursor-pointer transition-colors ${
                  tab.active
                    ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                    : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Target Product Selector for Enter / Buy / Move Top / Prev / Next */}
        {orderedCards.length > 0 && targetActionCard && (
          <div className="space-y-2">
            <select
              aria-label="選擇要操作的 AI 產品卡片"
              value={targetActionCard.id}
              onChange={(e) => setSelectedActionCardId(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              className="w-full h-11 px-3 rounded-xl bg-[#ffffff] border-2 border-[#64748b] focus:border-[#059669] text-[#000000] text-sm font-black focus:outline-none cursor-pointer"
            >
              {orderedCards.map((c, idx) => (
                <option key={c.id} value={c.id} className="bg-[#ffffff] text-[#000000]">
                  #{idx + 1} {c.title}（
                  {c.statusType === 'purchased'
                    ? '已購買'
                    : c.statusType === 'trial'
                      ? '免費體驗'
                      : '已過期'}
                  ）
                </option>
              ))}
            </select>

            {/* Primary Action Buttons (進入系統 + 購買／續約) */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeFloatingMenu();
                  navigateCardNow(targetActionCard);
                }}
                className="min-h-[44px] px-3 rounded-xl bg-[#86efac] hover:bg-[#4ade80] border-2 border-[#047857] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <ExternalLink className="w-4 h-4 text-[#000000] shrink-0" />
                <span className="truncate">
                  {targetActionCard.statusType === 'expired' ? '查詢歷史資料' : '進入系統'}
                </span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeFloatingMenu();
                  openQuickPurchaseForCard(targetActionCard, 'purchased');
                }}
                className="min-h-[44px] px-3 rounded-xl bg-[#bae6fd] hover:bg-[#7dd3fc] border-2 border-[#0284c7] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-[#000000] shrink-0" />
                <span className="truncate">
                  {targetActionCard.statusType === 'expired'
                    ? '一鍵續購'
                    : targetActionCard.statusType === 'purchased'
                      ? '購買／續約'
                      : '立即購買'}
                </span>
              </button>
            </div>

            {/* Position Move Row (置頂 / 前移 / 後移) */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={targetActionIndex <= 0}
                onClick={(e) => {
                  e.stopPropagation();
                  handleStepMove(targetActionCard.id, 'top');
                }}
                className="min-h-[40px] px-2 rounded-xl bg-[#ffffff] hover:bg-[#f1f5f9] disabled:opacity-40 border-2 border-[#94a3b8] text-[#000000] text-sm font-black flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <ArrowUpToLine className="w-4 h-4 text-[#000000]" />
                <span>置頂</span>
              </button>
              <button
                type="button"
                disabled={targetActionIndex <= 0}
                onClick={(e) => {
                  e.stopPropagation();
                  handleStepMove(targetActionCard.id, 'prev');
                }}
                className="min-h-[40px] px-2 rounded-xl bg-[#ffffff] hover:bg-[#f1f5f9] disabled:opacity-40 border-2 border-[#94a3b8] text-[#000000] text-sm font-black flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-[#000000]" />
                <span>前移</span>
              </button>
              <button
                type="button"
                disabled={targetActionIndex >= orderedCards.length - 1}
                onClick={(e) => {
                  e.stopPropagation();
                  handleStepMove(targetActionCard.id, 'next');
                }}
                className="min-h-[40px] px-2 rounded-xl bg-[#ffffff] hover:bg-[#f1f5f9] disabled:opacity-40 border-2 border-[#94a3b8] text-[#000000] text-sm font-black flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <span>後移</span>
                <ArrowRight className="w-4 h-4 text-[#000000]" />
              </button>
            </div>
          </div>
        )}

        {/* Status Filter Row (狀態篩選：全部 / 已購買 / 免費體驗 / 已過期) */}
        <div className="grid grid-cols-2 gap-1.5 pt-2.5 border-t-2 border-[#e2e8f0]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setStatusFilter('all');
              closeFloatingMenu();
            }}
            className={`min-h-[40px] px-2.5 rounded-xl border-2 text-sm font-black tabular-nums flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              statusFilter === 'all'
                ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
            }`}
          >
            <span>全部 ({counts.all})</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setStatusFilter('purchased');
              closeFloatingMenu();
            }}
            className={`min-h-[40px] px-2.5 rounded-xl border-2 text-sm font-black tabular-nums flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              statusFilter === 'purchased'
                ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                : 'bg-[#ffffff] hover:bg-[#ecfdf5] border-[#94a3b8] text-[#000000]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-[#047857]" />
            <span>已購買 ({counts.purchased})</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setStatusFilter('trial');
              closeFloatingMenu();
            }}
            className={`min-h-[40px] px-2.5 rounded-xl border-2 text-sm font-black tabular-nums flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              statusFilter === 'trial'
                ? 'bg-[#bae6fd] border-[#0284c7] text-[#000000] shadow-xs'
                : 'bg-[#ffffff] hover:bg-[#f0f9ff] border-[#94a3b8] text-[#000000]'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#0369a1]" />
            <span>免費體驗 ({counts.trial})</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setStatusFilter('expired');
              closeFloatingMenu();
            }}
            className={`min-h-[40px] px-2.5 rounded-xl border-2 text-sm font-black tabular-nums flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              statusFilter === 'expired'
                ? 'bg-[#fecdd3] border-[#e11d48] text-[#000000] shadow-xs'
                : 'bg-[#ffffff] hover:bg-[#fff1f2] border-[#94a3b8] text-[#000000]'
            }`}
          >
            <History className="w-4 h-4 text-[#be123c]" />
            <span>已過期 ({counts.expired})</span>
          </button>
        </div>

        {/* Extra Utility Row (新增補登、單欄大卡／標準多欄、拖曳排序、AI 購買選單、還原排序) */}
        <div className="grid grid-cols-2 gap-1.5 pt-2.5 border-t-2 border-[#e2e8f0]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              closeFloatingMenu();
              openQuickPurchaseForCard(undefined, 'purchased');
            }}
            className="min-h-[42px] px-2.5 rounded-xl bg-[#ffffff] hover:bg-[#f1f5f9] border-2 border-[#94a3b8] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4 text-[#000000] shrink-0" />
            <span className="truncate">新增補登</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setGridLayout((prev) => (prev === 'single' ? 'multi' : 'single'));
              closeFloatingMenu();
            }}
            className="min-h-[42px] px-2.5 rounded-xl bg-[#ffffff] hover:bg-[#f1f5f9] border-2 border-[#94a3b8] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            {gridLayout === 'single' ? (
              <>
                <LayoutGrid className="w-4 h-4 text-[#000000] shrink-0" />
                <span className="truncate">標準多欄</span>
              </>
            ) : (
              <>
                <Square className="w-4 h-4 text-[#000000] shrink-0" />
                <span className="truncate">單欄大卡</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              closeFloatingMenu();
              setMoveMode((v) => !v);
            }}
            className={`min-h-[42px] px-2.5 rounded-xl border-2 text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              moveMode
                ? 'bg-[#c7d2fe] hover:bg-[#a5b4fc] border-[#4338ca] text-[#000000]'
                : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
            }`}
          >
            <Move className="w-4 h-4 text-[#000000] shrink-0" />
            <span className="truncate">{moveMode ? '結束排序' : '拖曳排序'}</span>
          </button>

          {onOpenFullOrderStore ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeFloatingMenu();
                onOpenFullOrderStore();
              }}
              className="min-h-[42px] px-2.5 rounded-xl bg-[#ddd6fe] hover:bg-[#c4b5fd] border-2 border-[#6d28d9] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            >
              <ShoppingBag className="w-4 h-4 text-[#000000] shrink-0" />
              <span className="truncate">AI 購買選單</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeFloatingMenu();
              }}
              className="min-h-[42px] px-2.5 rounded-xl bg-[#e2e8f0] hover:bg-[#cbd5e1] border-2 border-[#334155] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4 text-[#000000] shrink-0" />
              <span>隱藏</span>
            </button>
          )}

          {savedOrder.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleResetOrder();
                closeFloatingMenu();
              }}
              className="col-span-2 min-h-[40px] px-2.5 rounded-xl bg-[#f1f5f9] hover:bg-[#e2e8f0] border-2 border-[#94a3b8] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4 text-[#000000] shrink-0" />
              <span>還原卡片預設排序</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div ref={panelRootRef} className="space-y-3">
      {/* Active Move Mode or Non-All Filter Strip (按鈕預設全部隱藏，點上方「AI 產品（已購買與免費體驗）」區塊一下即浮貼透明框細邊功能按鈕) */}
      {(moveMode || statusFilter !== 'all') && (
        <div className="rounded-xl bg-white border-2 border-[#4f46e5] px-3 py-2 shadow-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-black">
            {moveMode && <span>移動位置模式中：拖曳卡片或點下方按鈕調整順序</span>}
            {statusFilter !== 'all' && (
              <span>
                篩選：
                {statusFilter === 'purchased'
                  ? `已購買 (${counts.purchased})`
                  : statusFilter === 'trial'
                    ? `免費體驗中 (${counts.trial})`
                    : `已過期・可查詢 (${counts.expired})`}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="h-8 px-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold cursor-pointer"
              >
                顯示全部 ({counts.all})
              </button>
            )}
            {moveMode && savedOrder.length > 0 && (
              <button
                type="button"
                onClick={handleResetOrder}
                className="h-8 px-2.5 rounded-lg bg-[#334155] hover:bg-[#1e293b] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-white" />
                <span>還原排序</span>
              </button>
            )}
            {moveMode && (
              <button
                type="button"
                onClick={() => setMoveMode(false)}
                className="h-8 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-extrabold cursor-pointer"
              >
                完成移動並隱藏按鈕
              </button>
            )}
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {bannerMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-[#059669] border border-[#047857] text-white text-xs font-extrabold flex items-center justify-between gap-2 shadow-sm">
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="p-0.5 rounded hover:bg-[#047857] text-white cursor-pointer"
            aria-label="關閉提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Inline Quick Purchase / Renew / Expired Archive Form */}
      {quickFormOpen && (
        <form
          onSubmit={handleSaveQuickPurchase}
          className="rounded-xl bg-white border-2 border-[#059669] p-3.5 sm:p-4 shadow-md space-y-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#e2e8f0] pb-2">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-black">
                新增購買 AI 產品／補登過期永存紀錄
              </h3>
              <p className="ais-mobile-hide-desc text-[11px] font-bold text-black mt-0.5">
                完成後立即永久顯示於主導覽浮貼照片卡片；到期後自動轉為「已過期・永存可查詢」，絕不遺失。
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQuickFormOpen(false)}
              className="h-7 px-2.5 rounded-md bg-[#334155] hover:bg-[#1e293b] text-white text-xs font-extrabold cursor-pointer shrink-0"
            >
              關閉
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-black mb-1">
                選擇 AI 產品或自訂新增
              </label>
              <select
                value={form.mode === 'custom' && form.selectedCardId === '__CUSTOM__' ? '__CUSTOM__' : form.selectedCardId}
                onChange={(e) => handleSelectOptionInForm(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-white border-2 border-[#94a3b8] focus:border-[#059669] text-black text-xs font-bold focus:outline-none"
              >
                <option value="__CUSTOM__">＋ 自訂新 AI 產品名稱</option>
                {purchasableOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.title}（{opt.priceLabel}）
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-black mb-1">
                產品顯示名稱
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="例如：AI 智能客服系統"
                required
                className="w-full h-9 px-2.5 rounded-lg bg-white border-2 border-[#94a3b8] focus:border-[#059669] text-black text-xs font-bold focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-black mb-1">
                產品狀態（永存分類）
              </label>
              <select
                value={form.status}
                onChange={(e) => {
                  const nextStatus = e.target.value as FloatingAiCardStatus;
                  setForm((prev) => ({
                    ...prev,
                    status: nextStatus,
                    expiresAt:
                      nextStatus === 'expired'
                        ? prev.expiresAt && prev.expiresAt < todayDateInput()
                          ? prev.expiresAt
                          : addDaysToDateInput(-1)
                        : prev.expiresAt && prev.expiresAt >= todayDateInput()
                          ? prev.expiresAt
                          : addDaysToDateInput(30),
                  }));
                }}
                className="w-full h-9 px-2.5 rounded-lg bg-white border-2 border-[#94a3b8] focus:border-[#059669] text-black text-xs font-bold focus:outline-none"
              >
                <option value="purchased">已購買（正式版）</option>
                <option value="trial">免費體驗中（30天體驗）</option>
                <option value="expired">已過期（永存可查詢紀錄）</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-black mb-1">
                購買／開通日期
              </label>
              <input
                type="date"
                value={form.purchasedAt}
                onChange={(e) => setForm((prev) => ({ ...prev, purchasedAt: e.target.value }))}
                className="w-full h-9 px-2.5 rounded-lg bg-white border-2 border-[#94a3b8] focus:border-[#059669] text-black text-xs font-bold focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-extrabold text-black">到期日期</label>
                {form.status === 'purchased' && (
                  <label className="inline-flex items-center gap-1 text-[11px] font-bold text-black cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isPermanent}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, isPermanent: e.target.checked }))
                      }
                    />
                    <span>永久授權</span>
                  </label>
                )}
              </div>
              <input
                type="date"
                disabled={form.status === 'purchased' && form.isPermanent}
                value={form.isPermanent && form.status === 'purchased' ? '' : form.expiresAt}
                onChange={(e) => setForm((prev) => ({ ...prev, expiresAt: e.target.value }))}
                className="w-full h-9 px-2.5 rounded-lg bg-white border-2 border-[#94a3b8] focus:border-[#059669] text-black text-xs font-bold focus:outline-none disabled:bg-[#f1f5f9]"
              />
              {form.status === 'purchased' && !form.isPermanent && (
                <div className="flex flex-wrap gap-1 mt-1">
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, expiresAt: addDaysToDateInput(30) }))}
                    className="px-2 py-0.5 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-[10px] font-extrabold cursor-pointer"
                  >
                    +30天（月繳）
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, expiresAt: addDaysToDateInput(365) }))}
                    className="px-2 py-0.5 rounded bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[10px] font-extrabold cursor-pointer"
                  >
                    +365天（年繳）
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-extrabold text-black mb-1">
                方案價格標示
              </label>
              <input
                type="text"
                value={form.priceLabel}
                onChange={(e) => setForm((prev) => ({ ...prev, priceLabel: e.target.value }))}
                placeholder="例如：$100/月、$500/月、正式版"
                className="w-full h-9 px-2.5 rounded-lg bg-white border-2 border-[#94a3b8] focus:border-[#059669] text-black text-xs font-bold focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-extrabold text-black mb-1">
                功能說明／永存查詢備註
              </label>
              <input
                type="text"
                value={form.desc}
                onChange={(e) => setForm((prev) => ({ ...prev, desc: e.target.value }))}
                placeholder="輸入功能簡介或訂單備註，方便日後查詢"
                className="w-full h-9 px-2.5 rounded-lg bg-white border-2 border-[#94a3b8] focus:border-[#059669] text-black text-xs font-bold focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-black mb-1">
                卡片封面圖樣
              </label>
              <select
                value={form.imageKey}
                onChange={(e) => setForm((prev) => ({ ...prev, imageKey: e.target.value }))}
                className="w-full h-9 px-2.5 rounded-lg bg-white border-2 border-[#94a3b8] focus:border-[#059669] text-black text-xs font-bold focus:outline-none"
              >
                {IMAGE_KEY_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#e2e8f0]">
            <button
              type="button"
              onClick={() => setQuickFormOpen(false)}
              className="h-9 px-3.5 rounded-lg bg-[#334155] hover:bg-[#1e293b] text-white text-xs font-extrabold cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] border border-[#047857] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4 text-white" />
              <span>確認儲存並永存主導覽浮貼</span>
            </button>
          </div>
        </form>
      )}

      {/* Permanent Record Inspector for Custom Archived / Expired Cards */}
      {inspectEntry && (
        <div className="rounded-xl bg-white border-2 border-[#0284c7] p-3.5 sm:p-4 shadow-md space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm sm:text-base font-extrabold text-black">
                永存紀錄查詢：{inspectEntry.title}
              </div>
              <p className="text-xs font-bold text-black mt-0.5">{inspectEntry.desc}</p>
            </div>
            <button
              type="button"
              onClick={() => setInspectEntry(null)}
              className="h-7 px-2.5 rounded-md bg-[#334155] hover:bg-[#1e293b] text-white text-xs font-extrabold cursor-pointer"
            >
              關閉查詢
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2 rounded-lg bg-[#f8fafc] border border-[#cbd5e1]">
              <div className="text-[11px] font-bold text-black">狀態</div>
              <div className="font-extrabold text-black mt-0.5">
                {inspectEntry.status === 'purchased'
                  ? '已購買正式版'
                  : inspectEntry.status === 'trial'
                    ? '免費體驗中'
                    : '已過期・永存可查詢'}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-[#f8fafc] border border-[#cbd5e1]">
              <div className="text-[11px] font-bold text-black">購買／開通日</div>
              <div className="font-extrabold text-black mt-0.5">
                {formatShortDate(inspectEntry.purchasedAt) || '未填寫'}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-[#f8fafc] border border-[#cbd5e1]">
              <div className="text-[11px] font-bold text-black">到期日</div>
              <div className="font-extrabold text-black mt-0.5">
                {formatShortDate(inspectEntry.expiresAt) || '永久有效'}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-[#f8fafc] border border-[#cbd5e1]">
              <div className="text-[11px] font-bold text-black">方案價格</div>
              <div className="font-extrabold text-black mt-0.5">
                {inspectEntry.priceLabel || '正式版'}
              </div>
            </div>
          </div>
          {inspectEntry.planNote && (
            <div className="p-2 rounded-lg bg-[#f8fafc] border border-[#cbd5e1] text-xs font-bold text-black">
              備註：{inspectEntry.planNote}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                const match = orderedCards.find((c) => c.id === inspectEntry.cardId);
                openQuickPurchaseForCard(match, 'purchased');
              }}
              className="h-8 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold cursor-pointer"
            >
              立即續購／更新紀錄
            </button>
          </div>
        </div>
      )}

      {/* Photo Cards Grid */}
      {filteredCards.length === 0 ? (
        <div className="py-12 text-center bg-white rounded-xl border border-[#cbd5e1]">
          <div className="text-sm font-extrabold text-black">
            {searchTerm
              ? `找不到符合「${searchTerm}」的 AI 產品卡片`
              : statusFilter === 'expired'
                ? '目前尚無已過期的 AI 產品紀錄（可點上方「新增購買／補登永存」記錄歷史過期專案）'
                : '此分類目前沒有 AI 產品卡片'}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="h-8 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold cursor-pointer"
              >
                顯示全部永存卡片
              </button>
            )}
            {searchTerm && onClearSearch && (
              <button
                type="button"
                onClick={onClearSearch}
                className="h-8 px-3 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-extrabold cursor-pointer"
              >
                清除搜尋關鍵字
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                openQuickPurchaseForCard(
                  undefined,
                  statusFilter === 'expired' ? 'expired' : 'purchased'
                )
              }
              className="h-8 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-extrabold cursor-pointer"
            >
              ＋ 新增購買／補登永存
            </button>
          </div>
        </div>
      ) : (
        <div
          className={
            gridLayout === 'single'
              ? 'grid grid-cols-1 gap-4 max-w-[460px] mx-auto pb-2'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-2'
          }
        >
          {filteredCards.map((prod) => {
            const isPurchased = prod.statusType === 'purchased';
            const isExpired = prod.statusType === 'expired';
            const isDragging = draggingId === prod.id;
            const isDragOver = dragOverId === prod.id && draggingId !== prod.id;
            const globalIndex = orderedCards.findIndex((c) => c.id === prod.id);
            const remainDays = calcRemainingDays(prod.expiresAt);
            const shortExp = formatShortDate(prod.expiresAt);
            const shortPurchased = formatShortDate(prod.purchasedAt);

            return (
              <div
                key={prod.id}
                role="button"
                tabIndex={0}
                draggable={moveMode}
                onDragStart={(e) => {
                  if (!moveMode) return;
                  handleDragStart(e, prod.id);
                }}
                onDragOver={(e) => {
                  if (!moveMode) return;
                  handleDragOver(e, prod.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === prod.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  if (!moveMode) return;
                  handleDrop(e, prod.id);
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDragOverId(null);
                }}
                onClick={(e) => handleCardTap(e, prod)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!moveMode) {
                      navigateCardNow(prod);
                    }
                  }
                }}
                className={`group relative rounded-2xl overflow-hidden border text-left transition-all duration-200 flex flex-col bg-white shadow-sm hover:shadow-xl hover:-translate-y-0.5 select-none touch-manipulation ${
                  isDragging
                    ? 'opacity-60 scale-[0.98] border-[#4f46e5] ring-2 ring-[#4f46e5] cursor-grabbing'
                    : isDragOver
                      ? 'border-[#059669] ring-4 ring-[#10b981]/60 -translate-y-1 shadow-lg cursor-copy'
                      : prod.isActive
                        ? 'border-emerald-500 ring-2 ring-emerald-400/40 shadow-md cursor-pointer'
                        : isExpired
                          ? 'border-rose-300 hover:border-rose-500 cursor-pointer'
                          : isPurchased
                            ? 'border-emerald-300 hover:border-emerald-500 cursor-pointer'
                            : 'border-slate-200/90 hover:border-emerald-500 cursor-pointer'
                }`}
              >
                {/* Standard Premium Cover Photo (16:10 正常優質卡片比例，點一下卡片直達該系統首頁) */}
                <div className="relative w-full aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={prod.imageUrl}
                    alt={prod.title}
                    draggable={false}
                    className={`w-full h-full object-cover object-center transition-transform duration-300 pointer-events-none group-hover:scale-105 ${
                      isExpired ? 'grayscale-[35%] group-hover:grayscale-0' : ''
                    }`}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/45 via-slate-950/5 to-transparent" />

                  {/* Price / Expiry Tag (Top Left) */}
                  {prod.priceTag && (
                    <span
                      className={`pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold shadow-sm backdrop-blur-xs tabular-nums ${
                        isExpired
                          ? 'bg-rose-900/90 border-rose-700/80 text-white'
                          : 'bg-amber-600/95 border-amber-500/80 text-white'
                      }`}
                    >
                      {prod.priceTag}
                    </span>
                  )}

                  {/* Status Badge (Top Right) */}
                  <span
                    className={`pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold shadow-sm backdrop-blur-xs ${
                      isExpired
                        ? 'bg-rose-600/95 border-rose-500/80 text-white'
                        : isPurchased
                          ? 'bg-emerald-600/95 border-emerald-500/80 text-white'
                          : 'bg-sky-600/95 border-sky-500/80 text-white'
                    }`}
                  >
                    {prod.badgeLabel}
                  </span>

                  {/* Drag Hint Badge (Only visible in Move Mode) */}
                  {moveMode && (
                    <span
                      title="按住拖曳可移動此照片卡片位置"
                      className="pointer-events-none absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-slate-950/85 text-white text-[11px] font-extrabold inline-flex items-center gap-0.5"
                    >
                      <GripVertical className="w-3.5 h-3.5 text-white" />
                      <span>#{globalIndex + 1} 拖曳移動</span>
                    </span>
                  )}
                </div>

                {/* Premium White Card Body */}
                <div className="p-3.5 sm:p-4 bg-white border-t border-slate-100 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="text-[15px] sm:text-base font-extrabold text-slate-900 leading-snug line-clamp-1 group-hover:text-emerald-700 transition-colors">
                      {prod.title}
                    </div>
                    <div className="ais-mobile-hide-desc text-xs font-medium text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                      {prod.desc}
                    </div>
                  </div>

                  {/* Clean Metadata & Direct Enter Footer */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-bold text-slate-600 min-w-0">
                      {shortPurchased && (
                        <span className="inline-flex items-center gap-0.5 truncate">
                          <CalendarClock className="w-3 h-3 text-emerald-600 shrink-0" />
                          購於 {shortPurchased}
                        </span>
                      )}
                      {shortExp && (
                        <span className="inline-flex items-center gap-0.5 truncate">
                          <Clock
                            className={`w-3 h-3 shrink-0 ${isExpired ? 'text-rose-600' : 'text-sky-600'}`}
                          />
                          {isExpired
                            ? `已於 ${shortExp} 到期`
                            : remainDays !== null && remainDays <= 7
                              ? `剩 ${Math.max(0, remainDays)} 天`
                              : `到期 ${shortExp}`}
                        </span>
                      )}
                      {!shortPurchased && !shortExp && (
                        <span className="text-slate-500 font-bold">
                          {isPurchased ? '正式版授權' : isExpired ? '永存歷史紀錄' : '點一下即刻進入'}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-0.5 font-extrabold text-emerald-700 group-hover:translate-x-0.5 transition-transform shrink-0">
                      <span>{isExpired ? '查詢' : '進入'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  {/* Move Position Controls Bar (Only rendered when moveMode is ON) */}
                  {moveMode && (
                    <div
                      className="pt-2 border-t border-slate-200 flex items-center justify-between gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={globalIndex <= 0}
                        onClick={() => handleStepMove(prod.id, 'top')}
                        title="移到第一個位置"
                        className="h-7 px-2 rounded-md bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-35 text-white text-[11px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <ArrowUpToLine className="w-3 h-3 text-white" />
                        <span>置頂</span>
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={globalIndex <= 0}
                          onClick={() => handleStepMove(prod.id, 'prev')}
                          title="往前移動一格"
                          className="h-7 px-2 rounded-md bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-35 text-white text-[11px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <ArrowLeft className="w-3 h-3 text-white" />
                          <span>前移</span>
                        </button>
                        <button
                          type="button"
                          disabled={globalIndex >= orderedCards.length - 1}
                          onClick={() => handleStepMove(prod.id, 'next')}
                          title="往後移動一格"
                          className="h-7 px-2 rounded-md bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-35 text-white text-[11px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <span>後移</span>
                          <ArrowRight className="w-3 h-3 text-white" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Backed Card Floating Option Menu Overlay (點上方「AI 產品（已購買與免費體驗）」區塊一下即浮貼背板功能卡片，再按一下隱藏) */}
      {floatingMenuOpen &&
        (hostEl
          ? createPortal(
              <div
                data-no-triple-tap="true"
                className="absolute inset-0 z-30 flex items-start sm:items-center justify-center p-3 sm:p-5 bg-slate-950/45 backdrop-blur-[2px]"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    e.stopPropagation();
                    closeFloatingMenu();
                  }
                }}
              >
                {renderFloatingMenuCard()}
              </div>,
              hostEl
            )
          : fallbackPortalTarget &&
            createPortal(
              <div
                data-no-triple-tap="true"
                className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    e.stopPropagation();
                    closeFloatingMenu();
                  }
                }}
              >
                {renderFloatingMenuCard()}
              </div>,
              fallbackPortalTarget
            ))}
    </div>
  );
};
