/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  loadPhotoGridCols,
  savePhotoGridCols,
  subscribePhotoGridCols,
} from '../services/photoDisplayPrefs';
import {
  Camera,
  Check,
  Clock,
  Columns2,
  Maximize2,
  Minus,
  PauseCircle,
  Pencil,
  Play,
  Plus,
  Scissors,
  Search,
  ShoppingBag,
  Sparkles,
  Square,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  SALON_ADDON_OPTIONS,
  SALON_HAIR_LENGTH_OPTIONS,
  SALON_SERVICE_CATEGORIES,
  SalonClientProfile,
  SalonHairLengthKey,
  SalonHeldTicket,
  SalonOrderLine,
  SalonServiceCategory,
  SalonServiceItem,
  SalonStylist,
  SalonVisitType,
  SalonWorkStation,
  compressSalonPhotoFile,
} from '../services/hairSalonPosEngine';
import {
  SALON_FREE_PHOTO_GALLERY,
  resolveSalonServiceImage,
} from '../services/hairSalonPosPhotos';
import { InlineLightBoxVideoModal } from './lightbox/InlineLightBoxVideoModal';

interface HairSalonPosServiceTabProps {
  isLightTheme: boolean;
  services: SalonServiceItem[];
  stylists: SalonStylist[];
  clients: SalonClientProfile[];
  visitType: SalonVisitType;
  seatLabel: string;
  onChangeSeatLabel: (val: string) => void;
  selectedClientId: string;
  onChangeSelectedClientId: (id: string) => void;
  walkInName: string;
  onChangeWalkInName: (val: string) => void;
  walkInPhone: string;
  onChangeWalkInPhone: (val: string) => void;
  defaultStylistId: string;
  onChangeDefaultStylistId: (id: string) => void;
  cart: SalonOrderLine[];
  onAddLine: (line: SalonOrderLine) => void;
  onUpdateLineQty: (lineId: string, delta: number) => void;
  onRemoveLine: (lineId: string) => void;
  onClearCart: () => void;
  orderNote: string;
  onChangeOrderNote: (val: string) => void;
  onHoldTicket: () => void;
  onSubmitTicket: (goToCheckout?: boolean) => void;
  heldTickets: SalonHeldTicket[];
  onResumeHeld: (id: string) => void;
  onDeleteHeld: (id: string) => void;
  crudMode: boolean;
  onSaveService: (item: SalonServiceItem, isNew: boolean) => void;
  onDeleteService: (id: string) => void;
  searchPlaceholder: string;
  onOpenLightBoxForServicePhoto?: (onCaptured: (dataUrl: string) => void) => void;
}

const SEAT_PRESETS = ['1號鏡台', '2號鏡台', '3號鏡台', '4號鏡台', 'VIP包廂', '洗頭區A', '外帶髮品'];

