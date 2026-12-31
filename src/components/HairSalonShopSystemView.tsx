/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Camera,
  Check,
  CreditCard,
  Download,
  KeyRound,
  Lock,
  Menu,
  Package,
  Palette,
  QrCode,
  Radio,
  RotateCcw,
  Scissors,
  Sparkles,
  Unlock,
  Video,
  X,
} from 'lucide-react';
import {
  BREAKFAST_POS_THEMES,
  BreakfastPosThemeId,
  DEFAULT_CRUD_PASSCODE,
  DEFAULT_SALON_CLIENTS,
  DEFAULT_SALON_CONSUMABLES,
  DEFAULT_SALON_CUSTOM_TEXTS,
  DEFAULT_SALON_SERVICES,
  DEFAULT_SALON_STYLISTS,
  SALON_PAYMENT_LABELS,
  SALON_STORAGE_KEYS,
  SalonClientProfile,
  SalonConsumableItem,
  SalonCustomTexts,
  SalonHeldTicket,
  SalonOrderLine,
  SalonPaymentMethod,
  SalonServiceItem,
  SalonServiceStage,
  SalonServiceTicket,
  SalonStockMovement,
  SalonStylist,
  SalonVisitType,
  applySalonTicketBom,
  getNextSalonTicketNo,
  readSalonStorage,
  writeSalonStorage,
} from '../services/hairSalonPosEngine';
import { OFFICIAL_SHARED_APP_URL } from '../services/rolePortalUrlService';
import { HairSalonPosServiceTab } from './HairSalonPosServiceTab';
import { HairSalonPosStationTab } from './HairSalonPosStationTab';
import { HairSalonPosCheckoutTab } from './HairSalonPosCheckoutTab';
import { HairSalonPosInventoryClientTab } from './HairSalonPosInventoryClientTab';
import { LightBoxCameraStudioView } from './LightBoxCameraStudioView';
import { SystemLightBoxShowcaseStrip } from './lightbox/SystemLightBoxShowcaseStrip';
import {
  NATIVE_PUBLISHED_EVENT,
  compressLightBoxPhotoToDataUrl,
  saveSystemLightBoxAttachment,
} from '../services/lightBoxErpRouter';

export type HairSalonTabKey = 'service' | 'station' | 'checkout' | 'inventory';

interface HairSalonShopSystemViewProps {
  initialShopName?: string | null;
  onExitToMain: () => void;
  exitLabel?: string;
  onOpenSettingsDrawer?: () => void;
}

