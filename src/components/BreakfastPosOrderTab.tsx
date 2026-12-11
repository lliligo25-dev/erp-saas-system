/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  FileText,
  GripVertical,
  LayoutGrid,
  Maximize2,
  Minus,
  PauseCircle,
  Pencil,
  Phone,
  Play,
  Plus,
  Radio,
  Receipt,
  Save,
  Search,
  ShoppingBag,
  Square,
  Trash2,
  User,
  UtensilsCrossed,
  Video,
  X,
} from 'lucide-react';
import {
  BreakfastIngredient,
  BreakfastMenuCategory,
  BreakfastPosMenuItem,
  KitchenStation,
  POS_PAYMENT_METHODS,
  POS_STORAGE_KEYS,
  PosHeldOrder,
  PosOrderLine,
  PosOrderTicket,
  PosOrderType,
  PosPaymentMethod,
  calculateDishFoodCost,
  getDishStockWarning,
  getInitialMobilePhotoCols,
  getInitialPosMenuCategories,
  getInitialPosModifiers,
  getInitialPosTables,
  loadEditableStringList,
  readPosStorage,
  writePosStorage,
} from '../services/breakfastPosEngine';
import {
  getDefaultBreakfastDishImage,
  resolveBreakfastDishImage,
} from '../services/breakfastPosPhotos';
import { EditableSelect } from './EditableSelect';
import { FreeImageSearchPicker } from './FreeImageSearchPicker';
import { InlineLightBoxVideoModal } from './lightbox/InlineLightBoxVideoModal';
import {
  LiveProductTheaterModal,
  LiveStreamVideoBox,
  PosLiveBroadcastBar,
  useMeetZoomCapture,
  type PosLiveCardMode,
} from './video/MeetZoomLiveBridge';

interface BreakfastPosOrderTabProps {
  shopName: string;
  orderBannerTitle?: string;
  orderBannerHint?: string;
  initialTableLabel?: string;
  crudMode?: boolean;
  hideTopCards?: boolean;
  onToggleTopCards?: () => void;
  mobileView?: 'dining' | 'menu' | 'cart' | 'settled' | 'held';
  onChangeMobileView?: (view: 'dining' | 'menu' | 'cart' | 'settled' | 'held') => void;
  onCartCountChange?: (count: number) => void;
  menuItems: BreakfastPosMenuItem[];
  ingredients: BreakfastIngredient[];
  tickets: PosOrderTicket[];
  heldOrders: PosHeldOrder[];
  onAddMenuItem: (item: Omit<BreakfastPosMenuItem, 'id' | 'available'>) => void;
  onUpdateMenuItem?: (id: string, patch: Partial<Omit<BreakfastPosMenuItem, 'id'>>) => void;
  onDuplicateMenuItem?: (id: string) => void;
  onReorderMenuItems?: (sourceId: string, targetId: string) => void;
  onToggleMenuItem: (id: string) => void;
  onDeleteMenuItem: (id: string) => void;
  onAddIngredient?: (
    ing: Omit<BreakfastIngredient, 'id' | 'updatedAt'>
  ) => BreakfastIngredient | void;
  onRenameMenuCategory?: (oldCat: string, newCat: string) => void;
  onRenameIngredient?: (ingredientId: string, newName: string) => void;
  onSubmitOrder: (payload: {
    orderType: PosOrderType;
    tableLabel: string;
    customerName?: string;
    customerPhone?: string;
    lines: PosOrderLine[];
    discountAmount: number;
    discountLabel: string;
    note: string;
    payNow: boolean;
    paymentMethod?: PosPaymentMethod;
    cashReceived?: number;
    taxId?: string;
  }) => PosOrderTicket | null;
  onSaveHeldOrder: (order: Omit<PosHeldOrder, 'id' | 'savedAt'>) => void;
  onRecallHeldOrder: (heldId: string) => PosHeldOrder | undefined;
  onDeleteHeldOrder: (heldId: string) => void;
  onOpenLightBoxForDishPhoto?: (onCaptured: (dataUrl: string) => void) => void;
}

const DISCOUNT_PRESETS = [
  { label: '原價', type: 'none' as const, value: 0 },
  { label: '折 $10', type: 'fixed' as const, value: 10 },
  { label: '折 $20', type: 'fixed' as const, value: 20 },
  { label: '95 折', type: 'percent' as const, value: 0.95 },
  { label: '9 折', type: 'percent' as const, value: 0.9 },
];

function formatTaiwanPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 10);
  if (!digits) return '';
  if (digits.startsWith('09')) {
    if (digits.length <= 4) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
    return `${digits.slice(0, 4)}-${digits.slice(4, 7)}-${digits.slice(7, 10)}`;
  }
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
}

function isValidTaiwanMobile(formatted: string): boolean {
  const digits = formatted.replace(/\D/g, '');
  return /^09\d{8}$/.test(digits);
}

function getEffectiveDishSubProducts(
  dish: Pick<BreakfastPosMenuItem, 'allowedModifiers'>
): string[] {
  return dish.allowedModifiers ?? [];
}