export const HairSalonPosServiceTab: React.FC<HairSalonPosServiceTabProps> = ({
  isLightTheme,
  services,
  stylists,
  clients,
  visitType,
  seatLabel,
  onChangeSeatLabel,
  selectedClientId,
  onChangeSelectedClientId,
  walkInName,
  onChangeWalkInName,
  walkInPhone,
  onChangeWalkInPhone,
  defaultStylistId,
  onChangeDefaultStylistId,
  cart,
  onAddLine,
  onUpdateLineQty,
  onRemoveLine,
  onClearCart,
  orderNote,
  onChangeOrderNote,
  onHoldTicket,
  onSubmitTicket,
  heldTickets,
  onResumeHeld,
  onDeleteHeld,
  crudMode,
  onSaveService,
  onDeleteService,
  searchPlaceholder,
  onOpenLightBoxForServicePhoto,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'全部' | SalonServiceCategory>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileGridCols, setMobileGridCols] = useState<1 | 2>(() =>
    loadPhotoGridCols('hair_salon_pos', 2)
  );
  useEffect(() => {
    return subscribePhotoGridCols((cols) => setMobileGridCols(cols), 'hair_salon_pos');
  }, []);
  const handleSelectMobileGridCols = (cols: 1 | 2) => {
    setMobileGridCols(cols);
    savePhotoGridCols(cols, 'hair_salon_pos');
  };
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Configure modal when clicking a service card
  const [configService, setConfigService] = useState<SalonServiceItem | null>(null);
  const [playingVideo, setPlayingVideo] = useState<{ mediaId: string; title: string } | null>(null);
  const [configLength, setConfigLength] = useState<SalonHairLengthKey>('SHORT');
  const [configStylistId, setConfigStylistId] = useState<string>(defaultStylistId);
  const [configAddons, setConfigAddons] = useState<string[]>([]);
  const [configQty, setConfigQty] = useState<number>(1);
  const [configNote, setConfigNote] = useState<string>('');

  // CRUD editor modal
  const [editingService, setEditingService] = useState<SalonServiceItem | null>(null);
  const [isNewService, setIsNewService] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showPhotoGallery, setShowPhotoGallery] = useState(false);

  // Styling tokens adaptive to all 24 themes
  const surfaceCard = isLightTheme
    ? 'bg-white/95 border-slate-200/90 text-slate-900 shadow-sm'
    : 'bg-slate-900/75 border-white/10 text-slate-100';
  const surfaceSubtle = isLightTheme
    ? 'bg-slate-100/90 border-slate-200 text-slate-800'
    : 'bg-white/[0.04] border-white/10 text-slate-200';
  const inputCls = isLightTheme
    ? 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-amber-600'
    : 'bg-slate-950/70 border-white/15 text-white placeholder:text-slate-400 focus:border-amber-400';
  const mutedText = isLightTheme ? 'text-slate-600' : 'text-slate-400';
  const headingText = isLightTheme ? 'text-slate-900' : 'text-white';

  const activeClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      if (!crudMode && !s.available) return false;
      if (selectedCategory !== '全部' && s.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q)
      );
    });
  }, [services, selectedCategory, searchQuery, crudMode]);

  const cartSummary = useMemo(() => {
    const count = cart.reduce((acc, l) => acc + l.qty, 0);
    const total = cart.reduce((acc, l) => acc + l.subtotal, 0);
    const totalMin = cart.reduce((acc, l) => acc + l.durationMin * l.qty, 0);
    return { count, total, totalMin };
  }, [cart]);

  const openConfigModal = (service: SalonServiceItem) => {
    setConfigService(service);
    setConfigLength('SHORT');
    setConfigStylistId(
      activeClient?.preferredStylistId || defaultStylistId || stylists[0]?.id || 'sty-any'
    );
    setConfigAddons([]);
    setConfigQty(1);
    setConfigNote('');
  };

  const configCalculated = useMemo(() => {
    if (!configService) return { lengthSurcharge: 0, designationFee: 0, addonsSum: 0, unitPrice: 0, subtotal: 0 };
    const lengthOpt =
      SALON_HAIR_LENGTH_OPTIONS.find((o) => o.key === configLength) || SALON_HAIR_LENGTH_OPTIONS[0];
    const lengthSurcharge = configService.lengthSensitive ? lengthOpt.surcharge : 0;
    const stylist = stylists.find((s) => s.id === configStylistId) || stylists[0];
    // Apply designation fee only on stylist-operated services (not shampoo retail bottles)
    const designationFee =
      configService.station === 'STYLIST' && stylist ? stylist.designationFee : 0;
    const selectedAddons = SALON_ADDON_OPTIONS.filter((a) => configAddons.includes(a.id));
    const addonsSum = selectedAddons.reduce((sum, a) => sum + a.priceDelta, 0);
    const unitPrice = configService.price + lengthSurcharge + designationFee + addonsSum;
    return {
      lengthSurcharge,
      designationFee,
      addonsSum,
      unitPrice,
      subtotal: unitPrice * configQty,
    };
  }, [configService, configLength, configStylistId, configAddons, configQty, stylists]);

  const handleConfirmAddToCart = () => {
    if (!configService) return;
    const lengthOpt =
      SALON_HAIR_LENGTH_OPTIONS.find((o) => o.key === configLength) || SALON_HAIR_LENGTH_OPTIONS[0];
    const stylist = stylists.find((s) => s.id === configStylistId) || stylists[0];
    const pickedAddons = SALON_ADDON_OPTIONS.filter((a) => configAddons.includes(a.id));

    const line: SalonOrderLine = {
      lineId: `sline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      serviceId: configService.id,
      serviceName: configService.name,
      category: configService.category,
      station: configService.station,
      basePrice: configService.price,
      hairLengthKey: configService.lengthSensitive ? lengthOpt.key : 'SHORT',
      hairLengthLabel: configService.lengthSensitive ? lengthOpt.shortLabel : '標準',
      lengthSurcharge: configCalculated.lengthSurcharge,
      stylistId: stylist?.id || 'sty-any',
      stylistName: stylist?.name || '現場不指定',
      designationFee: configCalculated.designationFee,
      addons: pickedAddons.map((a) => ({ id: a.id, label: a.label, priceDelta: a.priceDelta })),
      unitPrice: configCalculated.unitPrice,
      qty: configQty,
      subtotal: configCalculated.subtotal,
      durationMin: configService.durationMin,
      note: configNote.trim() || undefined,
    };
    onAddLine(line);
    setConfigService(null);
  };

  const openNewServiceEditor = () => {
    setIsNewService(true);
    setShowPhotoGallery(false);
    setEditingService({
      id: `srv-custom-${Date.now()}`,
      name: '',
      category: selectedCategory === '全部' ? '洗剪造型' : selectedCategory,
      price: 900,
      durationMin: 60,
      station: 'STYLIST',
      lengthSensitive: false,
      available: true,
      description: '',
      allowedAddons: ['addon-amino', 'addon-scalp-detox', 'addon-massage'],
      bom: [],
    });
  };

  const openEditServiceEditor = (srv: SalonServiceItem) => {
    setIsNewService(false);
    setShowPhotoGallery(false);
    setEditingService({ ...srv });
  };

  const handleUploadServicePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingService) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressSalonPhotoFile(file);
      setEditingService({ ...editingService, imageUrl: dataUrl });
    } catch {
      // Ignore invalid image
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const renderCartPanelContent = () => (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-current/10 pb-3">
        <div>
          <h3 className={`text-base font-bold ${headingText}`}>
            本次消費明細
          </h3>
          <p className={`text-xs ${mutedText}`}>
            {visitType === 'APPOINTMENT' ? '預約客報到' : '現場客直接安排'} · {seatLabel}
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={onClearCart}
            className={`text-xs font-medium underline-offset-4 hover:underline ${mutedText}`}
          >
            清空
          </button>
        )}
      </div>

      {/* Client & Seat Quick Selector */}
      <div className="mt-3 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={`mb-1 block text-[11px] font-medium ${mutedText}`}>鏡台 / 工位</label>
            <select
              value={seatLabel}
              onChange={(e) => onChangeSeatLabel(e.target.value)}
              className={`w-full rounded-lg border px-2.5 py-2 text-xs font-medium outline-none ${inputCls}`}
            >
              {SEAT_PRESETS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={`mb-1 block text-[11px] font-medium ${mutedText}`}>主責設計師</label>
            <select
              value={defaultStylistId}
              onChange={(e) => onChangeDefaultStylistId(e.target.value)}
              className={`w-full rounded-lg border px-2.5 py-2 text-xs font-medium outline-none ${inputCls}`}
            >
              {stylists.filter((s) => s.active).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className={`mb-1 block text-[11px] font-medium ${mutedText}`}>
            熟客履歷 / 儲值會員
          </label>
          <select
            value={selectedClientId}
            onChange={(e) => onChangeSelectedClientId(e.target.value)}
            className={`w-full rounded-lg border px-2.5 py-2 text-xs font-medium outline-none ${inputCls}`}
          >
            <option value="">＋ 新客／現場客（下方可填姓名）</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}（{c.phone}）· 儲值 NT${c.storedValueBalance.toLocaleString()}
              </option>
            ))}
          </select>
        </div>

        {activeClient ? (
          <div className={`rounded-lg border px-3 py-2 text-xs ${surfaceSubtle}`}>
            <div className="flex items-center justify-between font-semibold">
              <span>{activeClient.name}</span>
              <span className="tabular-nums text-amber-500">
                儲值餘額 NT$ {activeClient.storedValueBalance.toLocaleString()}
              </span>
            </div>
            <p className={`mt-1 line-clamp-2 text-[11px] ${mutedText}`}>
              上次配方：{activeClient.colorFormula || '尚無配方紀錄'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={walkInName}
              onChange={(e) => onChangeWalkInName(e.target.value)}
              placeholder="顧客姓氏（如：王小姐）"
              className={`rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
            />
            <input
              type="tel"
              value={walkInPhone}
              onChange={(e) => onChangeWalkInPhone(e.target.value)}
              placeholder="手機（選填）"
              className={`rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
            />
          </div>
        )}
      </div>

      {/* Held tickets quick strip */}
      {heldTickets.length > 0 && (
        <div className={`mt-3 rounded-lg border p-2.5 ${surfaceSubtle}`}>
          <div className={`mb-1.5 text-[11px] font-semibold ${mutedText}`}>
            暫存掛單（{heldTickets.length}）
          </div>
          <div className="space-y-1.5">
            {heldTickets.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onResumeHeld(h.id)}
                  className="truncate text-left font-medium text-amber-500 hover:underline"
                >
                  取回：{h.label}（{h.items.length} 項）
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteHeld(h.id)}
                  className={`p-1 hover:text-rose-500 ${mutedText}`}
                  title="刪除掛單"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cart Items */}
      <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {cart.length === 0 ? (
          <div className={`flex flex-col items-center justify-center rounded-xl border border-dashed py-10 text-center ${surfaceSubtle}`}>
            <Scissors className={`mb-2 h-7 w-7 opacity-40 ${mutedText}`} />
            <p className={`text-sm font-medium ${headingText}`}>尚未加入服務項目</p>
            <p className={`mt-1 text-xs ${mutedText}`}>點擊左側服務圖卡即可選髮長、設計師與加購</p>
          </div>
        ) : (
          cart.map((line) => (
            <div
              key={line.lineId}
              className={`rounded-xl border p-3 ${surfaceSubtle}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-sm font-semibold ${headingText}`}>
                    {line.serviceName}
                  </div>
                  <div className={`mt-0.5 text-[11px] ${mutedText}`}>
                    {line.stylistName}
                    {line.designationFee > 0 ? ` (+$${line.designationFee})` : ''}
                    {' · '}
                    {line.hairLengthLabel}
                    {line.lengthSurcharge > 0 ? ` (+$${line.lengthSurcharge})` : ''}
                  </div>
                  {line.addons.length > 0 && (
                    <div className={`mt-0.5 text-[11px] text-amber-500`}>
                      加購：{line.addons.map((a) => `${a.label} +$${a.priceDelta}`).join('、')}
                    </div>
                  )}
                  {line.note && (
                    <div className={`mt-0.5 text-[11px] italic ${mutedText}`}>
                      備註：{line.note}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveLine(line.lineId)}
                  className={`rounded-md p-1 hover:text-rose-500 ${mutedText}`}
                  title="移除項目"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateLineQty(line.lineId, -1)}
                    className={`flex h-7 w-7 items-center justify-center rounded-lg border ${surfaceCard}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className={`w-6 text-center text-xs font-bold tabular-nums ${headingText}`}>
                    {line.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateLineQty(line.lineId, 1)}
                    className={`flex h-7 w-7 items-center justify-center rounded-lg border ${surfaceCard}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className={`text-sm font-bold tabular-nums ${headingText}`}>
                  NT$ {line.subtotal.toLocaleString()}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Note & Totals */}
      <div className="mt-3 border-t border-current/10 pt-3">
        <input
          type="text"
          value={orderNote}
          onChange={(e) => onChangeOrderNote(e.target.value)}
          placeholder="備註（如：水溫偏熱、染膏比例、飲品需求）"
          className={`mb-3 w-full rounded-lg border px-3 py-2 text-xs outline-none ${inputCls}`}
        />

        <div className="mb-3 flex items-baseline justify-between">
          <div className={`text-xs ${mutedText}`}>
            共 {cartSummary.count} 項 · 預計 {cartSummary.totalMin} 分鐘
          </div>
          <div className={`text-xl font-black tabular-nums ${headingText}`}>
            NT$ {cartSummary.total.toLocaleString()}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={onHoldTicket}
            className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition disabled:opacity-40 ${surfaceSubtle}`}
          >
            <PauseCircle className="h-4 w-4" />
            掛單
          </button>
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => {
              onSubmitTicket(false);
              setMobileCartOpen(false);
            }}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-500 disabled:opacity-40"
          >
            <Scissors className="h-4 w-4" />
            開單進工位
          </button>
        </div>
        <button
          type="button"
          disabled={cart.length === 0}
          onClick={() => {
            onSubmitTicket(true);
            setMobileCartOpen(false);
          }}
          className={`mt-2 w-full rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-40 ${
            isLightTheme
              ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
              : 'border-emerald-500/40 bg-emerald-600/90 text-white hover:bg-emerald-500'
          }`}
        >
          立即開單並前往櫃檯結帳
        </button>
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left 8 Cols: Categories, Search & 4:3 Visual Cards */}
      <div className="lg:col-span-8">
        {/* Category Strip + Search + Grid Switch */}
        <div className={`rounded-2xl border p-3.5 ${surfaceCard}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {(['全部', ...SALON_SERVICE_CATEGORIES] as const).map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? 'bg-amber-600 text-white shadow-sm'
                        : isLightTheme
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          : 'bg-white/[0.06] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${mutedText}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className={`w-full rounded-xl border py-2 pl-9 pr-3 text-xs outline-none ${inputCls}`}
              />
            </div>

            {/* Mobile 1-col / 2-col Switch */}
            <div className={`flex items-center rounded-xl border p-0.5 sm:hidden ${surfaceSubtle}`}>
              <button
                type="button"
                onClick={() => handleSelectMobileGridCols(1)}
                className={`rounded-lg p-1.5 ${
                  mobileGridCols === 1 ? 'bg-amber-600 text-white' : mutedText
                }`}
                title="單圖大卡"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleSelectMobileGridCols(2)}
                className={`rounded-lg p-1.5 ${
                  mobileGridCols === 2 ? 'bg-amber-600 text-white' : mutedText
                }`}
                title="雙圖並排"
              >
                <Columns2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {crudMode && (
              <button
                type="button"
                onClick={openNewServiceEditor}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Plus className="h-4 w-4" />
                新增服務
              </button>
            )}
          </div>
        </div>

        {/* 4:3 Visual Service Cards Grid */}
        <div
          className={`mt-4 grid gap-3.5 ${
            mobileGridCols === 1 ? 'grid-cols-1' : 'grid-cols-2'
          } sm:grid-cols-2 xl:grid-cols-3`}
        >
          {filteredServices.map((srv) => {
            const imgSrc = resolveSalonServiceImage(srv);
            return (
              <div
                key={srv.id}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${surfaceCard} ${
                  !srv.available ? 'opacity-55' : ''
                }`}
              >
                {srv.lightBoxVideoId && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPlayingVideo({ mediaId: srv.lightBoxVideoId!, title: srv.name });
                    }}
                    title="播放髮型作品影片"
                    className="absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-rose-600/95 hover:bg-rose-500 text-white text-[11px] font-extrabold shadow-lg border border-white/25 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-white" />
                    <span>播放影片</span>
                  </button>
                )}

                {/* 4:3 Editorial Salon Photo */}
                <button
                  type="button"
                  onClick={() => openConfigModal(srv)}
                  className="salon-photo-frame relative aspect-[4/3] w-full text-left"
                >
                  <img
                    src={imgSrc}
                    alt={srv.name}
                    referrerPolicy="no-referrer"
                    className="salon-photo-img h-full w-full object-cover object-center group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between text-white">
                    <span className="text-[11px] font-medium tracking-wide text-white/90">
                      {srv.category} · {srv.durationMin}分
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
                      <Maximize2 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>

                {/* Card Body — Clean Unboxed Metadata */}
                <div className="flex flex-1 flex-col p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4
                      className={`line-clamp-2 text-sm font-bold leading-snug ${headingText}`}
                    >
                      {srv.name}
                    </h4>
                  </div>

                  {srv.description && (
                    <p className={`mt-1 line-clamp-2 text-xs leading-relaxed ${mutedText}`}>
                      {srv.description}
                    </p>
                  )}

                  <div className={`mt-2 text-[11px] ${mutedText}`}>
                    {srv.station === 'STYLIST' ? '設計師主責' : '助理／護髮區'}
                    {srv.lengthSensitive ? ' · 依髮長計價' : ' · 單一價格'}
                    {srv.isHot ? ' · 店內人氣' : ''}
                  </div>

                  <div className="mt-auto flex items-center justify-between pt-3">
                    <div className={`text-base font-black tabular-nums ${headingText}`}>
                      NT$ {srv.price.toLocaleString()}
                      {srv.lengthSensitive && (
                        <span className={`ml-0.5 text-[11px] font-normal ${mutedText}`}>起</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {crudMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditServiceEditor(srv)}
                            className={`rounded-lg border p-1.5 hover:border-amber-500 ${surfaceSubtle}`}
                            title="修改服務"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteService(srv.id)}
                            className={`rounded-lg border p-1.5 text-rose-500 hover:bg-rose-500/10 ${surfaceSubtle}`}
                            title="刪除服務"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openConfigModal(srv)}
                        className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-500"
                      >
                        選購
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filteredServices.length === 0 && (
          <div className={`mt-4 rounded-2xl border py-12 text-center ${surfaceCard}`}>
            <p className={`text-sm font-semibold ${headingText}`}>查無符合條件的服務項目</p>
            <p className={`mt-1 text-xs ${mutedText}`}>請調整分類或清除搜尋關鍵字</p>
          </div>
        )}
      </div>

      {/* Right 4 Cols: Sticky Live Bill / Cart Panel (Desktop) */}
      <div className="hidden lg:col-span-4 lg:block">
        <div className={`sticky top-20 flex max-h-[calc(100vh-6.5rem)] flex-col rounded-2xl border p-4 ${surfaceCard}`}>
          {renderCartPanelContent()}
        </div>
      </div>

      {/* Mobile Floating Bottom Cart Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/15 bg-slate-950/95 px-4 py-3 text-white backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-300">
              {seatLabel} · 已選 {cartSummary.count} 項（{cartSummary.totalMin} 分鐘）
            </div>
            <div className="text-lg font-black tabular-nums">
              NT$ {cartSummary.total.toLocaleString()}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm"
          >
            <ShoppingBag className="h-4 w-4" />
            明細與開單 ({cartSummary.count})
          </button>
        </div>
      </div>

      {/* Mobile Cart Slide-Over Drawer */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs lg:hidden">
          <div className={`flex h-full w-full max-w-md flex-col p-4 ${surfaceCard}`}>
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className={`rounded-lg p-1.5 ${surfaceSubtle}`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">{renderCartPanelContent()}</div>
          </div>
        </div>
      )}

      {/* Service Detail & Customizer Modal (4:3 Photo + Hair Length + Stylist + Add-ons) */}
      {configService && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setConfigService(null)}
        >
          <div
            className={`flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${surfaceCard}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 4:3 Hero Banner */}
            <div className="relative aspect-[4/3] max-h-64 w-full shrink-0 overflow-hidden bg-slate-950">
              <img
                src={resolveSalonServiceImage(configService)}
                alt={configService.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <button
                type="button"
                onClick={() => setConfigService(null)}
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/75"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <div className="text-xs font-medium text-amber-300">
                  {configService.category} · 預估 {configService.durationMin} 分鐘 ·{' '}
                  {configService.station === 'STYLIST' ? '設計師工位' : '助理／護髮工位'}
                </div>
                <h3 className="mt-0.5 text-xl font-bold leading-tight">{configService.name}</h3>
              </div>
            </div>

            {/* Scrollable Options */}
            <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
              {configService.description && (
                <p className={`text-sm leading-relaxed ${mutedText}`}>{configService.description}</p>
              )}

              {/* Stylist Selection */}
              <div>
                <div className={`mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${mutedText}`}>
                  <UserCheck className="h-3.5 w-3.5" />
                  指定設計師
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {stylists
                    .filter((s) => s.active)
                    .map((s) => {
                      const active = configStylistId === s.id;
                      const fee = configService.station === 'STYLIST' ? s.designationFee : 0;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setConfigStylistId(s.id)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition ${
                            active
                              ? 'border-amber-500 bg-amber-600/15 ring-1 ring-amber-500'
                              : surfaceSubtle
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span>{s.name}</span>
                            <span className="tabular-nums text-amber-500">
                              {fee > 0 ? `+$${fee}` : '免指定費'}
                            </span>
                          </div>
                          <div className={`mt-0.5 text-[11px] ${mutedText}`}>{s.title}</div>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Hair Length Surcharge (only for length-sensitive services) */}
              {configService.lengthSensitive && (
                <div>
                  <div className={`mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${mutedText}`}>
                    <Scissors className="h-3.5 w-3.5" />
                    髮長加價（依實際長度勾選）
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SALON_HAIR_LENGTH_OPTIONS.map((opt) => {
                      const active = configLength === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setConfigLength(opt.key)}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                            active
                              ? 'border-amber-500 bg-amber-600/15 ring-1 ring-amber-500'
                              : surfaceSubtle
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="tabular-nums text-amber-500">
                            {opt.surcharge > 0 ? `+$${opt.surcharge}` : '+$0'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Add-ons */}
              {(!configService.allowedAddons || configService.allowedAddons.length > 0) && (
                <div>
                  <div className={`mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${mutedText}`}>
                    <Sparkles className="h-3.5 w-3.5" />
                    專屬加購項目（可複選）
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {SALON_ADDON_OPTIONS.filter(
                      (a) =>
                        !configService.allowedAddons?.length ||
                        configService.allowedAddons.includes(a.id)
                    ).map((addon) => {
                      const checked = configAddons.includes(addon.id);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() =>
                            setConfigAddons((prev) =>
                              prev.includes(addon.id)
                                ? prev.filter((id) => id !== addon.id)
                                : [...prev, addon.id]
                            )
                          }
                          className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                            checked
                              ? 'border-amber-500 bg-amber-600/15'
                              : surfaceSubtle
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded border ${
                                checked
                                  ? 'border-amber-500 bg-amber-600 text-white'
                                  : 'border-current/30'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                            {addon.label}
                          </span>
                          <span className="font-semibold tabular-nums text-amber-500">
                            +${addon.priceDelta}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Note & Quantity */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className={`mb-1 block text-xs font-medium ${mutedText}`}>
                    單項備註（色號／捲度／特殊需求）
                  </label>
                  <input
                    type="text"
                    value={configNote}
                    onChange={(e) => setConfigNote(e.target.value)}
                    placeholder="例如：冷茶棕 8-77、不要太捲、頭皮敏感"
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`mb-1 block text-xs font-medium ${mutedText}`}>數量</label>
                  <div className={`flex items-center justify-between rounded-xl border px-2 py-1 ${surfaceSubtle}`}>
                    <button
                      type="button"
                      onClick={() => setConfigQty((q) => Math.max(1, q - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-black/10"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-sm font-bold tabular-nums">{configQty}</span>
                    <button
                      type="button"
                      onClick={() => setConfigQty((q) => q + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-black/10"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Modal Footer */}
            <div className="flex items-center justify-between border-t border-current/10 px-4 py-3.5 sm:px-5">
              <div>
                <div className={`text-xs ${mutedText}`}>
                  基本 ${configService.price.toLocaleString()}
                  {configCalculated.lengthSurcharge > 0
                    ? ` + 髮長 $${configCalculated.lengthSurcharge}`
                    : ''}
                  {configCalculated.designationFee > 0
                    ? ` + 指定 $${configCalculated.designationFee}`
                    : ''}
                  {configCalculated.addonsSum > 0
                    ? ` + 加購 $${configCalculated.addonsSum}`
                    : ''}
                </div>
                <div className={`text-xl font-black tabular-nums ${headingText}`}>
                  NT$ {configCalculated.subtotal.toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={handleConfirmAddToCart}
                className="flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-amber-500"
              >
                <Plus className="h-4 w-4" />
                加入消費明細
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CRUD Service Add/Edit Modal */}
      {editingService && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs"
          onClick={() => setEditingService(null)}
        >
          <div
            className={`max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border p-5 shadow-2xl ${surfaceCard}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-current/10 pb-3">
              <h3 className={`text-base font-bold ${headingText}`}>
                {isNewService ? '新增沙龍服務／商品' : '修改服務內容與價格'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className={`rounded-lg p-1 ${mutedText}`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className={`mb-1 block text-xs font-medium ${mutedText}`}>服務名稱</label>
                <input
                  type="text"
                  value={editingService.name}
                  onChange={(e) => setEditingService({ ...editingService, name: e.target.value })}
                  placeholder="例如：法式空氣感精剪含洗吹"
                  className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputCls}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`mb-1 block text-xs font-medium ${mutedText}`}>分類</label>
                  <select
                    value={editingService.category}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        category: e.target.value as SalonServiceCategory,
                      })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  >
                    {SALON_SERVICE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={`mb-1 block text-xs font-medium ${mutedText}`}>工位類型</label>
                  <select
                    value={editingService.station}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        station: e.target.value as SalonWorkStation,
                      })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  >
                    <option value="STYLIST">設計師主責工位</option>
                    <option value="ASSISTANT">助理／洗護工位</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`mb-1 block text-xs font-medium ${mutedText}`}>
                    基本售價（NT$）
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingService.price}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        price: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-sm tabular-nums outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`mb-1 block text-xs font-medium ${mutedText}`}>
                    預估時間（分鐘）
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={editingService.durationMin}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        durationMin: Math.max(5, Number(e.target.value) || 30),
                      })
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-sm tabular-nums outline-none ${inputCls}`}
                  />
                </div>
              </div>

              <div>
                <label className={`mb-1 block text-xs font-medium ${mutedText}`}>服務說明</label>
                <textarea
                  rows={2}
                  value={editingService.description || ''}
                  onChange={(e) =>
                    setEditingService({ ...editingService, description: e.target.value })
                  }
                  placeholder="簡要介紹服務流程、使用藥水或特色"
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingService.lengthSensitive}
                    onChange={(e) =>
                      setEditingService({ ...editingService, lengthSensitive: e.target.checked })
                    }
                    className="h-4 w-4 accent-amber-600"
                  />
                  啟用髮長加價（短／中長／長／及腰）
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingService.available}
                    onChange={(e) =>
                      setEditingService({ ...editingService, available: e.target.checked })
                    }
                    className="h-4 w-4 accent-amber-600"
                  />
                  上架販售中
                </label>
              </div>

              {/* Photo Selection */}
              <div className={`rounded-xl border p-3 ${surfaceSubtle}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold">服務封面圖（4:3）</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPhotoGallery((v) => !v)}
                      className="text-xs font-semibold text-amber-500 hover:underline cursor-pointer"
                    >
                      {showPhotoGallery ? '收合內建圖庫' : '選擇內建沙龍圖庫'}
                    </button>
                    {onOpenLightBoxForServicePhoto && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightBoxForServicePhoto((dataUrl) =>
                            setEditingService((prev) =>
                              prev ? { ...prev, imageUrl: dataUrl } : prev
                            )
                          )
                        }
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] px-2.5 py-1 text-xs font-bold text-[#0B0C0E] transition-colors"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>光匣拍攝</span>
                      </button>
                    )}
                    <label className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-500">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingPhoto ? '壓縮中...' : '上傳照片'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadServicePhoto}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {showPhotoGallery && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {SALON_FREE_PHOTO_GALLERY.map((photo) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() =>
                          setEditingService({ ...editingService, imageUrl: photo.url })
                        }
                        className={`overflow-hidden rounded-lg border text-left ${
                          editingService.imageUrl === photo.url
                            ? 'border-amber-500 ring-2 ring-amber-500'
                            : 'border-transparent'
                        }`}
                      >
                        <img
                          src={photo.url}
                          alt={photo.label}
                          referrerPolicy="no-referrer"
                          className="aspect-[4/3] w-full object-cover"
                        />
                        <div className="truncate px-1.5 py-1 text-[10px]">{photo.label}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold ${surfaceSubtle}`}
              >
                取消
              </button>
              <button
                type="button"
                disabled={!editingService.name.trim()}
                onClick={() => {
                  onSaveService(
                    { ...editingService, name: editingService.name.trim() },
                    isNewService
                  );
                  setEditingService(null);
                }}
                className="rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-40"
              >
                儲存變更
              </button>
            </div>
          </div>
        </div>
      )}

      <InlineLightBoxVideoModal
        videoMediaId={playingVideo?.mediaId || null}
        title={playingVideo?.title}
        onClose={() => setPlayingVideo(null)}
      />
    </div>
  );
};
