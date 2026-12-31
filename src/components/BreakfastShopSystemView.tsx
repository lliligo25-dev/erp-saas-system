/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Calculator,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  KeyRound,
  Lock,
  Menu,
  Package,
  Palette,
  Pencil,
  Printer,
  QrCode,
  Radio,
  Receipt,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Truck,
  Unlock,
  Upload,
  UtensilsCrossed,
  Video,
  X,
} from 'lucide-react';
import {
  OFFICIAL_SHARED_APP_URL,
  buildBreakfastPortalUrl,
} from '../services/rolePortalUrlService';
import {
  BREAKFAST_POS_THEMES,
  BreakfastIngredient,
  BreakfastPosCustomTexts,
  BreakfastPosMasterSnapshot,
  BreakfastPosMenuItem,
  BreakfastPosThemeId,
  DEFAULT_CRUD_PASSCODE,
  DEFAULT_POS_CUSTOM_TEXTS,
  POS_STORAGE_KEYS,
  PosHeldOrder,
  PosOrderLine,
  PosOrderTicket,
  PosOrderType,
  PosPaymentMethod,
  PosShiftClosureRecord,
  StockMovementRecord,
  applyBreakfastMasterSnapshotToStorage,
  applyOrderBomToInventory,
  calculateDishFoodCost,
  collectCurrentBreakfastMasterSnapshot,
  getAppliedMasterVersion,
  getInitialPosBgTheme,
  getInitialPosIngredients,
  getInitialPosMenuItems,
  getInitialPosShopName,
  isLocalPosCustomized,
  loadBreakfastPosCustomTexts,
  markLocalPosCustomized,
  readPosStorage,
  saveBreakfastPosCustomTexts,
  writePosStorage,
} from '../services/breakfastPosEngine';
import { BreakfastPosOrderTab } from './BreakfastPosOrderTab';
import { BreakfastPosKitchenTab } from './BreakfastPosKitchenTab';
import { BreakfastPosCheckoutTab } from './BreakfastPosCheckoutTab';
import { BreakfastPosInventoryTab } from './BreakfastPosInventoryTab';
import { LightBoxCameraStudioView } from './LightBoxCameraStudioView';
import {
  NATIVE_PUBLISHED_EVENT,
  compressLightBoxPhotoToDataUrl,
  saveSystemLightBoxAttachment,
} from '../services/lightBoxErpRouter';

export type BreakfastTabKey = 'pos' | 'kitchen' | 'checkout' | 'inventory' | 'plans';
export type CommercialPlanKey = 'SELF_TYPE' | 'COMPANY_SETUP' | 'ANNUAL_ALL_IN';
export type BillingCycle = 'annual' | 'monthly';
export type OnboardingStage =
  | 'PENDING_PAYMENT'
  | 'MENU_TYPING'
  | 'MENU_READY'
  | 'QR_SHIPPING'
  | 'LIVE';

export interface BreakfastMerchantOrder {
  id: string;
  createdAt: string;
  merchantName: string;
  ownerName: string;
  phone: string;
  shippingAddress: string;
  tableCount: number;
  menuItemEstimate: string;
  sponsorMid: string;
  storeId: string;
  planKey: CommercialPlanKey;
  planName: string;
  billingCycle: BillingCycle;
  setupFeeNtd: number;
  subscriptionFeeNtd: number;
  qrKitFeeNtd: number;
  upfrontTotalNtd: number;
  waivedSetupFeeNtd: number;
  stage: OnboardingStage;
  note: string;
}

interface BreakfastShopSystemViewProps {
  initialShopName?: string | null;
  initialTableLabel?: string | null;
  initialTab?: string | null;
  onExitToMain: () => void;
  exitLabel?: string;
  onOpenSettingsDrawer?: () => void;
  settingsDrawerOpen?: boolean;
  onExportStandaloneTemplate?: () => Promise<{ ok: boolean; message?: string }> | void;
  standaloneExporting?: boolean;
  onPublishMasterDefault?: (
    snapshot: BreakfastPosMasterSnapshot
  ) => Promise<{ ok: boolean; message?: string }>;
  publishingMasterDefault?: boolean;
  trialBanner?: {
    remainingDays: number;
    expiresAtLabel: string;
    renewalPending?: boolean;
    onUpgradeClick: () => void;
  } | null;
}

// =========================================================================
// 500 元月租閉環分紅常數（與原本 100 元制度完全相同比例，每代 1 × 5 = 5 點）
// 平帳驗證：75 + 75 + 30 + 30 + 150 + 140 = 500 點 (100%)
// =========================================================================
export const BREAKFAST_DIVIDEND_CONFIG = {
  MONTHLY_RENT_NTD: 500,
  MULTIPLIER: 5,
  SPONSOR_GENERATIONS: 15,
  SPONSOR_PER_GEN: 5, // 1 * 5 = 5 點/代
  SPONSOR_TOTAL: 75, // 15%
  PLACEMENT_GENERATIONS: 15,
  PLACEMENT_PER_GEN: 5, // 1 * 5 = 5 點/代
  PLACEMENT_TOTAL: 75, // 15%
  STORE_GENERATIONS: 6,
  STORE_PER_GEN: 5, // 1 * 5 = 5 點/代
  STORE_TOTAL: 30, // 6%
  CENTER_GENERATIONS: 6,
  CENTER_PER_GEN: 5, // 1 * 5 = 5 點/代
  CENTER_TOTAL: 30, // 6%
  ABANY_TECH_POOL: 150, // 30%
  HQ_OPS_POOL: 140, // 28%
} as const;

const SETUP_FEE_TIERS = [
  { amount: 1500, label: 'NT$ 1,500', desc: '50 項以內標準早餐菜單' },
  { amount: 2000, label: 'NT$ 2,000', desc: '51–120 項含加料客製標籤' },
  { amount: 2500, label: 'NT$ 2,500', desc: '120 項以上多規格門市' },
] as const;

const ANNUAL_ALL_IN_TIERS = [
  {
    key: 'STANDARD' as const,
    label: '標準年繳全包（12 期 × $500）',
    annualPrice: 6000,
    monthlyEquiv: 500,
    defaultTables: 10,
    summary:
      '含 12 個月完整 500 元閉環分紅（每代 1×5）＋ 專人代打全套菜單 ＋ 設計寄送櫃檯壓克力立牌 1 組與防水桌貼 10 張',
  },
  {
    key: 'PRO' as const,
    label: '旗艦多桌年繳全包（含雙立牌）',
    annualPrice: 7500,
    monthlyEquiv: 625,
    defaultTables: 16,
    summary:
      '含標準年繳全部（12 期 × $500 閉環分紅）＋ 食材進耗存毛利報表 ＋ 櫃檯立牌 2 組、防水桌貼 16 張與外帶預約立牌',
  },
] as const;

const STAGE_META: Record<OnboardingStage, { label: string; textClass: string }> = {
  PENDING_PAYMENT: { label: '待收款確認', textClass: 'text-amber-400' },
  MENU_TYPING: { label: '已收款 · 代打菜單中', textClass: 'text-sky-400' },
  MENU_READY: { label: '菜單完成 · 待印製立牌', textClass: 'text-indigo-300' },
  QR_SHIPPING: { label: '桌貼 QR 立牌寄送中', textClass: 'text-violet-300' },
  LIVE: { label: '已上線正式營業', textClass: 'text-emerald-400' },
};

const STAGE_ORDER: OnboardingStage[] = [
  'PENDING_PAYMENT',
  'MENU_TYPING',
  'MENU_READY',
  'QR_SHIPPING',
  'LIVE',
];

const ORDERS_STORAGE_KEY = 'breakfast_system_merchant_orders_v1';

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function normalizeInitialTab(tab?: string | null): BreakfastTabKey {
  if (tab === 'kitchen') return 'kitchen';
  if (tab === 'checkout') return 'checkout';
  if (tab === 'inventory') return 'inventory';
  if (tab === 'plans' || tab === 'onboarding') return 'plans';
  if (tab === 'order' || tab === 'pos') return 'pos';
  return 'pos';
}

