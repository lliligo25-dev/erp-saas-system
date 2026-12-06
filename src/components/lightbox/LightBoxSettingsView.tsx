/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpRight,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Crosshair,
  Database,
  Hand,
  Hash,
  Images,
  Layers,
  Lock,
  MapPin,
  RotateCcw,
  Scissors,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  UtensilsCrossed,
  Volume2,
} from 'lucide-react';
import {
  formatBytes,
  LIGHTBOX_ERP_SCENARIO_PRESETS,
  LightBoxErpContext,
  LightBoxErpScenario,
  LightBoxMediaItem,
} from '../../services/lightBoxMediaStore';
import {
  composeWatermarkLines,
  drawWatermarkOverlay,
  LightBoxWatermarkPosition,
  renderVirtualStudioSource,
} from '../../services/lightBoxCanvasEngine';
import { BreakfastPosThemeOption } from '../../services/breakfastPosEngine';
import {
  LIGHTBOX_ALL_SYSTEM_TARGET_META,
  LightBoxAutoPublishConfig,
  LightBoxSystemFormOutline,
  getCategoryOptionsForTarget,
  getDefaultOutlineForTarget,
  getSystemTargetMeta,
} from '../../services/lightBoxErpRouter';

export interface LightBoxStudioSettings {
  photoFormat: 'image/jpeg' | 'image/webp';
  photoQuality: number; // 0.7 - 0.96
  videoBitrateMbps: number; // 4 or 10
  timelapseIntervalSec: 2 | 5 | 10;
  watermarkEnabled: boolean;
  watermarkPosition: LightBoxWatermarkPosition;
  watermarkOpacity: number; // 0.15 - 1.0
  watermarkShowTimestamp: boolean;
  watermarkShowOrderCode: boolean;
  watermarkShowLocation: boolean;
  watermarkOrderCode: string;
  watermarkLocation: string;
  watermarkOperator: string;
  seniorVoiceEnabled: boolean;
}

export interface LightBoxAiSystemQuickTarget {
  id: string;
  label: string;
  badge: string;
  description: string;
  systemId: string;
  route: 'breakfast_pos' | 'hair_salon_pos' | 'booking_system' | 'member_fivestar' | 'software_order';
  workspaceSysKey?: string;
}

export const LIGHTBOX_PRIMARY_AI_SYSTEM_TARGETS: LightBoxAiSystemQuickTarget[] = [
  {
    id: 'breakfast_pos',
    label: '專屬早餐店 POS 主頁',
    badge: '30天體驗 · 月租 500 元',
    description: '傳送餐點實拍／宣傳影片並直達早餐店 POS 主頁',
    systemId: 'breakfast_pos',
    route: 'breakfast_pos',
  },
  {
    id: 'hair_salon_pos',
    label: '美髮沙龍 POS 主頁',
    badge: '體驗 · 月租 500 元',
    description: '傳送髮型作品照／剪染影片並直達美髮沙龍 POS 主頁',
    systemId: 'hair_salon_pos',
    route: 'hair_salon_pos',
  },
  {
    id: 'booking_system',
    label: 'AI 個人預約系統主頁',
    badge: '30天體驗 · 月租 100 元',
    description: '傳送預約作品與服務圖文並直達 AI 個人預約主頁',
    systemId: 'workspace:BOOKING',
    route: 'booking_system',
    workspaceSysKey: 'BOOKING_M',
  },
  {
    id: 'workspace_event',
    label: '全能五星・活動花絮主頁',
    badge: '會員 1+1 AI 標配',
    description: '傳送聚餐合照／活動簽收花絮並直達活動行銷主頁',
    systemId: 'workspace:EVENT',
    route: 'member_fivestar',
    workspaceSysKey: 'EVENT_M',
  },
  {
    id: 'workspace_contact',
    label: '全能五星・通訊錄 CRM 主頁',
    badge: '會員 1+1 AI 標配',
    description: '傳送名片／客戶拜訪實拍並直達通訊錄 CRM 主頁',
    systemId: 'workspace:CONTACT',
    route: 'member_fivestar',
    workspaceSysKey: 'CONTACT_M',
  },
  {
    id: 'software_order',
    label: '會員購買／體驗月租 AI 訂購主頁',
    badge: 'AI 軟體訂購與續約中心',
    description: '傳送推廣素材並直達會員購買／體驗月租 AI 系統主頁',
    systemId: 'workspace:ORDER_STORE',
    route: 'software_order',
    workspaceSysKey: 'ORDER_STORE',
  },
];