export const HairSalonShopSystemView: React.FC<HairSalonShopSystemViewProps> = ({
  initialShopName,
  onExitToMain,
  exitLabel = '返回首頁',
  onOpenSettingsDrawer,
}) => {
  const [activeTab, setActiveTab] = useState<HairSalonTabKey>('service');
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [lightBoxModal, setLightBoxModal] = useState<{
    mode: 'main' | 'serviceCover';
    returnLabel: string;
    onServicePhotoCaptured?: (dataUrl: string) => void;
    initialCaptureKind?: 'photo' | 'video';
    initialTab?: 'studio' | 'live';
  } | null>(null);

  // Persisted Salon State
  const [shopName, setShopName] = useState<string>(() =>
    readSalonStorage<string>(
      SALON_STORAGE_KEYS.SHOP_NAME,
      initialShopName?.trim() || '沐光美學 Hair Salon'
    )
  );
  const [bgThemeId, setBgThemeId] = useState<BreakfastPosThemeId>(() =>
    readSalonStorage<BreakfastPosThemeId>(SALON_STORAGE_KEYS.BG_THEME, 'obsidian')
  );
  const [customTexts] = useState<SalonCustomTexts>(() =>
    readSalonStorage<SalonCustomTexts>(SALON_STORAGE_KEYS.CUSTOM_TEXTS, DEFAULT_SALON_CUSTOM_TEXTS)
  );
  const [services, setServices] = useState<SalonServiceItem[]>(() =>
    readSalonStorage<SalonServiceItem[]>(SALON_STORAGE_KEYS.SERVICES, DEFAULT_SALON_SERVICES)
  );
  const [stylists] = useState<SalonStylist[]>(() =>
    readSalonStorage<SalonStylist[]>(SALON_STORAGE_KEYS.STYLISTS, DEFAULT_SALON_STYLISTS)
  );
  const [tickets, setTickets] = useState<SalonServiceTicket[]>(() =>
    readSalonStorage<SalonServiceTicket[]>(SALON_STORAGE_KEYS.TICKETS, [])
  );
  const [heldTickets, setHeldTickets] = useState<SalonHeldTicket[]>(() =>
    readSalonStorage<SalonHeldTicket[]>(SALON_STORAGE_KEYS.HELD, [])
  );
  const [consumables, setConsumables] = useState<SalonConsumableItem[]>(() =>
    readSalonStorage<SalonConsumableItem[]>(
      SALON_STORAGE_KEYS.CONSUMABLES,
      DEFAULT_SALON_CONSUMABLES
    )
  );
  const [movements, setMovements] = useState<SalonStockMovement[]>(() =>
    readSalonStorage<SalonStockMovement[]>(SALON_STORAGE_KEYS.MOVEMENTS, [])
  );
  const [clients, setClients] = useState<SalonClientProfile[]>(() =>
    readSalonStorage<SalonClientProfile[]>(SALON_STORAGE_KEYS.CLIENTS, DEFAULT_SALON_CLIENTS)
  );

  // Active Order Draft State
  const [visitType, setVisitType] = useState<SalonVisitType>('WALK_IN');
  const [seatLabel, setSeatLabel] = useState<string>('1號鏡台');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [walkInName, setWalkInName] = useState<string>('');
  const [walkInPhone, setWalkInPhone] = useState<string>('');
  const [defaultStylistId, setDefaultStylistId] = useState<string>(stylists[0]?.id || 'sty-kevin');
  const [cart, setCart] = useState<SalonOrderLine[]>([]);
  const [orderNote, setOrderNote] = useState<string>('');
  const [checkoutFocusTicketId, setCheckoutFocusTicketId] = useState<string | null>(null);

  // Admin CRUD Unlock (Default Passcode 8888)
  const [crudMode, setCrudMode] = useState(false);
  const [showPasscodeModal, setShowPasscodeModal] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState('');

  // QR Standee Modal
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  // Non-blocking Toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Sync localStorage
  useEffect(() => writeSalonStorage(SALON_STORAGE_KEYS.SHOP_NAME, shopName), [shopName]);
  useEffect(() => writeSalonStorage(SALON_STORAGE_KEYS.BG_THEME, bgThemeId), [bgThemeId]);
  useEffect(() => writeSalonStorage(SALON_STORAGE_KEYS.SERVICES, services), [services]);
  useEffect(() => writeSalonStorage(SALON_STORAGE_KEYS.TICKETS, tickets), [tickets]);
  useEffect(() => writeSalonStorage(SALON_STORAGE_KEYS.HELD, heldTickets), [heldTickets]);
  useEffect(() => writeSalonStorage(SALON_STORAGE_KEYS.CONSUMABLES, consumables), [consumables]);
  useEffect(() => writeSalonStorage(SALON_STORAGE_KEYS.MOVEMENTS, movements), [movements]);
  useEffect(() => writeSalonStorage(SALON_STORAGE_KEYS.CLIENTS, clients), [clients]);

  // 即時接收「光匣 → 拍攝設定表單大綱」每拍一張自動建立的原生美髮服務卡
  useEffect(() => {
    const onNativePublished = (ev: Event) => {
      const detail = (ev as CustomEvent<{ targetId?: string; createdTitle?: string }>).detail;
      if (detail?.targetId !== 'hair_salon_pos') return;
      setServices(
        readSalonStorage<SalonServiceItem[]>(SALON_STORAGE_KEYS.SERVICES, DEFAULT_SALON_SERVICES)
      );
      if (detail.createdTitle) {
        showToast(`光匣已自動新增服務作品卡「${detail.createdTitle}」，有空可點選微調價位與細節！`);
      }
    };
    window.addEventListener(NATIVE_PUBLISHED_EVENT, onNativePublished);
    return () => window.removeEventListener(NATIVE_PUBLISHED_EVENT, onNativePublished);
  }, []);

  // Generate QR Code for Salon Counter Standee
  const salonPortalUrl = useMemo(() => {
    const base = OFFICIAL_SHARED_APP_URL.replace(/\/$/, '');
    return `${base}/?portal=hair-salon&shop=${encodeURIComponent(shopName)}`;
  }, [shopName]);

  useEffect(() => {
    if (!showQrModal) return;
    let active = true;
    QRCode.toDataURL(salonPortalUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [showQrModal, salonPortalUrl]);

  const currentTheme = useMemo(
    () => BREAKFAST_POS_THEMES.find((t) => t.id === bgThemeId) || BREAKFAST_POS_THEMES[0],
    [bgThemeId]
  );
  const isLightTheme = currentTheme.isLight;

  // Live Badge Counters
  const activeChairCount = useMemo(
    () => tickets.filter((t) => t.stage !== 'DONE').length,
    [tickets]
  );
  const unpaidCount = useMemo(
    () => tickets.filter((t) => t.paymentStatus === 'UNPAID').length,
    [tickets]
  );
  const lowStockCount = useMemo(
    () => consumables.filter((c) => c.stock <= c.minStock).length,
    [consumables]
  );

  // Cart & Ticket Handlers
  const handleAddLine = (line: SalonOrderLine) => {
    setCart((prev) => [...prev, line]);
    showToast(`已加入「${line.serviceName}」`);
  };

  const handleUpdateLineQty = (lineId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.lineId !== lineId) return l;
          const nextQty = l.qty + delta;
          if (nextQty <= 0) return null;
          return { ...l, qty: nextQty, subtotal: l.unitPrice * nextQty };
        })
        .filter(Boolean) as SalonOrderLine[]
    );
  };

  const handleRemoveLine = (lineId: string) => {
    setCart((prev) => prev.filter((l) => l.lineId !== lineId));
  };

  const handleHoldTicket = () => {
    if (cart.length === 0) return;
    const client = clients.find((c) => c.id === selectedClientId);
    const label = `${client?.name || walkInName.trim() || seatLabel}（${new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}）`;
    const held: SalonHeldTicket = {
      id: `sheld-${Date.now()}`,
      label,
      createdAt: new Date().toISOString(),
      visitType,
      seatLabel,
      clientId: selectedClientId || undefined,
      clientName: client?.name || walkInName.trim(),
      clientPhone: client?.phone || walkInPhone.trim(),
      stylistId: defaultStylistId,
      items: cart,
      note: orderNote,
    };
    setHeldTickets((prev) => [held, ...prev]);
    setCart([]);
    setOrderNote('');
    showToast(`已暫存掛單：${label}`);
  };

  const handleResumeHeld = (id: string) => {
    const target = heldTickets.find((h) => h.id === id);
    if (!target) return;
    setVisitType(target.visitType);
    setSeatLabel(target.seatLabel);
    setSelectedClientId(target.clientId || '');
    setWalkInName(target.clientId ? '' : target.clientName);
    setWalkInPhone(target.clientId ? '' : target.clientPhone || '');
    setDefaultStylistId(target.stylistId);
    setCart(target.items);
    setOrderNote(target.note);
    setHeldTickets((prev) => prev.filter((h) => h.id !== id));
    showToast(`已取回掛單：${target.label}`);
  };

  const handleSubmitTicket = (goToCheckout = false) => {
    if (cart.length === 0) return;
    const client = clients.find((c) => c.id === selectedClientId);
    const stylist = stylists.find((s) => s.id === defaultStylistId) || stylists[0];
    const subtotal = cart.reduce((sum, l) => sum + l.subtotal, 0);
    const ticketNo = getNextSalonTicketNo();

    const newTicket: SalonServiceTicket = {
      id: `sticket-${Date.now()}`,
      ticketNo,
      createdAt: new Date().toISOString(),
      visitType,
      seatLabel,
      clientId: client?.id,
      clientName: client?.name || walkInName.trim() || '現場貴賓',
      clientPhone: client?.phone || walkInPhone.trim() || undefined,
      stylistId: stylist?.id || 'sty-any',
      stylistName: stylist?.name || '現場不指定',
      items: cart,
      subtotal,
      discount: 0,
      total: subtotal,
      note: orderNote.trim() || undefined,
      stage: goToCheckout ? 'STYLING' : 'CHECKED_IN',
      paymentStatus: 'UNPAID',
    };

    setTickets((prev) => [newTicket, ...prev]);
    setCart([]);
    setOrderNote('');
    setWalkInName('');
    setWalkInPhone('');

    if (goToCheckout) {
      setCheckoutFocusTicketId(newTicket.id);
      setActiveTab('checkout');
      showToast(`已開單 ${ticketNo}，已切換至櫃檯結帳`);
    } else {
      showToast(`已開單 ${ticketNo}（${newTicket.seatLabel}），已同步至現場進度看板`);
    }
  };

  const handleAdvanceStage = (ticketId: string, nextStage: SalonServiceStage) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, stage: nextStage } : t))
    );
  };

  const handleCompletePayment = (params: {
    ticketId: string;
    paymentMethod: SalonPaymentMethod;
    discount: number;
    cashReceived?: number;
    formulaNote?: string;
  }): { ok: boolean; message: string } => {
    const target = tickets.find((t) => t.id === params.ticketId);
    if (!target) return { ok: false, message: '找不到該筆工單' };
    if (target.paymentStatus === 'PAID') return { ok: false, message: '該筆工單已完成結帳' };

    const finalTotal = Math.max(0, target.subtotal - params.discount);

    // Validate stored value balance if paying by STORED_VALUE
    if (params.paymentMethod === 'STORED_VALUE') {
      const client = clients.find((c) => c.id === target.clientId);
      if (!client) {
        return { ok: false, message: '此工單尚未綁定儲值會員，請改選其他付款方式' };
      }
      if (client.storedValueBalance < finalTotal) {
        return {
          ok: false,
          message: `儲值金餘額不足（目前 NT$ ${client.storedValueBalance.toLocaleString()}，需扣 NT$ ${finalTotal.toLocaleString()}）`,
        };
      }
    }

    // Deduct BOM consumables once on checkout
    const { nextConsumables, movements: newMovements } = applySalonTicketBom(
      target,
      services,
      consumables
    );
    if (newMovements.length > 0) {
      setConsumables(nextConsumables);
      setMovements((prev) => [...newMovements, ...prev]);
    }

    // Update Client profile (stored value balance, visit count, total spent, formula)
    if (target.clientId) {
      setClients((prev) =>
        prev.map((c) => {
          if (c.id !== target.clientId) return c;
          return {
            ...c,
            storedValueBalance:
              params.paymentMethod === 'STORED_VALUE'
                ? Math.max(0, c.storedValueBalance - finalTotal)
                : c.storedValueBalance,
            lastVisitDate: new Date().toISOString().slice(0, 10),
            visitCount: c.visitCount + 1,
            totalSpent: c.totalSpent + finalTotal,
            colorFormula: params.formulaNote || c.colorFormula,
          };
        })
      );
    }

    // Mark Ticket PAID & DONE
    const cashChange =
      params.paymentMethod === 'CASH' && params.cashReceived
        ? Math.max(0, params.cashReceived - finalTotal)
        : 0;

    setTickets((prev) =>
      prev.map((t) =>
        t.id === target.id
          ? {
              ...t,
              discount: params.discount,
              total: finalTotal,
              paymentStatus: 'PAID',
              paymentMethod: params.paymentMethod,
              cashReceived: params.cashReceived,
              cashChange,
              storedValueDeducted: params.paymentMethod === 'STORED_VALUE' ? finalTotal : undefined,
              paidAt: new Date().toISOString(),
              stage: 'DONE',
              bomDeducted: true,
              formulaNote: params.formulaNote || t.formulaNote,
            }
          : t
      )
    );

    const msg = `工單 ${target.ticketNo} 已透過「${SALON_PAYMENT_LABELS[params.paymentMethod]}」結帳 NT$ ${finalTotal.toLocaleString()}，並自動扣減染膏／藥水庫存`;
    showToast(msg);
    return { ok: true, message: msg };
  };

  // Service CRUD Handlers
  const handleSaveService = (item: SalonServiceItem, isNew: boolean) => {
    setServices((prev) =>
      isNew ? [item, ...prev] : prev.map((s) => (s.id === item.id ? item : s))
    );
    showToast(isNew ? `已新增服務「${item.name}」` : `已更新服務「${item.name}」`);
  };

  const handleDeleteService = (id: string) => {
    setServices((prev) => prev.filter((s) => s.id !== id));
    showToast('已刪除該服務項目');
  };

  // Inventory & Client Handlers
  const handleRestockConsumable = (id: string, amount: number, note: string) => {
    const item = consumables.find((c) => c.id === id);
    if (!item) return;
    setConsumables((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, stock: Math.round((c.stock + amount) * 10) / 10, lastRestockAt: new Date().toISOString() }
          : c
      )
    );
    setMovements((prev) => [
      {
        id: `smov-${Date.now()}`,
        createdAt: new Date().toISOString(),
        consumableId: item.id,
        consumableName: item.name,
        type: 'RESTOCK',
        delta: amount,
        unit: item.unit,
        note: note || '入庫補貨',
      },
      ...prev,
    ]);
    showToast(`已入庫 ${item.name} +${amount} ${item.unit}`);
  };

  const handleTopUpClientBalance = (clientId: string, amount: number) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId ? { ...c, storedValueBalance: c.storedValueBalance + amount } : c
      )
    );
    showToast(`已完成儲值加值 +NT$ ${amount.toLocaleString()}`);
  };

  const handleUnlockCrud = () => {
    if (passcodeInput.trim() === DEFAULT_CRUD_PASSCODE) {
      setCrudMode(true);
      setShowPasscodeModal(false);
      setPasscodeInput('');
      setPasscodeError('');
      showToast('已進入頁面修改（CRUD）模式，可自由增刪改服務與價目');
    } else {
      setPasscodeError('密碼錯誤（預設密碼：8888）');
    }
  };

  const handleResetDemoData = () => {
    setServices(DEFAULT_SALON_SERVICES);
    setConsumables(DEFAULT_SALON_CONSUMABLES);
    setClients(DEFAULT_SALON_CLIENTS);
    showToast('已重設為預設美髮沙龍服務菜單與耗材庫存');
  };

  const headerCls = isLightTheme
    ? 'border-slate-200/90 bg-white/90 text-slate-900'
    : 'border-white/10 bg-slate-950/85 text-white';

  return (
    <div
      className="min-h-screen pb-24 transition-colors duration-300 lg:pb-10"
      style={{
        backgroundColor: currentTheme.canvasHex,
        color: isLightTheme ? '#0f172a' : '#f8fafc',
      }}
    >
      {/* Unified Single-Row Top Navigation Bar */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur-md ${headerCls}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          {/* Left: Hamburger + Brand + Mode Switch */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setLeftDrawerOpen(true)}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                isLightTheme
                  ? 'border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200'
                  : 'border-white/15 bg-white/[0.06] text-white hover:bg-white/15'
              }`}
              title="開啟沙龍系統設定與 24 色主題"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="hidden min-w-0 sm:block">
              <div className="truncate text-sm font-black tracking-tight">{shopName}</div>
              <div className="truncate text-[10px] opacity-65">{customTexts.systemSubtitle}</div>
            </div>

            {/* Walk-in / Appointment Pill Switch */}
            <div
              className={`ml-1 flex shrink-0 items-center rounded-xl border p-0.5 text-[11px] font-bold ${
                isLightTheme ? 'border-slate-200 bg-slate-100' : 'border-white/15 bg-white/[0.05]'
              }`}
            >
              <button
                type="button"
                onClick={() => setVisitType('WALK_IN')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  visitType === 'WALK_IN' ? 'bg-amber-600 text-white' : 'opacity-70 hover:opacity-100'
                }`}
              >
                現場客
              </button>
              <button
                type="button"
                onClick={() => setVisitType('APPOINTMENT')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  visitType === 'APPOINTMENT'
                    ? 'bg-amber-600 text-white'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                預約客
              </button>
            </div>
          </div>

          {/* Center: 4 Main POS Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { key: 'service', label: customTexts.tabService, icon: Scissors, count: 0 },
                {
                  key: 'station',
                  label: customTexts.tabStation,
                  icon: Sparkles,
                  count: activeChairCount,
                },
                {
                  key: 'checkout',
                  label: customTexts.tabCheckout,
                  icon: CreditCard,
                  count: unpaidCount,
                },
                {
                  key: 'inventory',
                  label: customTexts.tabInventory,
                  icon: Package,
                  count: lowStockCount,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:px-3.5 ${
                    active
                      ? 'bg-amber-600 text-white shadow-sm'
                      : isLightTheme
                        ? 'text-slate-700 hover:bg-slate-100'
                        : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-black tabular-nums ${
                        active ? 'bg-white/25 text-white' : 'bg-amber-500/20 text-amber-500'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: LightBox Studio, QR Standee & Exit */}
          <div className="flex shrink-0 items-center gap-1.5 font-sans">
            <button
              type="button"
              onClick={() =>
                setLightBoxModal({
                  mode: 'main',
                  returnLabel: `${shopName} POS 主頁`,
                  initialCaptureKind: 'video',
                  initialTab: 'live',
                })
              }
              title="開啟光匣即時直播與雙向視訊間"
              className="flex h-9 items-center gap-1.5 rounded-xl bg-[#e9d5ff] hover:bg-[#d8b4fe] border-2 border-[#7e22ce] px-2.5 sm:px-3 text-xs sm:text-sm font-black text-[#000000] transition cursor-pointer whitespace-nowrap"
            >
              <Radio className="h-4 w-4 text-[#000000]" />
              <span>直播/視訊</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setLightBoxModal({
                  mode: 'main',
                  returnLabel: `${shopName} POS 主頁`,
                  initialCaptureKind: 'photo',
                  initialTab: 'studio',
                })
              }
              title="開啟光匣拍照，完成後自動回傳至美髮沙龍 POS 主頁"
              className="flex h-9 items-center gap-1.5 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] px-2.5 sm:px-3 text-xs sm:text-sm font-black text-[#000000] transition cursor-pointer whitespace-nowrap"
            >
              <Camera className="h-4 w-4 text-[#000000]" />
              <span>拍照</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setLightBoxModal({
                  mode: 'main',
                  returnLabel: `${shopName} POS 主頁`,
                  initialCaptureKind: 'video',
                  initialTab: 'studio',
                })
              }
              title="開啟光匣攝影錄影，完成後自動回傳至美髮沙龍 POS 主頁"
              className="flex h-9 items-center gap-1.5 rounded-xl bg-[#fecdd3] hover:bg-[#fda4af] border-2 border-[#e11d48] px-2.5 sm:px-3 text-xs sm:text-sm font-black text-[#000000] transition cursor-pointer whitespace-nowrap"
            >
              <Video className="h-4 w-4 text-[#000000]" />
              <span>攝影</span>
            </button>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className={`hidden h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition md:flex ${
                isLightTheme
                  ? 'border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200'
                  : 'border-white/15 bg-white/[0.06] text-white hover:bg-white/15'
              }`}
            >
              <QrCode className="h-3.5 w-3.5 text-amber-500" />
              立牌 QR
            </button>

            <button
              type="button"
              onClick={onExitToMain}
              className={`flex h-9 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition sm:px-3 ${
                isLightTheme
                  ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  : 'border-white/15 bg-white/[0.06] text-white hover:bg-white/15'
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{exitLabel}</span>
            </button>

            {onOpenSettingsDrawer && (
              <button
                type="button"
                onClick={onOpenSettingsDrawer}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                  isLightTheme
                    ? 'border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200'
                    : 'border-white/15 bg-white/[0.06] text-white hover:bg-white/15'
                }`}
                title="開啟總部全域右側選單"
              >
                <Menu className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* CRUD Mode Active Slim Bar */}
      {crudMode && (
        <div className="border-b border-emerald-500/30 bg-emerald-600/95 px-4 py-2 text-xs font-semibold text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Unlock className="h-3.5 w-3.5" />
              頁面修改（CRUD）模式已解鎖 — 您可直接新增、修改、刪除服務項目或調整售價與封面照
            </div>
            <button
              type="button"
              onClick={() => setCrudMode(false)}
              className="rounded-lg bg-black/25 px-3 py-1 text-xs font-bold hover:bg-black/40"
            >
              鎖定離開修改模式
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto max-w-7xl px-3 pt-4 sm:px-5 sm:pt-5">
        {activeTab === 'service' && (
          <div className="space-y-4">
            <HairSalonPosServiceTab
              isLightTheme={isLightTheme}
              services={services}
              stylists={stylists}
              clients={clients}
              visitType={visitType}
              seatLabel={seatLabel}
              onChangeSeatLabel={setSeatLabel}
              selectedClientId={selectedClientId}
              onChangeSelectedClientId={setSelectedClientId}
              walkInName={walkInName}
              onChangeWalkInName={setWalkInName}
              walkInPhone={walkInPhone}
              onChangeWalkInPhone={setWalkInPhone}
              defaultStylistId={defaultStylistId}
              onChangeDefaultStylistId={setDefaultStylistId}
              cart={cart}
              onAddLine={handleAddLine}
              onUpdateLineQty={handleUpdateLineQty}
              onRemoveLine={handleRemoveLine}
              onClearCart={() => setCart([])}
              orderNote={orderNote}
              onChangeOrderNote={setOrderNote}
              onHoldTicket={handleHoldTicket}
              onSubmitTicket={handleSubmitTicket}
              heldTickets={heldTickets}
              onResumeHeld={handleResumeHeld}
              onDeleteHeld={(id) => setHeldTickets((prev) => prev.filter((h) => h.id !== id))}
              crudMode={crudMode}
              onSaveService={handleSaveService}
              onDeleteService={handleDeleteService}
              searchPlaceholder={customTexts.searchPlaceholder}
              onOpenLightBoxForServicePhoto={(onCaptured) =>
                setLightBoxModal({
                  mode: 'serviceCover',
                  returnLabel: `${shopName}・服務項目封面`,
                  onServicePhotoCaptured: onCaptured,
                })
              }
            />

            <SystemLightBoxShowcaseStrip
              systemId="hair_salon_pos"
              systemLabel={`${shopName} POS 主頁`}
              isLightTheme={isLightTheme}
              onOpenLightBox={() =>
                setLightBoxModal({
                  mode: 'main',
                  returnLabel: `${shopName} POS 主頁`,
                })
              }
            />
          </div>
        )}

        {activeTab === 'station' && (
          <HairSalonPosStationTab
            isLightTheme={isLightTheme}
            tickets={tickets}
            onAdvanceStage={handleAdvanceStage}
            onGoToCheckout={(ticketId) => {
              setCheckoutFocusTicketId(ticketId);
              setActiveTab('checkout');
            }}
          />
        )}

        {activeTab === 'checkout' && (
          <HairSalonPosCheckoutTab
            isLightTheme={isLightTheme}
            shopName={shopName}
            tickets={tickets}
            stylists={stylists}
            clients={clients}
            initialSelectedTicketId={checkoutFocusTicketId}
            onCompletePayment={handleCompletePayment}
          />
        )}

        {activeTab === 'inventory' && (
          <HairSalonPosInventoryClientTab
            isLightTheme={isLightTheme}
            consumables={consumables}
            movements={movements}
            services={services}
            clients={clients}
            stylists={stylists}
            onRestockConsumable={handleRestockConsumable}
            onAddClient={(c) => {
              setClients((prev) => [c, ...prev]);
              showToast(`已新增顧客履歷：${c.name}`);
            }}
            onUpdateClient={(updated) => {
              setClients((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
            }}
            onTopUpClientBalance={handleTopUpClientBalance}
          />
        )}
      </main>

      {/* Left Admin Drawer: Shop Name, CRUD Mode, 24-Color Theme Switcher, QR Standee */}
      {leftDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-xs"
          onClick={() => setLeftDrawerOpen(false)}
        >
          <div
            className={`flex h-full w-full max-w-sm flex-col overflow-y-auto border-r p-5 shadow-2xl ${
              isLightTheme
                ? 'border-slate-200 bg-white text-slate-900'
                : 'border-white/10 bg-slate-950 text-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-current/10 pb-3.5">
              <div>
                <h2 className="text-base font-black">{shopName}</h2>
                <p className="text-xs opacity-65">美髮沙龍 POS 管理設定</p>
              </div>
              <button
                type="button"
                onClick={() => setLeftDrawerOpen(false)}
                className="rounded-lg p-1.5 opacity-70 hover:opacity-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Shop Name */}
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold opacity-75">沙龍門市名稱</label>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 text-sm font-semibold outline-none ${
                  isLightTheme
                    ? 'border-slate-300 bg-slate-50 text-slate-900'
                    : 'border-white/15 bg-white/[0.06] text-white'
                }`}
              />
            </div>

            {/* CRUD Mode Button */}
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={() => {
                  if (crudMode) {
                    setCrudMode(false);
                  } else {
                    setLeftDrawerOpen(false);
                    setShowPasscodeModal(true);
                  }
                }}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                  crudMode
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : isLightTheme
                      ? 'border-slate-200 bg-slate-100 hover:bg-slate-200'
                      : 'border-white/15 bg-white/[0.06] hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2">
                  {crudMode ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {crudMode ? '關閉頁面修改（CRUD）模式' : '開啟頁面修改（CRUD）模式'}
                </span>
                <span className="text-[11px] opacity-75">密碼 8888</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLeftDrawerOpen(false);
                  setLightBoxModal({
                    mode: 'main',
                    returnLabel: `${shopName} POS 主頁`,
                  });
                }}
                className="flex w-full items-center justify-between rounded-xl bg-[#E5A93B] hover:bg-[#D4972C] px-3.5 py-2.5 text-xs font-bold text-[#0B0C0E] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Camera className="h-4 w-4" />
                  光匣｜美髮作品拍照與錄影
                </span>
                <span className="text-[10px] opacity-80">回傳主頁</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLeftDrawerOpen(false);
                  setShowQrModal(true);
                }}
                className={`flex w-full items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                  isLightTheme
                    ? 'border-slate-200 bg-slate-100 hover:bg-slate-200'
                    : 'border-white/15 bg-white/[0.06] hover:bg-white/10'
                }`}
              >
                <QrCode className="h-4 w-4 text-amber-500" />
                開啟門市鏡台／櫃檯 QR 立牌
              </button>

              <button
                type="button"
                onClick={handleResetDemoData}
                className={`flex w-full items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold opacity-80 hover:opacity-100 ${
                  isLightTheme ? 'border-slate-200 bg-white' : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                還原預設服務價目與耗材庫存
              </button>
            </div>

            {/* 24-Color Theme Switcher (Shared with Breakfast POS) */}
            <div className="mt-5">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold">
                <Palette className="h-4 w-4 text-amber-500" />
                24 色沙龍精品背景主題（深／淺切換）
              </div>
              <div className="grid grid-cols-3 gap-2">
                {BREAKFAST_POS_THEMES.map((theme) => {
                  const active = theme.id === bgThemeId;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setBgThemeId(theme.id)}
                      className={`flex flex-col items-start rounded-xl border p-2 text-left transition ${
                        active
                          ? 'border-amber-500 ring-2 ring-amber-500'
                          : isLightTheme
                            ? 'border-slate-200 hover:border-slate-400'
                            : 'border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div
                        className="mb-1.5 h-6 w-full rounded-md border border-black/15"
                        style={{ backgroundColor: theme.canvasHex }}
                      />
                      <span className="line-clamp-1 text-[10px] font-semibold">
                        {theme.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CRUD Passcode Modal */}
      {showPasscodeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowPasscodeModal(false)}
        >
          <div
            className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl ${
              isLightTheme
                ? 'border-slate-200 bg-white text-slate-900'
                : 'border-white/15 bg-slate-900 text-white'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-base font-bold">
              <KeyRound className="h-5 w-5 text-amber-500" />
              輸入管理者密碼解鎖修改
            </div>
            <p className="mt-1 text-xs opacity-70">預設管理者密碼為 8888</p>
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => {
                setPasscodeInput(e.target.value);
                setPasscodeError('');
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleUnlockCrud()}
              placeholder="請輸入密碼"
              className={`mt-3 w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${
                isLightTheme
                  ? 'border-slate-300 bg-slate-50 text-slate-900'
                  : 'border-white/15 bg-slate-950 text-white'
              }`}
              autoFocus
            />
            {passcodeError && (
              <p className="mt-2 text-xs font-semibold text-rose-500">{passcodeError}</p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasscodeModal(false)}
                className="rounded-xl border border-current/15 px-4 py-2 text-xs font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleUnlockCrud}
                className="rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white hover:bg-amber-500"
              >
                確認解鎖
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Counter QR Standee Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-amber-500/30 bg-white p-6 text-center text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs font-bold uppercase tracking-widest text-amber-600">
              HAIR SALON SMART POS
            </div>
            <h3 className="mt-1 text-xl font-black">{shopName}</h3>
            <p className="mt-1 text-xs text-slate-500">手機掃碼瀏覽 4:3 價目表與即時預約</p>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="門市預約立牌 QR Code"
                className="mx-auto my-4 h-56 w-56 rounded-2xl border border-slate-200 p-2"
              />
            )}
            <div className="flex items-center justify-center gap-2">
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`${shopName}-預約價目QR.png`}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  下載 QR 圖片
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                關閉
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xl ring-1 ring-white/15 lg:bottom-6">
          <Check className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {lightBoxModal && (
        <LightBoxCameraStudioView
          asModal
          returnTargetLabel={lightBoxModal.returnLabel}
          autoReturnOnAttach
          photoOnly={lightBoxModal.mode === 'serviceCover'}
          initialCaptureKind={lightBoxModal.initialCaptureKind || 'photo'}
          initialTab={lightBoxModal.initialTab || 'studio'}
          initialContext={{
            scenario: lightBoxModal.mode === 'serviceCover' ? 'product_catalog' : 'distributor_promo',
            tenantId: 'TENANT-HAIR-SALON',
            targetTable: 'products',
            operatorName: shopName,
            recommendedAspect: lightBoxModal.mode === 'serviceCover' ? '4:3' : '3:4',
            recordId: lightBoxModal.mode === 'serviceCover' ? 'SERVICE-COVER' : 'SALON-MAIN',
          }}
          onExit={() => {
            const wasMain = lightBoxModal.mode === 'main';
            setLightBoxModal(null);
            if (wasMain) setActiveTab('service');
          }}
          onAttachToErp={async (mediaItem) => {
            saveSystemLightBoxAttachment(
              'hair_salon_pos',
              `${shopName} POS 主頁`,
              mediaItem,
              {
                operatorName: shopName,
                erpRecordRef: lightBoxModal.mode === 'serviceCover' ? '服務作品封面' : '沙龍作品實拍',
              }
            );
            if (
              lightBoxModal.mode === 'serviceCover' &&
              lightBoxModal.onServicePhotoCaptured &&
              mediaItem.kind === 'photo'
            ) {
              try {
                const compressed = await compressLightBoxPhotoToDataUrl(mediaItem.blob, 960, 42000);
                lightBoxModal.onServicePhotoCaptured(compressed);
                showToast(`已使用光匣拍攝服務作品封面並自動回填！`);
              } catch {
                lightBoxModal.onServicePhotoCaptured(mediaItem.thumbnailDataUrl);
              }
            } else {
              setActiveTab('service');
              showToast(
                `已將光匣${mediaItem.kind === 'video' ? '錄影' : '照片'}回傳至「${shopName} POS 主頁」！`
              );
            }
          }}
        />
      )}
    </div>
  );
};