export const BreakfastPosOrderTab: React.FC<BreakfastPosOrderTabProps> = ({
  shopName,
  orderBannerTitle = '櫃檯點餐與桌況總覽',
  orderBannerHint = '點選桌號立即開單或加點',
  initialTableLabel,
  crudMode = false,
  hideTopCards,
  onToggleTopCards,
  mobileView,
  onChangeMobileView,
  onCartCountChange,
  menuItems,
  ingredients,
  tickets,
  heldOrders,
  onAddMenuItem,
  onUpdateMenuItem,
  onDuplicateMenuItem,
  onReorderMenuItems,
  onToggleMenuItem,
  onDeleteMenuItem,
  onAddIngredient,
  onRenameMenuCategory,
  onRenameIngredient,
  onSubmitOrder,
  onSaveHeldOrder,
  onRecallHeldOrder,
  onDeleteHeldOrder,
  onOpenLightBoxForDishPhoto,
}) => {
  const isTopCardsHidden = Boolean(hideTopCards);
  void onToggleTopCards;
  const [activeCategory, setActiveCategory] = useState<'全部' | BreakfastMenuCategory>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModifiers, setSelectedModifiers] = useState<string[]>([]);

  // User-editable dropdown & quick-option lists (add + modify + delete, persisted in localStorage)
  const [menuCategories, setMenuCategories] = useState<string[]>(() =>
    loadEditableStringList(
      POS_STORAGE_KEYS.MENU_CATEGORIES_LIST,
      POS_STORAGE_KEYS.CUSTOM_MENU_CATEGORIES,
      getInitialPosMenuCategories()
    )
  );
  const [modifiersList, setModifiersList] = useState<
    Array<{ label: string; extra: number; enabled?: boolean }>
  >(() => {
    const savedV2 = readPosStorage<
      Array<{ label: string; extra: number; enabled?: boolean }> | null
    >(POS_STORAGE_KEYS.MODIFIERS_LIST, null);
    if (savedV2 && savedV2.length > 0) {
      return savedV2.map((m) => ({ ...m, enabled: m.enabled !== false }));
    }
    const legacyCustom = readPosStorage<Array<{ label: string; extra: number }>>(
      POS_STORAGE_KEYS.CUSTOM_MODIFIERS,
      []
    );
    const merged: Array<{ label: string; extra: number; enabled?: boolean }> = [
      ...getInitialPosModifiers(),
    ];
    for (const item of legacyCustom) {
      if (!merged.some((m) => m.label === item.label)) {
        merged.push({ ...item, enabled: true });
      }
    }
    return merged;
  });
  const [diningTables, setDiningTables] = useState<string[]>(() =>
    loadEditableStringList(
      POS_STORAGE_KEYS.TABLES_LIST,
      POS_STORAGE_KEYS.CUSTOM_TABLES,
      getInitialPosTables()
    )
  );

  const [showAddModifier, setShowAddModifier] = useState(false);
  const [newModLabel, setNewModLabel] = useState('');
  const [newModExtra, setNewModExtra] = useState('0');
  const [manageModifiersMode, setManageModifiersMode] = useState(false);
  const [editingModIdx, setEditingModIdx] = useState<number | null>(null);
  const [editModLabel, setEditModLabel] = useState('');
  const [editModExtra, setEditModExtra] = useState('0');

  const [showAddTable, setShowAddTable] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [editingTableOldName, setEditingTableOldName] = useState<string | null>(null);
  const [editTableDraft, setEditTableDraft] = useState('');

  const allMenuCategories = useMemo(() => {
    const merged = [...menuCategories];
    menuItems.forEach((m) => {
      if (m.category && !merged.includes(m.category)) merged.push(m.category);
    });
    return Array.from(new Set(merged));
  }, [menuCategories, menuItems]);

  const allModifiers = modifiersList;
  const allDiningTables = diningTables;

  // Order cart state (內用 / 外用 / 預約自取 + 姓名 / 手機 / 備註)
  const [orderType, setOrderType] = useState<PosOrderType>(() =>
    initialTableLabel && initialTableLabel.includes('桌') ? '內用' : '外用'
  );
  const [tableLabel, setTableLabel] = useState<string>(
    initialTableLabel && initialTableLabel.includes('桌') ? initialTableLabel.split(' ')[0] + ' 號桌' : '外用現點'
  );
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [cartLines, setCartLines] = useState<PosOrderLine[]>([]);
  const [orderNote, setOrderNote] = useState('');
  const [discountPresetIdx, setDiscountPresetIdx] = useState(0);

  // Instant Checkout Modal & Checkout Order Details state
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<PosPaymentMethod>('現金');
  const [cashTenderInput, setCashTenderInput] = useState<string>('');
  const [taxIdInput, setTaxIdInput] = useState<string>('');
  const [expandedSettledId, setExpandedSettledId] = useState<string | null>(null);
  const [detailTicket, setDetailTicket] = useState<PosOrderTicket | null>(null);
  // Responsive Panel Switcher (compact < 1024px) & Right Operations Panel Tab (desktop/tablet/mobile)
  const [localCompactPanel, setLocalCompactPanel] = useState<'menu' | 'right'>('menu');
  const [localRightPanelTab, setLocalRightPanelTab] = useState<'cart' | 'settled' | 'held'>('cart');
  const activeMobileView: 'dining' | 'menu' | 'cart' | 'settled' | 'held' =
    mobileView !== undefined
      ? mobileView
      : localCompactPanel === 'menu'
        ? 'menu'
        : localRightPanelTab;
  const compactPanel: 'menu' | 'right' =
    mobileView !== undefined
      ? mobileView === 'menu' || mobileView === 'dining'
        ? 'menu'
        : 'right'
      : localCompactPanel;
  const rightPanelTab: 'cart' | 'settled' | 'held' =
    mobileView !== undefined &&
    (mobileView === 'cart' || mobileView === 'settled' || mobileView === 'held')
      ? mobileView
      : localRightPanelTab;

  const setCompactPanel = (panel: 'menu' | 'right') => {
    setLocalCompactPanel(panel);
    if (panel === 'menu') {
      onChangeMobileView?.('menu');
    } else {
      onChangeMobileView?.(localRightPanelTab);
    }
  };

  const setRightPanelTab = (tab: 'cart' | 'settled' | 'held') => {
    setLocalRightPanelTab(tab);
    if (compactPanel === 'right' || (mobileView !== 'menu' && mobileView !== 'dining')) {
      onChangeMobileView?.(tab);
    }
  };

  const handleSelectCompactView = (
    view: 'dining' | 'menu' | 'cart' | 'settled' | 'held'
  ) => {
    if (view === 'menu' || view === 'dining') {
      setLocalCompactPanel('menu');
    } else {
      setLocalCompactPanel('right');
      setLocalRightPanelTab(view);
    }
    onChangeMobileView?.(view);
  };

  const totalCartItemCount = useMemo(
    () => cartLines.reduce((s, l) => s + l.qty, 0),
    [cartLines]
  );

  useEffect(() => {
    onCartCountChange?.(totalCartItemCount);
  }, [totalCartItemCount, onCartCountChange]);

  const hideRightTabBar = false;
  const [mobilePhotoCols, setMobilePhotoCols] = useState<1 | 2>(() => {
    const saved = readPosStorage<number | string>(
      POS_STORAGE_KEYS.MOBILE_PHOTO_COLS,
      getInitialMobilePhotoCols()
    );
    return Number(saved) === 1 ? 1 : 2;
  });

  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === POS_STORAGE_KEYS.MOBILE_PHOTO_COLS && ev.newValue) {
        const parsed = Number(ev.newValue.replace(/"/g, ''));
        if (parsed === 1 || parsed === 2) setMobilePhotoCols(parsed);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleSetMobilePhotoCols = (cols: 1 | 2) => {
    setMobilePhotoCols(cols);
    writePosStorage(POS_STORAGE_KEYS.MOBILE_PHOTO_COLS, cols);
    writePosStorage(POS_STORAGE_KEYS.MOBILE_PHOTO_COLS_USER_SET, true);
  };

  // Quick Menu Self-Typing Drawer
  const [showAddDishForm, setShowAddDishForm] = useState(false);
  const [newDishCategory, setNewDishCategory] = useState<BreakfastMenuCategory>('蛋餅');
  const [newDishName, setNewDishName] = useState('');
  const [newDishPrice, setNewDishPrice] = useState('45');
  const [newDishStation, setNewDishStation] = useState<KitchenStation>('GRILL');
  const [newDishIngId, setNewDishIngId] = useState<string>(ingredients[0]?.id || 'ING-01');
  const [newDishIngQty, setNewDishIngQty] = useState<string>('1');
  const [newDishImageUrl, setNewDishImageUrl] = useState<string>('');
  const [fallbackPhotoIds, setFallbackPhotoIds] = useState<Record<string, boolean>>({});

  // Edit Existing Dish Modal State (only active when crudMode is unlocked)
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [editDishCategory, setEditDishCategory] = useState<BreakfastMenuCategory>('蛋餅');
  const [editDishName, setEditDishName] = useState('');
  const [editDishPrice, setEditDishPrice] = useState('45');
  const [editDishStation, setEditDishStation] = useState<KitchenStation>('GRILL');
  const [editDishIngId, setEditDishIngId] = useState<string>(ingredients[0]?.id || 'ING-01');
  const [editDishIngQty, setEditDishIngQty] = useState<string>('1');
  const [editDishImageUrl, setEditDishImageUrl] = useState<string>('');
  const [editDishLiveVideoUrl, setEditDishLiveVideoUrl] = useState<string>('');
  const [newDishAllowedModifiers, setNewDishAllowedModifiers] = useState<string[] | null>(null);
  const [editDishAllowedModifiers, setEditDishAllowedModifiers] = useState<string[]>([]);
  const [quickSubProductLabel, setQuickSubProductLabel] = useState<string>('');
  const [quickSubProductExtra, setQuickSubProductExtra] = useState<string>('15');
  const [draggingDishId, setDraggingDishId] = useState<string | null>(null);
  const [dragOverDishId, setDragOverDishId] = useState<string | null>(null);
  const [pendingDishForModifiers, setPendingDishForModifiers] =
    useState<BreakfastPosMenuItem | null>(null);
  const [playingVideo, setPlayingVideo] = useState<{ mediaId: string; title: string } | null>(null);

  // Meet / Zoom & Camera Live Video Bridge -> Product Cards
  const meetZoomCapture = useMeetZoomCapture();
  const [liveCardMode, setLiveCardMode] = useState<PosLiveCardMode>('off');
  const [liveTargetDishIds, setLiveTargetDishIds] = useState<string[]>([]);
  const [showTopLiveStage, setShowTopLiveStage] = useState(false);
  const [autoPlayDishVideos, setAutoPlayDishVideos] = useState(true);
  const [theaterTarget, setTheaterTarget] = useState<{
    dish: BreakfastPosMenuItem | null;
    useCaptureStream: boolean;
  } | null>(null);

  const toggleDishLiveTarget = (dishId: string) => {
    setLiveTargetDishIds((prev) =>
      prev.includes(dishId) ? prev.filter((id) => id !== dishId) : [...prev, dishId]
    );
  };
  const [pendingDishQty, setPendingDishQty] = useState<number>(1);
  const [showCrudModifierManager, setShowCrudModifierManager] = useState<boolean>(false);
  const [editingDishModifiersInPopup, setEditingDishModifiersInPopup] = useState<boolean>(false);
  const dishPopupScrollRef = useRef<HTMLDivElement | null>(null);
  const dishPopupScrollRafRef = useRef<number | null>(null);
  const dishPopupScrollTargetRef = useRef<'top' | 'bottom' | null>(null);
  const dishPopupPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const [dishPopupAtBottom, setDishPopupAtBottom] = useState<boolean>(false);

  const cancelDishPopupScrollAnim = () => {
    if (dishPopupScrollRafRef.current !== null) {
      cancelAnimationFrame(dishPopupScrollRafRef.current);
      dishPopupScrollRafRef.current = null;
    }
    dishPopupScrollTargetRef.current = null;
  };

  useEffect(() => () => cancelDishPopupScrollAnim(), []);

  // Keep shared modifier manager collapsed by default (focus on per-product 副產品/編輯 buttons), and auto-hide all CRUD panels & popups when returning to Business Mode (營業頁面)
  useEffect(() => {
    if (!crudMode) {
      setShowAddDishForm(false);
      setShowAddTable(false);
      setEditingTableOldName(null);
      setShowAddModifier(false);
      setManageModifiersMode(false);
      setEditingModIdx(null);
      setEditingDishId(null);
      setDraggingDishId(null);
      setDragOverDishId(null);
      setShowCrudModifierManager(false);
      setEditingDishModifiersInPopup(false);
      setPendingDishForModifiers(null);
      setSelectedModifiers([]);
    }
  }, [crudMode]);

  const menuItemById = useMemo(
    () => new Map(menuItems.map((m) => [m.id, m])),
    [menuItems]
  );

  // Active dining table occupancy map
  const tableStatusMap = useMemo(() => {
    const map = new Map<string, { unpaidCount: number; activeKitchenCount: number; unpaidTotal: number }>();
    for (const t of tickets) {
      if (t.orderType !== '內用' || t.paymentStatus === 'VOIDED') continue;
      if (t.paymentStatus === 'PAID' && t.kitchenStatus === 'DONE') continue;
      const cur = map.get(t.tableLabel) || { unpaidCount: 0, activeKitchenCount: 0, unpaidTotal: 0 };
      if (t.paymentStatus === 'UNPAID') {
        cur.unpaidCount += 1;
        cur.unpaidTotal += t.totalAmount;
      }
      if (t.kitchenStatus === 'PENDING' || t.kitchenStatus === 'COOKING' || t.kitchenStatus === 'READY') {
        cur.activeKitchenCount += 1;
      }
      map.set(t.tableLabel, cur);
    }
    return map;
  }, [tickets]);

  const settledTickets = useMemo(
    () => tickets.filter((t) => t.paymentStatus === 'PAID'),
    [tickets]
  );

  const settledRevenueTotal = useMemo(
    () => settledTickets.reduce((sum, t) => sum + t.totalAmount, 0),
    [settledTickets]
  );

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      const catMatch = activeCategory === '全部' || item.category === activeCategory;
      const textMatch = !q || item.name.toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [menuItems, activeCategory, searchQuery]);

  const subtotal = useMemo(
    () => cartLines.reduce((sum, l) => sum + (l.unitPrice + l.extraPrice) * l.qty, 0),
    [cartLines]
  );

  const discountPreset = DISCOUNT_PRESETS[discountPresetIdx] || DISCOUNT_PRESETS[0];
  const discountAmount = useMemo(() => {
    if (subtotal <= 0) return 0;
    if (discountPreset.type === 'fixed') return Math.min(subtotal, discountPreset.value);
    if (discountPreset.type === 'percent') return Math.max(0, Math.round(subtotal * (1 - discountPreset.value)));
    return 0;
  }, [subtotal, discountPreset]);

  const finalTotal = Math.max(0, subtotal - discountAmount);
  const cashTenderNum = Math.max(0, Number(cashTenderInput) || 0);
  const cashChange = Math.max(0, cashTenderNum - finalTotal);

  const handleToggleModifier = (label: string) => {
    setSelectedModifiers((prev) =>
      prev.includes(label) ? prev.filter((m) => m !== label) : [...prev, label]
    );
  };

  const handleAddCustomCategory = (newCat: string) => {
    const clean = newCat.trim();
    if (!clean) return;
    if (!menuCategories.includes(clean)) {
      const next = [...menuCategories, clean];
      setMenuCategories(next);
      writePosStorage(POS_STORAGE_KEYS.MENU_CATEGORIES_LIST, next);
    }
  };

  const handleEditMenuCategory = (oldCat: string, newCat: string): string | void => {
    const clean = newCat.trim();
    if (!clean || clean === oldCat) return oldCat;
    const next = Array.from(
      new Set(
        (menuCategories.includes(oldCat) ? menuCategories : [...menuCategories, oldCat]).map((c) =>
          c === oldCat ? clean : c
        )
      )
    );
    setMenuCategories(next);
    writePosStorage(POS_STORAGE_KEYS.MENU_CATEGORIES_LIST, next);
    if (activeCategory === oldCat) setActiveCategory(clean);
    onRenameMenuCategory?.(oldCat, clean);
    return clean;
  };

  const handleDeleteMenuCategory = (targetCat: string) => {
    const next = menuCategories.filter((c) => c !== targetCat);
    if (next.length === 0) return;
    setMenuCategories(next);
    writePosStorage(POS_STORAGE_KEYS.MENU_CATEGORIES_LIST, next);
    if (activeCategory === targetCat) setActiveCategory('全部');
  };

  const handleAddCustomModifier = () => {
    const clean = newModLabel.trim();
    if (!clean) return;
    const extra = Math.max(0, Math.round(Number(newModExtra) || 0));
    const displayLabel = extra > 0 && !clean.includes('+') ? `${clean} +${extra}` : clean;
    if (!modifiersList.some((m) => m.label === displayLabel)) {
      const next = [...modifiersList, { label: displayLabel, extra, enabled: true }];
      setModifiersList(next);
      writePosStorage(POS_STORAGE_KEYS.MODIFIERS_LIST, next);
    }
    setNewModLabel('');
    setNewModExtra('0');
    setShowAddModifier(false);
  };

  /** Add a sub-product/add-on option to the shared library and return its formatted label */
  const ensureSubProductOption = (rawLabel: string, rawExtra: number): string | null => {
    const clean = rawLabel.trim();
    if (!clean) return null;
    const extra = Math.max(0, Math.round(Number(rawExtra) || 0));
    const displayLabel = extra > 0 && !clean.includes('+') ? `${clean} +${extra}` : clean;
    if (!modifiersList.some((m) => m.label === displayLabel)) {
      const next = [...modifiersList, { label: displayLabel, extra, enabled: true }];
      setModifiersList(next);
      writePosStorage(POS_STORAGE_KEYS.MODIFIERS_LIST, next);
    }
    return displayLabel;
  };

  const handleStartEditModifier = (idx: number) => {
    const target = modifiersList[idx];
    if (!target) return;
    setEditingModIdx(idx);
    setEditModLabel(target.label);
    setEditModExtra(String(target.extra));
  };

  const handleSaveEditModifier = () => {
    if (editingModIdx === null) return;
    const clean = editModLabel.trim();
    if (!clean) return;
    const extra = Math.max(0, Math.round(Number(editModExtra) || 0));
    const oldLabel = modifiersList[editingModIdx]?.label;
    const next = modifiersList.map((m, idx) =>
      idx === editingModIdx ? { ...m, label: clean, extra } : m
    );
    setModifiersList(next);
    writePosStorage(POS_STORAGE_KEYS.MODIFIERS_LIST, next);
    if (oldLabel && oldLabel !== clean) {
      setSelectedModifiers((prev) => prev.map((l) => (l === oldLabel ? clean : l)));
    }
    setEditingModIdx(null);
  };

  const handleDeleteModifier = (idx: number) => {
    const target = modifiersList[idx];
    if (!target) return;
    const next = modifiersList.filter((_, i) => i !== idx);
    setModifiersList(next);
    writePosStorage(POS_STORAGE_KEYS.MODIFIERS_LIST, next);
    setSelectedModifiers((prev) => prev.filter((l) => l !== target.label));
    if (editingModIdx === idx) setEditingModIdx(null);
  };

  const handleAddCustomTable = () => {
    const clean = newTableName.trim();
    if (!clean) return;
    if (!diningTables.includes(clean)) {
      const next = [...diningTables, clean];
      setDiningTables(next);
      writePosStorage(POS_STORAGE_KEYS.TABLES_LIST, next);
    }
    setTableLabel(clean);
    setNewTableName('');
    setShowAddTable(false);
  };

  const handleStartEditSelectedTable = () => {
    if (!diningTables.includes(tableLabel)) return;
    setShowAddTable(false);
    setEditingTableOldName(tableLabel);
    setEditTableDraft(tableLabel);
  };

  const handleSaveEditTable = () => {
    if (!editingTableOldName) return;
    const clean = editTableDraft.trim();
    if (!clean) return;
    const next = Array.from(
      new Set(diningTables.map((t) => (t === editingTableOldName ? clean : t)))
    );
    setDiningTables(next);
    writePosStorage(POS_STORAGE_KEYS.TABLES_LIST, next);
    if (tableLabel === editingTableOldName) setTableLabel(clean);
    setEditingTableOldName(null);
    setEditTableDraft('');
  };

  const handleDeleteEditingTable = () => {
    if (!editingTableOldName || diningTables.length <= 1) return;
    const next = diningTables.filter((t) => t !== editingTableOldName);
    setDiningTables(next);
    writePosStorage(POS_STORAGE_KEYS.TABLES_LIST, next);
    if (tableLabel === editingTableOldName && next[0]) {
      setTableLabel(next[0]);
    }
    setEditingTableOldName(null);
    setEditTableDraft('');
  };

  const handleQuickAddBomIngredient = (ingName: string): string | void => {
    const clean = ingName.trim();
    if (!clean || !onAddIngredient) return;
    const created = onAddIngredient({
      sku: `BF-${Date.now().toString().slice(-4)}`,
      name: clean,
      category: '主食麵粉',
      unit: '份',
      stock: 50,
      safetyStock: 15,
      unitCost: 15,
      supplier: '大發早點食材行',
    });
    if (created && created.id) {
      setNewDishIngId(created.id);
      return created.id;
    }
  };

  const handleOpenDishModifiers = (
    dish: BreakfastPosMenuItem,
    startInSubProductConfig?: boolean
  ) => {
    cancelDishPopupScrollAnim();
    setPendingDishForModifiers(dish);
    setPendingDishQty(1);
    setSelectedModifiers([]);
    setManageModifiersMode(false);
    setEditingModIdx(null);
    setQuickSubProductLabel('');
    setQuickSubProductExtra('15');
    setDishPopupAtBottom(false);
    // In 頁面修改 (crudMode), clicking 副產品 opens per-product check-V config directly;
    // in 營業頁面 (!crudMode), hide config & show only this product's checked sub-products with 4:3 photo.
    setEditingDishModifiersInPopup(
      crudMode ? (startInSubProductConfig ?? true) : false
    );
  };

  const animateDishPopupScrollTo = (targetTop: number, direction: 'top' | 'bottom') => {
    const el = dishPopupScrollRef.current;
    if (!el) return;
    cancelDishPopupScrollAnim();

    const startTop = el.scrollTop;
    const distance = targetTop - startTop;
    if (Math.abs(distance) <= 1) {
      el.scrollTop = targetTop;
      setDishPopupAtBottom(direction === 'bottom');
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      el.scrollTop = targetTop;
      setDishPopupAtBottom(direction === 'bottom');
      return;
    }

    // Silky distance-scaled cubic ease-in-out curve (340ms–520ms) for buttery-smooth mobile scrolling
    const duration = Math.min(520, Math.max(340, Math.abs(distance) * 1.15));
    const startTime = performance.now();
    dishPopupScrollTargetRef.current = direction;
    setDishPopupAtBottom(direction === 'bottom');

    const step = (now: number) => {
      const node = dishPopupScrollRef.current;
      if (!node) {
        cancelDishPopupScrollAnim();
        return;
      }
      const t = Math.min(1, (now - startTime) / duration);
      // Smooth cubic ease-in-out
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      node.scrollTop = startTop + distance * eased;
      if (t < 1) {
        dishPopupScrollRafRef.current = requestAnimationFrame(step);
      } else {
        node.scrollTop = targetTop;
        dishPopupScrollRafRef.current = null;
        dishPopupScrollTargetRef.current = null;
      }
    };

    dishPopupScrollRafRef.current = requestAnimationFrame(step);
  };

  const handleToggleDishPopupScroll = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, select, textarea, a, label')) return;

    // Ignore drag gestures so manual finger-swiping never triggers an unintended bounce-back
    const startPt = dishPopupPointerStartRef.current;
    dishPopupPointerStartRef.current = null;
    if (startPt) {
      const moved = Math.hypot(e.clientX - startPt.x, e.clientY - startPt.y);
      if (moved > 10) return;
    }

    const el = dishPopupScrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 8) return;

    // If already animating toward bottom/top, reverse direction immediately for responsive feel
    if (dishPopupScrollTargetRef.current === 'bottom') {
      animateDishPopupScrollTo(0, 'top');
      return;
    }
    if (dishPopupScrollTargetRef.current === 'top') {
      animateDishPopupScrollTo(maxScroll, 'bottom');
      return;
    }

    const isNearBottom = el.scrollTop >= maxScroll - 24;
    animateDishPopupScrollTo(isNearBottom ? 0 : maxScroll, isNearBottom ? 'top' : 'bottom');
  };

  const handleCloseDishModifiers = () => {
    cancelDishPopupScrollAnim();
    setPendingDishForModifiers(null);
    setPendingDishQty(1);
    setSelectedModifiers([]);
    setManageModifiersMode(false);
    setEditingModIdx(null);
    setQuickSubProductLabel('');
    setQuickSubProductExtra('15');
    setEditingDishModifiersInPopup(false);
    setDishPopupAtBottom(false);
  };

  const handleConfirmAddDishToCart = (
    dish: BreakfastPosMenuItem,
    mods: string[],
    qty: number
  ) => {
    const safeQty = Math.max(1, Math.round(qty || 1));
    const extraPrice = mods.reduce((sum, label) => {
      const found = allModifiers.find((m) => m.label === label);
      return sum + (found ? found.extra : 0);
    }, 0);
    const modKey = mods.slice().sort().join('|');
    const unitCost = calculateDishFoodCost(dish, ingredients);

    setCartLines((prev) => {
      const idx = prev.findIndex(
        (l) => l.itemId === dish.id && l.modifiers.slice().sort().join('|') === modKey
      );
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + safeQty } : l));
      }
      return [
        ...prev,
        {
          lineId: `L-${Date.now().toString().slice(-5)}-${Math.random().toString(36).slice(2, 5)}`,
          itemId: dish.id,
          name: dish.name,
          category: dish.category,
          station: dish.station,
          unitPrice: dish.price,
          unitCost,
          qty: safeQty,
          modifiers: [...mods],
          extraPrice,
          cookedDone: false,
        },
      ];
    });
    // Auto-hide modifier selection menu immediately after adding
    handleCloseDishModifiers();
  };

  const handleAdjustQty = (lineId: string, delta: number) => {
    setCartLines((prev) =>
      prev
        .map((l) => (l.lineId === lineId ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0)
    );
  };

  const handleSelectOrderType = (nextType: PosOrderType) => {
    setOrderType(nextType);
    if (nextType === '內用') {
      if (!allDiningTables.includes(tableLabel)) {
        setTableLabel(allDiningTables[0] || '1 號桌');
      }
    } else if (nextType === '外用' || nextType === '外帶') {
      setTableLabel('外用現點');
    } else {
      setTableLabel('預約自取 07:45');
    }
  };

  const resetCart = () => {
    setCartLines([]);
    setCustomerName('');
    setCustomerPhone('');
    setOrderNote('');
    setDiscountPresetIdx(0);
    setCashTenderInput('');
    setTaxIdInput('');
    setCheckoutModalOpen(false);
  };

  const handleSendToKitchenUnpaid = () => {
    if (cartLines.length === 0) return;
    const created = onSubmitOrder({
      orderType,
      tableLabel,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      lines: cartLines,
      discountAmount,
      discountLabel: discountPreset.label,
      note: orderNote.trim(),
      payNow: false,
    });
    if (created) resetCart();
  };

  const handleOpenInstantCheckout = () => {
    if (cartLines.length === 0) return;
    setPayMethod('現金');
    setCashTenderInput(String(finalTotal));
    setCheckoutModalOpen(true);
  };

  const handleConfirmInstantCheckout = () => {
    if (cartLines.length === 0) return;
    if (payMethod === '現金' && cashTenderNum < finalTotal) return;
    const created = onSubmitOrder({
      orderType,
      tableLabel,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      lines: cartLines,
      discountAmount,
      discountLabel: discountPreset.label,
      note: orderNote.trim(),
      payNow: true,
      paymentMethod: payMethod,
      cashReceived: payMethod === '現金' ? cashTenderNum : finalTotal,
      taxId: taxIdInput.trim() || undefined,
    });
    if (created) resetCart();
  };

  const handleHoldCurrentCart = () => {
    if (cartLines.length === 0) return;
    onSaveHeldOrder({
      orderType,
      tableLabel,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      lines: cartLines,
      note: orderNote.trim(),
    });
    resetCart();
  };

  const handleRecall = (heldId: string) => {
    const found = onRecallHeldOrder(heldId);
    if (!found) return;
    setOrderType(found.orderType === '外帶' ? '外用' : found.orderType);
    setTableLabel(found.tableLabel);
    setCustomerName(found.customerName || '');
    setCustomerPhone(found.customerPhone || '');
    setCartLines(found.lines);
    setOrderNote(found.note);
  };

  const handleUploadDishPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewDishImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCreateDishSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newDishName.trim();
    const parsedPrice = Math.max(1, Math.round(Number(newDishPrice) || 0));
    const parsedQty = Math.max(0.5, Number(newDishIngQty) || 1);
    if (!cleanName || parsedPrice <= 0) return;
    onAddMenuItem({
      category: newDishCategory,
      name: cleanName,
      price: parsedPrice,
      station: newDishCategory === '飲品' ? 'DRINK' : newDishStation,
      imageUrl: newDishImageUrl || undefined,
      allowedModifiers:
        newDishAllowedModifiers !== null ? newDishAllowedModifiers : undefined,
      bom: newDishIngId ? [{ ingredientId: newDishIngId, qty: parsedQty }] : [],
    });
    setNewDishName('');
    setNewDishImageUrl('');
    setNewDishAllowedModifiers(null);
    setShowAddDishForm(false);
  };

  const handleOpenEditDish = (dish: BreakfastPosMenuItem) => {
    setEditingDishId(dish.id);
    setEditDishCategory(dish.category);
    setEditDishName(dish.name);
    setEditDishPrice(String(dish.price));
    setEditDishStation(dish.station);
    setEditDishIngId(dish.bom[0]?.ingredientId || ingredients[0]?.id || 'ING-01');
    setEditDishIngQty(String(dish.bom[0]?.qty || 1));
    setEditDishImageUrl(dish.imageUrl || '');
    setEditDishLiveVideoUrl(dish.liveVideoUrl || '');
    setQuickSubProductLabel('');
    setQuickSubProductExtra('15');
    setEditDishAllowedModifiers(getEffectiveDishSubProducts(dish));
  };

  const handleUploadEditDishPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditDishImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveEditDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDishId || !onUpdateMenuItem) return;
    const cleanName = editDishName.trim();
    const parsedPrice = Math.max(1, Math.round(Number(editDishPrice) || 0));
    const parsedQty = Math.max(0.5, Number(editDishIngQty) || 1);
    if (!cleanName || parsedPrice <= 0) return;
    const existing = menuItemById.get(editingDishId);
    const remainingBom = existing ? existing.bom.slice(1) : [];
    const nextBom = editDishIngId
      ? [{ ingredientId: editDishIngId, qty: parsedQty }, ...remainingBom]
      : remainingBom;

    onUpdateMenuItem(editingDishId, {
      category: editDishCategory,
      name: cleanName,
      price: parsedPrice,
      station: editDishStation,
      imageUrl: editDishImageUrl || undefined,
      liveVideoUrl: editDishLiveVideoUrl.trim() || undefined,
      allowedModifiers: editDishAllowedModifiers,
      bom: nextBom,
    });
    setFallbackPhotoIds((prev) => {
      if (!prev[editingDishId]) return prev;
      const copy = { ...prev };
      delete copy[editingDishId];
      return copy;
    });
    setEditingDishId(null);
  };

  return (
    <div className="bf-pos-order-root flex-1 flex flex-col gap-4 sm:gap-5">
      {/* Dining Table Status & Customer Form (On Mobile < 768px: shown ONLY when 內/外 is active; hidden on all other tabs) */}
      {(!isTopCardsHidden || activeMobileView === 'dining') && (
      <div
        className={`bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 ${
          activeMobileView !== 'dining'
            ? 'bf-pos-mobile-hidden'
            : isTopCardsHidden
              ? 'bf-pos-mobile-only-block'
              : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <UtensilsCrossed className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-semibold text-slate-100">
              {shopName} · {orderBannerTitle}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-400">{orderBannerHint}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              {(['內用', '外用', '預約自取'] as const).map((t) => {
                const isActive =
                  orderType === t || (t === '外用' && orderType === '外帶');
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleSelectOrderType(t)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            {crudMode && (
              <button
                type="button"
                onClick={() => setShowAddDishForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                <span>{showAddDishForm ? '收合自建菜單' : '自建菜單 / 配方'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Dining Table Quick Floor Grid when 內用 is active (+ manual add table) */}
        {orderType === '內用' && (
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="bf-pos-table-grid max-h-40 overflow-y-auto bf-scroll-y pr-1">
              {allDiningTables.map((tbl) => {
                const st = tableStatusMap.get(tbl);
                const isSelected = tableLabel === tbl;
                const hasUnpaid = Boolean(st && st.unpaidCount > 0);
                const isCooking = Boolean(st && st.activeKitchenCount > 0 && !hasUnpaid);
                return (
                  <button
                    key={tbl}
                    type="button"
                    onClick={() => setTableLabel(tbl)}
                    className={`px-2 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                        : hasUnpaid
                          ? 'bg-amber-950/40 border-amber-700/70 text-amber-200 hover:border-amber-500'
                          : isCooking
                            ? 'bg-sky-950/40 border-sky-700/70 text-sky-200 hover:border-sky-500'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold whitespace-nowrap truncate">{tbl}</div>
                    <div className="text-[10px] font-mono tabular-nums mt-0.5 truncate">
                      {hasUnpaid
                        ? `待結 $${st!.unpaidTotal}`
                        : isCooking
                          ? '已結製作中'
                          : '空桌'}
                    </div>
                  </button>
                );
              })}

              {crudMode && (
                <>
                  <button
                    type="button"
                    onClick={handleStartEditSelectedTable}
                    title={`修改目前選中桌號「${tableLabel}」`}
                    className="px-2 py-2 rounded-lg border border-dashed border-slate-700 hover:border-amber-500 text-slate-400 hover:text-amber-300 text-xs font-semibold flex flex-col items-center justify-center cursor-pointer transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span className="text-[10px] mt-0.5 whitespace-nowrap">修改桌號</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingTableOldName(null);
                      setShowAddTable((v) => !v);
                    }}
                    className="px-2 py-2 rounded-lg border border-dashed border-slate-700 hover:border-emerald-500 text-slate-400 hover:text-emerald-300 text-xs font-semibold flex flex-col items-center justify-center cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="text-[10px] mt-0.5 whitespace-nowrap">增訂桌號</span>
                  </button>
                </>
              )}
            </div>

            {crudMode && editingTableOldName && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-amber-300 font-medium">
                  修改桌號「{editingTableOldName}」：
                </span>
                <input
                  type="text"
                  autoFocus
                  value={editTableDraft}
                  onChange={(e) => setEditTableDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveEditTable();
                    } else if (e.key === 'Escape') {
                      setEditingTableOldName(null);
                    }
                  }}
                  placeholder="輸入修改後的桌號名稱"
                  className="w-56 bg-slate-950 border border-amber-500/80 rounded-lg px-3 py-1.5 text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveEditTable}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer"
                >
                  確認修改
                </button>
                {diningTables.length > 1 && (
                  <button
                    type="button"
                    onClick={handleDeleteEditingTable}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-800 border border-rose-800/70 text-rose-300 font-semibold cursor-pointer"
                  >
                    刪除此桌號
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingTableOldName(null)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  取消
                </button>
              </div>
            )}

            {crudMode && showAddTable && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="text"
                  value={newTableName}
                  onChange={(e) => setNewTableName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomTable();
                    }
                  }}
                  placeholder="輸入新桌號（例：13 號桌、戶外 A 桌、包廂 1）"
                  className="w-64 bg-slate-950 border border-emerald-500/70 rounded-lg px-3 py-1.5 text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTable}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                >
                  確認新增桌號
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddTable(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                >
                  取消
                </button>
              </div>
            )}
          </div>
        )}

        {/* Customer Info Form for ALL 3 Modes: 內用 / 外用 / 預約自取 (姓名 · 手機 · 備註) */}
        <div className="pt-3 border-t border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
            <span className="font-semibold text-slate-100">
              {orderType === '內用'
                ? `內用顧客表單（${tableLabel}）`
                : orderType === '預約自取'
                  ? '預約自取顧客表單'
                  : '外用顧客表單'}
            </span>
            <span className="text-[11px] text-slate-400">
              填寫姓名、手機與備註，送出後將同步顯示於廚房出餐與收據明細
            </span>
          </div>

          <div className="bf-pos-customer-grid text-xs">
            {orderType === '預約自取' && (
              <div className="bf-pos-cf-pickup">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  預約取餐時段
                </label>
                <div className="relative">
                  <Clock className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={tableLabel}
                    onChange={(e) => setTableLabel(e.target.value)}
                    placeholder="例：預約自取 07:45"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            <div className="bf-pos-cf-name">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">姓名</label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoComplete="name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="例：陳小姐"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="bf-pos-cf-phone">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-medium text-slate-400">手機</label>
                {customerPhone && (
                  <span
                    className={`text-[10px] font-mono ${
                      isValidTaiwanMobile(customerPhone) ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {isValidTaiwanMobile(customerPhone) ? '格式正確' : '09XX-XXX-XXX'}
                  </span>
                )}
              </div>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength={12}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(formatTaiwanPhoneInput(e.target.value))}
                  placeholder="0912-345-678"
                  className={`w-full bg-slate-950 border rounded-lg pl-8 pr-7 py-2 text-xs font-mono tabular-nums text-slate-100 placeholder:text-slate-600 focus:outline-none ${
                    customerPhone && isValidTaiwanMobile(customerPhone)
                      ? 'border-emerald-600/70 focus:border-emerald-500'
                      : 'border-slate-800 focus:border-emerald-500'
                  }`}
                />
                {customerPhone && isValidTaiwanMobile(customerPhone) && (
                  <Check className="w-3.5 h-3.5 text-emerald-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                )}
              </div>
            </div>

            <div className={orderType === '預約自取' ? 'bf-pos-cf-note-pickup' : 'bf-pos-cf-note'}>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">備註</label>
              <div className="relative">
                <FileText className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="例：醬油膏分開、不要胡椒、急單、不需餐具"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Owner Self-Typing Dish & BOM Creator (Shown only in CRUD Mode) */}
        {crudMode && showAddDishForm && (
          <form
            onSubmit={handleCreateDishSubmit}
            className="pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs"
          >
            <EditableSelect
              ariaLabel="餐點分類"
              value={newDishCategory}
              onChange={(val) => {
                setNewDishCategory(val);
                if (val.includes('飲') || val.includes('茶') || val.includes('咖啡')) {
                  setNewDishStation('DRINK');
                }
              }}
              options={allMenuCategories}
              onAddOption={handleAddCustomCategory}
              onEditOption={handleEditMenuCategory}
              onDeleteOption={handleDeleteMenuCategory}
              addOptionLabel="＋ 手動增訂新分類..."
              editOptionLabel="✎ 修改目前分類..."
              addPlaceholder="新分類名稱（例：蘿蔔糕）"
              editPlaceholder="修改分類名稱"
              className="sm:col-span-2"
            />
            <input
              type="text"
              value={newDishName}
              onChange={(e) => setNewDishName(e.target.value)}
              placeholder="輸入新餐點名稱（例：培根花生蛋吐司）"
              className="sm:col-span-3 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="number"
              min={1}
              value={newDishPrice}
              onChange={(e) => setNewDishPrice(e.target.value)}
              placeholder="售價"
              className="sm:col-span-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-100 font-mono tabular-nums focus:outline-none focus:border-emerald-500"
            />
            <select
              value={newDishStation}
              onChange={(e) => setNewDishStation(e.target.value as KitchenStation)}
              className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              <option value="GRILL">出餐站：煎台熱食</option>
              <option value="DRINK">出餐站：飲品吧台</option>
            </select>
            <EditableSelect
              ariaLabel="BOM 扣料食材"
              value={newDishIngId}
              onChange={setNewDishIngId}
              options={ingredients.map((ing) => ({
                value: ing.id,
                label: `扣料：${ing.name}`,
                editValue: ing.name,
              }))}
              onAddOption={handleQuickAddBomIngredient}
              onEditOption={(ingId, newName) => {
                onRenameIngredient?.(ingId, newName);
                return ingId;
              }}
              addOptionLabel="＋ 手動增訂新食材..."
              editOptionLabel="✎ 修改目前食材名稱..."
              addPlaceholder="新食材名稱（例：蘿蔔糕）"
              editPlaceholder="修改食材名稱"
              className="sm:col-span-2"
            />
            <input
              type="number"
              step="0.5"
              min={0.5}
              value={newDishIngQty}
              onChange={(e) => setNewDishIngQty(e.target.value)}
              title="每份扣料數量"
              className="sm:col-span-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-slate-100 font-mono tabular-nums focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="sm:col-span-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg whitespace-nowrap cursor-pointer"
            >
              新增
            </button>

            {/* Per-Dish Sub-Products & Add-ons Check-V Selector (Unchecked options are hidden from customers) */}
            <div className="sm:col-span-12 pt-2 border-t border-slate-800/80 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="font-semibold text-slate-200">
                  此產品提供之副產品／加購選項（打 ✓ 開放給客戶選，未勾選對客戶隱藏）
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setNewDishAllowedModifiers(allModifiers.map((m) => m.label))
                    }
                    className="text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                  >
                    全選
                  </button>
                  <span className="text-slate-600">·</span>
                  <button
                    type="button"
                    onClick={() => setNewDishAllowedModifiers([])}
                    className="text-slate-400 hover:text-slate-200 font-medium cursor-pointer"
                  >
                    全不選
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {allModifiers.map((mod, idx) => {
                  const effectiveList = newDishAllowedModifiers ?? [];
                  const checked = effectiveList.includes(mod.label);
                  return (
                    <button
                      key={`new-dish-mod-${mod.label}-${idx}`}
                      type="button"
                      onClick={() => {
                        const base = newDishAllowedModifiers ?? [];
                        setNewDishAllowedModifiers(
                          base.includes(mod.label)
                            ? base.filter((l) => l !== mod.label)
                            : [...base, mod.label]
                        );
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-emerald-600 border-emerald-400 text-white font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-4 h-4 rounded border shrink-0 ${
                          checked
                            ? 'bg-white border-white text-emerald-700'
                            : 'bg-slate-900 border-slate-600 text-transparent'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span>{mod.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Free Image URL Search Picker + Built-in Gallery + Custom Photo Upload + LightBox Studio */}
            <div className="sm:col-span-12 pt-2 border-t border-slate-800/80 space-y-2">
              {onOpenLightBoxForDishPhoto && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5A93B]/40 bg-[#15181F] px-3 py-2">
                  <span className="text-[11px] font-semibold text-[#F3F4F6]">
                    使用「光匣」4:3 正中比例實拍餐點封面照
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLightBoxForDishPhoto((dataUrl) => setNewDishImageUrl(dataUrl))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>光匣拍攝菜品照</span>
                  </button>
                </div>
              )}
              <FreeImageSearchPicker
                value={newDishImageUrl}
                onChange={setNewDishImageUrl}
                defaultQuery={newDishName || newDishCategory}
                onUploadFile={handleUploadDishPhoto}
                compact
              />
            </div>
          </form>
        )}

        {/* Mobile-Only Quick Action inside 內/外 View to jump straight into 點餐 */}
        <div className="bf-pos-mobile-only-flex pt-2 border-t border-slate-800 items-center justify-between gap-2">
          <span className="text-xs text-slate-400 truncate">
            目前：{orderType === '外帶' ? '外用' : orderType} · {tableLabel}
          </span>
          <button
            type="button"
            onClick={() => handleSelectCompactView('menu')}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
          >
            前往點餐 →
          </button>
        </div>
      </div>
      )}

      {/* Responsive Panel Switcher Bar (Tablet 768px–1023px; hidden on Mobile < 768px where the fixed top bar provides 菜單明細 / 點餐明細 / 結帳明細 / 掛單) */}
      <div className="bf-pos-mobile-panel-bar bf-pos-order-panel-bar sticky top-2 z-20 items-center gap-1.5 p-1.5 bg-slate-900/95 backdrop-blur-md border border-slate-700/90 rounded-xl shadow-lg">
        <button
          type="button"
          onClick={() => handleSelectCompactView('menu')}
          className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
            compactPanel === 'menu'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          菜單明細 ({filteredMenu.length})
        </button>
        <button
          type="button"
          onClick={() => handleSelectCompactView('cart')}
          className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
            compactPanel === 'right' && rightPanelTab === 'cart'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          點餐明細 ({totalCartItemCount})
          {finalTotal > 0 ? ` · $${finalTotal}` : ''}
        </button>
        <button
          type="button"
          onClick={() => handleSelectCompactView('settled')}
          className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
            compactPanel === 'right' && rightPanelTab === 'settled'
              ? 'bg-emerald-600 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          結帳明細 ({settledTickets.length})
        </button>
        <button
          type="button"
          onClick={() => handleSelectCompactView('held')}
          className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
            compactPanel === 'right' && rightPanelTab === 'held'
              ? 'bg-amber-600 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          掛單 ({heldOrders.length})
        </button>
      </div>

      {/* Main Responsive Split: Left Touch Menu Panel + Right Operations Panel (Hidden on Mobile < 768px when 內/外 is active) */}
      <div
        className={`bf-pos-split-grid bf-pos-bottom-fill-grid ${
          activeMobileView === 'dining' ? 'bf-pos-mobile-hidden' : ''
        }`}
      >
        {/* Left: Categories + Modifiers + Touch Menu Tiles */}
        <div
          className={`bf-pos-split-main-8 bf-pos-bottom-fill-panel bg-slate-900 border border-slate-800 rounded-xl p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 ${
            compactPanel !== 'menu' ? 'bf-pos-panel-hidden-compact' : ''
          } ${activeMobileView !== 'menu' ? 'bf-pos-mobile-hidden' : ''}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto bf-scroll-x pb-1 min-w-0 flex-1">
              {(['全部', ...allMenuCategories] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeCategory === cat
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <div className="relative flex-1 min-w-0 sm:w-44">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="快搜品名..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Mobile-Only Single-Photo (1-Col) vs Double-Photo (2-Col) Switcher */}
              <div
                role="group"
                aria-label="手機版產品單照片與雙照片切換"
                className="bf-pos-mobile-photo-toggle h-[34px] shrink-0 items-center p-0.5 rounded-lg bg-slate-950 border border-slate-700"
              >
                <button
                  type="button"
                  onClick={() => handleSetMobilePhotoCols(1)}
                  aria-pressed={mobilePhotoCols === 1}
                  title="單照片模式（1 欄大圖）"
                  className={`h-full inline-flex items-center gap-1 px-2 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    mobilePhotoCols === 1
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Square className="w-3.5 h-3.5 shrink-0" />
                  <span>單圖</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetMobilePhotoCols(2)}
                  aria-pressed={mobilePhotoCols === 2}
                  title="雙照片模式（2 欄並排）"
                  className={`h-full inline-flex items-center gap-1 px-2 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    mobilePhotoCols === 2
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                  <span>雙圖</span>
                </button>
              </div>
            </div>
          </div>

          {/* Meet / Zoom & Camera Live Video Bridge Bar (Turns Product Photos into Live Video Cards) */}
          <PosLiveBroadcastBar
            capture={meetZoomCapture}
            liveCardMode={liveCardMode}
            onChangeLiveCardMode={(nextMode) => {
              setLiveCardMode(nextMode);
              if (nextMode === 'selected' && liveTargetDishIds.length === 0 && filteredMenu[0]) {
                setLiveTargetDishIds([filteredMenu[0].id]);
              }
            }}
            selectedDishCount={liveTargetDishIds.length}
            showTopStage={showTopLiveStage}
            onToggleTopStage={() => setShowTopLiveStage((v) => !v)}
            autoPlayDishVideos={autoPlayDishVideos}
            onToggleAutoPlayDishVideos={() => setAutoPlayDishVideos((v) => !v)}
            onExpandStage={() =>
              setTheaterTarget({
                dish: null,
                useCaptureStream: true,
              })
            }
          />

          {/* Optional Shared Sub-Product Library Manager (CRUD mode only, collapsed by default to keep focus on each product card's 副產品 / 編輯 controls) */}
          {crudMode && (
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <button
                  type="button"
                  onClick={() => setShowCrudModifierManager((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>
                    {showCrudModifierManager
                      ? `收合共用副產品選項庫 (${allModifiers.length})`
                      : `管理共用副產品選項庫 (${allModifiers.length})`}
                  </span>
                </button>
                {showCrudModifierManager && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setManageModifiersMode((v) => !v);
                        setEditingModIdx(null);
                      }}
                      className={`font-medium cursor-pointer ${
                        manageModifiersMode
                          ? 'text-amber-300 hover:text-amber-200'
                          : 'text-slate-300 hover:text-amber-300'
                      }`}
                    >
                      {manageModifiersMode ? '完成修改' : '✎ 修改選項'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddModifier((v) => !v)}
                      className="text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                    >
                      {showAddModifier ? '收合' : '＋ 新增副產品／加購選項'}
                    </button>
                  </div>
                )}
              </div>

              {showCrudModifierManager && (
                <div className="space-y-2 pt-1">
                  {editingModIdx !== null && (
                    <div className="flex flex-wrap items-center gap-2 text-xs pb-1">
                      <input
                        type="text"
                        autoFocus
                        value={editModLabel}
                        onChange={(e) => setEditModLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveEditModifier();
                          } else if (e.key === 'Escape') {
                            setEditingModIdx(null);
                          }
                        }}
                        placeholder="修改選項名稱"
                        className="w-52 bg-slate-950 border border-amber-500/80 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        value={editModExtra}
                        onChange={(e) => setEditModExtra(e.target.value)}
                        placeholder="加價 ($)"
                        className="w-24 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 font-mono tabular-nums text-slate-100 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={handleSaveEditModifier}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer"
                      >
                        儲存修改
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteModifier(editingModIdx)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-800 border border-rose-800/70 text-rose-300 font-semibold cursor-pointer"
                      >
                        刪除
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingModIdx(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      >
                        取消
                      </button>
                    </div>
                  )}

                  {showAddModifier && (
                    <div className="flex flex-wrap items-center gap-2 text-xs pb-1">
                      <input
                        type="text"
                        value={newModLabel}
                        onChange={(e) => setNewModLabel(e.target.value)}
                        placeholder="副產品名稱（例：加購冰紅茶、加培根、加起司）"
                        className="w-64 bg-slate-950 border border-emerald-500/70 rounded-lg px-2.5 py-1.5 text-slate-100 placeholder:text-slate-500 focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        value={newModExtra}
                        onChange={(e) => setNewModExtra(e.target.value)}
                        placeholder="加價 ($)"
                        className="w-24 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 font-mono tabular-nums text-slate-100 focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomModifier}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                      >
                        新增選項
                      </button>
                    </div>
                  )}

                  <div className="text-[11px] text-slate-400">
                    點下方各餐點卡片的 <span className="text-emerald-400 font-semibold">「副產品打✓」</span> 或 <span className="text-amber-300 font-semibold">「編輯」</span>，即可逐一勾選該產品要提供給客戶的副產品選項（未打 ✓ 自動對客戶隱藏）。
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {allModifiers.map((mod, idx) => {
                      const isEditingThis = editingModIdx === idx;
                      return (
                        <button
                          key={`${mod.label}-${idx}`}
                          type="button"
                          onClick={() => handleStartEditModifier(idx)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            isEditingThis
                              ? 'bg-amber-600/30 border-amber-400 text-amber-100 font-semibold'
                              : 'bg-slate-950 border-amber-700/50 text-amber-200 hover:border-amber-400'
                          }`}
                        >
                          <Pencil className="w-3 h-3 text-amber-400" />
                          <span>{mod.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* High-Speed POS Touch Menu Grid */}
          {filteredMenu.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
              找不到符合條件的早餐品項，請切換分類或點擊上方「自建菜單」新增。
            </div>
          ) : (
            <div
              className={`bf-pos-menu-scroll bf-card-scroll-area ${
                isTopCardsHidden ? 'max-h-[76dvh] sm:max-h-[76vh]' : 'max-h-[64dvh] sm:max-h-[62vh]'
              } min-h-[300px] bf-scroll-y pr-1`}
            >
              {crudMode && (
                <div className="flex items-center justify-between gap-2 pb-1.5 text-[11px] text-amber-300/90">
                  <span className="inline-flex items-center gap-1.5">
                    <GripVertical className="w-3.5 h-3.5 shrink-0" />
                    <span>拖曳模式已啟用：拖拉卡片（或手機按住左上角拖曳圖示）即可自由調整排序</span>
                  </span>
                </div>
              )}
              <div className="bf-pos-menu-grid pt-1" data-mobile-cols={mobilePhotoCols}>
              {filteredMenu.map((dish) => {
                const stockWarn = getDishStockWarning(dish, ingredients);
                const disabled = !dish.available || stockWarn.outOfStock;
                const photoUrl = fallbackPhotoIds[dish.id]
                  ? getDefaultBreakfastDishImage(dish)
                  : resolveBreakfastDishImage(dish);
                const isDragging = draggingDishId === dish.id;
                const isDragOver = dragOverDishId === dish.id && draggingDishId !== dish.id;
                const visibleSubCount = allModifiers.filter((m) =>
                  getEffectiveDishSubProducts(dish).includes(m.label)
                ).length;
                const isCaptureLiveOnCard =
                  Boolean(meetZoomCapture.stream) &&
                  (liveCardMode === 'all' ||
                    (liveCardMode === 'selected' && liveTargetDishIds.includes(dish.id)));
                const hasDishOwnVideo = Boolean(
                  autoPlayDishVideos && (dish.liveVideoUrl?.trim() || dish.lightBoxVideoId)
                );
                const showLiveVideoInCard = isCaptureLiveOnCard || hasDishOwnVideo;

                return (
                  <div
                    key={dish.id}
                    data-dish-id={dish.id}
                    draggable={crudMode}
                    onDragStart={(e) => {
                      if (!crudMode) return;
                      setDraggingDishId(dish.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', dish.id);
                    }}
                    onDragOver={(e) => {
                      if (!crudMode || !draggingDishId) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverDishId !== dish.id) setDragOverDishId(dish.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverDishId === dish.id) setDragOverDishId(null);
                    }}
                    onDrop={(e) => {
                      if (!crudMode) return;
                      e.preventDefault();
                      const sourceId =
                        draggingDishId || e.dataTransfer.getData('text/plain');
                      if (sourceId && sourceId !== dish.id) {
                        onReorderMenuItems?.(sourceId, dish.id);
                      }
                      setDraggingDishId(null);
                      setDragOverDishId(null);
                    }}
                    onDragEnd={() => {
                      setDraggingDishId(null);
                      setDragOverDishId(null);
                    }}
                    className={`rounded-xl border overflow-hidden flex flex-col justify-between transition-all ${
                      isDragging
                        ? 'opacity-55 scale-[0.98] ring-2 ring-amber-400/80 border-amber-400 bg-slate-950'
                        : isDragOver
                          ? 'ring-2 ring-emerald-400 border-emerald-400 bg-slate-900'
                          : disabled
                            ? 'bg-slate-950/40 border-slate-800/60 opacity-60'
                            : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="relative flex-1 flex flex-col">
                      {crudMode && (
                        <button
                          type="button"
                          title="按住拖曳調整餐點順序"
                          aria-label={`拖曳調整 ${dish.name} 順序`}
                          onTouchStart={(e) => {
                            e.stopPropagation();
                            setDraggingDishId(dish.id);
                          }}
                          onTouchMove={(e) => {
                            if (!draggingDishId) return;
                            const touch = e.touches[0];
                            if (!touch) return;
                            const el = document
                              .elementFromPoint(touch.clientX, touch.clientY)
                              ?.closest('[data-dish-id]') as HTMLElement | null;
                            const targetId = el?.getAttribute('data-dish-id') || null;
                            setDragOverDishId(
                              targetId && targetId !== draggingDishId ? targetId : null
                            );
                          }}
                          onTouchEnd={(e) => {
                            e.stopPropagation();
                            if (
                              draggingDishId &&
                              dragOverDishId &&
                              draggingDishId !== dragOverDishId
                            ) {
                              onReorderMenuItems?.(draggingDishId, dragOverDishId);
                            }
                            setDraggingDishId(null);
                            setDragOverDishId(null);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="absolute top-2 left-2 z-20 inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md bg-slate-950/85 hover:bg-amber-600/90 border border-slate-700/90 hover:border-amber-400 text-slate-200 hover:text-white text-[10px] font-semibold cursor-grab active:cursor-grabbing touch-none shadow"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                          <span>拖曳</span>
                        </button>
                      )}

                      {showLiveVideoInCard && !crudMode && (
                        <span className="absolute top-2 left-2 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600/90 text-white text-[10px] font-extrabold tracking-wide shadow pointer-events-none">
                          <Radio className="w-3 h-3" />
                          <span>{isCaptureLiveOnCard ? 'LIVE 直播中' : '影片播放'}</span>
                        </span>
                      )}

                      <div className="absolute top-2 right-2 z-20 flex items-center gap-1">
                        {meetZoomCapture.stream && liveCardMode === 'selected' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleDishLiveTarget(dish.id);
                            }}
                            title={
                              isCaptureLiveOnCard
                                ? '取消此卡片直播並恢復相片'
                                : '將現場鏡頭或本機直播套用到此卡片'
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-extrabold shadow border cursor-pointer ${
                              isCaptureLiveOnCard
                                ? 'bg-amber-500 border-amber-300 text-slate-950'
                                : 'bg-slate-950/85 hover:bg-emerald-600 border-slate-600 text-slate-100'
                            }`}
                          >
                            <Video className="w-3 h-3" />
                            <span>{isCaptureLiveOnCard ? '取消直播' : '套用直播'}</span>
                          </button>
                        )}

                        {showLiveVideoInCard ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTheaterTarget({
                                dish,
                                useCaptureStream: isCaptureLiveOnCard,
                              });
                            }}
                            title="以 6 吋清晰視窗放大觀看直播並下單"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/75 hover:bg-black/95 text-white text-[10px] font-extrabold shadow border border-white/25 cursor-pointer"
                          >
                            <Maximize2 className="w-3 h-3" />
                            <span>放大</span>
                          </button>
                        ) : (
                          dish.lightBoxVideoId && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPlayingVideo({
                                  mediaId: dish.lightBoxVideoId!,
                                  title: dish.name,
                                });
                              }}
                              title="播放餐點實拍影片"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-rose-600/95 hover:bg-rose-500 text-white text-[11px] font-extrabold shadow-lg border border-white/25 cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-white" />
                              <span>播放影片</span>
                            </button>
                          )
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleOpenDishModifiers(dish)}
                        className="group w-full items-stretch text-left flex-1 flex flex-col cursor-pointer disabled:cursor-not-allowed"
                      >
                        {/* Full-bleed 4:3 Live Video Tile OR Appetizing Salon Photo with Contrast Scrim */}
                        <div className="bf-pos-dish-photo salon-photo-frame relative w-full min-h-[156px] shrink-0 aspect-[4/3] bg-black overflow-hidden">
                          {showLiveVideoInCard ? (
                            <LiveStreamVideoBox
                              stream={isCaptureLiveOnCard ? meetZoomCapture.stream : null}
                              videoUrl={!isCaptureLiveOnCard ? dish.liveVideoUrl : null}
                              lightBoxVideoId={!isCaptureLiveOnCard ? dish.lightBoxVideoId : null}
                              muted
                              objectFit="cover"
                              className="w-full h-full"
                              title={dish.name}
                            />
                          ) : (
                            <img
                              src={photoUrl}
                              alt={dish.name}
                              referrerPolicy="no-referrer"
                              onError={() => {
                                if (!fallbackPhotoIds[dish.id]) {
                                  setFallbackPhotoIds((prev) => ({ ...prev, [dish.id]: true }));
                                }
                              }}
                              className="salon-photo-img w-full h-full block object-cover group-hover:scale-[1.04]"
                            />
                          )}
                          <div className="bf-photo-scrim absolute inset-x-0 bottom-0 h-16 pointer-events-none" />
                          <div className="bf-photo-overlay absolute inset-x-3 bottom-2 flex items-baseline justify-between gap-2">
                            <span className="text-base font-bold font-mono tabular-nums text-emerald-300 drop-shadow">
                              NT$ {dish.price}
                            </span>
                            {stockWarn.outOfStock ? (
                              <span className="text-[11px] font-semibold text-rose-300 drop-shadow">
                                缺料：{stockWarn.missingNames[0]}
                              </span>
                            ) : stockWarn.lowStock ? (
                              <span className="text-[11px] font-semibold text-amber-300 drop-shadow">
                                食材偏低
                              </span>
                            ) : !dish.available ? (
                              <span className="text-[11px] font-semibold text-slate-300 drop-shadow">
                                今日售完
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-200/90 drop-shadow">
                                點擊加入
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Clean Unboxed Metadata + Title (Cost & Margin captions removed) */}
                        <div className="p-3 space-y-1">
                          <div className="text-[11px] text-slate-400 flex items-center justify-between gap-2">
                            <span className="truncate">
                              {dish.category} · {dish.station === 'DRINK' ? '飲品吧' : '煎台'}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-slate-100 leading-snug line-clamp-2">
                            {dish.name}
                          </div>
                        </div>
                      </button>
                    </div>

                    <div className="px-3 pb-3 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-1.5">
                      {crudMode ? (
                        <div className="flex items-center gap-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleOpenEditDish(dish)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-amber-950/50 hover:bg-amber-900/60 border border-amber-700/60 text-amber-200 rounded cursor-pointer"
                            title="修改餐點內容、副產品選項與免費圖片"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>編輯</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenDishModifiers(dish, true)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-700/60 text-emerald-200 rounded cursor-pointer"
                            title="勾選打 ✓ 設定此產品提供給客戶的副產品選項（未勾選隱藏）"
                          >
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            <span>
                              副產品({getEffectiveDishSubProducts(dish).length})
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateMenuItem?.(dish.id)}
                            className="p-1.5 text-sky-300 hover:text-white bg-sky-950/50 hover:bg-sky-600 border border-sky-700/60 rounded transition-colors cursor-pointer"
                            title="複製此品項"
                            aria-label={`複製 ${dish.name}`}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleMenuItem(dish.id)}
                            className="px-2 py-1 text-[11px] bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded cursor-pointer"
                          >
                            {dish.available ? '設售完' : '上架'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMenuItem(dish.id)}
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                            title="刪除此品項"
                            aria-label={`刪除 ${dish.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500 truncate">
                          {disabled
                            ? '暫停供應'
                            : visibleSubCount > 0
                              ? `可選副產品 (${visibleSubCount})`
                              : '現點現做'}
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleOpenDishModifiers(dish)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>加點</span>
                      </button>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}

          {/* Quick Jump Bar when Cart has items (All Viewports) */}
          {cartLines.length > 0 && (
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
              <div className="text-xs min-w-0">
                <div className="text-slate-400">
                  已點 <span className="font-mono font-bold text-slate-100">{cartLines.reduce((s, l) => s + l.qty, 0)}</span> 份 · {tableLabel}
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-emerald-400">
                  NT$ {finalTotal.toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectCompactView('cart')}
                className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                前往點餐明細 →
              </button>
            </div>
          )}
        </div>

        {/* Right: Exclusive Operations Panel (點餐明細 / 結帳訂單明細 / 暫存掛單) */}
        <div
          className={`bf-pos-split-side-4 bf-pos-bottom-fill-side space-y-3 ${
            compactPanel !== 'right' ? 'bf-pos-panel-hidden-compact' : ''
          } ${
            activeMobileView === 'menu' || activeMobileView === 'dining'
              ? 'bf-pos-mobile-hidden'
              : ''
          }`}
        >
          {/* Unified Responsive Right-Panel Tab Switcher (collapsible via V button; hidden on Mobile < 768px because fixed top bar already switches these tabs) */}
          {!hideRightTabBar && (
          <div className="bf-pos-right-tab-bar grid grid-cols-3 gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setRightPanelTab('cart')}
              className={`py-2 px-2 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                rightPanelTab === 'cart'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              點餐明細 ({cartLines.reduce((s, l) => s + l.qty, 0)})
            </button>
            <button
              type="button"
              onClick={() => setRightPanelTab('settled')}
              className={`py-2 px-2 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                rightPanelTab === 'settled'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              結帳明細 ({settledTickets.length})
            </button>
            <button
              type="button"
              onClick={() => setRightPanelTab('held')}
              className={`py-2 px-2 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                rightPanelTab === 'held'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              掛單 ({heldOrders.length})
            </button>
          </div>
          )}

          {rightPanelTab === 'cart' && (
          <div className="bf-pos-bottom-fill-card bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <ShoppingBag className="w-4 h-4 text-emerald-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-100 truncate">
                  點餐明細 · {tableLabel}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {cartLines.reduce((s, l) => s + l.qty, 0)} 份
                </span>
              </div>
            </div>

            {/* Synced Customer Info Summary inside Cart (內用 / 外用 / 預約自取) */}
            <div className="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>訂餐資訊 · {orderType === '外帶' ? '外用' : orderType}</span>
                {orderType === '預約自取' && (
                  <span className="text-emerald-400 font-medium truncate max-w-[160px]">{tableLabel}</span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <User className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="姓名"
                    aria-label="點餐明細顧客姓名"
                    className="w-full bg-slate-900 border border-slate-800 rounded-md pl-7 pr-2 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="relative">
                  <Phone className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    maxLength={12}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(formatTaiwanPhoneInput(e.target.value))}
                    placeholder="0912-345-678"
                    aria-label="點餐明細聯絡手機"
                    className={`w-full bg-slate-900 border rounded-md pl-7 pr-2 py-1.5 text-xs font-mono tabular-nums text-slate-100 placeholder:text-slate-500 focus:outline-none ${
                      customerPhone && isValidTaiwanMobile(customerPhone)
                        ? 'border-emerald-600/70 focus:border-emerald-500'
                        : 'border-slate-800 focus:border-emerald-500'
                    }`}
                  />
                </div>
              </div>
              <div className="relative">
                <FileText className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="備註（醬油膏分開、不要胡椒...）"
                  aria-label="點餐明細備註"
                  className="w-full bg-slate-900 border border-slate-800 rounded-md pl-7 pr-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {cartLines.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-lg">
                請點選左側早餐品項加入點餐單
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto bf-scroll-y pr-1">
                {cartLines.map((line) => {
                  const matchedDish = menuItemById.get(line.itemId);
                  const thumbUrl = resolveBreakfastDishImage({
                    category: line.category,
                    name: line.name,
                    imageUrl: matchedDish?.imageUrl,
                  });
                  return (
                    <div
                      key={line.lineId}
                      className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={thumbUrl}
                          alt={line.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-md object-cover shrink-0 border border-slate-800"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate">{line.name}</div>
                          {line.modifiers.length > 0 && (
                            <div className="text-[11px] text-amber-300 mt-0.5 truncate">
                              {line.modifiers.join(' · ')}
                            </div>
                          )}
                          <div className="font-mono tabular-nums text-emerald-400 mt-0.5">
                            NT$ {((line.unitPrice + line.extraPrice) * line.qty).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAdjustQty(line.lineId, -1)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center font-mono tabular-nums font-bold">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjustQty(line.lineId, 1)}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quick Discount Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate-400">整單優惠折扣</div>
              <div className="grid grid-cols-5 gap-1">
                {DISCOUNT_PRESETS.map((d, idx) => (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => setDiscountPresetIdx(idx)}
                    className={`py-1.5 px-1 rounded text-[11px] font-medium whitespace-nowrap cursor-pointer border ${
                      discountPresetIdx === idx
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 font-semibold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Discount applied above; note is synced in the customer form */}

            {/* Totals & Action Buttons */}
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>小計</span>
                  <span className="font-mono tabular-nums">NT$ {subtotal.toLocaleString()}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-amber-300">
                    <span>折扣（{discountPreset.label}）</span>
                    <span className="font-mono tabular-nums">-NT$ {discountAmount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-semibold text-slate-200">應收總金額</span>
                  <span className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
                    NT$ {finalTotal.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={cartLines.length === 0}
                  onClick={handleOpenInstantCheckout}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>直接收銀結帳並送廚房</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={cartLines.length === 0}
                    onClick={handleSendToKitchenUnpaid}
                    className="py-2.5 px-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 font-semibold text-xs rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    先送廚房（餐後結）
                  </button>
                  <button
                    type="button"
                    disabled={cartLines.length === 0}
                    onClick={handleHoldCurrentCart}
                    className="py-2.5 px-3 bg-slate-950 hover:bg-slate-800 border border-slate-800 disabled:opacity-40 text-slate-300 font-semibold text-xs rounded-lg flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <PauseCircle className="w-3.5 h-3.5 text-amber-400" />
                    <span>暫存掛單</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          )}

          {/* Held Orders Queue Tab */}
          {rightPanelTab === 'held' && (
            <div className="bf-pos-bottom-fill-card bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>暫存掛單（{heldOrders.length} 筆待取回）</span>
                </div>
              </div>
              {heldOrders.length === 0 ? (
                <div className="py-8 text-center text-[11px] text-slate-500 border border-dashed border-slate-800 rounded-lg">
                  目前無暫存掛單；點餐明細按「暫存掛單」可暫時保留訂單
                </div>
              ) : (
              <div className="bf-pos-mobile-unclamp space-y-2 max-h-[52vh] overflow-y-auto bf-scroll-y pr-1">
                {heldOrders.map((h) => {
                  const total = h.lines.reduce((s, l) => s + (l.unitPrice + l.extraPrice) * l.qty, 0);
                  return (
                    <div
                      key={h.id}
                      className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-100 truncate">
                          {h.tableLabel}
                          {h.customerName ? ` · ${h.customerName}` : ''} · {h.lines.reduce((s, l) => s + l.qty, 0)} 份
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-400 truncate">
                          NT$ {total.toLocaleString()}
                          {h.customerPhone ? ` · ${h.customerPhone}` : ''} · {new Date(h.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            handleRecall(h.id);
                            setRightPanelTab('cart');
                          }}
                          className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded text-[11px] cursor-pointer"
                        >
                          取回
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHeldOrder(h.id)}
                          className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
            </div>
          )}

          {/* Settled Checkout Order Details Panel (結帳訂單明細) */}
          {rightPanelTab === 'settled' && (
          <div className="bf-pos-bottom-fill-card bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5 min-w-0">
                <Receipt className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">結帳訂單明細（{settledTickets.length} 筆）</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-300">
                  累計 NT$ {settledRevenueTotal.toLocaleString()}
                </span>
              </div>
            </div>

            {settledTickets.length === 0 ? (
              <div className="py-5 text-center text-[11px] text-slate-500 border border-dashed border-slate-800 rounded-lg">
                尚無已結帳訂單，完成收銀結帳後將即時顯示訂單明細
              </div>
            ) : (
              <div className="bf-pos-mobile-unclamp space-y-2 max-h-64 overflow-y-auto bf-scroll-y pr-1">
                {settledTickets.map((t) => {
                  const isExpanded = expandedSettledId === t.id;
                  const itemQty = t.lines.reduce((s, l) => s + l.qty, 0);
                  return (
                    <div
                      key={t.id}
                      className="rounded-lg bg-slate-950 border border-slate-800 overflow-hidden text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedSettledId(isExpanded ? null : t.id)}
                        className="w-full p-2.5 text-left hover:bg-slate-900/60 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-mono tabular-nums font-bold text-emerald-400 shrink-0">
                              #{String(t.queueNo).padStart(3, '0')}
                            </span>
                            <span className="font-semibold text-slate-100 truncate">
                              {t.tableLabel}
                            </span>
                            <span className="text-[10px] text-slate-500 shrink-0">
                              {t.orderType === '外帶' ? '外用' : t.orderType}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono tabular-nums font-bold text-emerald-400">
                              NT$ {t.totalAmount.toLocaleString()}
                            </span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                                isExpanded ? 'rotate-180 text-emerald-400' : ''
                              }`}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-slate-400">
                          <span className="truncate">
                            {t.customerName ? `${t.customerName}` : `${itemQty} 份餐點`}
                            {t.customerPhone ? ` · ${t.customerPhone}` : ''}
                          </span>
                          <span className="font-mono tabular-nums shrink-0 text-slate-500">
                            {t.paymentMethod || '現金'} ·{' '}
                            {new Date(t.paidAt || t.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="px-2.5 pb-2.5 pt-2 border-t border-slate-800/80 space-y-2 bg-slate-900/40">
                          <div className="space-y-1">
                            {t.lines.map((l) => (
                              <div key={l.lineId} className="flex items-start justify-between gap-2 text-[11px]">
                                <div className="min-w-0">
                                  <div className="text-slate-200 font-medium">
                                    {l.name} × {l.qty}
                                  </div>
                                  {l.modifiers.length > 0 && (
                                    <div className="text-[10px] text-amber-300 truncate">
                                      {l.modifiers.join(' · ')}
                                    </div>
                                  )}
                                </div>
                                <span className="font-mono tabular-nums text-slate-300 shrink-0">
                                  ${((l.unitPrice + l.extraPrice) * l.qty).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>

                          {t.discountAmount > 0 && (
                            <div className="flex justify-between text-[11px] text-amber-300 pt-1 border-t border-slate-800/60">
                              <span>折扣（{t.discountLabel}）</span>
                              <span className="font-mono tabular-nums">
                                -NT$ {t.discountAmount.toLocaleString()}
                              </span>
                            </div>
                          )}

                          {t.note && (
                            <div className="text-[11px] text-amber-300/90">備註：{t.note}</div>
                          )}

                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/60 text-[11px]">
                            <span className="text-slate-400 font-mono tabular-nums">
                              {t.paymentMethod === '現金'
                                ? `實收 $${(t.cashReceived ?? t.totalAmount).toLocaleString()} · 找零 $${(t.cashChange ?? 0).toLocaleString()}`
                                : `付款：${t.paymentMethod || '現金'}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => setDetailTicket(t)}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold cursor-pointer"
                            >
                              完整明細
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>
      </div>

      {/* Instant Cash Register Checkout Modal */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bf-scroll-y bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-100">櫃檯快速收銀結帳</h3>
                <div className="text-xs text-slate-400 mt-0.5">
                  {orderType === '外帶' ? '外用' : orderType} · {tableLabel} · {cartLines.reduce((s, l) => s + l.qty, 0)} 份餐點
                </div>
                {(customerName.trim() || customerPhone.trim() || orderNote.trim()) && (
                  <div className="text-[11px] text-amber-300 mt-1 space-y-0.5">
                    {(customerName.trim() || customerPhone.trim()) && (
                      <div>
                        顧客：{customerName.trim() || '未填姓名'}
                        {customerPhone.trim() ? `（${customerPhone.trim()}）` : ''}
                      </div>
                    )}
                    {orderNote.trim() && <div>備註：{orderNote.trim()}</div>}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setCheckoutModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Itemized Checkout Order Details inside Modal */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1.5 border-b border-slate-800/80">
                <span className="font-semibold text-slate-200">結帳訂單明細</span>
                <span className="font-mono tabular-nums">
                  {cartLines.length} 項 / 共 {cartLines.reduce((s, l) => s + l.qty, 0)} 份
                </span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto bf-scroll-y pr-1">
                {cartLines.map((line) => (
                  <div key={line.lineId} className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-100">
                        {line.name}{' '}
                        <span className="font-mono tabular-nums text-slate-400">
                          (${line.unitPrice + line.extraPrice} × {line.qty})
                        </span>
                      </div>
                      {line.modifiers.length > 0 && (
                        <div className="text-[11px] text-amber-300 truncate">
                          {line.modifiers.join(' · ')}
                        </div>
                      )}
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-slate-200 shrink-0">
                      NT$ {((line.unitPrice + line.extraPrice) * line.qty).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-800/80 space-y-1 font-mono tabular-nums text-[11px]">
                <div className="flex justify-between text-slate-400">
                  <span className="font-sans">商品小計</span>
                  <span>NT$ {subtotal.toLocaleString()}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-amber-300">
                    <span className="font-sans">優惠折扣（{discountPreset.label}）</span>
                    <span>-NT$ {discountAmount.toLocaleString()}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-baseline justify-between">
              <span className="text-xs text-slate-400">本單應收金額</span>
              <span className="text-3xl font-bold font-mono tabular-nums text-emerald-400">
                NT$ {finalTotal.toLocaleString()}
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-slate-400 font-medium">付款方式</div>
              <div className="grid grid-cols-2 gap-2">
                {POS_PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => {
                      setPayMethod(pm);
                      if (pm !== '現金') setCashTenderInput(String(finalTotal));
                    }}
                    className={`py-2.5 px-3 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      payMethod === pm
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
            </div>

            {payMethod === '現金' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">實收現金（快捷面額）</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    收現 NT$ {cashTenderNum.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { label: '剛剛好', val: finalTotal },
                    { label: '$50', val: 50 },
                    { label: '$100', val: 100 },
                    { label: '$500', val: 500 },
                    { label: '$1000', val: 1000 },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={() => setCashTenderInput(String(b.val))}
                      className="py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-mono tabular-nums text-slate-200 cursor-pointer"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={0}
                  value={cashTenderInput}
                  onChange={(e) => setCashTenderInput(e.target.value)}
                  placeholder="輸入客人交付金額"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-emerald-500"
                />
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-400">應找零金額</span>
                  <span
                    className={`text-xl font-bold font-mono tabular-nums ${
                      cashTenderNum < finalTotal ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {cashTenderNum < finalTotal
                      ? `尚差 NT$ ${(finalTotal - cashTenderNum).toLocaleString()}`
                      : `NT$ ${cashChange.toLocaleString()}`}
                  </span>
                </div>
              </div>
            )}

            <input
              type="text"
              value={taxIdInput}
              onChange={(e) => setTaxIdInput(e.target.value)}
              placeholder="統一編號 / 載具條碼（選填）"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
            />

            <button
              type="button"
              disabled={payMethod === '現金' && cashTenderNum < finalTotal}
              onClick={handleConfirmInstantCheckout}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>確認收款結帳 · 自動扣庫存並送廚房出餐</span>
            </button>
          </div>
        </div>
      )}

      {/* Full Settled Order Detail Modal (POS Order Tab) */}
      {detailTicket && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailTicket(null);
          }}
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bf-scroll-y bg-slate-900 border border-slate-700 rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-start justify-between pb-3 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-base font-bold text-slate-100">結帳訂單明細</h3>
                  <span className="font-mono tabular-nums font-bold text-emerald-400">
                    #{String(detailTicket.queueNo).padStart(3, '0')}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                  單號：{detailTicket.id} ·{' '}
                  {new Date(detailTicket.paidAt || detailTicket.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailTicket(null)}
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <div>
                <div className="text-[10px] text-slate-500">用餐類型 / 桌號</div>
                <div className="font-semibold text-slate-100 mt-0.5">
                  {detailTicket.orderType === '外帶' ? '外用' : detailTicket.orderType} · {detailTicket.tableLabel}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">付款方式</div>
                <div className="font-semibold text-emerald-400 mt-0.5">
                  {detailTicket.paymentMethod || '現金'}（已結帳）
                </div>
              </div>
              {(detailTicket.customerName || detailTicket.customerPhone) && (
                <div className="col-span-2">
                  <div className="text-[10px] text-slate-500">顧客姓名 / 手機</div>
                  <div className="text-sky-300 font-medium mt-0.5">
                    {detailTicket.customerName || '未填姓名'}
                    {detailTicket.customerPhone ? ` · ${detailTicket.customerPhone}` : ''}
                  </div>
                </div>
              )}
              {detailTicket.note && (
                <div className="col-span-2">
                  <div className="text-[10px] text-slate-500">訂單備註</div>
                  <div className="text-amber-300 mt-0.5">{detailTicket.note}</div>
                </div>
              )}
              {detailTicket.taxId && (
                <div className="col-span-2">
                  <div className="text-[10px] text-slate-500">統一編號 / 載具</div>
                  <div className="font-mono text-slate-200 mt-0.5">{detailTicket.taxId}</div>
                </div>
              )}
            </div>

            <div className="border border-slate-800 rounded-xl overflow-hidden">
              <div className="max-h-52 overflow-y-auto bf-scroll-y">
                <table className="w-full text-xs text-left">
                  <thead className="sticky top-0 bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2 px-3 font-semibold">品項 / 客製加料</th>
                      <th className="py-2 px-3 font-semibold text-right">單價</th>
                      <th className="py-2 px-3 font-semibold text-right">數量</th>
                      <th className="py-2 px-3 font-semibold text-right">小計</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-slate-200">
                    {detailTicket.lines.map((l) => (
                      <tr key={l.lineId}>
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-100">{l.name}</div>
                          {l.modifiers.length > 0 && (
                            <div className="text-[11px] text-amber-300 mt-0.5">
                              {l.modifiers.join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-400">
                          ${l.unitPrice + l.extraPrice}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{l.qty}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-emerald-400">
                          NT$ {((l.unitPrice + l.extraPrice) * l.qty).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 font-mono tabular-nums">
              <div className="flex justify-between text-slate-400">
                <span className="font-sans">商品小計</span>
                <span>NT$ {detailTicket.subtotal.toLocaleString()}</span>
              </div>
              {detailTicket.discountAmount > 0 && (
                <div className="flex justify-between text-amber-300">
                  <span className="font-sans">優惠折扣（{detailTicket.discountLabel}）</span>
                  <span>-NT$ {detailTicket.discountAmount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-emerald-400 pt-1.5 border-t border-slate-800">
                <span className="font-sans text-slate-100">實收總計</span>
                <span>NT$ {detailTicket.totalAmount.toLocaleString()}</span>
              </div>
              {detailTicket.paymentMethod === '現金' && (
                <div className="flex justify-between text-[11px] text-slate-400 pt-1">
                  <span className="font-sans">實收現金 / 應找零</span>
                  <span>
                    NT$ {(detailTicket.cashReceived ?? detailTicket.totalAmount).toLocaleString()} ／ 找零 NT${' '}
                    {(detailTicket.cashChange ?? 0).toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDetailTicket(null)}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold rounded-lg cursor-pointer"
            >
              關閉明細
            </button>
          </div>
        </div>
      )}

      {/* Edit Menu Dish Modal (Only reachable in CRUD Mode) */}
      {crudMode && editingDishId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingDishId(null);
          }}
        >
          <form
            onSubmit={handleSaveEditDish}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bf-scroll-y bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-slate-100">修改餐點品項與免費圖片</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingDishId(null)}
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label className="block text-slate-400 mb-1">餐點分類</label>
                <EditableSelect
                  ariaLabel="修改餐點分類"
                  value={editDishCategory}
                  onChange={setEditDishCategory}
                  options={allMenuCategories}
                  onAddOption={handleAddCustomCategory}
                  onEditOption={handleEditMenuCategory}
                  onDeleteOption={handleDeleteMenuCategory}
                  addOptionLabel="＋ 手動增訂新分類..."
                  editOptionLabel="✎ 修改目前分類..."
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-slate-400 mb-1">餐點名稱</label>
                <input
                  type="text"
                  value={editDishName}
                  onChange={(e) => setEditDishName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-slate-400 mb-1">售價 (NT$)</label>
                <input
                  type="number"
                  min={1}
                  value={editDishPrice}
                  onChange={(e) => setEditDishPrice(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono tabular-nums text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-slate-400 mb-1">出餐工作站</label>
                <select
                  value={editDishStation}
                  onChange={(e) => setEditDishStation(e.target.value as KitchenStation)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="GRILL">煎台熱食</option>
                  <option value="DRINK">飲品吧台</option>
                </select>
              </div>
              <div className="sm:col-span-5">
                <label className="block text-slate-400 mb-1">主要扣料食材</label>
                <EditableSelect
                  ariaLabel="修改主要扣料食材"
                  value={editDishIngId}
                  onChange={setEditDishIngId}
                  options={ingredients.map((ing) => ({
                    value: ing.id,
                    label: `扣料：${ing.name}`,
                    editValue: ing.name,
                  }))}
                  onAddOption={(ingName) => {
                    const newId = handleQuickAddBomIngredient(ingName);
                    if (typeof newId === 'string') {
                      setEditDishIngId(newId);
                      return newId;
                    }
                  }}
                  onEditOption={(ingId, newName) => {
                    onRenameIngredient?.(ingId, newName);
                    return ingId;
                  }}
                  addOptionLabel="＋ 手動增訂新食材..."
                  editOptionLabel="✎ 修改目前食材名稱..."
                  addPlaceholder="新食材名稱（例：蘿蔔糕）"
                  editPlaceholder="修改食材名稱"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-slate-400 mb-1">每份扣料量</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  value={editDishIngQty}
                  onChange={(e) => setEditDishIngQty(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono tabular-nums text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Per-Dish Sub-Products Check-V Selector (Unchecked options are hidden from customers) */}
            <div className="pt-2 border-t border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-100">
                    此產品提供之副產品／加購選項（打 ✓ 開放給客戶選，未勾選對客戶隱藏）
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    已打 ✓ 開放 {editDishAllowedModifiers.length} 項；未勾選的選項不會出現在客戶點餐畫面。
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setEditDishAllowedModifiers(allModifiers.map((m) => m.label))
                    }
                    className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                  >
                    全選
                  </button>
                  <span className="text-slate-600">·</span>
                  <button
                    type="button"
                    onClick={() => setEditDishAllowedModifiers([])}
                    className="text-slate-400 hover:text-slate-200 font-semibold cursor-pointer"
                  >
                    全不選
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {allModifiers.map((mod, idx) => {
                  const checked = editDishAllowedModifiers.includes(mod.label);
                  return (
                    <button
                      key={`edit-dish-mod-${mod.label}-${idx}`}
                      type="button"
                      onClick={() =>
                        setEditDishAllowedModifiers((prev) =>
                          prev.includes(mod.label)
                            ? prev.filter((l) => l !== mod.label)
                            : [...prev, mod.label]
                        )
                      }
                      aria-pressed={checked}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-emerald-600 border-emerald-400 text-white font-bold shadow-sm'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-4 h-4 rounded border shrink-0 ${
                          checked
                            ? 'bg-white border-white text-emerald-700'
                            : 'bg-slate-900 border-slate-600 text-transparent'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span>{mod.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Add Custom Sub-Product or Import Existing Menu Dish as Sub-Product */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={quickSubProductLabel}
                  onChange={(e) => setQuickSubProductLabel(e.target.value)}
                  placeholder="新增副產品（例：加購冰紅茶、加卡啦雞）"
                  className="flex-1 min-w-[160px] bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="number"
                  min={0}
                  value={quickSubProductExtra}
                  onChange={(e) => setQuickSubProductExtra(e.target.value)}
                  placeholder="加價$"
                  className="w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const label = ensureSubProductOption(
                      quickSubProductLabel,
                      Number(quickSubProductExtra) || 0
                    );
                    if (label) {
                      setEditDishAllowedModifiers((prev) =>
                        prev.includes(label) ? prev : [...prev, label]
                      );
                      setQuickSubProductLabel('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer whitespace-nowrap"
                >
                  ＋ 新增並打 ✓
                </button>
                <select
                  value=""
                  onChange={(e) => {
                    const targetDish = menuItems.find((m) => m.id === e.target.value);
                    if (!targetDish) return;
                    const label = ensureSubProductOption(
                      `加購${targetDish.name}`,
                      targetDish.price
                    );
                    if (label) {
                      setEditDishAllowedModifiers((prev) =>
                        prev.includes(label) ? prev : [...prev, label]
                      );
                    }
                  }}
                  aria-label="帶入店內品項作為副產品選項"
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value="">＋ 帶入店內品項當副產品...</option>
                  {menuItems
                    .filter((m) => m.id !== editingDishId)
                    .map((m) => (
                      <option key={`import-sub-${m.id}`} value={m.id}>
                        {m.category}｜{m.name} (+${m.price})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2">
              {onOpenLightBoxForDishPhoto && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5A93B]/40 bg-[#15181F] px-3 py-2">
                  <span className="text-[11px] font-semibold text-[#F3F4F6]">
                    使用「光匣」4:3 正中比例重拍此道餐點封面
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLightBoxForDishPhoto((dataUrl) => setEditDishImageUrl(dataUrl))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>光匣拍攝菜品照</span>
                  </button>
                </div>
              )}
              <FreeImageSearchPicker
                value={editDishImageUrl}
                onChange={setEditDishImageUrl}
                defaultQuery={editDishName || editDishCategory}
                onUploadFile={handleUploadEditDishPhoto}
              />

              <div className="pt-2 border-t border-slate-800/80 space-y-1">
                <label className="block text-[11px] font-bold text-emerald-300">
                  產品直播／影片網址（選填 · 支援 YouTube Live / MP4，相片框直接播影片）
                </label>
                <input
                  type="url"
                  value={editDishLiveVideoUrl}
                  onChange={(e) => setEditDishLiveVideoUrl(e.target.value)}
                  placeholder="例：https://www.youtube.com/live/xxxx 或 .mp4 影片網址（留空顯示相片）"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setEditingDishId(null)}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>儲存餐點修改</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dish Sub-Products & Quick Modifiers Popup (Appears on click, auto-hides on confirm) */}
      {pendingDishForModifiers && (() => {
        const dish = menuItemById.get(pendingDishForModifiers.id) ?? pendingDishForModifiers;
        const dishPhoto = fallbackPhotoIds[dish.id]
          ? getDefaultBreakfastDishImage(dish)
          : resolveBreakfastDishImage(dish);
        const currentDishAllowedList = getEffectiveDishSubProducts(dish);
        const visibleModifiers = allModifiers.filter((m) =>
          currentDishAllowedList.includes(m.label)
        );
        const selectedExtra = selectedModifiers.reduce((sum, label) => {
          const found = allModifiers.find((m) => m.label === label);
          return sum + (found ? found.extra : 0);
        }, 0);
        const unitTotal = dish.price + selectedExtra;
        const lineSubtotal = unitTotal * pendingDishQty;

        const handleToggleDishAllowedModifierInPopup = (label: string) => {
          if (!onUpdateMenuItem) return;
          const exists = currentDishAllowedList.includes(label);
          const nextAllowed = exists
            ? currentDishAllowedList.filter((l) => l !== label)
            : [...currentDishAllowedList, label];
          onUpdateMenuItem(dish.id, { allowedModifiers: nextAllowed });
          if (exists) {
            setSelectedModifiers((prev) => prev.filter((l) => l !== label));
          }
        };

        const handleSetAllDishSubProducts = (nextAllowed: string[]) => {
          if (!onUpdateMenuItem) return;
          onUpdateMenuItem(dish.id, { allowedModifiers: nextAllowed });
          setSelectedModifiers((prev) => prev.filter((l) => nextAllowed.includes(l)));
        };

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="副產品與客製加選"
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleCloseDishModifiers();
            }}
          >
            <div className="w-full sm:max-w-lg bg-slate-900 border-t sm:border border-slate-700 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
              {/* Scrollable Body: Large 4:3 Product Photo + Dish Info + Sub-Products/Modifiers + Quantity (Tap photo or blank area to toggle smooth eased scroll bottom <-> top) */}
              <div
                ref={dishPopupScrollRef}
                onPointerDown={(e) => {
                  dishPopupPointerStartRef.current = { x: e.clientX, y: e.clientY };
                }}
                onTouchMove={cancelDishPopupScrollAnim}
                onWheel={cancelDishPopupScrollAnim}
                onClick={handleToggleDishPopupScroll}
                onScroll={(e) => {
                  if (dishPopupScrollRafRef.current !== null) return;
                  const el = e.currentTarget;
                  const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
                  setDishPopupAtBottom(maxScroll > 8 && el.scrollTop >= maxScroll - 24);
                }}
                className="overflow-y-auto bf-scroll-y flex-1 cursor-pointer overscroll-contain"
              >
                {/* Enlarged Full-Width 4:3 Product Photo */}
                <div className="relative w-full aspect-[4/3] bg-slate-950 overflow-hidden select-none">
                  <img
                    src={dishPhoto}
                    alt={dish.name}
                    referrerPolicy="no-referrer"
                    onError={() => {
                      if (!fallbackPhotoIds[dish.id]) {
                        setFallbackPhotoIds((prev) => ({ ...prev, [dish.id]: true }));
                      }
                    }}
                    className="w-full h-full block object-cover"
                  />
                  <div className="bf-photo-scrim absolute inset-x-0 bottom-0 h-20 pointer-events-none" />
                  <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-slate-950/65 backdrop-blur-xs border border-white/15 text-[10px] font-medium text-white/90 pointer-events-none">
                    {dishPopupAtBottom ? '再點空白處回最上面 ↑' : '點圖片／空白處直達下方 ↓'}
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseDishModifiers}
                    aria-label="關閉客製加料選單"
                    className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-slate-950/75 hover:bg-slate-900 border border-white/20 text-white flex items-center justify-center shadow-lg cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="bf-photo-overlay absolute inset-x-4 bottom-3 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-200/90 drop-shadow">
                        {dish.category} · {dish.station === 'DRINK' ? '飲品吧' : '煎台'}
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-white leading-tight drop-shadow truncate">
                        {dish.name}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-bold font-mono tabular-nums text-emerald-300 drop-shadow">
                        NT$ {dish.price}
                      </div>
                      {selectedExtra > 0 && (
                        <div className="text-[11px] font-mono tabular-nums font-semibold text-amber-300 drop-shadow">
                          + 加選 NT$ {selectedExtra}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Sub-Products / Quick Modifiers Picker + Quantity */}
                <div className="p-5 space-y-4 text-xs">
                  {(editingDishModifiersInPopup || visibleModifiers.length > 0 || crudMode) && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-200">
                          {editingDishModifiersInPopup
                            ? '勾選此產品提供之副產品選項（打 ✓ 才顯示，未選對客戶隱藏）'
                            : visibleModifiers.length > 0
                              ? '副產品與客製加選（點擊選擇，選完按確認加入）'
                              : '此產品未勾選副產品選項（營業頁面將隱藏此區塊）'}
                        </span>
                        <div className="flex items-center gap-3">
                          {crudMode && onUpdateMenuItem && (
                            <button
                              type="button"
                              onClick={() => setEditingDishModifiersInPopup((v) => !v)}
                              className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap cursor-pointer ${
                                editingDishModifiersInPopup
                                  ? 'text-emerald-400 hover:text-emerald-300'
                                  : 'text-amber-300 hover:text-amber-200'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>
                                {editingDishModifiersInPopup ? '預覽客戶畫面' : '設定副產品打✓'}
                              </span>
                            </button>
                          )}
                          {!editingDishModifiersInPopup && selectedModifiers.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedModifiers([])}
                              className="text-amber-300 hover:text-amber-200 font-semibold whitespace-nowrap cursor-pointer"
                            >
                              清除已選 ({selectedModifiers.length})
                            </button>
                          )}
                        </div>
                      </div>

                      {editingDishModifiersInPopup ? (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>
                              已開放給客戶：{currentDishAllowedList.length} / {allModifiers.length} 項
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleSetAllDishSubProducts(allModifiers.map((m) => m.label))
                                }
                                className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                              >
                                全選
                              </button>
                              <span className="text-slate-600">·</span>
                              <button
                                type="button"
                                onClick={() => handleSetAllDishSubProducts([])}
                                className="text-slate-400 hover:text-slate-200 font-semibold cursor-pointer"
                              >
                                全部隱藏
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {allModifiers.map((mod, idx) => {
                              const checked = currentDishAllowedList.includes(mod.label);
                              return (
                                <button
                                  key={`popup-cfg-${mod.label}-${idx}`}
                                  type="button"
                                  onClick={() => handleToggleDishAllowedModifierInPopup(mod.label)}
                                  aria-pressed={checked}
                                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                                    checked
                                      ? 'bg-emerald-600 border-emerald-400 text-white font-bold shadow-sm'
                                      : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-600 hover:text-slate-200'
                                  }`}
                                >
                                  <span
                                    className={`inline-flex items-center justify-center w-4 h-4 rounded border shrink-0 ${
                                      checked
                                        ? 'bg-white border-white text-emerald-700'
                                        : 'bg-slate-900 border-slate-600 text-transparent'
                                    }`}
                                  >
                                    {checked && <Check className="w-3 h-3 stroke-[3]" />}
                                  </span>
                                  <span>{mod.label}</span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Quick Add New Sub-Product or Import Existing Menu Item Directly */}
                          <div className="pt-2 border-t border-slate-800/80 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={quickSubProductLabel}
                                onChange={(e) => setQuickSubProductLabel(e.target.value)}
                                placeholder="新增副產品（例：加購冰紅茶、加培根）"
                                className="flex-1 min-w-[140px] bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                              />
                              <input
                                type="number"
                                min={0}
                                value={quickSubProductExtra}
                                onChange={(e) => setQuickSubProductExtra(e.target.value)}
                                placeholder="加價$"
                                className="w-18 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-emerald-500"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const label = ensureSubProductOption(
                                    quickSubProductLabel,
                                    Number(quickSubProductExtra) || 0
                                  );
                                  if (label && onUpdateMenuItem) {
                                    const nextAllowed = currentDishAllowedList.includes(label)
                                      ? currentDishAllowedList
                                      : [...currentDishAllowedList, label];
                                    onUpdateMenuItem(dish.id, { allowedModifiers: nextAllowed });
                                    setQuickSubProductLabel('');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer whitespace-nowrap"
                              >
                                ＋ 新增並打 ✓
                              </button>
                            </div>
                            <select
                              value=""
                              onChange={(e) => {
                                const targetDish = menuItems.find((m) => m.id === e.target.value);
                                if (!targetDish || !onUpdateMenuItem) return;
                                const label = ensureSubProductOption(
                                  `加購${targetDish.name}`,
                                  targetDish.price
                                );
                                if (label) {
                                  const nextAllowed = currentDishAllowedList.includes(label)
                                    ? currentDishAllowedList
                                    : [...currentDishAllowedList, label];
                                  onUpdateMenuItem(dish.id, { allowedModifiers: nextAllowed });
                                }
                              }}
                              aria-label="從現有菜單帶入副產品"
                              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                            >
                              <option value="">＋ 從店內現有菜單帶入副產品（加購飲品／點心）...</option>
                              {menuItems
                                .filter((m) => m.id !== dish.id)
                                .map((m) => (
                                  <option key={`popup-import-sub-${m.id}`} value={m.id}>
                                    {m.category}｜{m.name} (+${m.price})
                                  </option>
                                ))}
                            </select>
                          </div>
                        </div>
                      ) : visibleModifiers.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {visibleModifiers.map((mod, idx) => {
                            const active = selectedModifiers.includes(mod.label);
                            return (
                              <button
                                key={`${mod.label}-${idx}`}
                                type="button"
                                onClick={() => handleToggleModifier(mod.label)}
                                aria-pressed={active}
                                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs border transition-all cursor-pointer ${
                                  active
                                    ? 'bg-emerald-600 border-emerald-400 text-white font-bold shadow-sm shadow-emerald-950/40'
                                    : 'bg-slate-950 border-slate-700/90 text-slate-300 hover:border-slate-500 hover:text-slate-100'
                                }`}
                              >
                                {active && (
                                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-white text-emerald-700 shrink-0">
                                    <Check className="w-3 h-3 stroke-[3]" />
                                  </span>
                                )}
                                <span className={active ? 'text-white' : undefined}>{mod.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {/* Quantity Row (Shown in Customer Order View / Preview; hidden while configuring per-product sub-products) */}
                  {!editingDishModifiersInPopup && (
                    <div
                      className={`${
                        visibleModifiers.length > 0 || crudMode
                          ? 'pt-3 border-t border-slate-800'
                          : ''
                      } flex items-center justify-between gap-3`}
                    >
                      <span className="text-slate-300 font-semibold">點餐份數</span>
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPendingDishQty((q) => Math.max(1, q - 1))}
                          className="w-8 h-8 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                          aria-label="減少份數"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono tabular-nums text-sm font-bold text-slate-100">
                          {pendingDishQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPendingDishQty((q) => q + 1)}
                          className="w-8 h-8 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                          aria-label="增加份數"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer Action: Save Sub-Product Config (Edit Mode) OR Confirm Add & Auto-Hide (Customer Order Mode) */}
              <div className="px-5 py-4 border-t border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3 shrink-0">
                {editingDishModifiersInPopup ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingDishModifiersInPopup(false)}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      預覽客戶畫面
                    </button>
                    <button
                      type="button"
                      onClick={handleCloseDishModifiers}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        完成此產品副產品設定（已打 ✓ {currentDishAllowedList.length} 項）
                      </span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCloseDishModifiers}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleConfirmAddDishToCart(dish, selectedModifiers, pendingDishQty)
                      }
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>
                        {selectedModifiers.length > 0
                          ? `確認加入（已選 ${selectedModifiers.length} 項）· NT$ ${lineSubtotal.toLocaleString()}`
                          : `確認加入 · NT$ ${lineSubtotal.toLocaleString()}`}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      <InlineLightBoxVideoModal
        videoMediaId={playingVideo?.mediaId || null}
        title={playingVideo?.title}
        onClose={() => setPlayingVideo(null)}
      />

      <LiveProductTheaterModal
        open={Boolean(theaterTarget)}
        onClose={() => setTheaterTarget(null)}
        title={
          theaterTarget?.dish
            ? theaterTarget.dish.name
            : meetZoomCapture.sourceLabel || '即時直播主畫面'
        }
        price={theaterTarget?.dish?.price}
        subtitle={
          theaterTarget?.useCaptureStream
            ? `即時直播來源：${meetZoomCapture.sourceLabel || '現場鏡頭／本機直播'}`
            : '商品專屬直播／實拍影片'
        }
        stream={theaterTarget?.useCaptureStream ? meetZoomCapture.stream : null}
        videoUrl={
          theaterTarget && !theaterTarget.useCaptureStream
            ? theaterTarget.dish?.liveVideoUrl
            : null
        }
        lightBoxVideoId={
          theaterTarget && !theaterTarget.useCaptureStream
            ? theaterTarget.dish?.lightBoxVideoId
            : null
        }
        audioMuted={meetZoomCapture.audioMuted}
        onToggleAudioMuted={() => meetZoomCapture.setAudioMuted((v) => !v)}
        onOrderNow={
          theaterTarget?.dish
            ? () => handleOpenDishModifiers(theaterTarget.dish!)
            : undefined
        }
      />
    </div>
  );
};