export const BreakfastShopSystemView: React.FC<BreakfastShopSystemViewProps> = ({
  initialShopName,
  initialTableLabel,
  initialTab,
  onExitToMain,
  exitLabel = '返回統一登入中心',
  onOpenSettingsDrawer,
  settingsDrawerOpen = false,
  onExportStandaloneTemplate,
  standaloneExporting = false,
  onPublishMasterDefault,
  publishingMasterDefault = false,
  trialBanner = null,
}) => {
  const [activeTab, setActiveTab] = useState<BreakfastTabKey>(() =>
    normalizeInitialTab(initialTab)
  );
  const [plansSubTab, setPlansSubTab] = useState<'plans' | 'onboarding'>(() =>
    initialTab === 'onboarding' ? 'onboarding' : 'plans'
  );

  // Auto-hide 30-day trial banner 10 seconds after boot
  const hasTrialBanner = Boolean(trialBanner);
  const [trialBannerVisible, setTrialBannerVisible] = useState<boolean>(hasTrialBanner);
  const [trialBannerSecondsLeft, setTrialBannerSecondsLeft] = useState<number>(10);

  useEffect(() => {
    if (!hasTrialBanner) {
      setTrialBannerVisible(false);
      return;
    }
    setTrialBannerVisible(true);
    setTrialBannerSecondsLeft(10);

    const intervalId = window.setInterval(() => {
      setTrialBannerSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    const timeoutId = window.setTimeout(() => {
      setTrialBannerVisible(false);
    }, 10000);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(timeoutId);
    };
  }, [hasTrialBanner]);

  // Plans & 500 NTD (1x5) Dividend Calculator State
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('annual');
  const [selectedPlan, setSelectedPlan] = useState<CommercialPlanKey>('ANNUAL_ALL_IN');
  const [setupFeeTier, setSetupFeeTier] = useState<number>(2000);
  const [annualTierKey, setAnnualTierKey] = useState<'STANDARD' | 'PRO'>('STANDARD');
  const [includeExtraQrKit, setIncludeExtraQrKit] = useState<boolean>(false);
  const [simShopCount, setSimShopCount] = useState<number>(10);
  const [simCycle, setSimCycle] = useState<'monthly' | 'annual'>('monthly');

  // Merchant Sign-up & Dispatch State
  const [merchantOrders, setMerchantOrders] = useState<BreakfastMerchantOrder[]>(() =>
    readJsonStorage<BreakfastMerchantOrder[]>(ORDERS_STORAGE_KEY, [])
  );
  const [merchantName, setMerchantName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [tableCount, setTableCount] = useState<number>(10);
  const [menuItemEstimate, setMenuItemEstimate] = useState('約 65 項（蛋餅、吐司、漢堡、鐵板麵、飲料）');
  const [sponsorMid, setSponsorMid] = useState('A-00064');
  const [boundStoreId, setBoundStoreId] = useState('S-HQ-01');
  const [orderNote, setOrderNote] = useState('');

  // QR Stand Preview State (Shop Name persisted across Business & CRUD Modes)
  const [previewShopName, setPreviewShopName] = useState(() =>
    initialShopName?.trim() ||
    readPosStorage<string>(POS_STORAGE_KEYS.SHOP_NAME, getInitialPosShopName())
  );
  const [previewTableLabel, setPreviewTableLabel] = useState(
    initialTableLabel?.trim() || '1 號桌 · 掃碼免排隊'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Password-Protected Page CRUD Mode State (Default: false = Clean Business Page / 營業頁面)
  const [crudMode, setCrudMode] = useState<boolean>(false);
  const [posTexts, setPosTexts] = useState<BreakfastPosCustomTexts>(() =>
    loadBreakfastPosCustomTexts()
  );
  const [crudPasscode, setCrudPasscode] = useState<string>(() =>
    readPosStorage<string>(POS_STORAGE_KEYS.CRUD_PASSCODE, DEFAULT_CRUD_PASSCODE)
  );
  const [passwordModalOpen, setPasswordModalOpen] = useState<boolean>(false);
  const [passcodeInput, setPasscodeInput] = useState<string>('');
  const [passcodeError, setPasscodeError] = useState<string>('');
  const [showPasscode, setShowPasscode] = useState<boolean>(false);
  const [changePasscodeOpen, setChangePasscodeOpen] = useState<boolean>(false);
  const [newPasscodeDraft, setNewPasscodeDraft] = useState<string>('');

  // Complete Breakfast POS System State (Menu + BOM Inventory + Tickets + Held Orders + Shift Closures)
  const [posMenuItems, setPosMenuItems] = useState<BreakfastPosMenuItem[]>(() =>
    readPosStorage<BreakfastPosMenuItem[]>(POS_STORAGE_KEYS.MENU, getInitialPosMenuItems())
  );
  const [posIngredients, setPosIngredients] = useState<BreakfastIngredient[]>(() =>
    readPosStorage<BreakfastIngredient[]>(
      POS_STORAGE_KEYS.INGREDIENTS,
      getInitialPosIngredients()
    )
  );
  const [posMovements, setPosMovements] = useState<StockMovementRecord[]>(() =>
    readPosStorage<StockMovementRecord[]>(POS_STORAGE_KEYS.MOVEMENTS, [])
  );
  const [posTickets, setPosTickets] = useState<PosOrderTicket[]>(() =>
    readPosStorage<PosOrderTicket[]>(POS_STORAGE_KEYS.TICKETS, [])
  );
  const [posHeldOrders, setPosHeldOrders] = useState<PosHeldOrder[]>(() =>
    readPosStorage<PosHeldOrder[]>(POS_STORAGE_KEYS.HELD_ORDERS, [])
  );
  const [posShiftClosures, setPosShiftClosures] = useState<PosShiftClosureRecord[]>(() =>
    readPosStorage<PosShiftClosureRecord[]>(POS_STORAGE_KEYS.SHIFT_CLOSURES, [])
  );
  const [queueSeq, setQueueSeq] = useState<number>(() =>
    readPosStorage<number>(POS_STORAGE_KEYS.QUEUE_SEQ, 1)
  );
  const [checkoutFocusTicketId, setCheckoutFocusTicketId] = useState<string | null>(null);
  const [posBgTheme, setPosBgTheme] = useState<BreakfastPosThemeId>(() => {
    const saved = readPosStorage<string>(POS_STORAGE_KEYS.BG_THEME, getInitialPosBgTheme());
    return BREAKFAST_POS_THEMES.some((t) => t.id === saved)
      ? (saved as BreakfastPosThemeId)
      : getInitialPosBgTheme();
  });
  const [masterSyncRevision, setMasterSyncRevision] = useState(0);
  const [floatingPaletteOpen, setFloatingPaletteOpen] = useState(false);
  const [paletteToneFilter, setPaletteToneFilter] = useState<'all' | 'dark' | 'light'>('all');
  const [hidePosTopCards, setHidePosTopCards] = useState(false);
  const [mobilePosMenuOpen, setMobilePosMenuOpen] = useState(false);
  const [posMobileView, setPosMobileView] = useState<
    'dining' | 'menu' | 'cart' | 'settled' | 'held'
  >('menu');
  const [posCartItemCount, setPosCartItemCount] = useState(0);
  const [lightBoxModal, setLightBoxModal] = useState<{
    mode: 'main' | 'dishCover';
    returnLabel: string;
    onDishPhotoCaptured?: (dataUrl: string) => void;
    initialCaptureKind?: 'photo' | 'video';
    initialTab?: 'studio' | 'live';
  } | null>(null);
  const themeScrollRef = useRef<HTMLDivElement | null>(null);
  const settledTicketsCount = useMemo(
    () => posTickets.filter((t) => t.paymentStatus === 'PAID').length,
    [posTickets]
  );

  useEffect(() => {
    if (!mobilePosMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobilePosMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobilePosMenuOpen]);

  // 開機同步總部已發布的早餐店初始樣板（尚未自行客製修改的會員開機直接載入最新初始畫面）
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/breakfast-pos/master-default', {
          credentials: 'include',
        });
        if (!res.ok) return;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;
        const data = (await res.json()) as {
          ok?: boolean;
          template?: BreakfastPosMasterSnapshot | null;
        };
        if (cancelled || !data?.ok || !data.template) return;
        if (isLocalPosCustomized()) return;
        const incomingVersion = data.template.version || data.template.updatedAt || '';
        if (incomingVersion && incomingVersion === getAppliedMasterVersion()) return;

        applyBreakfastMasterSnapshotToStorage(data.template);
        if (!initialShopName?.trim()) {
          setPreviewShopName(data.template.shopName);
        }
        setPosTexts(loadBreakfastPosCustomTexts());
        setPosMenuItems(data.template.menu);
        setPosIngredients(data.template.ingredients);
        setPosBgTheme(data.template.bgTheme);
        setMasterSyncRevision((v) => v + 1);
      } catch {
        // Standalone exported project or offline environment — keep baked-in defaults
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialShopName]);

  const activeThemeIndex = useMemo(() => {
    const idx = BREAKFAST_POS_THEMES.findIndex((t) => t.id === posBgTheme);
    return idx >= 0 ? idx : 0;
  }, [posBgTheme]);

  const activeThemeMeta = BREAKFAST_POS_THEMES[activeThemeIndex] || BREAKFAST_POS_THEMES[0];

  const filteredThemes = useMemo(() => {
    if (paletteToneFilter === 'dark') return BREAKFAST_POS_THEMES.filter((t) => !t.isLight);
    if (paletteToneFilter === 'light') return BREAKFAST_POS_THEMES.filter((t) => t.isLight);
    return BREAKFAST_POS_THEMES;
  }, [paletteToneFilter]);

  const handleSelectBgTheme = (themeId: BreakfastPosThemeId) => {
    setPosBgTheme(themeId);
    writePosStorage(POS_STORAGE_KEYS.BG_THEME, themeId);
  };

  const handleStepBgTheme = (delta: -1 | 1) => {
    const len = BREAKFAST_POS_THEMES.length;
    const nextIdx = (activeThemeIndex + delta + len) % len;
    handleSelectBgTheme(BREAKFAST_POS_THEMES[nextIdx].id);
  };

  const handleFloatingButtonWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    handleStepBgTheme(e.deltaY > 0 ? 1 : -1);
  };

  // Toast / Feedback State
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedQuote, setCopiedQuote] = useState(false);

  const showFeedback = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  // 即時接收「光匣 → 拍攝設定表單大綱」每拍一張自動建立的原生早餐店餐點卡
  useEffect(() => {
    const onNativePublished = (ev: Event) => {
      const detail = (ev as CustomEvent<{ targetId?: string; createdTitle?: string }>).detail;
      if (detail?.targetId !== 'breakfast_pos') return;
      setPosMenuItems(
        readPosStorage<BreakfastPosMenuItem[]>(POS_STORAGE_KEYS.MENU, getInitialPosMenuItems())
      );
      setMasterSyncRevision((v) => v + 1);
      if (detail.createdTitle) {
        showFeedback(
          true,
          `光匣已自動新增餐點卡「${detail.createdTitle}」，有空可點擊卡片微調品名與售價！`
        );
      }
    };
    window.addEventListener(NATIVE_PUBLISHED_EVENT, onNativePublished);
    return () => window.removeEventListener(NATIVE_PUBLISHED_EVENT, onNativePublished);
  }, []);

  const selectedAnnualTier = useMemo(
    () => ANNUAL_ALL_IN_TIERS.find((t) => t.key === annualTierKey) || ANNUAL_ALL_IN_TIERS[0],
    [annualTierKey]
  );

  const currentQuote = useMemo(() => {
    const extraQrFee = includeExtraQrKit ? 600 : 0;

    if (selectedPlan === 'SELF_TYPE') {
      const subFee = billingCycle === 'annual' ? 6000 : 500;
      return {
        planName: '方案 1 · 客戶自己打字（自助開業版）',
        setupFeeNtd: 0,
        subscriptionFeeNtd: subFee,
        qrKitFeeNtd: extraQrFee,
        upfrontTotalNtd: subFee + extraQrFee,
        waivedSetupFeeNtd: 0,
        cashflowNote:
          billingCycle === 'annual'
            ? '年繳 NT$ 6,000（12 期 × NT$ 500 閉環分紅），免建置代辦費'
            : '月租 NT$ 500/月（含 30 天免費試用 · 每代 1×5 分紅），免建置代辦費',
      };
    }

    if (selectedPlan === 'COMPANY_SETUP') {
      const subFee = billingCycle === 'annual' ? 6000 : 500;
      return {
        planName: `方案 2 · 公司代辦建置（一次性建置費 NT$ ${setupFeeTier.toLocaleString()}）`,
        setupFeeNtd: setupFeeTier,
        subscriptionFeeNtd: subFee,
        qrKitFeeNtd: extraQrFee,
        upfrontTotalNtd: setupFeeTier + subFee + extraQrFee,
        waivedSetupFeeNtd: 0,
        cashflowNote:
          billingCycle === 'annual'
            ? `建置費 NT$ ${setupFeeTier.toLocaleString()} ＋ 年繳 NT$ 6,000`
            : `首期入袋 NT$ ${(setupFeeTier + 500).toLocaleString()}（含建置代辦費 NT$ ${setupFeeTier.toLocaleString()} ＋ 首月 NT$ 500）`,
      };
    }

    const subFee = selectedAnnualTier.annualPrice;
    return {
      planName: `方案 3 · ${selectedAnnualTier.label}（代打菜單 ＋ 桌貼 QR 立牌寄送）`,
      setupFeeNtd: 0,
      subscriptionFeeNtd: subFee,
      qrKitFeeNtd: extraQrFee,
      upfrontTotalNtd: subFee + extraQrFee,
      waivedSetupFeeNtd: 2500,
      cashflowNote: `一次入袋 NT$ ${(subFee + extraQrFee).toLocaleString()} 年繳現金流（免 NT$ 2,500 建置費 ＋ 含立牌桌貼設計寄送）`,
    };
  }, [selectedPlan, billingCycle, setupFeeTier, selectedAnnualTier, includeExtraQrKit]);

  // 500 NTD Closed-Loop Dividend Simulation (Every Gen = 1 * 5 = 5 pts)
  const dividendSim = useMemo(() => {
    const shops = Math.max(1, Math.min(500, Number(simShopCount) || 1));
    const periods = simCycle === 'annual' ? 12 : 1;
    const totalRent = BREAKFAST_DIVIDEND_CONFIG.MONTHLY_RENT_NTD * shops * periods;
    return {
      shops,
      periods,
      totalRent,
      sponsorPerGen: BREAKFAST_DIVIDEND_CONFIG.SPONSOR_PER_GEN * shops * periods,
      sponsorTotal: BREAKFAST_DIVIDEND_CONFIG.SPONSOR_TOTAL * shops * periods,
      placementPerGen: BREAKFAST_DIVIDEND_CONFIG.PLACEMENT_PER_GEN * shops * periods,
      placementTotal: BREAKFAST_DIVIDEND_CONFIG.PLACEMENT_TOTAL * shops * periods,
      storePerGen: BREAKFAST_DIVIDEND_CONFIG.STORE_PER_GEN * shops * periods,
      storeTotal: BREAKFAST_DIVIDEND_CONFIG.STORE_TOTAL * shops * periods,
      centerPerGen: BREAKFAST_DIVIDEND_CONFIG.CENTER_PER_GEN * shops * periods,
      centerTotal: BREAKFAST_DIVIDEND_CONFIG.CENTER_TOTAL * shops * periods,
      abanyTechTotal: BREAKFAST_DIVIDEND_CONFIG.ABANY_TECH_POOL * shops * periods,
      hqOpsTotal: BREAKFAST_DIVIDEND_CONFIG.HQ_OPS_POOL * shops * periods,
    };
  }, [simShopCount, simCycle]);

  const effectiveShopName = merchantName.trim() || previewShopName;

  const qrStandOrderUrl = useMemo(() => {
    return buildBreakfastPortalUrl(OFFICIAL_SHARED_APP_URL, {
      device: 'mobile',
      tab: 'order',
      shop: effectiveShopName,
      table: previewTableLabel,
    });
  }, [effectiveShopName, previewTableLabel]);

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(qrStandOrderUrl, {
      width: 340,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (mounted) setQrDataUrl(url);
      })
      .catch(() => {
        if (mounted) setQrDataUrl('');
      });
    return () => {
      mounted = false;
    };
  }, [qrStandOrderUrl]);

  // Metrics for Merchant Sign-ups
  const collectedCashflow = useMemo(
    () =>
      merchantOrders
        .filter((o) => o.stage !== 'PENDING_PAYMENT')
        .reduce((sum, o) => sum + o.upfrontTotalNtd, 0),
    [merchantOrders]
  );

  const annualRatio = useMemo(() => {
    if (merchantOrders.length === 0) return 0;
    const count = merchantOrders.filter(
      (o) => o.planKey === 'ANNUAL_ALL_IN' || o.billingCycle === 'annual'
    ).length;
    return Math.round((count / merchantOrders.length) * 100);
  }, [merchantOrders]);

  // Live POS Top-Bar Counters
  const pendingKitchenCount = useMemo(
    () =>
      posTickets.filter(
        (t) => t.kitchenStatus === 'PENDING' || t.kitchenStatus === 'COOKING'
      ).length,
    [posTickets]
  );

  const unpaidCheckoutCount = useMemo(
    () => posTickets.filter((t) => t.paymentStatus === 'UNPAID').length,
    [posTickets]
  );

  const lowStockCount = useMemo(
    () => posIngredients.filter((ing) => ing.stock <= ing.safetyStock).length,
    [posIngredients]
  );

  const handleSelectPlan = (plan: CommercialPlanKey) => {
    setSelectedPlan(plan);
    if (plan === 'ANNUAL_ALL_IN') {
      setBillingCycle('annual');
      setTableCount(selectedAnnualTier.defaultTables);
    }
  };

  const handleCopyLineQuote = async () => {
    const shop = merchantName.trim() || '貴早餐店';
    const text = [
      `【專屬早餐店智慧點餐系統 · 多方案報價單】`,
      `適用門市：${shop}`,
      `專屬系統網址：${buildBreakfastPortalUrl(OFFICIAL_SHARED_APP_URL, { device: 'mobile' })}`,
      `────────────────────`,
      `一、方案 1｜客戶自己打字（自助開業版）`,
      `・一次性建置代辦費：NT$ 0（附早餐店標準菜單範本，老闆自行打字調整）`,
      `・月租費用：NT$ 500 / 月（含 30 天免費試用，或年繳 NT$ 6,000 / 年）`,
      ``,
      `二、方案 2｜公司代辦建置（專人幫打菜單上架）`,
      `・一次性建置代辦費：NT$ ${setupFeeTier.toLocaleString()}（NT$ 1,500～2,500 依品項數）`,
      `・月租費用：NT$ 500 / 月（或年繳 NT$ 6,000 / 年）`,
      `・公司專人把紙本菜單打好、設定加料標籤並完成獨立雲端試算表串接`,
      ``,
      `三、方案 3｜年繳全包尊榮版（最推薦 · 免建置費送桌貼立牌）`,
      `・標準年繳全包：NT$ 6,000 / 年（12 個月 × NT$ 500）`,
      `・旗艦多桌年繳全包：NT$ 7,500 / 年（含雙立牌＋16 桌貼＋毛利分析）`,
      `・年繳直接免費贈送：專人代打菜單 ＋ 設計並實體寄送櫃檯壓克力立牌與防水桌貼 QR Code（現省 NT$ 2,500+）`,
      `────────────────────`,
      `★ 同享總部閉環月租分紅（月租 500 元 · 每代 1×5 = 5 點）：`,
      `  15 代直推推薦 75 點 ＋ 15 代雙軌安置 75 點 ＋ 6 代經營店 30 點 ＋ 6 代教育中心 30 點 ＋ 科技池 150 點 ＋ 營運池 140 點 ＝ 500 點平帳`,
      `────────────────────`,
      `目前選定方案：${currentQuote.planName}`,
      `首期總計：NT$ ${currentQuote.upfrontTotalNtd.toLocaleString()}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedQuote(true);
      setTimeout(() => setCopiedQuote(false), 2500);
      showFeedback(true, '已複製 LINE 專屬報價單文字（含三方案與 500 元 1×5 分紅說明）。');
    } catch {
      showFeedback(false, '剪貼簿權限受限，無法自動複製。');
    }
  };

  const handleCreateMerchantOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const shop = merchantName.trim();
    const owner = ownerName.trim();
    const tel = phone.trim();
    if (!shop || !owner || !tel) {
      showFeedback(false, '請完整填寫早餐店名稱、老闆姓名與聯絡電話。');
      return;
    }
    if (selectedPlan === 'ANNUAL_ALL_IN' && !shippingAddress.trim()) {
      showFeedback(false, '方案 3 含桌貼 QR 立牌實體寄送，請填寫門市收件地址。');
      return;
    }

    const newOrder: BreakfastMerchantOrder = {
      id: `BF-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      merchantName: shop,
      ownerName: owner,
      phone: tel,
      shippingAddress: shippingAddress.trim() || '線上電子檔交付（免寄送）',
      tableCount: Math.max(1, Math.min(80, Number(tableCount) || 1)),
      menuItemEstimate: menuItemEstimate.trim() || '標準早餐菜單',
      sponsorMid: sponsorMid.trim().toUpperCase() || 'A-00064',
      storeId: boundStoreId.trim().toUpperCase() || 'S-HQ-01',
      planKey: selectedPlan,
      planName: currentQuote.planName,
      billingCycle: selectedPlan === 'ANNUAL_ALL_IN' ? 'annual' : billingCycle,
      setupFeeNtd: currentQuote.setupFeeNtd,
      subscriptionFeeNtd: currentQuote.subscriptionFeeNtd,
      qrKitFeeNtd: currentQuote.qrKitFeeNtd,
      upfrontTotalNtd: currentQuote.upfrontTotalNtd,
      waivedSetupFeeNtd: currentQuote.waivedSetupFeeNtd,
      stage: 'PENDING_PAYMENT',
      note: orderNote.trim(),
    };

    const next = [newOrder, ...merchantOrders];
    setMerchantOrders(next);
    writeJsonStorage(ORDERS_STORAGE_KEY, next);
    setPreviewShopName(shop);
    setMerchantName('');
    setOwnerName('');
    setPhone('');
    setShippingAddress('');
    setOrderNote('');
    showFeedback(
      true,
      `已建立簽約派工單 ${newOrder.id}（${shop}），首期應收 NT$ ${newOrder.upfrontTotalNtd.toLocaleString()}（適用 500 元 / 每代 1×5 分紅）。`
    );
  };

  const handleAdvanceOrderStage = (orderId: string) => {
    const next = merchantOrders.map((o) => {
      if (o.id !== orderId) return o;
      const idx = STAGE_ORDER.indexOf(o.stage);
      return { ...o, stage: STAGE_ORDER[(idx + 1) % STAGE_ORDER.length] };
    });
    setMerchantOrders(next);
    writeJsonStorage(ORDERS_STORAGE_KEY, next);
  };

  const handleDeleteMerchantOrder = (orderId: string) => {
    const next = merchantOrders.filter((o) => o.id !== orderId);
    setMerchantOrders(next);
    writeJsonStorage(ORDERS_STORAGE_KEY, next);
    showFeedback(true, `已移除簽約派工單 ${orderId}。`);
  };

  const handleDownloadQrStandPng = (shopTitle?: string, tableText?: string) => {
    if (!qrDataUrl) return;
    const title = (shopTitle || effectiveShopName).trim() || '專屬早餐店';
    const tableLabel = (tableText || previewTableLabel).trim() || '1 號桌 · 掃碼點餐';

    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 1040;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, canvas.width / 2, 122);

    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 28px "Noto Sans TC", sans-serif';
    ctx.fillText(tableLabel, canvas.width / 2, 178);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '22px "Noto Sans TC", sans-serif';
    ctx.fillText('手機相機掃描即可點餐 · 免下載 App · 訂單直達煎台', canvas.width / 2, 228);

    const qrSize = 440;
    const qrX = (canvas.width - qrSize) / 2;
    const qrY = 278;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);

    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

      ctx.fillStyle = '#f1f5f9';
      ctx.font = 'bold 25px "Noto Sans TC", sans-serif';
      ctx.fillText('1. 掃描 QR Code   ·   2. 選餐點與客製   ·   3. 送單免排隊', canvas.width / 2, 825);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText('支援內用桌號點餐與上班前外帶預約自取', canvas.width / 2, 886);

      ctx.fillStyle = '#64748b';
      ctx.font = '15px monospace';
      ctx.fillText(`${OFFICIAL_SHARED_APP_URL}/?portal=breakfast`, canvas.width / 2, 956);

      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `早餐店桌貼立牌_${title}_${tableLabel.replace(/\s+/g, '')}.png`;
      link.click();
      showFeedback(true, `已匯出印刷級桌貼 QR 立牌 PNG（${title} - ${tableLabel}）。`);
    };
    img.src = qrDataUrl;
  };

  // =========================================================================
  // Complete Breakfast POS Handlers (Menu, Order, KDS, Checkout, Inventory)
  // =========================================================================
  const handleOpenCrudPasswordModal = () => {
    setPasscodeInput('');
    setPasscodeError('');
    setShowPasscode(false);
    setPasswordModalOpen(true);
  };

  const handleVerifyCrudPasscode = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcodeInput.trim() === crudPasscode) {
      setCrudMode(true);
      setPasswordModalOpen(false);
      setPasscodeInput('');
      setPasscodeError('');
      showFeedback(
        true,
        '密碼驗證成功！已解鎖所有頁面修改（CRUD）區塊，完成編輯後請按「存檔」隱藏修改區塊並回到營業頁面。'
      );
      return;
    }
    setPasscodeError('密碼錯誤，請重新輸入（預設密碼：8888）。');
  };

  const handlePublishAsMasterDefault = async (overrides?: {
    shopName?: string;
    customTexts?: BreakfastPosCustomTexts;
    bgTheme?: BreakfastPosThemeId;
    menu?: BreakfastPosMenuItem[];
    ingredients?: BreakfastIngredient[];
  }): Promise<{ ok: boolean; message?: string }> => {
    if (!onPublishMasterDefault) {
      return { ok: false, message: '僅限總部管理員可設定全體會員開機初始值。' };
    }
    const snapshot = collectCurrentBreakfastMasterSnapshot({
      shopName: overrides?.shopName ?? previewShopName,
      customTexts: overrides?.customTexts ?? posTexts,
      bgTheme: overrides?.bgTheme ?? posBgTheme,
      menu: overrides?.menu ?? posMenuItems,
      ingredients: overrides?.ingredients ?? posIngredients,
    });
    const result = await onPublishMasterDefault(snapshot);
    if (result.ok) {
      writePosStorage(POS_STORAGE_KEYS.MASTER_VERSION, snapshot.version);
      markLocalPosCustomized(false);
      showFeedback(
        true,
        result.message ||
          '已將目前早餐店完整設定取代為開機初始值！所有會員購買開機與匯出獨立樣本都將直接呈現此畫面。'
      );
    } else {
      showFeedback(
        false,
        result.message || '取代開機初始值失敗，請確認已登入總部帳號後再試。'
      );
    }
    return result;
  };

  const handleSaveAndLockCrud = async () => {
    const cleanShopName = previewShopName.trim() || getInitialPosShopName();
    setPreviewShopName(cleanShopName);
    writePosStorage(POS_STORAGE_KEYS.SHOP_NAME, cleanShopName);
    const savedTexts = saveBreakfastPosCustomTexts(posTexts);
    setPosTexts(savedTexts);
    writePosStorage(POS_STORAGE_KEYS.MENU, posMenuItems);
    writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, posIngredients);
    writePosStorage(POS_STORAGE_KEYS.BG_THEME, posBgTheme);
    setFloatingPaletteOpen(false);
    setChangePasscodeOpen(false);
    setNewPasscodeDraft('');
    setCrudMode(false);
    if (onPublishMasterDefault) {
      await handlePublishAsMasterDefault({
        shopName: cleanShopName,
        customTexts: savedTexts,
        bgTheme: posBgTheme,
        menu: posMenuItems,
        ingredients: posIngredients,
      });
      return;
    }
    markLocalPosCustomized(true);
    showFeedback(true, '已存檔！所有修改（CRUD）、自訂文字與介面底色已儲存並隱藏修改區塊，目前呈現正式營業頁面。');
  };

  const handleResetPosTexts = () => {
    setPosTexts(DEFAULT_POS_CUSTOM_TEXTS);
    saveBreakfastPosCustomTexts(DEFAULT_POS_CUSTOM_TEXTS);
    showFeedback(true, '已還原 POS 系統預設文字。');
  };

  const handleUpdateCrudPasscode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPasscodeDraft.trim();
    if (clean.length < 4) {
      showFeedback(false, '新密碼請至少輸入 4 碼字元或數字。');
      return;
    }
    setCrudPasscode(clean);
    writePosStorage(POS_STORAGE_KEYS.CRUD_PASSCODE, clean);
    setNewPasscodeDraft('');
    setChangePasscodeOpen(false);
    showFeedback(true, '已更新頁面修改（CRUD）解鎖密碼。');
  };

  const handleAddPosMenuItem = (item: Omit<BreakfastPosMenuItem, 'id' | 'available'>) => {
    const created: BreakfastPosMenuItem = {
      ...item,
      id: `M-${Date.now().toString().slice(-4)}`,
      available: true,
    };
    const next = [created, ...posMenuItems];
    setPosMenuItems(next);
    writePosStorage(POS_STORAGE_KEYS.MENU, next);
    showFeedback(true, `已新增餐點「${created.name}」NT$ ${created.price}（已同步 POS 菜單與 BOM 成本）。`);
  };

  const handleUpdatePosMenuItem = (
    id: string,
    patch: Partial<Omit<BreakfastPosMenuItem, 'id'>>
  ) => {
    const target = posMenuItems.find((m) => m.id === id);
    if (!target) return;
    const next = posMenuItems.map((m) => (m.id === id ? { ...m, ...patch } : m));
    setPosMenuItems(next);
    writePosStorage(POS_STORAGE_KEYS.MENU, next);
    showFeedback(true, `已更新餐點「${patch.name || target.name}」設定。`);
  };

  const handleTogglePosMenuItem = (id: string) => {
    const next = posMenuItems.map((m) => (m.id === id ? { ...m, available: !m.available } : m));
    setPosMenuItems(next);
    writePosStorage(POS_STORAGE_KEYS.MENU, next);
  };

  const handleDeletePosMenuItem = (id: string) => {
    const target = posMenuItems.find((m) => m.id === id);
    const next = posMenuItems.filter((m) => m.id !== id);
    setPosMenuItems(next);
    writePosStorage(POS_STORAGE_KEYS.MENU, next);
    if (target) {
      showFeedback(true, `已從菜單移除「${target.name}」。`);
    }
  };

  const handleDuplicatePosMenuItem = (id: string) => {
    const idx = posMenuItems.findIndex((m) => m.id === id);
    if (idx < 0) return;
    const target = posMenuItems[idx];
    const baseName = target.name.replace(/\s*\(複製(?:\s*\d+)?\)$/, '');
    let copyName = `${baseName} (複製)`;
    let suffix = 2;
    while (posMenuItems.some((m) => m.name === copyName)) {
      copyName = `${baseName} (複製 ${suffix})`;
      suffix += 1;
    }
    const cloned: BreakfastPosMenuItem = {
      ...target,
      id: `M-${Date.now().toString().slice(-5)}${Math.floor(Math.random() * 10)}`,
      name: copyName,
      available: true,
      bom: target.bom.map((b) => ({ ...b })),
    };
    const next = [
      ...posMenuItems.slice(0, idx + 1),
      cloned,
      ...posMenuItems.slice(idx + 1),
    ];
    setPosMenuItems(next);
    writePosStorage(POS_STORAGE_KEYS.MENU, next);
    showFeedback(true, `已複製餐點「${target.name}」→「${cloned.name}」。`);
  };

  const handleReorderPosMenuItems = (sourceId: string, targetId: string) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    const fromIdx = posMenuItems.findIndex((m) => m.id === sourceId);
    const toIdx = posMenuItems.findIndex((m) => m.id === targetId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const next = [...posMenuItems];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setPosMenuItems(next);
    writePosStorage(POS_STORAGE_KEYS.MENU, next);
  };

  const handleSubmitPosOrder = (payload: {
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
  }): PosOrderTicket | null => {
    if (payload.lines.length === 0) {
      showFeedback(false, '購物車尚未選取任何餐點。');
      return null;
    }

    const subtotal = payload.lines.reduce(
      (sum, l) => sum + (l.unitPrice + l.extraPrice) * l.qty,
      0
    );
    const discountAmount = Math.max(0, Math.min(subtotal, Math.round(payload.discountAmount || 0)));
    const totalAmount = Math.max(0, subtotal - discountAmount);

    // Calculate BOM + extra modifier estimated food cost
    const menuMap = new Map(posMenuItems.map((m) => [m.id, m]));
    const ingMap = new Map(posIngredients.map((i) => [i.id, i]));
    const estimatedFoodCost = Math.round(
      payload.lines.reduce((sum, l) => {
        const dish = menuMap.get(l.itemId);
        let unitCost = dish ? calculateDishFoodCost(dish, posIngredients) : Math.round(l.unitPrice * 0.35);
        for (const mod of l.modifiers) {
          if (mod.includes('加蛋')) unitCost += ingMap.get('ING-02')?.unitCost || 5;
          if (mod.includes('加起司')) unitCost += ingMap.get('ING-05')?.unitCost || 6;
          if (mod.includes('加薯餅')) unitCost += ingMap.get('ING-10')?.unitCost || 9;
        }
        return sum + unitCost * l.qty;
      }, 0)
    );

    const nowIso = new Date().toISOString();
    const payMethod: PosPaymentMethod | undefined = payload.payNow
      ? payload.paymentMethod || '現金'
      : undefined;
    const cashReceived =
      payload.payNow && payMethod === '現金'
        ? Math.max(totalAmount, Number(payload.cashReceived) || totalAmount)
        : payload.payNow
        ? totalAmount
        : 0;
    const cashChange =
      payload.payNow && payMethod === '現金' ? Math.max(0, cashReceived - totalAmount) : 0;

    const ticket: PosOrderTicket = {
      id: `POS-${Date.now().toString().slice(-6)}`,
      queueNo: queueSeq,
      createdAt: nowIso,
      shopName: previewShopName,
      orderType: payload.orderType,
      tableLabel: payload.tableLabel,
      customerName: payload.customerName?.trim() || undefined,
      customerPhone: payload.customerPhone?.trim() || undefined,
      lines: payload.lines,
      subtotal,
      discountAmount,
      discountLabel: payload.discountLabel,
      totalAmount,
      estimatedFoodCost,
      paymentStatus: payload.payNow ? 'PAID' : 'UNPAID',
      paymentMethod: payMethod,
      cashReceived,
      cashChange,
      paidAt: payload.payNow ? nowIso : undefined,
      kitchenStatus: 'PENDING',
      note: payload.note,
      taxId: payload.taxId || undefined,
      stockDeducted: true,
    };

    const { nextIngredients, newMovements } = applyOrderBomToInventory({
      ticketId: ticket.id,
      lines: payload.lines,
      menuItems: posMenuItems,
      ingredients: posIngredients,
      direction: -1,
    });

    const nextTickets = [ticket, ...posTickets];
    const nextMovements = [...newMovements, ...posMovements].slice(0, 500);
    const nextSeq = queueSeq + 1;

    setPosTickets(nextTickets);
    setPosIngredients(nextIngredients);
    setPosMovements(nextMovements);
    setQueueSeq(nextSeq);

    writePosStorage(POS_STORAGE_KEYS.TICKETS, nextTickets);
    writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, nextIngredients);
    writePosStorage(POS_STORAGE_KEYS.MOVEMENTS, nextMovements);
    writePosStorage(POS_STORAGE_KEYS.QUEUE_SEQ, nextSeq);

    const newlyLow = nextIngredients.filter((ing) => {
      const prev = ingMap.get(ing.id);
      return prev && prev.stock > prev.safetyStock && ing.stock <= ing.safetyStock;
    });

    const lowWarningText =
      newlyLow.length > 0
        ? ` ⚠️ 庫存預警：${newlyLow.map((i) => `${i.name}(剩${i.stock}${i.unit})`).join('、')}，請至「進銷存」叫貨！`
        : '';

    const payStatusText = payload.payNow
      ? `已收款（${payMethod}${cashChange > 0 ? ` · 找零 NT$ ${cashChange}` : ''}）`
      : '先送單後結帳（已加入收銀待結佇列）';

    showFeedback(
      true,
      `已出單 #${String(ticket.queueNo).padStart(3, '0')}（${ticket.tableLabel} · NT$ ${ticket.totalAmount.toLocaleString()}）${payStatusText}，已送廚房 KDS 並自動扣料。${lowWarningText}`
    );

    return ticket;
  };

  const handleSaveHeldOrder = (order: Omit<PosHeldOrder, 'id' | 'savedAt'>) => {
    const held: PosHeldOrder = {
      ...order,
      id: `HOLD-${Date.now().toString().slice(-5)}`,
      savedAt: new Date().toISOString(),
    };
    const next = [held, ...posHeldOrders];
    setPosHeldOrders(next);
    writePosStorage(POS_STORAGE_KEYS.HELD_ORDERS, next);
    showFeedback(true, `已暫存掛單（${held.tableLabel} · ${held.lines.reduce((s, l) => s + l.qty, 0)} 份），可隨時一鍵取回。`);
  };

  const handleRecallHeldOrder = (heldId: string): PosHeldOrder | undefined => {
    const found = posHeldOrders.find((h) => h.id === heldId);
    if (!found) return undefined;
    const next = posHeldOrders.filter((h) => h.id !== heldId);
    setPosHeldOrders(next);
    writePosStorage(POS_STORAGE_KEYS.HELD_ORDERS, next);
    showFeedback(true, `已取回暫存掛單（${found.tableLabel}）。`);
    return found;
  };

  const handleDeleteHeldOrder = (heldId: string) => {
    const next = posHeldOrders.filter((h) => h.id !== heldId);
    setPosHeldOrders(next);
    writePosStorage(POS_STORAGE_KEYS.HELD_ORDERS, next);
  };

  const handleAdvanceKitchenStatus = (ticketId: string) => {
    const nowIso = new Date().toISOString();
    const next = posTickets.map((t) => {
      if (t.id !== ticketId) return t;
      if (t.kitchenStatus === 'PENDING') {
        return { ...t, kitchenStatus: 'COOKING' as const };
      }
      if (t.kitchenStatus === 'COOKING') {
        return {
          ...t,
          kitchenStatus: 'DONE' as const,
          completedAt: nowIso,
          lines: t.lines.map((l) => ({ ...l, cookedDone: true })),
        };
      }
      return t;
    });
    setPosTickets(next);
    writePosStorage(POS_STORAGE_KEYS.TICKETS, next);
  };

  const handleToggleLineCooked = (ticketId: string, lineId: string) => {
    const next = posTickets.map((t) => {
      if (t.id !== ticketId) return t;
      const updatedLines = t.lines.map((l) =>
        l.lineId === lineId ? { ...l, cookedDone: !l.cookedDone } : l
      );
      const nextStatus =
        t.kitchenStatus === 'PENDING' && updatedLines.some((l) => l.cookedDone)
          ? ('COOKING' as const)
          : t.kitchenStatus;
      return { ...t, kitchenStatus: nextStatus, lines: updatedLines };
    });
    setPosTickets(next);
    writePosStorage(POS_STORAGE_KEYS.TICKETS, next);
  };

  const handleSettlePosTicket = (params: {
    ticketId: string;
    paymentMethod: PosPaymentMethod;
    cashReceived: number;
    discountAmount: number;
    discountLabel: string;
    taxId?: string;
  }) => {
    const target = posTickets.find((t) => t.id === params.ticketId);
    if (!target || target.paymentStatus !== 'UNPAID') return;

    const discountAmount = Math.max(0, Math.min(target.subtotal, Math.round(params.discountAmount)));
    const totalAmount = Math.max(0, target.subtotal - discountAmount);
    const cashReceived =
      params.paymentMethod === '現金'
        ? Math.max(totalAmount, Math.round(params.cashReceived || totalAmount))
        : totalAmount;
    const cashChange = params.paymentMethod === '現金' ? Math.max(0, cashReceived - totalAmount) : 0;

    const next = posTickets.map((t) => {
      if (t.id !== params.ticketId) return t;
      return {
        ...t,
        discountAmount,
        discountLabel: params.discountLabel,
        totalAmount,
        paymentStatus: 'PAID' as const,
        paymentMethod: params.paymentMethod,
        cashReceived,
        cashChange,
        paidAt: new Date().toISOString(),
        taxId: params.taxId || t.taxId,
      };
    });

    setPosTickets(next);
    writePosStorage(POS_STORAGE_KEYS.TICKETS, next);
    setCheckoutFocusTicketId(null);
    showFeedback(
      true,
      `已完成結帳 #${String(target.queueNo).padStart(3, '0')}（${target.tableLabel} · ${params.paymentMethod} NT$ ${totalAmount.toLocaleString()}${cashChange > 0 ? ` · 找零 NT$ ${cashChange}` : ''}）。`
    );
  };

  const handleVoidPosTicket = (ticketId: string) => {
    const target = posTickets.find((t) => t.id === ticketId);
    if (!target || target.paymentStatus === 'VOIDED') return;

    let nextIngredients = posIngredients;
    let nextMovements = posMovements;

    if (target.stockDeducted) {
      const restock = applyOrderBomToInventory({
        ticketId: target.id,
        lines: target.lines,
        menuItems: posMenuItems,
        ingredients: posIngredients,
        direction: 1,
      });
      nextIngredients = restock.nextIngredients;
      nextMovements = [...restock.newMovements, ...posMovements].slice(0, 500);
      setPosIngredients(nextIngredients);
      setPosMovements(nextMovements);
      writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, nextIngredients);
      writePosStorage(POS_STORAGE_KEYS.MOVEMENTS, nextMovements);
    }

    const nextTickets = posTickets.map((t) =>
      t.id === ticketId
        ? {
            ...t,
            paymentStatus: 'VOIDED' as const,
            kitchenStatus: 'VOIDED' as const,
            stockDeducted: false,
          }
        : t
    );
    setPosTickets(nextTickets);
    writePosStorage(POS_STORAGE_KEYS.TICKETS, nextTickets);
    showFeedback(
      true,
      `已作廢退單 #${String(target.queueNo).padStart(3, '0')}（${target.tableLabel}），並已自動回補原物料庫存。`
    );
  };

  const handleCloseShift = (payload: Omit<PosShiftClosureRecord, 'id' | 'closedAt'>) => {
    const record: PosShiftClosureRecord = {
      ...payload,
      id: `Z-${Date.now().toString().slice(-6)}`,
      closedAt: new Date().toISOString(),
    };
    const next = [record, ...posShiftClosures];
    setPosShiftClosures(next);
    writePosStorage(POS_STORAGE_KEYS.SHIFT_CLOSURES, next);
    const diffText =
      record.cashVariance === 0
        ? '錢箱帳實相符（$0）'
        : `錢箱差異 ${record.cashVariance > 0 ? '+' : ''}NT$ ${record.cashVariance}`;
    showFeedback(
      true,
      `已完成 Z-Report 交班日結（${record.shiftLabel} · 營收 NT$ ${record.totalRevenue.toLocaleString()} · ${diffText}）。`
    );
  };

  const handlePurchaseStockIn = (params: {
    ingredientId: string;
    qty: number;
    unitCost: number;
    supplier: string;
    note: string;
  }) => {
    const target = posIngredients.find((i) => i.id === params.ingredientId);
    if (!target || params.qty <= 0) return;

    const ts = new Date().toISOString();
    const afterStock = Math.round((target.stock + params.qty) * 100) / 100;
    const weightedUnitCost =
      target.stock > 0
        ? Math.round(
            ((target.stock * target.unitCost + params.qty * params.unitCost) /
              (target.stock + params.qty)) *
              10
          ) / 10
        : params.unitCost;

    const nextIngredients = posIngredients.map((i) =>
      i.id === target.id
        ? {
            ...i,
            stock: afterStock,
            unitCost: weightedUnitCost,
            supplier: params.supplier || i.supplier,
            updatedAt: ts,
          }
        : i
    );

    const mv: StockMovementRecord = {
      id: `IN-${Date.now().toString().slice(-6)}`,
      createdAt: ts,
      ingredientId: target.id,
      ingredientName: target.name,
      unit: target.unit,
      type: 'PURCHASE_IN',
      deltaQty: params.qty,
      afterStock,
      unitCost: params.unitCost,
      totalCost: Math.round(params.qty * params.unitCost),
      refCode: `PO-${Date.now().toString().slice(-5)}`,
      note: params.note || `供應商進貨：${params.supplier || target.supplier}`,
    };

    const nextMovements = [mv, ...posMovements].slice(0, 500);
    setPosIngredients(nextIngredients);
    setPosMovements(nextMovements);
    writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, nextIngredients);
    writePosStorage(POS_STORAGE_KEYS.MOVEMENTS, nextMovements);
    showFeedback(
      true,
      `已入庫「${target.name}」+${params.qty} ${target.unit}（進價 NT$ ${params.unitCost}，最新庫存 ${afterStock} ${target.unit}）。`
    );
  };

  const handleAdjustOrWasteStock = (params: {
    ingredientId: string;
    mode: 'WASTE_OUT' | 'AUDIT_ADJUST';
    qtyOrNewStock: number;
    note: string;
  }) => {
    const target = posIngredients.find((i) => i.id === params.ingredientId);
    if (!target) return;

    const ts = new Date().toISOString();
    const afterStock =
      params.mode === 'WASTE_OUT'
        ? Math.max(0, Math.round((target.stock - params.qtyOrNewStock) * 100) / 100)
        : Math.max(0, Math.round(params.qtyOrNewStock * 100) / 100);
    const deltaQty = Math.round((afterStock - target.stock) * 100) / 100;
    if (deltaQty === 0) {
      showFeedback(false, '盤點數量與帳面庫存相同，無需異動。');
      return;
    }

    const nextIngredients = posIngredients.map((i) =>
      i.id === target.id ? { ...i, stock: afterStock, updatedAt: ts } : i
    );

    const mv: StockMovementRecord = {
      id: `ADJ-${Date.now().toString().slice(-6)}`,
      createdAt: ts,
      ingredientId: target.id,
      ingredientName: target.name,
      unit: target.unit,
      type: params.mode,
      deltaQty,
      afterStock,
      unitCost: target.unitCost,
      totalCost: Math.round(Math.abs(deltaQty) * target.unitCost),
      refCode: params.mode === 'WASTE_OUT' ? 'WASTE' : 'AUDIT',
      note:
        params.note ||
        (params.mode === 'WASTE_OUT' ? '食材耗損／報廢登記' : '實地盤點庫存校正'),
    };

    const nextMovements = [mv, ...posMovements].slice(0, 500);
    setPosIngredients(nextIngredients);
    setPosMovements(nextMovements);
    writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, nextIngredients);
    writePosStorage(POS_STORAGE_KEYS.MOVEMENTS, nextMovements);
    showFeedback(
      true,
      `已更新「${target.name}」庫存（${deltaQty > 0 ? '+' : ''}${deltaQty} ${target.unit}，現有 ${afterStock} ${target.unit}）。`
    );
  };

  const handleAddIngredient = (
    ing: Omit<BreakfastIngredient, 'id' | 'updatedAt'>
  ): BreakfastIngredient => {
    const ts = new Date().toISOString();
    const created: BreakfastIngredient = {
      ...ing,
      id: `ING-${Date.now().toString().slice(-4)}`,
      updatedAt: ts,
    };
    const next = [created, ...posIngredients];
    setPosIngredients(next);
    writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, next);
    showFeedback(true, `已新增原物料「${created.name}」（期初庫存 ${created.stock} ${created.unit}）。`);
    return created;
  };

  const handleUpdateIngredient = (
    id: string,
    patch: Partial<Omit<BreakfastIngredient, 'id' | 'updatedAt'>>
  ) => {
    const target = posIngredients.find((i) => i.id === id);
    if (!target) return;
    const ts = new Date().toISOString();
    const next = posIngredients.map((i) =>
      i.id === id ? { ...i, ...patch, updatedAt: ts } : i
    );
    setPosIngredients(next);
    writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, next);
    showFeedback(true, `已更新原物料「${patch.name || target.name}」主檔。`);
  };

  const handleDeleteIngredient = (id: string) => {
    const target = posIngredients.find((i) => i.id === id);
    if (!target) return;
    const next = posIngredients.filter((i) => i.id !== id);
    setPosIngredients(next);
    writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, next);
    showFeedback(true, `已刪除原物料「${target.name}」。`);
  };

  const handleRenameMenuCategory = (oldCat: string, newCat: string) => {
    const clean = newCat.trim();
    if (!clean || clean === oldCat) return;
    const nextMenu = posMenuItems.map((m) =>
      m.category === oldCat ? { ...m, category: clean } : m
    );
    setPosMenuItems(nextMenu);
    writePosStorage(POS_STORAGE_KEYS.MENU, nextMenu);
    showFeedback(true, `已將餐點分類「${oldCat}」修改為「${clean}」，相關餐點已同步更新。`);
  };

  const handleRenameIngredient = (ingredientId: string, newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    const target = posIngredients.find((i) => i.id === ingredientId);
    if (!target || target.name === clean) return;
    const ts = new Date().toISOString();
    const next = posIngredients.map((i) =>
      i.id === ingredientId ? { ...i, name: clean, updatedAt: ts } : i
    );
    setPosIngredients(next);
    writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, next);
    showFeedback(true, `已將原物料「${target.name}」修改為「${clean}」。`);
  };

  const handleRenameIngredientField = (
    field: 'category' | 'supplier' | 'unit',
    oldVal: string,
    newVal: string
  ) => {
    const clean = newVal.trim();
    if (!clean || clean === oldVal) return;
    const ts = new Date().toISOString();
    const next = posIngredients.map((i) =>
      i[field] === oldVal ? { ...i, [field]: clean, updatedAt: ts } : i
    );
    setPosIngredients(next);
    writePosStorage(POS_STORAGE_KEYS.INGREDIENTS, next);
    const fieldName = field === 'category' ? '原物料分類' : field === 'supplier' ? '供應廠商' : '計量單位';
    showFeedback(true, `已將${fieldName}「${oldVal}」修改為「${clean}」，相關品項已同步更新。`);
  };

  const handleGoToCheckoutFromKitchen = (ticketId: string) => {
    setCheckoutFocusTicketId(ticketId);
    setActiveTab('checkout');
  };

  return (
    <div
      data-pos-theme={posBgTheme}
      data-pos-mode={activeThemeMeta.isLight ? 'light' : 'dark'}
      data-crud-mode={crudMode ? 'true' : 'false'}
      className="bf-pos-root min-h-screen min-h-[100dvh] w-full flex-1 bg-slate-950 text-slate-100 flex flex-col"
    >
      {/* Unified Fixed Single-Row Top Bar (All Devices: Desktop / Laptop / Tablet / Mobile): [☰ 內/外 點餐 餐/明 結/明 掛單 ☰] */}
      <header
        aria-label="頂部固定快速切換列"
        className="bf-pos-mobile-topbar fixed top-0 inset-x-0 z-40 h-12 bg-slate-950/95 backdrop-blur-md border-b border-slate-800 shadow-lg"
      >
        <div className="bf-pos-topbar-inner w-full max-w-7xl mx-auto h-full px-0.5 flex items-center gap-0">
          {/* Left Three-Line Button (App Layout / Font / Settings Drawer) */}
          <button
            type="button"
            onClick={() => {
              if (onOpenSettingsDrawer) {
                setMobilePosMenuOpen(false);
                onOpenSettingsDrawer();
              } else {
                setMobilePosMenuOpen((v) => !v);
              }
            }}
            aria-label={settingsDrawerOpen ? '關閉左側功能設定抽屜' : '開啟左側功能設定抽屜'}
            aria-expanded={Boolean(settingsDrawerOpen)}
            title="開啟版面預覽、字體與系統設定"
            className="bf-pos-topbar-icon-btn w-8 h-9 shrink-0 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 hover:border-slate-500 text-slate-100 hover:text-white active:bg-slate-800 flex items-center justify-center shadow-sm transition-colors cursor-pointer"
          >
            <Menu className="w-[18px] h-[18px]" />
          </button>

          {/* Center 5 Borderless Larger Scrollable Quick Tabs: 內/外 · 點餐 · 餐/明 · 結/明 · 掛單 */}
          <nav
            aria-label="點餐快速切換"
            className="bf-pos-mobile-topbar-scroll flex-1 min-w-0 flex items-center justify-between gap-0.5 overflow-x-auto px-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setActiveTab('pos');
                setPosMobileView('dining');
                setMobilePosMenuOpen(false);
              }}
              className={`bf-pos-topbar-tab flex-1 min-w-fit h-11 px-1 text-[13px] font-bold tracking-tight whitespace-nowrap inline-flex items-center justify-center gap-0.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'pos' && posMobileView === 'dining'
                  ? 'text-emerald-400 border-emerald-400'
                  : 'text-slate-300 border-transparent hover:text-white'
              }`}
            >
              <span>內/外</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('pos');
                setPosMobileView('menu');
                setMobilePosMenuOpen(false);
              }}
              className={`bf-pos-topbar-tab flex-1 min-w-fit h-11 px-1 text-[13px] font-bold tracking-tight whitespace-nowrap inline-flex items-center justify-center gap-0.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'pos' && posMobileView === 'menu'
                  ? 'text-emerald-400 border-emerald-400'
                  : 'text-slate-300 border-transparent hover:text-white'
              }`}
            >
              <span>點餐</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('pos');
                setPosMobileView('cart');
                setMobilePosMenuOpen(false);
              }}
              className={`bf-pos-topbar-tab flex-1 min-w-fit h-11 px-1 text-[13px] font-bold tracking-tight whitespace-nowrap inline-flex items-center justify-center gap-0.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'pos' && posMobileView === 'cart'
                  ? 'text-emerald-400 border-emerald-400'
                  : 'text-slate-300 border-transparent hover:text-white'
              }`}
            >
              <span>餐/明</span>
              {posCartItemCount > 0 && (
                <span className="bf-pos-topbar-badge px-1 py-0.5 rounded-full bg-emerald-600 text-white font-mono tabular-nums text-[9px] leading-none">
                  {posCartItemCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('pos');
                setPosMobileView('settled');
                setMobilePosMenuOpen(false);
              }}
              className={`bf-pos-topbar-tab flex-1 min-w-fit h-11 px-1 text-[13px] font-bold tracking-tight whitespace-nowrap inline-flex items-center justify-center gap-0.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'pos' && posMobileView === 'settled'
                  ? 'text-emerald-400 border-emerald-400'
                  : 'text-slate-300 border-transparent hover:text-white'
              }`}
            >
              <span>結/明</span>
              {settledTicketsCount > 0 && (
                <span className="bf-pos-topbar-badge px-1 py-0.5 rounded-full bg-slate-700 text-slate-100 font-mono tabular-nums text-[9px] leading-none">
                  {settledTicketsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('pos');
                setPosMobileView('held');
                setMobilePosMenuOpen(false);
              }}
              className={`bf-pos-topbar-tab flex-1 min-w-fit h-11 px-1 text-[13px] font-bold tracking-tight whitespace-nowrap inline-flex items-center justify-center gap-0.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'pos' && posMobileView === 'held'
                  ? 'text-amber-400 border-amber-400'
                  : 'text-slate-300 border-transparent hover:text-white'
              }`}
            >
              <span>掛單</span>
              {posHeldOrders.length > 0 && (
                <span className="bf-pos-topbar-badge px-1 py-0.5 rounded-full bg-amber-600 text-white font-mono tabular-nums text-[9px] leading-none">
                  {posHeldOrders.length}
                </span>
              )}
            </button>
          </nav>

          {/* Right Three-Line Button (POS Full System Menu / 頁面修改 / 廚房 / 結帳 / 進銷存 / 返回) */}
          <button
            type="button"
            onClick={() => setMobilePosMenuOpen((v) => !v)}
            aria-label={mobilePosMenuOpen ? '關閉 POS 功能選單' : '開啟 POS 功能選單'}
            aria-expanded={mobilePosMenuOpen}
            aria-controls="bf-pos-mobile-menu"
            title="開啟 POS 功能選單與頁面修改"
            className={`bf-pos-topbar-icon-btn relative w-8 h-9 shrink-0 rounded-lg border shadow-sm flex items-center justify-center transition-colors cursor-pointer ${
              crudMode
                ? 'bg-amber-950/70 hover:bg-amber-900/70 border-amber-500/70 text-amber-300 active:bg-amber-900/80'
                : 'bg-slate-900/90 hover:bg-slate-800 border-emerald-500/60 hover:border-emerald-400 text-emerald-400 hover:text-emerald-300 active:bg-slate-800'
            }`}
          >
            {mobilePosMenuOpen ? (
              <X className="w-[18px] h-[18px] shrink-0" />
            ) : (
              <Menu className="w-[18px] h-[18px] shrink-0" />
            )}
            {(pendingKitchenCount > 0 || unpaidCheckoutCount > 0) && !mobilePosMenuOpen && (
              <span className="absolute -top-1 -right-1 min-w-[15px] h-3.5 px-1 rounded-full bg-emerald-600 text-white font-mono tabular-nums text-[9px] font-bold flex items-center justify-center leading-none shadow">
                {pendingKitchenCount + unpaidCheckoutCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Unified Floating Three-Line POS Menu Drawer (點餐 POS / 廚房出餐 / 結帳日結 / 進銷存 / 方案與立牌 / 頁面修改 / 返回統一登入中心) */}
      {mobilePosMenuOpen && (
        <div
          id="bf-pos-mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="POS 功能選單"
          className="bf-pos-mobile-menu-layer fixed inset-0 z-50"
        >
          <div
            onClick={() => setMobilePosMenuOpen(false)}
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <div className="bf-pos-menu-panel absolute top-14 right-2 w-[280px] max-w-[calc(100%-1rem)] max-h-[calc(100%-4.5rem)] overflow-y-auto bf-scroll-y rounded-2xl bg-slate-900/98 border border-slate-700/90 shadow-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-100 truncate">
                  {posTexts.systemTitle}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {effectiveShopName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobilePosMenuOpen(false)}
                aria-label="關閉選單"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="space-y-1">
              {(
                [
                  {
                    id: 'pos' as const,
                    label: posTexts.tabPos,
                    badge: null as string | null,
                    icon: UtensilsCrossed,
                  },
                  {
                    id: 'kitchen' as const,
                    label: posTexts.tabKitchen,
                    badge: String(pendingKitchenCount),
                    icon: Flame,
                  },
                  {
                    id: 'checkout' as const,
                    label: posTexts.tabCheckout,
                    badge: String(unpaidCheckoutCount),
                    icon: Receipt,
                  },
                  {
                    id: 'inventory' as const,
                    label: posTexts.tabInventory,
                    badge: lowStockCount > 0 ? `${lowStockCount} 低庫存` : null,
                    icon: Package,
                  },
                  {
                    id: 'plans' as const,
                    label: posTexts.tabPlans,
                    badge: null as string | null,
                    icon: QrCode,
                  },
                ]
              ).map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobilePosMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-950/60 hover:bg-slate-800 text-slate-200 border border-slate-800/80'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-emerald-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== null && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md font-mono tabular-nums text-[11px] shrink-0 ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="pt-2 border-t border-slate-800 space-y-1.5 font-sans">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobilePosMenuOpen(false);
                    setLightBoxModal({
                      mode: 'main',
                      returnLabel: `${previewShopName} POS 主頁`,
                      initialCaptureKind: 'video',
                      initialTab: 'live',
                    });
                  }}
                  className="flex items-center justify-center gap-1 px-2 py-2.5 rounded-xl bg-[#e9d5ff] hover:bg-[#d8b4fe] border-2 border-[#7e22ce] text-[#000000] text-xs font-black transition-colors cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5 text-[#000000] shrink-0" />
                  <span>直播/視訊</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobilePosMenuOpen(false);
                    setLightBoxModal({
                      mode: 'main',
                      returnLabel: `${previewShopName} POS 主頁`,
                      initialCaptureKind: 'photo',
                      initialTab: 'studio',
                    });
                  }}
                  className="flex items-center justify-center gap-1 px-2 py-2.5 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] text-xs font-black transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#000000] shrink-0" />
                  <span>拍照</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobilePosMenuOpen(false);
                    setLightBoxModal({
                      mode: 'main',
                      returnLabel: `${previewShopName} POS 主頁`,
                      initialCaptureKind: 'video',
                      initialTab: 'studio',
                    });
                  }}
                  className="flex items-center justify-center gap-1 px-2 py-2.5 rounded-xl bg-[#fecdd3] hover:bg-[#fda4af] border-2 border-[#e11d48] text-[#000000] text-xs font-black transition-colors cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5 text-[#000000] shrink-0" />
                  <span>攝影</span>
                </button>
              </div>

              {crudMode ? (
                <button
                  type="button"
                  onClick={() => {
                    handleSaveAndLockCrud();
                    setMobilePosMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>存檔並返回營業頁面</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobilePosMenuOpen(false);
                    handleOpenCrudPasswordModal();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-800 border border-amber-500/50 text-amber-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
                    <span>頁面修改</span>
                  </span>
                  <Lock className="w-3.5 h-3.5 opacity-80 shrink-0" />
                </button>
              )}

              {onPublishMasterDefault && (
                <button
                  type="button"
                  disabled={publishingMasterDefault}
                  onClick={async () => {
                    await handlePublishAsMasterDefault();
                    setMobilePosMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/70 text-emerald-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Upload
                    className={`w-4 h-4 shrink-0 text-emerald-300 ${
                      publishingMasterDefault ? 'animate-bounce' : ''
                    }`}
                  />
                  <span className="truncate">
                    {publishingMasterDefault
                      ? '正在寫入開機初始值...'
                      : '取代開機初始值（會員購買即此畫面）'}
                  </span>
                </button>
              )}

              {onExportStandaloneTemplate && (
                <button
                  type="button"
                  disabled={standaloneExporting}
                  onClick={async () => {
                    const result = await onExportStandaloneTemplate();
                    setMobilePosMenuOpen(false);
                    if (result && result.message) {
                      setFeedback({ ok: result.ok, text: result.message });
                    }
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/60 text-amber-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Download
                    className={`w-4 h-4 shrink-0 text-amber-300 ${
                      standaloneExporting ? 'animate-bounce' : ''
                    }`}
                  />
                  <span className="truncate">
                    {standaloneExporting
                      ? '正在打包獨立樣本...'
                      : '下載獨立早餐店 POS 客製樣本 (.zip)'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobilePosMenuOpen(false);
                  onExitToMain();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="truncate">{exitLabel}</span>
              </button>

              {onOpenSettingsDrawer && (
                <button
                  type="button"
                  onClick={() => {
                    setMobilePosMenuOpen(false);
                    onOpenSettingsDrawer();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-800/80 text-slate-400 hover:text-slate-200 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  <Menu className="w-3.5 h-3.5 shrink-0" />
                  <span>版面預覽與字體設定</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract (Desktop & Tablet >= 768px) */}
      {!(activeTab === 'pos' && hidePosTopCards) && (
      <header className="bf-pos-desktop-header sticky top-0 z-30 bg-slate-950/95 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            {onOpenSettingsDrawer && (
              <button
                type="button"
                onClick={onOpenSettingsDrawer}
                title="開啟版面預覽、字體與系統設定"
                aria-label={settingsDrawerOpen ? '關閉功能設定抽屜' : '開啟功能設定抽屜'}
                aria-expanded={settingsDrawerOpen}
                className="w-10 h-10 -ml-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-100 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            {crudMode ? (
              <div className="flex items-center gap-1.5 bg-slate-900 border border-amber-500/80 rounded-lg px-2.5 py-1 min-w-0">
                <Pencil className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <input
                  type="text"
                  value={posTexts.systemTitle}
                  onChange={(e) =>
                    setPosTexts((prev) => ({ ...prev, systemTitle: e.target.value }))
                  }
                  aria-label="修改 POS 系統標題文字"
                  placeholder="輸入 POS 系統標題"
                  className="w-40 sm:w-52 bg-transparent text-sm sm:text-base font-bold tracking-tight text-amber-100 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('pos')}
                className="text-base sm:text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {posTexts.systemTitle}
              </button>
            )}
          </div>

          <nav className="bf-pos-desktop-nav items-center gap-5 lg:gap-6 text-xs font-medium text-slate-400">
            <button
              type="button"
              onClick={() => setActiveTab('pos')}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'pos'
                  ? 'text-emerald-400 border-emerald-400 font-semibold'
                  : 'border-transparent hover:text-slate-100'
              }`}
            >
              {posTexts.tabPos}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('kitchen')}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'kitchen'
                  ? 'text-emerald-400 border-emerald-400 font-semibold'
                  : 'border-transparent hover:text-slate-100'
              }`}
            >
              {posTexts.tabKitchen} ({pendingKitchenCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('checkout')}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'checkout'
                  ? 'text-emerald-400 border-emerald-400 font-semibold'
                  : 'border-transparent hover:text-slate-100'
              }`}
            >
              {posTexts.tabCheckout} ({unpaidCheckoutCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'inventory'
                  ? 'text-emerald-400 border-emerald-400 font-semibold'
                  : 'border-transparent hover:text-slate-100'
              }`}
            >
              {posTexts.tabInventory}{lowStockCount > 0 ? ` (${lowStockCount} 低庫存)` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('plans')}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'plans'
                  ? 'text-emerald-400 border-emerald-400 font-semibold'
                  : 'border-transparent hover:text-slate-100'
              }`}
            >
              {posTexts.tabPlans}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0 font-sans">
            <button
              type="button"
              onClick={() =>
                setLightBoxModal({
                  mode: 'main',
                  returnLabel: `${previewShopName} POS 主頁`,
                  initialCaptureKind: 'video',
                  initialTab: 'live',
                })
              }
              title="開啟光匣即時直播與雙向視訊間"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#e9d5ff] hover:bg-[#d8b4fe] border-2 border-[#7e22ce] text-xs sm:text-sm font-black text-[#000000] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Radio className="w-4 h-4 text-[#000000]" />
              <span>直播/視訊</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setLightBoxModal({
                  mode: 'main',
                  returnLabel: `${previewShopName} POS 主頁`,
                  initialCaptureKind: 'photo',
                  initialTab: 'studio',
                })
              }
              title="開啟光匣拍照，拍攝完成自動回傳至早餐店 POS 主頁"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-xs sm:text-sm font-black text-[#000000] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#000000]" />
              <span>拍照</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setLightBoxModal({
                  mode: 'main',
                  returnLabel: `${previewShopName} POS 主頁`,
                  initialCaptureKind: 'video',
                  initialTab: 'studio',
                })
              }
              title="開啟光匣攝影錄影，拍攝完成自動回傳至早餐店 POS 主頁"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#fecdd3] hover:bg-[#fda4af] border-2 border-[#e11d48] text-xs sm:text-sm font-black text-[#000000] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Video className="w-4 h-4 text-[#000000]" />
              <span>攝影</span>
            </button>

            {crudMode ? (
              <button
                type="button"
                onClick={handleSaveAndLockCrud}
                title="存檔並隱藏所有修改（CRUD）區塊，返回正式營業頁面"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 border border-emerald-500 text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>存檔</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenCrudPasswordModal}
                title="頁面修改（CRUD）管理員解鎖"
                aria-label="頁面修改（需輸入管理員密碼）"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-500/80 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <Lock className="w-3 h-3 opacity-80" />
                <span className="hidden sm:inline">頁面修改</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExitToMain}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{exitLabel}</span>
              <span className="sm:hidden">返回</span>
            </button>
          </div>
        </div>
      </header>
      )}

      <main
        className={`bf-pos-main flex-1 flex flex-col max-w-7xl w-full mx-auto px-3 sm:px-5 lg:px-8 space-y-4 sm:space-y-6 ${
          activeTab === 'pos' && hidePosTopCards
            ? 'pt-3 pb-20 sm:pt-4 sm:pb-24'
            : 'pt-4 pb-20 sm:pt-7 sm:pb-24'
        }`}
      >
        {/* Optional 30-Day Trial Countdown Strip (Auto-hides 10s after boot; omitted in standalone ZIP) */}
        {trialBanner && trialBannerVisible && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-sky-950/80 border border-sky-500/60 text-sky-100 text-xs transition-opacity duration-300">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded bg-sky-500 text-slate-950 font-extrabold text-[11px] whitespace-nowrap">
                免費體驗 30 天中
              </span>
              <span className="font-semibold">
                剩餘 <span className="font-mono text-amber-300 font-extrabold">{trialBanner.remainingDays}</span> 天
              </span>
              <span className="text-sky-200/80 font-mono text-[11px]">
                到期：{trialBanner.expiresAtLabel}
              </span>
              {trialBanner.renewalPending && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold">
                  正式升級訂單待核定
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={trialBanner.onUpgradeClick}
                className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold whitespace-nowrap transition-colors cursor-pointer"
              >
                {trialBanner.renewalPending ? '查看升級進度' : '升級月租 500 元 / 年繳'}
              </button>
              <span className="text-[11px] font-mono text-sky-300/80 whitespace-nowrap tabular-nums">
                {trialBannerSecondsLeft}s
              </span>
              <button
                type="button"
                onClick={() => setTrialBannerVisible(false)}
                aria-label="關閉體驗倒數提醒"
                className="w-6 h-6 rounded-md bg-sky-900/70 hover:bg-sky-800 text-sky-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Unlocked CRUD Master Control Strip (Hidden in Business Mode) */}
        {crudMode && !(activeTab === 'pos' && hidePosTopCards) && (
          <div className="bg-amber-950/35 border border-amber-600/70 rounded-xl p-4 space-y-3.5 max-h-[48vh] overflow-y-auto sm:max-h-none sm:overflow-visible bf-scroll-y">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/50 text-amber-300 flex items-center justify-center shrink-0">
                  <Unlock className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-amber-200">
                    頁面修改模式（CRUD 已解鎖 · 可自由修改 POS 文字與資料）
                  </div>
                  <div className="text-xs text-slate-300">
                    可直接修改系統標題、門市名稱、公告提示、分頁名稱、介面 24 色底色、菜單品項、桌號、客製標籤與原物料；按「存檔」即儲存並隱藏所有修改與底色區塊。
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleResetPosTexts}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  <span>還原預設文字</span>
                </button>

                <button
                  type="button"
                  onClick={() => setChangePasscodeOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  <span>{changePasscodeOpen ? '取消變更密碼' : '變更密碼'}</span>
                </button>

                {onPublishMasterDefault && (
                  <button
                    type="button"
                    disabled={publishingMasterDefault}
                    onClick={() => void handlePublishAsMasterDefault()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap cursor-pointer shadow-lg"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {publishingMasterDefault
                        ? '寫入初始值中...'
                        : '取代開機初始值（會員購買即此畫面）'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleSaveAndLockCrud()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer shadow-lg"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>存檔並返回營業頁面</span>
                </button>
              </div>
            </div>

            {/* Editable POS System & Interface Copy Fields */}
            <div className="pt-3 border-t border-amber-700/40 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">
                    POS 系統標題文字（左上角與入口）
                  </label>
                  <input
                    type="text"
                    value={posTexts.systemTitle}
                    onChange={(e) =>
                      setPosTexts((prev) => ({ ...prev, systemTitle: e.target.value }))
                    }
                    placeholder="例：專屬早餐店 POS 系統"
                    className="w-full bg-slate-950/90 border border-slate-700 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 font-semibold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">
                    早餐店門市名稱
                  </label>
                  <input
                    type="text"
                    value={previewShopName}
                    onChange={(e) => setPreviewShopName(e.target.value)}
                    placeholder="輸入早餐店名稱"
                    className="w-full bg-slate-950/90 border border-slate-700 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 font-semibold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">
                    點餐區主標文字
                  </label>
                  <input
                    type="text"
                    value={posTexts.orderBannerTitle}
                    onChange={(e) =>
                      setPosTexts((prev) => ({ ...prev, orderBannerTitle: e.target.value }))
                    }
                    placeholder="例：櫃檯點餐與桌況總覽"
                    className="w-full bg-slate-950/90 border border-slate-700 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-200/90 mb-1">
                    點餐區提示文字 / 公告
                  </label>
                  <input
                    type="text"
                    value={posTexts.orderBannerHint}
                    onChange={(e) =>
                      setPosTexts((prev) => ({ ...prev, orderBannerHint: e.target.value }))
                    }
                    placeholder="例：點選桌號立即開單或加點"
                    className="w-full bg-slate-950/90 border border-slate-700 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">分頁 1 名稱</label>
                  <input
                    type="text"
                    value={posTexts.tabPos}
                    onChange={(e) =>
                      setPosTexts((prev) => ({ ...prev, tabPos: e.target.value }))
                    }
                    className="w-full bg-slate-950/90 border border-slate-800 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">分頁 2 名稱</label>
                  <input
                    type="text"
                    value={posTexts.tabKitchen}
                    onChange={(e) =>
                      setPosTexts((prev) => ({ ...prev, tabKitchen: e.target.value }))
                    }
                    className="w-full bg-slate-950/90 border border-slate-800 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">分頁 3 名稱</label>
                  <input
                    type="text"
                    value={posTexts.tabCheckout}
                    onChange={(e) =>
                      setPosTexts((prev) => ({ ...prev, tabCheckout: e.target.value }))
                    }
                    className="w-full bg-slate-950/90 border border-slate-800 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">分頁 4 名稱</label>
                  <input
                    type="text"
                    value={posTexts.tabInventory}
                    onChange={(e) =>
                      setPosTexts((prev) => ({ ...prev, tabInventory: e.target.value }))
                    }
                    className="w-full bg-slate-950/90 border border-slate-800 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">分頁 5 名稱</label>
                  <input
                    type="text"
                    value={posTexts.tabPlans}
                    onChange={(e) =>
                      setPosTexts((prev) => ({ ...prev, tabPlans: e.target.value }))
                    }
                    className="w-full bg-slate-950/90 border border-slate-800 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">收據副標文字</label>
                  <input
                    type="text"
                    value={posTexts.receiptSubtitle}
                    onChange={(e) =>
                      setPosTexts((prev) => ({ ...prev, receiptSubtitle: e.target.value }))
                    }
                    className="w-full bg-slate-950/90 border border-slate-800 focus:border-amber-500 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {changePasscodeOpen && (
              <form
                onSubmit={handleUpdateCrudPasscode}
                className="pt-3 border-t border-amber-700/40 flex flex-wrap items-center gap-2 text-xs"
              >
                <span className="text-amber-200 font-medium">設定新解鎖密碼：</span>
                <input
                  type="password"
                  value={newPasscodeDraft}
                  onChange={(e) => setNewPasscodeDraft(e.target.value)}
                  placeholder="輸入 4 碼以上新密碼"
                  className="w-52 bg-slate-950 border border-amber-500/70 rounded-lg px-3 py-1.5 text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer"
                >
                  更新密碼
                </button>
              </form>
            )}
          </div>
        )}

        {feedback && (
          <div
            className={`px-4 py-3 rounded-lg border text-xs font-medium ${
              feedback.ok
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                : 'bg-amber-950/60 border-amber-700 text-amber-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* ==================== TAB 1: POS ORDERING & TABLE STATUS ==================== */}
        {activeTab === 'pos' && (
          <div className="space-y-4">
            <BreakfastPosOrderTab
              key={`pos-${masterSyncRevision}`}
              shopName={previewShopName}
              orderBannerTitle={posTexts.orderBannerTitle}
              orderBannerHint={posTexts.orderBannerHint}
              initialTableLabel={initialTableLabel || undefined}
              crudMode={crudMode}
              hideTopCards={hidePosTopCards}
              onToggleTopCards={() => setHidePosTopCards((v) => !v)}
              mobileView={posMobileView}
              onChangeMobileView={setPosMobileView}
              onCartCountChange={setPosCartItemCount}
              menuItems={posMenuItems}
              ingredients={posIngredients}
              tickets={posTickets}
              heldOrders={posHeldOrders}
              onAddMenuItem={handleAddPosMenuItem}
              onUpdateMenuItem={handleUpdatePosMenuItem}
              onDuplicateMenuItem={handleDuplicatePosMenuItem}
              onReorderMenuItems={handleReorderPosMenuItems}
              onToggleMenuItem={handleTogglePosMenuItem}
              onDeleteMenuItem={handleDeletePosMenuItem}
              onAddIngredient={handleAddIngredient}
              onRenameMenuCategory={handleRenameMenuCategory}
              onRenameIngredient={handleRenameIngredient}
              onSubmitOrder={handleSubmitPosOrder}
              onSaveHeldOrder={handleSaveHeldOrder}
              onRecallHeldOrder={handleRecallHeldOrder}
              onDeleteHeldOrder={handleDeleteHeldOrder}
              onOpenLightBoxForDishPhoto={(onCaptured) =>
                setLightBoxModal({
                  mode: 'dishCover',
                  returnLabel: `${previewShopName}・菜品封面照`,
                  onDishPhotoCaptured: onCaptured,
                })
              }
            />
          </div>
        )}

        {/* ==================== TAB 2: KITCHEN KDS (GRILL / DRINK STATIONS) ==================== */}
        {activeTab === 'kitchen' && (
          <BreakfastPosKitchenTab
            tickets={posTickets}
            onAdvanceKitchenStatus={handleAdvanceKitchenStatus}
            onToggleLineCooked={handleToggleLineCooked}
            onVoidTicket={handleVoidPosTicket}
            onGoToCheckout={handleGoToCheckoutFromKitchen}
          />
        )}

        {/* ==================== TAB 3: CASHIER CHECKOUT & Z-REPORT ==================== */}
        {activeTab === 'checkout' && (
          <BreakfastPosCheckoutTab
            shopName={previewShopName}
            receiptSubtitle={posTexts.receiptSubtitle}
            tickets={posTickets}
            shiftClosures={posShiftClosures}
            focusTicketId={checkoutFocusTicketId}
            onSettleTicket={handleSettlePosTicket}
            onVoidTicket={handleVoidPosTicket}
            onCloseShift={handleCloseShift}
          />
        )}

        {/* ==================== TAB 4: BOM INVENTORY & RESTOCK ==================== */}
        {activeTab === 'inventory' && (
          <BreakfastPosInventoryTab
            key={`inv-${masterSyncRevision}`}
            shopName={previewShopName}
            crudMode={crudMode}
            ingredients={posIngredients}
            movements={posMovements}
            onPurchaseStockIn={handlePurchaseStockIn}
            onAdjustOrWasteStock={handleAdjustOrWasteStock}
            onAddIngredient={handleAddIngredient}
            onUpdateIngredient={handleUpdateIngredient}
            onDeleteIngredient={handleDeleteIngredient}
            onRenameIngredient={handleRenameIngredient}
            onRenameIngredientField={handleRenameIngredientField}
          />
        )}

        {/* ==================== TAB 5: COMMERCIAL PLANS (500 NTD 1x5) & QR STANDS ==================== */}
        {activeTab === 'plans' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl px-5 py-3.5">
              <div className="text-xs text-slate-400">
                <span className="font-semibold text-slate-200">商業方案與加盟派工中心</span>
                <span className="mx-2 text-slate-600">·</span>
                <span>月租 500 元閉環分紅（每代 1×5 = 5 點）</span>
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setPlansSubTab('plans')}
                  className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    plansSubTab === 'plans'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  三階方案與 500 元分紅
                </button>
                <button
                  type="button"
                  onClick={() => setPlansSubTab('onboarding')}
                  className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    plansSubTab === 'onboarding'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  簽約派工與 QR 立牌 ({merchantOrders.length})
                </button>
              </div>
            </div>

            {/* SUB-TAB 1: MULTI-PLAN & 500 NTD (1x5) DIVIDEND */}
            {plansSubTab === 'plans' && (
              <div className="space-y-8">
            {/* Hero Summary & Billing Cadence */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="space-y-2 max-w-3xl">
                  <div className="text-xs text-slate-400">
                    <span>獨立專屬早餐店系統</span>
                    <span className="mx-2 text-slate-600">·</span>
                    <span>同主機獨立入口 (?portal=breakfast)</span>
                    <span className="mx-2 text-slate-600">·</span>
                    <span className="text-emerald-400 font-medium">月租 500 元 · 每代 1×5 = 5 點閉環分紅</span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-100">
                    早餐店三階收費方案 ＆ 500 元月租閉環分紅系統
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    本系統與一般 AI 軟體 100 元月租入口完全獨立，共用同一套閉環分紅規則並等比例放大 5 倍（月租 NT$ 500、每代 1×5＝5 點）。同時提供「客戶自己打字」、「公司代辦建置費 NT$ 1,500～2,500」與「年繳全包送菜單建置＋桌貼 QR 立牌」三種合作方案。
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setBillingCycle('annual')}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        billingCycle === 'annual'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      年繳現金流優先
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle('monthly')}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        billingCycle === 'monthly'
                          ? 'bg-slate-800 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      月租 500 元檢視
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyLineQuote}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {copiedQuote ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedQuote ? '已複製報價單' : '複製 LINE 報價單'}</span>
                  </button>
                </div>
              </div>

              {/* 4 Key Financials Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-800">
                <div>
                  <div className="text-xs text-slate-400">標準月租閉環基數</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                    NT$ 500 <span className="text-xs font-normal text-slate-500">/ 月</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">各代分紅倍率（相對 100 元制）</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-100 mt-1">
                    1 × 5 <span className="text-xs font-normal text-slate-500">= 5 點 / 代</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">已簽約入袋現金流</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-amber-300 mt-1">
                    NT$ {collectedCashflow.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">簽約門市 / 年繳佔比</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-100 mt-1">
                    {merchantOrders.length} 家{' '}
                    <span className="text-xs font-normal text-slate-400">({annualRatio}%)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Commercial Plans */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
              {/* Plan 1 */}
              <div
                className={`bg-slate-900 rounded-xl p-6 flex flex-col justify-between border transition-colors ${
                  selectedPlan === 'SELF_TYPE'
                    ? 'border-sky-500'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-400">
                      <span>方案 01</span>
                      <span className="mx-1.5 text-slate-600">/</span>
                      <span>老闆自建菜單 · 免建置費</span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-100">客戶自己打字（自助開業版）</h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      附贈台灣早餐店標準菜單範本，由老闆自行打字增改品項與售價，享 30 天免費試用；正式啟用月租 500 元，每期完整進入 1×5 閉環分紅。
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-800 space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold font-mono tabular-nums text-slate-100">
                        NT$ {billingCycle === 'annual' ? '6,000' : '500'}
                      </span>
                      <span className="text-xs text-slate-400">
                        {billingCycle === 'annual' ? '/ 年（12 期 × $500）' : '/ 月（每代 5 點分紅）'}
                      </span>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-400">
                      一次性建置代辦費：NT$ 0（客戶自行打字）
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                      <span>提供 30 天免費試用，到期唯讀保留店家獨立試算表資料</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                      <span>內建蛋餅、吐司、漢堡、鐵板麵、飲品範本自行打字微調</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                      <span>完整掃碼點餐、廚房出餐看板與每日營業額日結匯出</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                      <span className="text-slate-400">提供電子版桌貼 QR 圖檔（由老闆自行列印）</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectPlan('SELF_TYPE');
                      setPlansSubTab('onboarding');
                    }}
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      selectedPlan === 'SELF_TYPE'
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    選用方案 1 並前往建單
                  </button>
                </div>
              </div>

              {/* Plan 2 */}
              <div
                className={`bg-slate-900 rounded-xl p-6 flex flex-col justify-between border transition-colors ${
                  selectedPlan === 'COMPANY_SETUP'
                    ? 'border-amber-500'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <div className="text-xs text-amber-400">
                      <span>方案 02</span>
                      <span className="mx-1.5 text-slate-600">/</span>
                      <span>篩掉白嫖客 · 先收回服務成本</span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-100">公司代辦建置（收一次性建置費）</h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      針對沒空打字的早餐店老闆，加收一次性建置代辦費 NT$ 1,500～2,500，由公司專人代打全套菜單與加料選項並測試上線。
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-800 space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-bold font-mono tabular-nums text-amber-300">
                          NT$ {setupFeeTier.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-400">一次性建置代辦費</span>
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-300">
                        ＋ 月租：NT$ {billingCycle === 'annual' ? '6,000 / 年' : '500 / 月（1×5 閉環分紅）'}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] text-slate-400">依菜單品項規模選擇一次性建置代辦費：</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {SETUP_FEE_TIERS.map((tier) => (
                          <button
                            key={tier.amount}
                            type="button"
                            onClick={() => {
                              setSetupFeeTier(tier.amount);
                              setSelectedPlan('COMPANY_SETUP');
                            }}
                            className={`py-1.5 px-2 rounded-md text-xs font-mono tabular-nums whitespace-nowrap transition-colors cursor-pointer border ${
                              setupFeeTier === tier.amount
                                ? 'bg-amber-600/20 border-amber-500 text-amber-200 font-semibold'
                                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            ${tier.amount.toLocaleString()}
                          </button>
                        ))}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {SETUP_FEE_TIERS.find((t) => t.amount === setupFeeTier)?.desc}
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>老闆拍紙本菜單傳 LINE，公司專人代打全套分類與價格</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>預先設好早餐客製加料標籤（半熟蛋、不加蔥、加起司、冰甜）</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>首日即收回 NT$ 1,500～2,500 建置費，有效過濾白嫖客</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>每月 500 元續約穩定觸發 15 代推薦＋安置與 6 代店/中心分紅</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectPlan('COMPANY_SETUP');
                      setPlansSubTab('onboarding');
                    }}
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      selectedPlan === 'COMPANY_SETUP'
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    選用方案 2 並前往建單
                  </button>
                </div>
              </div>

              {/* Plan 3 */}
              <div
                className={`bg-slate-900 rounded-xl p-6 flex flex-col justify-between border transition-colors ${
                  selectedPlan === 'ANNUAL_ALL_IN'
                    ? 'border-emerald-500'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <div className="text-xs text-emerald-400 font-semibold">
                      <span>方案 03 · 主力推薦</span>
                      <span className="mx-1.5 text-slate-600">/</span>
                      <span>一次入袋 NT$ 6,000～7,500 現金流</span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-100">
                      年繳全包（代打菜單 ＋ 桌貼 QR 立牌寄送）
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      年繳直接免收 NT$ 2,500 建置代辦費，公司一條龍幫老闆把菜單打好、設計專屬桌貼 QR Code 與壓克力立牌並寄送到店，大幅拉高年繳率。
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-800 space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-bold font-mono tabular-nums text-emerald-400">
                          NT$ {selectedAnnualTier.annualPrice.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-400">
                          / 年（12 期完整 1×5 分紅）
                        </span>
                      </div>
                      <div className="text-xs font-mono tabular-nums text-emerald-300">
                        建置代辦費 NT$ 0（現省 NT$ 2,500 ＋ 免費設計寄送立牌）
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {ANNUAL_ALL_IN_TIERS.map((tier) => (
                        <button
                          key={tier.key}
                          type="button"
                          onClick={() => {
                            setAnnualTierKey(tier.key);
                            setSelectedPlan('ANNUAL_ALL_IN');
                            setBillingCycle('annual');
                            setTableCount(tier.defaultTables);
                          }}
                          className={`py-2 px-2.5 rounded-md text-left transition-colors cursor-pointer border ${
                            annualTierKey === tier.key
                              ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <div className="text-[11px] font-semibold truncate">{tier.label}</div>
                          <div className="text-xs font-mono tabular-nums mt-0.5">
                            NT$ {tier.annualPrice.toLocaleString()}
                          </div>
                        </button>
                      ))}
                    </div>
                    <div className="text-[11px] text-slate-400 leading-relaxed">
                      {selectedAnnualTier.summary}
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>公司專人打好全套菜單並測試完成（免 NT$ 2,500 代辦費）</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>客製設計品牌桌貼 QR Code 與櫃檯壓克力點餐立牌宅配到店</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>每簽 1 家立刻入袋 NT$ 6,000～7,500，資金流與年繳率翻倍</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>12 個月完整觸發 500 元閉環分紅（全年每代 60 點 × 15/6 代）</span>
                    </li>
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectPlan('ANNUAL_ALL_IN');
                      setPlansSubTab('onboarding');
                    }}
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      selectedPlan === 'ANNUAL_ALL_IN'
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    選用方案 3（年繳全包）並前往建單
                  </button>
                </div>
              </div>
            </div>

            {/* 500 NTD Closed-Loop Dividend Calculator (1 x 5 = 5 pts per gen) */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-emerald-400" />
                    <span>500 元月租閉環分紅試算（同原制度 · 每代 1 × 5 = 5 點）</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    完全沿用總部 100 元月租閉環演算法（15% + 15% + 6% + 6% + 30% + 28% = 100%），所有代數獎金等比例放大 5 倍，100% 精準平帳零溢撥。
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="flex items-center gap-2 text-slate-300">
                    <span>簽約早餐店數</span>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={simShopCount}
                      onChange={(e) => setSimShopCount(Math.max(1, Number(e.target.value) || 1))}
                      className="w-20 bg-slate-950 border border-slate-700 rounded-md px-2.5 py-1.5 text-right font-mono tabular-nums text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                    <span className="text-slate-400">家</span>
                  </label>

                  <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setSimCycle('monthly')}
                      className={`px-3 py-1 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                        simCycle === 'monthly'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      單月 (500元/店)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimCycle('annual')}
                      className={`px-3 py-1 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                        simCycle === 'annual'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      年繳 12 期 (6,000元/店)
                    </button>
                  </div>
                </div>
              </div>

              <div className="max-h-[400px] overflow-y-auto overflow-x-auto bf-scroll-y bf-scroll-x border border-slate-800 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="sticky top-0 z-10 bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4 font-semibold">閉環分紅項目</th>
                      <th className="py-3 px-4 font-semibold">原 100 元制</th>
                      <th className="py-3 px-4 font-semibold text-emerald-300">早餐店 500 元制（1×5）</th>
                      <th className="py-3 px-4 font-semibold text-right">佔比</th>
                      <th className="py-3 px-4 font-semibold text-right">
                        試算單代實領（{dividendSim.shops} 家 · {dividendSim.periods} 期）
                      </th>
                      <th className="py-3 px-4 font-semibold text-right">
                        試算池合計（NTD / 點）
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-slate-300 font-mono tabular-nums">
                    <tr className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-sans font-medium text-slate-100">
                        15 代直推推薦分紅
                      </td>
                      <td className="py-3 px-4 text-slate-400">15 代 × 1 點 = 15</td>
                      <td className="py-3 px-4 text-emerald-300 font-semibold">15 代 × 5 點 = 75</td>
                      <td className="py-3 px-4 text-right">15%</td>
                      <td className="py-3 px-4 text-right text-sky-300">
                        {dividendSim.sponsorPerGen.toLocaleString()} 點/代
                      </td>
                      <td className="py-3 px-4 text-right text-slate-100 font-semibold">
                        {dividendSim.sponsorTotal.toLocaleString()}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-sans font-medium text-slate-100">
                        15 代雙軌安置排線分紅
                      </td>
                      <td className="py-3 px-4 text-slate-400">15 代 × 1 點 = 15</td>
                      <td className="py-3 px-4 text-emerald-300 font-semibold">15 代 × 5 點 = 75</td>
                      <td className="py-3 px-4 text-right">15%</td>
                      <td className="py-3 px-4 text-right text-sky-300">
                        {dividendSim.placementPerGen.toLocaleString()} 點/代
                      </td>
                      <td className="py-3 px-4 text-right text-slate-100 font-semibold">
                        {dividendSim.placementTotal.toLocaleString()}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-sans font-medium text-slate-100">
                        6 代經營店輔導補貼
                      </td>
                      <td className="py-3 px-4 text-slate-400">6 代 × 1 點 = 6</td>
                      <td className="py-3 px-4 text-emerald-300 font-semibold">6 代 × 5 點 = 30</td>
                      <td className="py-3 px-4 text-right">6%</td>
                      <td className="py-3 px-4 text-right text-emerald-300">
                        {dividendSim.storePerGen.toLocaleString()} 點/代
                      </td>
                      <td className="py-3 px-4 text-right text-slate-100 font-semibold">
                        {dividendSim.storeTotal.toLocaleString()}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-sans font-medium text-slate-100">
                        6 代教育中心培訓補貼
                      </td>
                      <td className="py-3 px-4 text-slate-400">6 代 × 1 點 = 6</td>
                      <td className="py-3 px-4 text-emerald-300 font-semibold">6 代 × 5 點 = 30</td>
                      <td className="py-3 px-4 text-right">6%</td>
                      <td className="py-3 px-4 text-right text-cyan-300">
                        {dividendSim.centerPerGen.toLocaleString()} 點/代
                      </td>
                      <td className="py-3 px-4 text-right text-slate-100 font-semibold">
                        {dividendSim.centerTotal.toLocaleString()}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-sans font-medium text-slate-100">
                        艾邦妮科技系統研發池
                      </td>
                      <td className="py-3 px-4 text-slate-400">固定 30 點</td>
                      <td className="py-3 px-4 text-slate-200">固定 150 點</td>
                      <td className="py-3 px-4 text-right">30%</td>
                      <td className="py-3 px-4 text-right text-slate-500">—</td>
                      <td className="py-3 px-4 text-right text-slate-100 font-semibold">
                        {dividendSim.abanyTechTotal.toLocaleString()}
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-sans font-medium text-slate-100">
                        總公司營運行政管理池
                      </td>
                      <td className="py-3 px-4 text-slate-400">固定 28 點</td>
                      <td className="py-3 px-4 text-slate-200">固定 140 點</td>
                      <td className="py-3 px-4 text-right">28%</td>
                      <td className="py-3 px-4 text-right text-slate-500">—</td>
                      <td className="py-3 px-4 text-right text-slate-100 font-semibold">
                        {dividendSim.hqOpsTotal.toLocaleString()}
                      </td>
                    </tr>
                    <tr className="bg-slate-950/70 font-bold text-emerald-400">
                      <td className="py-3.5 px-4 font-sans">100% 閉環平帳總計</td>
                      <td className="py-3.5 px-4 text-slate-400">100 點</td>
                      <td className="py-3.5 px-4">500 點 / 店 / 月</td>
                      <td className="py-3.5 px-4 text-right">100%</td>
                      <td className="py-3.5 px-4 text-right text-slate-400">零溢撥</td>
                      <td className="py-3.5 px-4 text-right text-base">
                        NT$ {dividendSim.totalRent.toLocaleString()}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
              </div>
            )}

            {/* SUB-TAB 2: ONBOARDING DISPATCH & PRINTABLE QR STAND */}
            {plansSubTab === 'onboarding' && (
              <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left: Sign-up & Setup Dispatch Form */}
              <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-emerald-400" />
                    <span>建立早餐店簽約建置派工單（綁定 500 元分紅鏈）</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    切換下方方案後填寫早餐店資料與推薦人／輔導店代號，自動計算首期應收金額並排入建置與寄送流程。
                  </p>
                </div>

                {/* Quick Plan Selector Inside Form */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(
                    [
                      { key: 'SELF_TYPE', label: '方案 1 · 自己打字' },
                      { key: 'COMPANY_SETUP', label: '方案 2 · 收建置費' },
                      { key: 'ANNUAL_ALL_IN', label: '方案 3 · 年繳全包' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSelectPlan(item.key)}
                      className={`py-2 px-2.5 rounded-lg border font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        selectedPlan === item.key
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleCreateMerchantOrder} className="space-y-4 text-xs">
                  <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">{currentQuote.planName}</span>
                      <span className="font-mono tabular-nums text-base font-bold text-emerald-400">
                        首期應收 NT$ {currentQuote.upfrontTotalNtd.toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{currentQuote.cashflowNote}</div>
                    <label className="flex items-center gap-2 pt-1 text-[11px] text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={includeExtraQrKit}
                        onChange={(e) => setIncludeExtraQrKit(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-900 accent-emerald-500"
                      />
                      <span>加購「防水桌貼 QR Code 擴充 10 張 ＋ 備用壓克力立牌 1 組」（+NT$ 600）</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1 font-medium">早餐店店名</label>
                      <input
                        type="text"
                        value={merchantName}
                        onChange={(e) => setMerchantName(e.target.value)}
                        placeholder="例：永吉晨光手作早餐店"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-medium">老闆 / 聯絡人</label>
                      <input
                        type="text"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="例：林老闆"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1 font-medium">聯絡手機 / 電話</label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912-345-678"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 font-mono placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-medium">推薦人 MID（15 代 1×5）</label>
                      <input
                        type="text"
                        value={sponsorMid}
                        onChange={(e) => setSponsorMid(e.target.value)}
                        placeholder="A-00064"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-medium">輔導店代號（6 代 1×5）</label>
                      <input
                        type="text"
                        value={boundStoreId}
                        onChange={(e) => setBoundStoreId(e.target.value)}
                        placeholder="S-HQ-01"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-slate-400 mb-1 font-medium">
                        桌貼 QR 立牌寄送地址{selectedPlan === 'ANNUAL_ALL_IN' ? '（方案 3 必填）' : '（選填）'}
                      </label>
                      <input
                        type="text"
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="寄送壓克力立牌與防水桌貼之門市地址"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-medium">內用桌數</label>
                      <input
                        type="number"
                        min={1}
                        max={80}
                        value={tableCount}
                        onChange={(e) => setTableCount(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 font-mono tabular-nums focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1 font-medium">預估菜單品項規模</label>
                      <input
                        type="text"
                        value={menuItemEstimate}
                        onChange={(e) => setMenuItemEstimate(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-medium">備註（收款方式 / 急件需求）</label>
                      <input
                        type="text"
                        value={orderNote}
                        onChange={(e) => setOrderNote(e.target.value)}
                        placeholder="例：年繳轉帳已完成，需先打菜單"
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCopyLineQuote}
                      className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg font-semibold whitespace-nowrap cursor-pointer"
                    >
                      複製報價給老闆
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold whitespace-nowrap cursor-pointer"
                    >
                      確認建立簽約建置單
                    </button>
                  </div>
                </form>
              </div>

              {/* Right: Printable QR Desk Stand Designer */}
              <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-emerald-400" />
                    <span>桌貼 QR Code 立牌預覽與印刷匯出</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    客人掃描立牌 QR Code 會直接進入本系統的「早餐店掃碼點餐頁」並自動帶入店名與桌號。
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">立牌顯示店名</label>
                    <input
                      type="text"
                      value={merchantName || previewShopName}
                      onChange={(e) => {
                        if (merchantName) setMerchantName(e.target.value);
                        else setPreviewShopName(e.target.value);
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">桌號 / 外帶標語</label>
                    <input
                      type="text"
                      value={previewTableLabel}
                      onChange={(e) => setPreviewTableLabel(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 flex flex-col items-center text-center space-y-3">
                  <div>
                    <div className="text-base font-bold text-slate-100">{effectiveShopName}</div>
                    <div className="text-xs font-semibold text-emerald-400 mt-0.5">{previewTableLabel}</div>
                  </div>
                  {qrDataUrl ? (
                    <div className="p-2.5 bg-white rounded-lg">
                      <img
                        src={qrDataUrl}
                        alt={`${effectiveShopName} 點餐 QR Code`}
                        className="w-40 h-40 block"
                      />
                    </div>
                  ) : (
                    <div className="w-44 h-44 bg-slate-900 rounded-lg flex items-center justify-center text-xs text-slate-500">
                      產生 QR Code 中...
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400">
                    掃描直接進入專屬早餐店點餐頁 · 訂單直達廚房看板
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadQrStandPng()}
                  disabled={!qrDataUrl}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4 text-emerald-400" />
                  <span>下載印刷級桌貼 QR 立牌 (PNG)</span>
                </button>
              </div>
            </div>

            {/* Dispatch Tracking Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-emerald-400" />
                    <span>已簽約早餐店建置與立牌寄送進度表</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    點擊進度狀態即可依序推進交付流程（待收款 → 代打菜單 → 立牌寄送 → 上線營業）。
                  </p>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-400">
                  共 {merchantOrders.length} 家簽約門市
                </div>
              </div>

              {merchantOrders.length === 0 ? (
                <div className="py-10 px-4 text-center border border-dashed border-slate-800 rounded-lg space-y-2">
                  <UtensilsCrossed className="w-7 h-7 text-slate-600 mx-auto" />
                  <div className="text-sm font-medium text-slate-300">尚未建立早餐店簽約派工單</div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    請於上方填寫簽約早餐店資訊並選擇合作方案，即可開始追蹤建置、立牌寄送與 500 元閉環分紅。
                  </p>
                </div>
              ) : (
                <div className="max-h-[400px] overflow-y-auto overflow-x-auto bf-scroll-y bf-scroll-x border border-slate-800 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="sticky top-0 z-10 bg-slate-950 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-semibold">單號 / 日期</th>
                        <th className="py-3 px-4 font-semibold">早餐店 / 老闆</th>
                        <th className="py-3 px-4 font-semibold">推薦 / 輔導鏈</th>
                        <th className="py-3 px-4 font-semibold">選定方案</th>
                        <th className="py-3 px-4 font-semibold text-right">首期應收</th>
                        <th className="py-3 px-4 font-semibold">建置寄送進度</th>
                        <th className="py-3 px-4 font-semibold text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 text-slate-300">
                      {merchantOrders.map((order) => {
                        const stageInfo = STAGE_META[order.stage];
                        return (
                          <tr key={order.id} className="hover:bg-slate-800/30">
                            <td className="py-3 px-4 font-mono tabular-nums">
                              <div className="text-slate-200 font-semibold">{order.id}</div>
                              <div className="text-[11px] text-slate-500">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-100">{order.merchantName}</div>
                              <div className="text-[11px] text-slate-400">
                                {order.ownerName} · <span className="font-mono">{order.phone}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                                {order.shippingAddress}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px]">
                              <div className="text-sky-300">推：{order.sponsorMid}</div>
                              <div className="text-emerald-300">店：{order.storeId}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-slate-200 font-medium">{order.planName}</div>
                              <div className="text-[11px] text-slate-400">
                                桌貼 {order.tableCount} 桌 · 月租 500 元 (1×5)
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              <div className="font-bold text-emerald-400">
                                NT$ {order.upfrontTotalNtd.toLocaleString()}
                              </div>
                              {order.waivedSetupFeeNtd > 0 && (
                                <div className="text-[11px] text-slate-500">
                                  年繳免建置 -${order.waivedSetupFeeNtd.toLocaleString()}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => handleAdvanceOrderStage(order.id)}
                                className={`text-xs font-semibold hover:underline cursor-pointer text-left ${stageInfo.textClass}`}
                              >
                                {stageInfo.label}
                              </button>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDownloadQrStandPng(
                                      order.merchantName,
                                      `1～${order.tableCount} 號桌 · 掃碼點餐`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md text-[11px] font-medium cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>輸出立牌</span>
                                </button>
                                {crudMode && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMerchantOrder(order.id)}
                                    className="p-1.5 text-slate-500 hover:text-rose-400 rounded-md cursor-pointer"
                                    title="刪除此派工單"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Scrollable 24-Color Background Theme Dock & Palette (Synced with 頁面修改 crudMode) */}
      {crudMode && (
      <aside
        aria-label="浮動介面底色切換（24 色滾動）"
        className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 flex flex-col items-end gap-2"
      >
        {floatingPaletteOpen && (
          <div className="w-[292px] sm:w-[344px] max-w-[calc(100vw-1.5rem)] bg-slate-900/95 backdrop-blur-md border border-slate-700/90 rounded-xl shadow-2xl overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                <Palette className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>介面底色（24 色滾動）</span>
                <span className="font-mono tabular-nums text-[11px] font-medium text-emerald-400">
                  {activeThemeIndex + 1}/24
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFloatingPaletteOpen(false)}
                aria-label="收合底色面板"
                className="p-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="px-3 pt-2.5 pb-1.5 flex items-center gap-1 text-[11px]">
              {(
                [
                  { id: 'all', label: '全部 24 色' },
                  { id: 'dark', label: '深色護眼 12' },
                  { id: 'light', label: '淺色明亮 12' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPaletteToneFilter(tab.id)}
                  className={`flex-1 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                    paletteToneFilter === tab.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-950/70 border border-slate-800 text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div
              ref={themeScrollRef}
              className="max-h-[290px] overflow-y-auto bf-scroll-y scroll-smooth p-2.5 grid grid-cols-2 gap-1.5"
            >
              {filteredThemes.map((theme) => {
                const active = posBgTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleSelectBgTheme(theme.id)}
                    aria-pressed={active}
                    className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg text-xs border text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 font-semibold'
                        : 'bg-slate-950/75 border-slate-800 text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 rounded border border-slate-500/50 shrink-0 inline-block"
                        style={{
                          background: `linear-gradient(135deg, ${theme.canvasHex} 50%, ${theme.cardHex} 50%)`,
                        }}
                      />
                      <span className="truncate">{theme.label}</span>
                    </span>
                    {active ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {theme.isLight ? '淺' : '深'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="px-3 py-1.5 border-t border-slate-800 bg-slate-950/60 text-[10px] text-slate-400 text-center">
              可上下滾動選色，或在下方浮動按鈕直接滾動滑鼠滾輪換色
            </div>
          </div>
        )}

        {/* Compact Floating Roll-and-Toggle Bottom-Right Dock */}
        <div
          onWheel={handleFloatingButtonWheel}
          title="點擊展開 24 色底色面板，或直接滾動滾輪／點擊左右鍵切換底色"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/95 border border-slate-700/90 shadow-2xl backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => handleStepBgTheme(-1)}
            aria-label="切換上一個底色"
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-slate-100 cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setFloatingPaletteOpen((v) => !v)}
            aria-expanded={floatingPaletteOpen}
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-800/80 text-xs font-semibold text-slate-100 whitespace-nowrap cursor-pointer transition-colors"
          >
            <span
              aria-hidden="true"
              className="w-4 h-4 rounded border border-slate-500/60 shrink-0 inline-block"
              style={{
                background: `linear-gradient(135deg, ${activeThemeMeta.canvasHex} 50%, ${activeThemeMeta.cardHex} 50%)`,
              }}
            />
            <Palette className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>底色 · {activeThemeMeta.label}</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-400">
              {activeThemeIndex + 1}/24
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleStepBgTheme(1)}
            aria-label="切換下一個底色"
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-slate-100 cursor-pointer transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </aside>
      )}

      {/* Password Verification Modal for Unlocking CRUD Page Edit Mode */}
      {passwordModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="crud-passcode-title"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPasswordModalOpen(false);
          }}
        >
          <form
            onSubmit={handleVerifyCrudPasscode}
            className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" />
                </span>
                <div>
                  <h3 id="crud-passcode-title" className="text-sm font-bold text-slate-100">
                    頁面修改（CRUD）密碼驗證
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    輸入正確密碼後即顯示全部新增／修改／刪除區塊
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                aria-label="關閉密碼視窗"
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-300">
                店長管理密碼
              </label>
              <div className="relative">
                <input
                  type={showPasscode ? 'text' : 'password'}
                  autoFocus
                  value={passcodeInput}
                  onChange={(e) => {
                    setPasscodeInput(e.target.value);
                    if (passcodeError) setPasscodeError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setPasswordModalOpen(false);
                  }}
                  placeholder="請輸入密碼（預設 8888）"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl pl-3.5 pr-10 py-2.5 text-sm font-mono tracking-widest text-slate-100 placeholder:text-slate-500 placeholder:tracking-normal focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? '隱藏密碼' : '顯示密碼'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {passcodeError ? (
                <div className="text-xs text-rose-400 font-medium">{passcodeError}</div>
              ) : (
                <div className="text-[11px] text-slate-400">
                  預設密碼：<span className="font-mono font-semibold text-amber-300">8888</span>（解鎖後可於上方工具列自行變更密碼）
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>驗證並解鎖修改</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {lightBoxModal && (
        <LightBoxCameraStudioView
          asModal
          returnTargetLabel={lightBoxModal.returnLabel}
          autoReturnOnAttach
          photoOnly={lightBoxModal.mode === 'dishCover'}
          initialCaptureKind={lightBoxModal.initialCaptureKind || 'photo'}
          initialTab={lightBoxModal.initialTab || 'studio'}
          initialContext={{
            scenario: 'product_catalog',
            tenantId: 'TENANT-BREAKFAST-POS',
            targetTable: 'products',
            operatorName: previewShopName,
            recommendedAspect: '4:3',
            recordId: lightBoxModal.mode === 'dishCover' ? 'DISH-COVER' : 'POS-MAIN',
          }}
          onExit={() => {
            const wasMain = lightBoxModal.mode === 'main';
            setLightBoxModal(null);
            if (wasMain) setActiveTab('pos');
          }}
          onAttachToErp={async (mediaItem) => {
            saveSystemLightBoxAttachment(
              'breakfast_pos',
              `${previewShopName} POS 主頁`,
              mediaItem,
              {
                operatorName: previewShopName,
                erpRecordRef: lightBoxModal.mode === 'dishCover' ? '菜品封面照' : '門市實拍',
              }
            );
            if (
              lightBoxModal.mode === 'dishCover' &&
              lightBoxModal.onDishPhotoCaptured &&
              mediaItem.kind === 'photo'
            ) {
              try {
                const compressed = await compressLightBoxPhotoToDataUrl(mediaItem.blob, 960, 42000);
                lightBoxModal.onDishPhotoCaptured(compressed);
                setFeedback({
                  ok: true,
                  text: `已使用光匣拍攝菜品封面照並自動回填，同時收藏至「${previewShopName} POS 主頁」！`,
                });
              } catch {
                lightBoxModal.onDishPhotoCaptured(mediaItem.thumbnailDataUrl);
              }
            } else {
              setActiveTab('pos');
              setFeedback({
                ok: true,
                text: `已將光匣${mediaItem.kind === 'video' ? '錄影' : '照片'}（${mediaItem.name}）回傳至「${previewShopName} POS 主頁」！`,
              });
            }
          }}
        />
      )}
    </div>
  );
};