export const LIGHTBOX_INDUSTRY_AI_TARGETS: LightBoxAiSystemQuickTarget[] = [
  {
    id: 'ind_atomy',
    label: '經銷組織主頁',
    badge: '月租 AI 模組',
    description: '寫入經銷組織主頁',
    systemId: 'workspace:ATOMY',
    route: 'member_fivestar',
    workspaceSysKey: 'ATOMY_M',
  },
  {
    id: 'ind_elder',
    label: '銀髮關懷主頁',
    badge: '月租 AI 模組',
    description: '寫入銀髮關懷主頁',
    systemId: 'workspace:ELDER',
    route: 'member_fivestar',
    workspaceSysKey: 'ELDER_M',
  },
  {
    id: 'ind_product',
    label: '產銷訂單主頁',
    badge: '月租 AI 模組',
    description: '寫入產銷訂單主頁',
    systemId: 'workspace:PRODUCT',
    route: 'member_fivestar',
    workspaceSysKey: 'PRODUCT_M',
  },
  {
    id: 'ind_fruit',
    label: '生鮮蔬果主頁',
    badge: '月租 AI 模組',
    description: '寫入生鮮蔬果主頁',
    systemId: 'workspace:FRUIT',
    route: 'member_fivestar',
    workspaceSysKey: 'FRUIT_M',
  },
  {
    id: 'ind_grocery',
    label: '居家庫存主頁',
    badge: '月租 AI 模組',
    description: '寫入居家庫存主頁',
    systemId: 'workspace:GROCERY',
    route: 'member_fivestar',
    workspaceSysKey: 'GROCERY_M',
  },
  {
    id: 'ind_nail',
    label: '美甲預約主頁',
    badge: '月租 AI 模組',
    description: '寫入美甲預約主頁',
    systemId: 'workspace:NAIL',
    route: 'member_fivestar',
    workspaceSysKey: 'NAIL_M',
  },
  {
    id: 'ind_assoc',
    label: '公會聯誼主頁',
    badge: '月租 AI 模組',
    description: '寫入公會聯誼主頁',
    systemId: 'workspace:ASSOC',
    route: 'member_fivestar',
    workspaceSysKey: 'ASSOC_M',
  },
  {
    id: 'ind_tcm',
    label: '推拿養生主頁',
    badge: '月租 AI 模組',
    description: '寫入推拿養生主頁',
    systemId: 'workspace:TCM',
    route: 'member_fivestar',
    workspaceSysKey: 'TCM_M',
  },
];

interface LightBoxSettingsViewProps {
  settings: LightBoxStudioSettings;
  onChangeSettings: (next: LightBoxStudioSettings) => void;
  erpContext: LightBoxErpContext;
  onApplyErpScenario: (scenario: LightBoxErpScenario) => void;
  totalMediaCount: number;
  totalStorageBytes: number;
  onClearVault: () => void;
  isCinemaMode: boolean;
  activeTheme?: BreakfastPosThemeOption;
  latestItem?: LightBoxMediaItem | null;
  onQuickSendToAiSystem?: (target: LightBoxAiSystemQuickTarget) => void;
  autoPublishConfig: LightBoxAutoPublishConfig;
  onChangeAutoPublishConfig: (next: LightBoxAutoPublishConfig) => void;
  onConfirmOutlineAndShoot: () => void;
  onEnterElderPureMode?: () => void;
}

export const LightBoxSettingsView: React.FC<LightBoxSettingsViewProps> = ({
  settings,
  onChangeSettings,
  erpContext,
  onApplyErpScenario,
  totalMediaCount,
  totalStorageBytes,
  onClearVault,
  isCinemaMode,
  activeTheme,
  latestItem = null,
  onQuickSendToAiSystem,
  autoPublishConfig,
  onChangeAutoPublishConfig,
  onConfirmOutlineAndShoot,
  onEnterElderPureMode,
}) => {
  const isLight = Boolean(activeTheme?.isLight);
  const pageBg = activeTheme ? activeTheme.canvasHex : '#0B0C0E';
  const cardBg = activeTheme ? activeTheme.cardHex : '#15181F';
  const borderCls = isLight ? 'border-slate-200' : 'border-[#262B36]';
  const textCls = isLight ? 'text-slate-900' : 'text-[#F3F4F6]';
  const headingCls = isLight ? 'text-slate-900' : 'text-white';
  const mutedCls = isLight ? 'text-slate-500' : 'text-[#9CA3AF]';
  const subCardCls = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-800 hover:border-[#E5A93B]'
    : 'bg-[#0B0C0E] border-[#262B36] text-[#D1D5DB] hover:border-[#E5A93B]';
  const inputCls = isLight
    ? 'bg-white border-slate-300 text-slate-900'
    : 'bg-[#0B0C0E] border-[#262B36] text-white';

  // Watermark Layer Editor live Canvas preview state
  const wmPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [wmClockTick, setWmClockTick] = useState<number>(() => Date.now());
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoHint, setGeoHint] = useState<string | null>(null);

  useEffect(() => {
    if (!settings.watermarkShowTimestamp) return;
    const timer = window.setInterval(() => setWmClockTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [settings.watermarkShowTimestamp]);

  const watermarkPreviewLines = useMemo(
    () =>
      composeWatermarkLines({
        showTimestamp: settings.watermarkShowTimestamp,
        showOrderCode: settings.watermarkShowOrderCode,
        showLocation: settings.watermarkShowLocation,
        orderCode: settings.watermarkOrderCode,
        location: settings.watermarkLocation,
        operatorName: settings.watermarkOperator,
        tenantId: erpContext.tenantId || '',
        now: new Date(wmClockTick),
      }),
    [
      settings.watermarkShowTimestamp,
      settings.watermarkShowOrderCode,
      settings.watermarkShowLocation,
      settings.watermarkOrderCode,
      settings.watermarkLocation,
      settings.watermarkOperator,
      erpContext.tenantId,
      wmClockTick,
    ]
  );

  // Render exact Canvas watermark burn-in preview onto mini stage canvas
  useEffect(() => {
    const canvas = wmPreviewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 720;
    const h = 405;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const paintOverlay = () => {
      if (settings.watermarkEnabled && watermarkPreviewLines.length > 0) {
        drawWatermarkOverlay(
          ctx,
          w,
          h,
          watermarkPreviewLines,
          settings.watermarkPosition,
          settings.watermarkOpacity
        );
      }
    };

    renderVirtualStudioSource(ctx, w, h, 1800);
    paintOverlay();
  }, [
    settings.watermarkEnabled,
    settings.watermarkPosition,
    settings.watermarkOpacity,
    watermarkPreviewLines,
  ]);

  const handleFillGeoLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoHint('目前瀏覽器不支援定位，請手動輸入拍攝地點');
      return;
    }
    setGeoLoading(true);
    setGeoHint('正在取得目前拍攝位置...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        const label = `現場定位 (${lat}, ${lng})`;
        onChangeSettings({
          ...settings,
          watermarkShowLocation: true,
          watermarkLocation: label,
        });
        setGeoLoading(false);
        setGeoHint('已帶入即時定位座標');
      },
      () => {
        setGeoLoading(false);
        setGeoHint('無法取得定位權限，請改以手動輸入或點選下方快速地點');
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  };

  const activeTargetMeta = useMemo(
    () => getSystemTargetMeta(autoPublishConfig.activeTargetId),
    [autoPublishConfig.activeTargetId]
  );

  const activeOutline: LightBoxSystemFormOutline = useMemo(
    () =>
      autoPublishConfig.outlines[activeTargetMeta.id] ||
      getDefaultOutlineForTarget(activeTargetMeta.id),
    [activeTargetMeta.id, autoPublishConfig.outlines]
  );

  const categoryOptions = useMemo(
    () => getCategoryOptionsForTarget(activeTargetMeta.id),
    [activeTargetMeta.id]
  );

  const nextPreviewTitle = useMemo(() => {
    const base = activeOutline.titlePrefix.trim() || activeTargetMeta.label;
    const seq = Math.max(1, Number(activeOutline.nextSeq) || 1);
    return activeOutline.autoSequence ? `${base} #${String(seq).padStart(2, '0')}` : base;
  }, [activeOutline.autoSequence, activeOutline.nextSeq, activeOutline.titlePrefix, activeTargetMeta.label]);

  const handleSelectOutlineTarget = (targetId: string) => {
    const existing = autoPublishConfig.outlines[targetId] || getDefaultOutlineForTarget(targetId);
    onChangeAutoPublishConfig({
      ...autoPublishConfig,
      activeTargetId: targetId,
      outlines: {
        ...autoPublishConfig.outlines,
        [targetId]: existing,
      },
    });
  };

  const handlePatchActiveOutline = (patch: Partial<LightBoxSystemFormOutline>) => {
    const updated: LightBoxSystemFormOutline = {
      ...activeOutline,
      ...patch,
      targetId: activeTargetMeta.id,
    };
    onChangeAutoPublishConfig({
      ...autoPublishConfig,
      outlines: {
        ...autoPublishConfig.outlines,
        [activeTargetMeta.id]: updated,
      },
    });
  };

  const handleJumpToActiveTarget = () => {
    if (!onQuickSendToAiSystem) return;
    const allTargets = [...LIGHTBOX_PRIMARY_AI_SYSTEM_TARGETS, ...LIGHTBOX_INDUSTRY_AI_TARGETS];
    const found =
      allTargets.find((t) => t.id === activeTargetMeta.id) || {
        id: activeTargetMeta.id,
        label: activeTargetMeta.label,
        badge: activeTargetMeta.badge,
        description: activeTargetMeta.description,
        systemId: activeTargetMeta.systemId,
        route: activeTargetMeta.route,
        workspaceSysKey: activeTargetMeta.workspaceSysKey,
      };
    onQuickSendToAiSystem(found);
  };

  const getTargetIcon = (id: string) => {
    switch (id) {
      case 'breakfast_pos':
        return UtensilsCrossed;
      case 'hair_salon_pos':
        return Scissors;
      case 'booking_system':
        return CalendarCheck;
      case 'workspace_event':
        return Sparkles;
      case 'workspace_contact':
        return Users;
      default:
        return ShoppingBag;
    }
  };

  return (
    <div
      style={{ backgroundColor: pageBg }}
      className={`flex-1 min-h-0 overflow-y-auto ${textCls} p-4 sm:p-6`}
    >
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 0-A. 各系統主頁・表單大綱設定確認（每拍一張自動原生排版回傳） */}
        <section
          style={{ backgroundColor: cardBg }}
          className={`rounded-xl border-2 ${
            autoPublishConfig.enabled ? 'border-emerald-500' : 'border-[#E5A93B]'
          } p-4 sm:p-5 space-y-4`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-[#E5A93B] shrink-0" />
                <h2 className={`text-sm sm:text-base font-bold ${headingCls}`}>
                  各系統主頁「表單大綱設定確認」· 每拍一張自動回傳原生排版
                </h2>
              </div>
              <p className={`text-xs leading-relaxed ${mutedCls}`}>
                先選好目標系統主頁並設定一次共用表單大綱，確認鎖定後回到取景窗只管連續拍照／錄影，
                <strong className={headingCls}>每拍一張自動套用相同大綱寫入該系統主頁的原生卡片排版</strong>
                ，小細節有空再回主頁修改即可！
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onChangeAutoPublishConfig({
                  ...autoPublishConfig,
                  enabled: !autoPublishConfig.enabled,
                })
              }
              className={`px-3.5 py-2 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                autoPublishConfig.enabled
                  ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                  : 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E] hover:bg-[#D4972C]'
              }`}
            >
              {autoPublishConfig.enabled ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>已鎖定・自動回傳上架中</span>
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>開啟自動回傳上架</span>
                </>
              )}
            </button>
          </div>

          {/* Step 1: Choose Target System Main Page */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-bold ${headingCls}`}>
                ① 選擇自動回傳的目標系統主頁（共 {LIGHTBOX_ALL_SYSTEM_TARGET_META.length} 套系統）
              </span>
              <span className="text-[11px] font-semibold text-[#E5A93B]">
                目前選定：{activeTargetMeta.label}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {LIGHTBOX_ALL_SYSTEM_TARGET_META.map((t) => {
                const selected = t.id === activeTargetMeta.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectOutlineTarget(t.id)}
                    className={`px-2.5 py-2 rounded-lg border text-left text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between gap-1.5 ${
                      selected
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B] ring-1 ring-[#E5A93B]'
                        : subCardCls
                    }`}
                  >
                    <span className={`truncate ${selected ? 'text-[#E5A93B] font-bold' : headingCls}`}>
                      {t.label.replace('專屬', '').replace('全能五星・', '')}
                    </span>
                    {selected && <CheckCircle2 className="w-3.5 h-3.5 text-[#E5A93B] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Uniform Form Outline Fields */}
          <div className={`rounded-xl border ${borderCls} p-3.5 sm:p-4 space-y-3.5 ${isLight ? 'bg-slate-50/80' : 'bg-[#0B0C0E]/70'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className={`text-xs font-bold ${headingCls}`}>
                  ② 設定「{activeTargetMeta.label}」共用表單大綱
                </div>
                <div className={`text-[11px] mt-0.5 ${mutedCls}`}>{activeTargetMeta.description}</div>
              </div>
              <button
                type="button"
                onClick={() => handlePatchActiveOutline(getDefaultOutlineForTarget(activeTargetMeta.id))}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${subCardCls}`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>重設此系統預設大綱</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Category */}
              <label className="block space-y-1">
                <span className={`text-[11px] font-semibold ${mutedCls}`}>
                  {activeTargetMeta.categoryLabel}（對齊主頁分類標籤）
                </span>
                <select
                  value={
                    categoryOptions.includes(activeOutline.category)
                      ? activeOutline.category
                      : categoryOptions[0] || activeOutline.category
                  }
                  onChange={(e) => handlePatchActiveOutline({ category: e.target.value })}
                  className={`w-full h-9 px-2.5 rounded-lg border text-xs focus:border-[#E5A93B] focus:outline-none ${inputCls}`}
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              {/* Title Prefix */}
              <label className="block space-y-1">
                <span className={`text-[11px] font-semibold ${mutedCls}`}>
                  {activeTargetMeta.titleLabel}
                </span>
                <input
                  type="text"
                  value={activeOutline.titlePrefix}
                  onChange={(e) => handlePatchActiveOutline({ titlePrefix: e.target.value })}
                  placeholder="例如：新品早午餐、沙龍造型作品"
                  className={`w-full h-9 px-2.5 rounded-lg border text-xs focus:border-[#E5A93B] focus:outline-none ${inputCls}`}
                />
              </label>

              {/* Price / Amount */}
              <label className="block space-y-1">
                <span className={`text-[11px] font-semibold ${mutedCls}`}>
                  {activeTargetMeta.priceLabel}
                </span>
                <input
                  type="number"
                  min={0}
                  value={activeOutline.price}
                  onChange={(e) =>
                    handlePatchActiveOutline({ price: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className={`w-full h-9 px-2.5 rounded-lg border text-xs font-mono focus:border-[#E5A93B] focus:outline-none ${inputCls}`}
                />
              </label>

              {/* Unit / Duration */}
              <label className="block space-y-1">
                <span className={`text-[11px] font-semibold ${mutedCls}`}>
                  {activeTargetMeta.unitLabel}
                </span>
                <input
                  type="text"
                  value={activeOutline.unitOrDuration}
                  onChange={(e) => handlePatchActiveOutline({ unitOrDuration: e.target.value })}
                  className={`w-full h-9 px-2.5 rounded-lg border text-xs focus:border-[#E5A93B] focus:outline-none ${inputCls}`}
                />
              </label>

              {/* Location / Staff */}
              <label className="block space-y-1">
                <span className={`text-[11px] font-semibold ${mutedCls}`}>
                  {activeTargetMeta.locationLabel}
                </span>
                <input
                  type="text"
                  value={activeOutline.locationOrStaff}
                  onChange={(e) => handlePatchActiveOutline({ locationOrStaff: e.target.value })}
                  className={`w-full h-9 px-2.5 rounded-lg border text-xs focus:border-[#E5A93B] focus:outline-none ${inputCls}`}
                />
              </label>

              {/* Badge Tag */}
              <label className="block space-y-1">
                <span className={`text-[11px] font-semibold ${mutedCls}`}>
                  待微調提醒標記（方便稍後回主頁修改）
                </span>
                <input
                  type="text"
                  value={activeOutline.badgeTag}
                  onChange={(e) => handlePatchActiveOutline({ badgeTag: e.target.value })}
                  placeholder="例如：光匣速拍・待微調"
                  className={`w-full h-9 px-2.5 rounded-lg border text-xs focus:border-[#E5A93B] focus:outline-none ${inputCls}`}
                />
              </label>
            </div>

            {/* POS Station Selector (for Breakfast POS / Hair Salon POS) + Auto-Sequence Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {activeTargetMeta.supportsStation === 'breakfast' && (
                <div className="flex items-center gap-2 text-xs">
                  <span className={mutedCls}>廚房出餐工作站：</span>
                  {(
                    [
                      { id: 'GRILL' as const, label: '熱煎料理台' },
                      { id: 'DRINK' as const, label: '飲品吧台' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handlePatchActiveOutline({ kitchenOrStation: st.id })}
                      className={`px-2.5 py-1 rounded-md border text-xs font-semibold cursor-pointer ${
                        activeOutline.kitchenOrStation === st.id
                          ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                          : subCardCls
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}

              {activeTargetMeta.supportsStation === 'salon' && (
                <div className="flex items-center gap-2 text-xs">
                  <span className={mutedCls}>沙龍施作工站：</span>
                  {(
                    [
                      { id: 'STYLIST' as const, label: '設計師主責' },
                      { id: 'ASSISTANT' as const, label: '助理洗護' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handlePatchActiveOutline({ kitchenOrStation: st.id })}
                      className={`px-2.5 py-1 rounded-md border text-xs font-semibold cursor-pointer ${
                        activeOutline.kitchenOrStation === st.id
                          ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                          : subCardCls
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 text-xs ml-auto">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeOutline.autoSequence}
                    onChange={(e) => handlePatchActiveOutline({ autoSequence: e.target.checked })}
                    className="accent-[#E5A93B] w-4 h-4 cursor-pointer"
                  />
                  <span className={`font-semibold ${headingCls}`}>自動流水號 (#01, #02…)</span>
                </label>

                {activeOutline.autoSequence && (
                  <div className="inline-flex items-center gap-1.5">
                    <span className={mutedCls}>下張編號：</span>
                    <input
                      type="number"
                      min={1}
                      value={activeOutline.nextSeq}
                      onChange={(e) =>
                        handlePatchActiveOutline({
                          nextSeq: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className={`w-14 h-7 px-1.5 rounded border text-center text-xs font-mono ${inputCls}`}
                    />
                    <button
                      type="button"
                      onClick={() => handlePatchActiveOutline({ nextSeq: 1 })}
                      className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${subCardCls}`}
                    >
                      歸零
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Common Notes */}
            <label className="block space-y-1">
              <span className={`text-[11px] font-semibold ${mutedCls}`}>
                共用備註／商品介紹大綱（每張自動帶入，稍後可單獨改寫）
              </span>
              <input
                type="text"
                value={activeOutline.notes}
                onChange={(e) => handlePatchActiveOutline({ notes: e.target.value })}
                className={`w-full h-9 px-2.5 rounded-lg border text-xs focus:border-[#E5A93B] focus:outline-none ${inputCls}`}
              />
            </label>
          </div>

          {/* Step 3: Live Preview & Confirm Lock CTA */}
          <div
            className={`rounded-xl border ${
              autoPublishConfig.enabled
                ? 'border-emerald-500/60 bg-emerald-500/10'
                : 'border-[#E5A93B]/50 bg-[#E5A93B]/10'
            } p-3.5 flex flex-wrap items-center justify-between gap-3`}
          >
            <div className="space-y-0.5 min-w-0">
              <div className={`text-xs font-bold ${headingCls}`}>
                下張拍照自動建檔預覽：「{nextPreviewTitle}」
              </div>
              <div className={`text-[11px] ${mutedCls}`}>
                主頁：{activeTargetMeta.label} · 分類：{activeOutline.category}
                {activeOutline.price > 0 ? ` · NT$ ${activeOutline.price}` : ''}
                {autoPublishConfig.publishedCount > 0
                  ? ` · 累計已自動上架 ${autoPublishConfig.publishedCount} 張`
                  : ''}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onQuickSendToAiSystem && (
                <button
                  type="button"
                  onClick={handleJumpToActiveTarget}
                  className={`h-9 px-3 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${subCardCls}`}
                >
                  <span>前往該主頁微調</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#E5A93B]" />
                </button>
              )}
              <button
                type="button"
                onClick={onConfirmOutlineAndShoot}
                className="h-9 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>確認大綱鎖定・立刻開拍</span>
              </button>
            </div>
          </div>
        </section>

        {/* 0-B. 長輩超友善：畫面連點 3 下極簡純拍模式 */}
        <section
          style={{ backgroundColor: cardBg }}
          className={`rounded-xl border ${borderCls} p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E5A93B]/15 text-[#E5A93B] flex items-center justify-center shrink-0">
              <Hand className="w-5 h-5" />
            </div>
            <div className="space-y-0.5 min-w-0">
              <h2 className={`text-sm font-bold ${headingCls}`}>
                長輩極簡純拍手勢：畫面連點 3 下（隱藏全部，只留拍照／攝影）
              </h2>
              <p className={`text-xs leading-relaxed ${mutedCls}`}>
                在取景窗任意空白處<strong className={headingCls}>快速連點 3 下</strong>，立即隱藏所有選單與按鈕，畫面只剩超大「拍照」與「攝影」兩顆鈕；需要調整設定時，<strong className={headingCls}>再連點畫面 3 下</strong>即可全部恢復！
              </p>
            </div>
          </div>
          {onEnterElderPureMode && (
            <button
              type="button"
              onClick={onEnterElderPureMode}
              className="h-10 px-4 rounded-lg bg-[#E5A93B] hover:bg-[#D4972C] text-[#0B0C0E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>立即進入長輩極簡純拍</span>
            </button>
          )}
        </section>

        {/* 0-C. 傳送至「會員購買／體驗月租 AI 系統主頁」快捷按鈕 */}
        {onQuickSendToAiSystem && (
          <section
            style={{ backgroundColor: cardBg }}
            className={`rounded-xl border ${borderCls} p-4 sm:p-5 space-y-4`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Send className="w-4 h-4 text-[#E5A93B] shrink-0" />
                  <h2 className={`text-sm sm:text-base font-bold ${headingCls}`}>
                    傳送到「會員購買／體驗月租 AI 系統主頁」快捷按鈕
                  </h2>
                </div>
                <p className={`text-xs ${mutedCls}`}>
                  點選下方任一已購或體驗月租 AI 系統，即把最新拍攝照片／錄影寫入該系統主頁並直接跳轉前往查看排版。
                </p>
              </div>

              {/* Latest Media Status Strip */}
              <div
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border shrink-0 max-w-full ${subCardCls}`}
              >
                <div className="w-8 h-8 rounded overflow-hidden bg-black shrink-0 flex items-center justify-center">
                  {latestItem ? (
                    <img
                      src={latestItem.thumbnailDataUrl}
                      alt={latestItem.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Images className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className={`text-[11px] font-bold truncate max-w-[160px] ${headingCls}`}>
                    {latestItem ? latestItem.name : '尚無待傳成品'}
                  </div>
                  <div className={`text-[10px] font-mono ${mutedCls}`}>
                    {latestItem
                      ? `${latestItem.kind === 'video' ? '錄影' : '照片'} · ${latestItem.aspectLabel}`
                      : '點擊將直接前往該主頁'}
                  </div>
                </div>
              </div>
            </div>

            {/* Primary 6 Purchased / Rental AI System Shortcuts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {LIGHTBOX_PRIMARY_AI_SYSTEM_TARGETS.map((target) => {
                const Icon = getTargetIcon(target.id);
                return (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => onQuickSendToAiSystem(target)}
                    className={`group text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${subCardCls}`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-[#E5A93B]/15 text-[#E5A93B] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className={`text-xs font-bold truncate ${headingCls}`}>
                            {target.label}
                          </span>
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-[#E5A93B] shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </div>
                      <p className={`text-[11px] leading-relaxed ${mutedCls}`}>
                        {target.description}
                      </p>
                    </div>
                    <div
                      className={`pt-2 border-t ${borderCls} flex items-center justify-between gap-2 text-[11px]`}
                    >
                      <span className="font-semibold text-[#E5A93B] truncate">{target.badge}</span>
                      <span className={`font-bold shrink-0 ${headingCls}`}>
                        {latestItem ? '一鍵傳送並前往' : '直接前往主頁'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Secondary 8 Industry Dual-Track Monthly Rental AI Modules */}
            <div className={`pt-3 border-t ${borderCls} space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${mutedCls}`}>
                  8 大產業月租 AI 系統主頁（一鍵傳送並跳轉）
                </span>
                <span className="text-[11px] font-mono text-[#E5A93B]">全能五星雙軌模組</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {LIGHTBOX_INDUSTRY_AI_TARGETS.map((ind) => (
                  <button
                    key={ind.id}
                    type="button"
                    onClick={() => onQuickSendToAiSystem(ind)}
                    className={`h-9 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${subCardCls}`}
                  >
                    <span className={`truncate ${headingCls}`}>{ind.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#E5A93B] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 1. ERP 業務場景快速連動 */}
        <section
          style={{ backgroundColor: cardBg }}
          className={`rounded-xl border ${borderCls} p-4 sm:p-5 space-y-3`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className={`text-sm font-bold ${headingCls}`}>ERP 業務場景快速套用</h2>
              <p className={`text-xs mt-0.5 ${mutedCls}`}>
                一鍵切換對應比例、浮水印與介面模式，拍攝後可透過 onAttachToErp 直接掛載至 ERP 資料表。
              </p>
            </div>
            {erpContext.tenantId && (
              <span className="text-xs font-mono text-[#E5A93B] shrink-0">
                租戶：{erpContext.tenantId}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {LIGHTBOX_ERP_SCENARIO_PRESETS.map((sc) => {
              const active = erpContext.scenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onApplyErpScenario(sc.id)}
                  className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                    active ? 'bg-[#E5A93B]/15 border-[#E5A93B]' : subCardCls
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold ${headingCls}`}>{sc.label}</span>
                      {active && (
                        <span className="text-[11px] font-semibold text-[#E5A93B]">套用中</span>
                      )}
                    </div>
                    <p className={`text-[11px] leading-relaxed ${mutedCls}`}>{sc.description}</p>
                  </div>
                  <div
                    className={`text-[11px] font-mono pt-2 border-t ${borderCls} flex items-center justify-between ${mutedCls}`}
                  >
                    <span>目標表：{sc.targetTable}</span>
                    <span className="text-[#E5A93B]">{sc.recommendedAspect}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. 浮水印圖層編輯器（Canvas 即時渲染燒錄） */}
        <section
          style={{ backgroundColor: cardBg }}
          className={`rounded-xl border-2 ${
            settings.watermarkEnabled ? 'border-[#E5A93B]' : borderCls
          } p-4 sm:p-5 space-y-4`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#E5A93B]/15 text-[#E5A93B] flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className={`text-sm sm:text-base font-bold ${headingCls}`}>
                    浮水印圖層編輯器（Canvas 即時渲染燒錄）
                  </h2>
                  <span className="text-[11px] font-mono text-[#E5A93B]">即時預覽 · 拍照與錄影同步燒錄</span>
                </div>
                <p className={`text-xs mt-0.5 leading-relaxed ${mutedCls}`}>
                  自由設定浮水印位置（左下、右下、中間）、圖層透明度與預設顯示資訊（時間戳、訂單編號、拍攝地），拍攝當下由瀏覽器 Canvas 直接燒錄進影像像素。
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onChangeSettings({ ...settings, watermarkEnabled: !settings.watermarkEnabled })
              }
              className={`px-3.5 py-2 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                settings.watermarkEnabled
                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                  : subCardCls
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{settings.watermarkEnabled ? '已開啟浮水印燒錄' : '未開啟浮水印'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left: Live WYSIWYG Canvas Preview Stage */}
            <div className="lg:col-span-6 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className={`font-bold ${headingCls}`}>即時 Canvas 燒錄預覽</span>
                <span className={`font-mono text-[11px] ${mutedCls}`}>
                  位置：
                  {settings.watermarkPosition === 'bottom-left'
                    ? '左下'
                    : settings.watermarkPosition === 'bottom-right'
                    ? '右下'
                    : '中間'}{' '}
                  · 透明度 {Math.round(settings.watermarkOpacity * 100)}%
                </span>
              </div>

              <div className="relative rounded-xl overflow-hidden border border-[#262B36] bg-[#0B0C0E] aspect-video shadow-inner">
                <canvas
                  ref={wmPreviewCanvasRef}
                  className="w-full h-full block object-contain"
                />
                {!settings.watermarkEnabled && (
                  <div className="absolute inset-0 bg-black/55 flex items-center justify-center p-4 text-center">
                    <div className="px-3.5 py-2 rounded-lg bg-[#15181F]/90 border border-[#262B36] text-xs text-[#D1D5DB]">
                      浮水印目前為關閉狀態，點右上角「開啟」即可於拍攝時即時燒錄
                    </div>
                  </div>
                )}
                {settings.watermarkEnabled && watermarkPreviewLines.length === 0 && (
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center p-4 text-center">
                    <div className="px-3.5 py-2 rounded-lg bg-amber-950/90 border border-[#E5A93B] text-xs text-amber-200">
                      請至少勾選一項「預設顯示資訊」（時間戳／訂單編號／拍攝地）
                    </div>
                  </div>
                )}
              </div>

              <div className={`text-[11px] leading-relaxed ${mutedCls}`}>
                上圖直接由光匣 Canvas 繪圖引擎即時渲染，與實際按下快門／錄影輸出的浮水印比例與位置完全一致。
              </div>
            </div>

            {/* Right: Layer Controls (Position + Opacity + Display Info Toggles) */}
            <div className="lg:col-span-6 space-y-4">
              {/* Position Selector */}
              <div className="space-y-1.5">
                <div className={`text-xs font-bold ${headingCls}`}>浮水印位置</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'bottom-left' as const, label: '左下', icon: AlignLeft },
                      { id: 'center' as const, label: '中間', icon: AlignCenter },
                      { id: 'bottom-right' as const, label: '右下', icon: AlignRight },
                    ] as const
                  ).map((pos) => {
                    const Icon = pos.icon;
                    const active = settings.watermarkPosition === pos.id;
                    return (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() =>
                          onChangeSettings({
                            ...settings,
                            watermarkEnabled: true,
                            watermarkPosition: pos.id,
                          })
                        }
                        className={`h-10 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                            : subCardCls
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{pos.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Opacity Slider + Quick Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-bold ${headingCls}`}>圖層透明度</span>
                  <span className="font-mono tabular-nums font-bold text-[#E5A93B]">
                    {Math.round(settings.watermarkOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  value={Math.round(settings.watermarkOpacity * 100)}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      watermarkEnabled: true,
                      watermarkOpacity: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-[#E5A93B] cursor-pointer"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { pct: 35, label: '35% 柔和' },
                    { pct: 65, label: '65% 半透' },
                    { pct: 85, label: '85% 標準' },
                    { pct: 100, label: '100% 實色' },
                  ].map((preset) => {
                    const active = Math.round(settings.watermarkOpacity * 100) === preset.pct;
                    return (
                      <button
                        key={preset.pct}
                        type="button"
                        onClick={() =>
                          onChangeSettings({
                            ...settings,
                            watermarkEnabled: true,
                            watermarkOpacity: preset.pct / 100,
                          })
                        }
                        className={`h-7 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#E5A93B]/20 border-[#E5A93B] text-[#E5A93B]'
                            : subCardCls
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Default Display Info Toggles */}
              <div className="space-y-1.5">
                <div className={`text-xs font-bold ${headingCls}`}>預設顯示資訊（可多選）</div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        watermarkEnabled: true,
                        watermarkShowTimestamp: !settings.watermarkShowTimestamp,
                      })
                    }
                    className={`h-10 px-2 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      settings.watermarkShowTimestamp
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                        : subCardCls
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>時間戳</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        watermarkEnabled: true,
                        watermarkShowOrderCode: !settings.watermarkShowOrderCode,
                      })
                    }
                    className={`h-10 px-2 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      settings.watermarkShowOrderCode
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                        : subCardCls
                    }`}
                  >
                    <Hash className="w-3.5 h-3.5 shrink-0" />
                    <span>訂單編號</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        watermarkEnabled: true,
                        watermarkShowLocation: !settings.watermarkShowLocation,
                      })
                    }
                    className={`h-10 px-2 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      settings.watermarkShowLocation
                        ? 'bg-[#E5A93B]/15 border-[#E5A93B] text-[#E5A93B]'
                        : subCardCls
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>拍攝地</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Watermark Text Field Inputs */}
          <div className={`pt-3 border-t ${borderCls} grid grid-cols-1 sm:grid-cols-3 gap-3`}>
            <label className="block space-y-1">
              <span className={`text-xs font-semibold ${mutedCls}`}>
                訂單編號／物流單號／SKU
              </span>
              <input
                type="text"
                value={settings.watermarkOrderCode}
                onChange={(e) =>
                  onChangeSettings({ ...settings, watermarkOrderCode: e.target.value })
                }
                placeholder="例如：ORD-20261206-001"
                className={`w-full h-10 px-3 rounded-lg border text-xs focus:border-[#E5A93B] focus:outline-none font-mono ${inputCls}`}
              />
            </label>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${mutedCls}`}>拍攝地</span>
                <button
                  type="button"
                  disabled={geoLoading}
                  onClick={handleFillGeoLocation}
                  className="text-[11px] font-semibold text-[#E5A93B] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Crosshair className="w-3 h-3" />
                  <span>{geoLoading ? '定位中...' : '帶入 GPS 定位'}</span>
                </button>
              </div>
              <input
                type="text"
                value={settings.watermarkLocation}
                onChange={(e) =>
                  onChangeSettings({ ...settings, watermarkLocation: e.target.value })
                }
                placeholder="例如：台中產地倉儲／門市現場"
                className={`w-full h-10 px-3 rounded-lg border text-xs focus:border-[#E5A93B] focus:outline-none ${inputCls}`}
              />
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {['門市現場', '產地倉儲', '外送簽收點', '活動會場'].map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        watermarkShowLocation: true,
                        watermarkLocation: loc,
                      })
                    }
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${subCardCls}`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
              {geoHint && <div className="text-[11px] text-[#E5A93B]">{geoHint}</div>}
            </div>

            <label className="block space-y-1">
              <span className={`text-xs font-semibold ${mutedCls}`}>拍攝／驗收人員姓名</span>
              <input
                type="text"
                value={settings.watermarkOperator}
                onChange={(e) =>
                  onChangeSettings({ ...settings, watermarkOperator: e.target.value })
                }
                placeholder="例如：總部倉儲驗收員"
                className={`w-full h-10 px-3 rounded-lg border text-xs focus:border-[#E5A93B] focus:outline-none ${inputCls}`}
              />
            </label>
          </div>
        </section>

        {/* 3. 編碼畫質、縮時與語音 */}
        <section
          style={{ backgroundColor: cardBg }}
          className={`rounded-xl border ${borderCls} p-4 sm:p-5 space-y-4`}
        >
          <h2 className={`text-sm font-bold ${headingCls}`}>純前端編碼與輔助設定</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className={`text-xs ${mutedCls}`}>靜態照片格式</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'image/jpeg' as const, label: 'JPEG（高相容）' },
                    { id: 'image/webp' as const, label: 'WebP（超省頻寬）' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, photoFormat: fmt.id })}
                    className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
                      settings.photoFormat === fmt.id
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : subCardCls
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="space-y-1.5 block">
              <div className="flex items-center justify-between text-xs">
                <span className={mutedCls}>照片壓縮品質</span>
                <span className="font-mono tabular-nums text-[#E5A93B]">
                  {Math.round(settings.photoQuality * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={70}
                max={96}
                step={2}
                value={Math.round(settings.photoQuality * 100)}
                onChange={(e) =>
                  onChangeSettings({ ...settings, photoQuality: Number(e.target.value) / 100 })
                }
                className="w-full accent-[#E5A93B] cursor-pointer"
              />
            </label>

            <div className="space-y-1.5">
              <div className={`text-xs ${mutedCls}`}>
                錄影編碼碼率 {isCinemaMode ? '（專業電影已解鎖高碼率）' : ''}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { mbps: 4, label: '標準 4 Mbps' },
                  { mbps: 10, label: '電影高碼率 10 Mbps' },
                ].map((opt) => (
                  <button
                    key={opt.mbps}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, videoBitrateMbps: opt.mbps })}
                    className={`h-9 rounded-lg border text-xs font-semibold cursor-pointer ${
                      settings.videoBitrateMbps === opt.mbps
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : subCardCls
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className={`text-xs ${mutedCls}`}>縮時連拍間隔（專業模式）</div>
              <div className="grid grid-cols-3 gap-2">
                {([2, 5, 10] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, timelapseIntervalSec: sec })}
                    className={`h-9 rounded-lg border text-xs font-mono tabular-nums font-semibold cursor-pointer ${
                      settings.timelapseIntervalSec === sec
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                        : subCardCls
                    }`}
                  >
                    每 {sec} 秒
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className={`pt-3 border-t ${borderCls} flex items-center justify-between gap-3`}>
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#E5A93B]" />
              <div>
                <div className={`text-xs font-semibold ${headingCls}`}>樂齡大字中文語音提示</div>
                <div className={`text-[11px] ${mutedCls}`}>
                  於樂齡大字與連點 3 下極簡純拍模式下，播報倒數、拍照完成與錄影開始／結束語音。
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeSettings({
                  ...settings,
                  seniorVoiceEnabled: !settings.seniorVoiceEnabled,
                })
              }
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer shrink-0 ${
                settings.seniorVoiceEnabled
                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0B0C0E]'
                  : subCardCls
              }`}
            >
              {settings.seniorVoiceEnabled ? '語音開啟' : '語音關閉'}
            </button>
          </div>
        </section>

        {/* 4. IndexedDB 離線暫存管理 */}
        <section
          style={{ backgroundColor: cardBg }}
          className={`rounded-xl border ${borderCls} p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#E5A93B] shrink-0" />
            <div>
              <div className={`text-sm font-bold ${headingCls}`}>本機 IndexedDB 離線媒體暫存庫</div>
              <div className={`text-xs font-mono tabular-nums mt-0.5 ${mutedCls}`}>
                已暫存 {totalMediaCount} 件作品 · 佔用約 {formatBytes(totalStorageBytes)} · 斷網仍可先拍後傳
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={totalMediaCount === 0}
            onClick={onClearVault}
            className={`px-3.5 py-2 rounded-lg hover:bg-[#E11D48] hover:text-white hover:border-[#E11D48] disabled:opacity-40 border text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors ${subCardCls}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>清空離線暫存</span>
          </button>
        </section>
      </div>
    </div>
  );
};
