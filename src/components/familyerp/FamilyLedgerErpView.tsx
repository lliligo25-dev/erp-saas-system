/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  Calendar,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Database,
  Download,
  Edit3,
  GraduationCap,
  HeartHandshake,
  Home,
  LayoutGrid,
  Maximize2,
  Music,
  Package,
  Plane,
  Plus,
  Radio,
  Receipt,
  Search,
  ShieldCheck,
  Shirt,
  SlidersHorizontal,
  Square,
  Stethoscope,
  Trash2,
  TrendingUp,
  Utensils,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { HorizontalScrollStrip } from '../HorizontalScrollStrip';
import { LightBoxCameraStudioView } from '../LightBoxCameraStudioView';
import { SystemLightBoxShowcaseStrip } from '../lightbox/SystemLightBoxShowcaseStrip';
import {
  compressLightBoxPhotoToDataUrl,
  listSystemLightBoxAttachments,
  saveSystemLightBoxAttachment,
} from '../../services/lightBoxErpRouter';
import imgCatFood from '../../assets/images/ai_menu_grocery_1796300268736.jpg';
import imgCatClothing from '../../assets/images/family_cat_clothing_1798122627062.jpg';
import imgCatHousing from '../../assets/images/family_cat_housing_1798122625465.jpg';
import imgCatTransport from '../../assets/images/family_cat_transport_1798122627294.jpg';
import imgCatEducation from '../../assets/images/ai_menu_events_1796300267442.jpg';
import imgCatFun from '../../assets/images/free_photo_coffee_morning_1797681791169.jpg';
import imgCatMedical from '../../assets/images/ai_menu_tcm_1796300269236.jpg';
import imgCatInsurance from '../../assets/images/family_cat_insurance_1798122626552.jpg';
import imgCatTravel from '../../assets/images/free_photo_sunrise_sea_1797681787582.jpg';
import imgCatGift from '../../assets/images/greeting_spring_festival_1797668134438.jpg';
import imgCatTaxBills from '../../assets/images/family_cat_tax_bills_1798122626858.jpg';
import imgCatSalary from '../../assets/images/ai_menu_business_hub_1796300271209.jpg';
import imgCatDividends from '../../assets/images/family_cat_dividends_1798122628486.jpg';

export type FamilyErpTabId = 'ledger' | 'inventory' | 'masters' | 'query' | 'plan';
type MasterSubTab = 'members' | 'accounts' | 'items' | 'categories';
type LedgerDirection = 'INCOME' | 'EXPENSE';
type InventoryTxnType = 'IN' | 'OUT' | 'ADJUST';

interface FamilyMemberMaster {
  id: string;
  code: string;
  name: string;
  role: string;
  monthlyBudgetNtd: number;
  note: string;
}

interface FamilyAccountMaster {
  id: string;
  code: string;
  name: string;
  accountType: '現金' | '銀行存款' | '信用卡' | '電子支付';
  openingBalanceNtd: number;
  note: string;
}

interface FamilyCategoryMaster {
  id: string;
  code: string;
  name: string;
  direction: LedgerDirection;
  monthlyBudgetNtd: number;
  examples: string;
}

interface FamilyItemMaster {
  id: string;
  sku: string;
  name: string;
  groupName: '食品生鮮' | '日用消耗' | '醫療保健' | '居家耗材' | '衣物家電';
  unit: string;
  safetyStock: number;
  defaultUnitPriceNtd: number;
  preferredVendor: string;
  storageLocation: string;
  defaultCategoryCode: string;
}

interface FamilyCategoryMasterRecord {
  id: string;
  code: string;
  categoryCode: string;
  direction: LedgerDirection;
  title: string;
  vendorOrOrg: string;
  memberId: string;
  memberName: string;
  defaultAccountId: string;
  defaultAmountNtd: number;
  cycleLabel: string;
  refCode: string;
  note: string;
  photoDataUrl?: string;
  createdAt: string;
}

interface FamilyLedgerDetail {
  id: string;
  voucherNo: string;
  date: string;
  direction: LedgerDirection;
  categoryCode: string;
  categoryName: string;
  subItem: string;
  memberId: string;
  memberName: string;
  accountId: string;
  accountName: string;
  vendorName: string;
  amountNtd: number;
  paymentRef: string;
  note: string;
  masterRecordId?: string;
  photoDataUrl?: string;
  linkedInventoryTxnId?: string;
  createdAt: string;
}

interface FamilyInventoryTxnDetail {
  id: string;
  txnNo: string;
  date: string;
  txnType: InventoryTxnType;
  itemId: string;
  sku: string;
  itemName: string;
  unit: string;
  qtyDelta: number;
  unitPriceNtd: number;
  totalAmountNtd: number;
  expiryDate: string;
  memberId: string;
  memberName: string;
  vendorName: string;
  note: string;
  linkedLedgerId?: string;
  createdAt: string;
}

interface FamilyErpSubscription {
  planName: string;
  monthlyPriceNtd: number;
  freeTrialDays: number;
  status: 'trial' | 'active_monthly';
  trialStartedAt: string;
  trialEndsAt: string;
  monthlyActivatedAt: string | null;
  nextBillingDate: string | null;
  subscriberName: string;
  subscriberPhone: string;
  subscriberEmail: string;
  autoRenew: boolean;
  billingHistory: Array<{
    id: string;
    createdAt: string;
    label: string;
    amountNtd: number;
    status: string;
    note: string;
  }>;
}

interface FamilyLedgerErpState {
  updatedAt: string;
  householdName: string;
  subscription: FamilyErpSubscription;
  members: FamilyMemberMaster[];
  accounts: FamilyAccountMaster[];
  categories: FamilyCategoryMaster[];
  categoryMasters: FamilyCategoryMasterRecord[];
  items: FamilyItemMaster[];
  ledgerEntries: FamilyLedgerDetail[];
  inventoryTxns: FamilyInventoryTxnDetail[];
}

export interface FamilyLedgerErpViewProps {
  initialTab?: FamilyErpTabId;
  defaultDisplayName?: string;
  onExit: () => void;
  exitLabel?: string;
  onOpenSettingsDrawer?: () => void;
}

function todayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatNtd(amount: number): string {
  return `NT$${Math.round(amount).toLocaleString('zh-TW')}`;
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function computeRemainingDays(isoDate: string | null | undefined): number {
  if (!isoDate) return 30;
  const diffMs = new Date(isoDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function daysUntilYmd(ymd: string): number | null {
  if (!ymd) return null;
  const target = new Date(`${ymd}T00:00:00`).getTime();
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
}

function offsetYmd(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

type HighlightDateFilter = 'ALL' | 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH';

interface QuickCategoryCardConfig {
  code: string;
  shortTitle: string;
  subtitle: string;
  direction: LedgerDirection;
  Icon: React.ComponentType<{ className?: string }>;
  iconColorClass: string;
  topBorderClass: string;
  cardGradClass: string;
  coverImageUrl: string;
  defaultVendor: string;
  presets: string[];
}

const QUICK_CATEGORY_CARDS: QuickCategoryCardConfig[] = [
  {
    code: 'EXP-FOOD',
    shortTitle: '食',
    subtitle: '餐飲・生鮮買菜',
    direction: 'EXPENSE',
    Icon: Utensils,
    iconColorClass: 'text-amber-400',
    topBorderClass: 'border-t-amber-400',
    cardGradClass: 'from-amber-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatFood,
    defaultVendor: '全聯福利中心',
    presets: ['早午餐外食', '菜市場生鮮蔬果', '全聯採買食材'],
  },
  {
    code: 'EXP-CLOTH',
    shortTitle: '衣',
    subtitle: '服飾・鞋包送洗',
    direction: 'EXPENSE',
    Icon: Shirt,
    iconColorClass: 'text-sky-400',
    topBorderClass: 'border-t-sky-400',
    cardGradClass: 'from-sky-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatClothing,
    defaultVendor: 'UNIQLO',
    presets: ['換季日常衣物', '運動鞋童裝', '乾洗送洗費用'],
  },
  {
    code: 'EXP-HOUSE',
    shortTitle: '住',
    subtitle: '房貸・水電日用',
    direction: 'EXPENSE',
    Icon: Home,
    iconColorClass: 'text-indigo-400',
    topBorderClass: 'border-t-indigo-400',
    cardGradClass: 'from-indigo-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatHousing,
    defaultVendor: '社區管委會／台電',
    presets: ['房貸與社區管理費', '水電瓦斯網路費', '衛生紙與清潔日用品'],
  },
  {
    code: 'EXP-TRANS',
    shortTitle: '行',
    subtitle: '油資・交通保養',
    direction: 'EXPENSE',
    Icon: Car,
    iconColorClass: 'text-cyan-400',
    topBorderClass: 'border-t-cyan-400',
    cardGradClass: 'from-cyan-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatTransport,
    defaultVendor: '中油直營站',
    presets: ['汽車加油費用', '停車與國道通行費', '高鐵捷運通勤'],
  },
  {
    code: 'EXP-EDU',
    shortTitle: '育',
    subtitle: '學費・進修書籍',
    direction: 'EXPENSE',
    Icon: GraduationCap,
    iconColorClass: 'text-violet-400',
    topBorderClass: 'border-t-violet-400',
    cardGradClass: 'from-violet-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatEducation,
    defaultVendor: '安親班／書店',
    presets: ['子女安親才藝費', '學校學雜費', '進修課程與書籍'],
  },
  {
    code: 'EXP-FUN',
    shortTitle: '樂',
    subtitle: '聚餐・影音休閒',
    direction: 'EXPENSE',
    Icon: Music,
    iconColorClass: 'text-pink-400',
    topBorderClass: 'border-t-pink-400',
    cardGradClass: 'from-pink-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatFun,
    defaultVendor: '餐廳／影城',
    presets: ['週末家庭聚餐', '電影展覽門票', '串流影音與運動'],
  },
  {
    code: 'EXP-MED',
    shortTitle: '醫療',
    subtitle: '門診・藥品健檢',
    direction: 'EXPENSE',
    Icon: Stethoscope,
    iconColorClass: 'text-rose-400',
    topBorderClass: 'border-t-rose-400',
    cardGradClass: 'from-rose-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatMedical,
    defaultVendor: '聯合診所／藥局',
    presets: ['門診掛號與診療', '牙科洗牙治療', '常備藥與維他命'],
  },
  {
    code: 'EXP-INS',
    shortTitle: '保險',
    subtitle: '壽險・醫療車險',
    direction: 'EXPENSE',
    Icon: ShieldCheck,
    iconColorClass: 'text-teal-400',
    topBorderClass: 'border-t-teal-400',
    cardGradClass: 'from-teal-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatInsurance,
    defaultVendor: '人壽／產險公司',
    presets: ['全家醫療壽險保費', '汽機車強制與任意險', '意外與重大傷病險'],
  },
  {
    code: 'EXP-TRAVEL',
    shortTitle: '旅行',
    subtitle: '國內外旅遊住宿',
    direction: 'EXPENSE',
    Icon: Plane,
    iconColorClass: 'text-orange-400',
    topBorderClass: 'border-t-orange-400',
    cardGradClass: 'from-orange-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatTravel,
    defaultVendor: '飯店／航空公司',
    presets: ['家族旅遊住宿費', '機票與高鐵車票', '景點門票與伴手禮'],
  },
  {
    code: 'EXP-GIFT',
    shortTitle: '孝親紅白',
    subtitle: '孝親・婚喪禮金',
    direction: 'EXPENSE',
    Icon: HeartHandshake,
    iconColorClass: 'text-red-400',
    topBorderClass: 'border-t-red-400',
    cardGradClass: 'from-red-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatGift,
    defaultVendor: '親友／長輩',
    presets: ['父母每月孝親費', '婚喪喜慶紅白包', '三節探親伴手禮'],
  },
  {
    code: 'EXP-OTHER',
    shortTitle: '稅捐雜支',
    subtitle: '稅金・捐款維修',
    direction: 'EXPENSE',
    Icon: Receipt,
    iconColorClass: 'text-slate-300',
    topBorderClass: 'border-t-slate-400',
    cardGradClass: 'from-slate-800/90 via-slate-900 to-slate-950',
    coverImageUrl: imgCatTaxBills,
    defaultVendor: '稅捐機關／公益團體',
    presets: ['綜合所得與房屋稅', '愛心公益捐款', '居家修繕與雜支'],
  },
  {
    code: 'INC-SAL',
    shortTitle: '薪資收入',
    subtitle: '薪水・績效年終',
    direction: 'INCOME',
    Icon: Briefcase,
    iconColorClass: 'text-emerald-400',
    topBorderClass: 'border-t-emerald-400',
    cardGradClass: 'from-emerald-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatSalary,
    defaultVendor: '公司薪資轉帳',
    presets: ['每月固定薪資入帳', '績效獎金與津貼', '年終獎金入帳'],
  },
  {
    code: 'INC-INV',
    shortTitle: '副業股利',
    subtitle: '配息・利息兼職',
    direction: 'INCOME',
    Icon: TrendingUp,
    iconColorClass: 'text-lime-400',
    topBorderClass: 'border-t-lime-400',
    cardGradClass: 'from-lime-950/85 via-slate-900 to-slate-950',
    coverImageUrl: imgCatDividends,
    defaultVendor: '證券戶／合作客戶',
    presets: ['ETF 季配股利入帳', '銀行定存利息', '副業接案與租金收入'],
  },
];

const QUICK_CATEGORY_BY_CODE: Record<string, QuickCategoryCardConfig> = Object.fromEntries(
  QUICK_CATEGORY_CARDS.map((c) => [c.code, c])
);

const CUSTOM_QUICK_TAGS_STORAGE_KEY = 'family_erp_highlight_quick_tags_v1';

function loadCustomQuickTags(): Record<string, string[]> {
  try {
    const raw = window.localStorage.getItem(CUSTOM_QUICK_TAGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

export const FamilyLedgerErpView: React.FC<FamilyLedgerErpViewProps> = ({
  initialTab = 'ledger',
  defaultDisplayName = '',
  onExit,
  exitLabel = '返回主系統',
  onOpenSettingsDrawer,
}) => {
  const [activeTab, setActiveTab] = useState<FamilyErpTabId>(initialTab);
  const [masterSubTab, setMasterSubTab] = useState<MasterSubTab>('items');
  const [state, setState] = useState<FamilyLedgerErpState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  // 全家收支明細與家庭日用品進銷存總管系統：開闔面板（初始預設收合隱藏）
  const [overviewPanelOpen, setOverviewPanelOpen] = useState<boolean>(false);

  // Ledger quick-entry form state
  const [ledDirection, setLedDirection] = useState<LedgerDirection>('EXPENSE');
  const [ledDate, setLedDate] = useState<string>(todayYmd());
  const [ledCategoryCode, setLedCategoryCode] = useState<string>('EXP-FOOD');
  const [ledSubItem, setLedSubItem] = useState<string>('');
  const [ledMemberId, setLedMemberId] = useState<string>('MEM-01');
  const [ledAccountId, setLedAccountId] = useState<string>('ACC-01');
  const [ledVendor, setLedVendor] = useState<string>('');
  const [ledAmount, setLedAmount] = useState<string>('');
  const [ledRef, setLedRef] = useState<string>('');
  const [ledNote, setLedNote] = useState<string>('');
  const [ledMasterRecordId, setLedMasterRecordId] = useState<string>('');
  const [ledPhotoDataUrl, setLedPhotoDataUrl] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [categoryPanelMode, setCategoryPanelMode] = useState<'master' | 'detail'>('master');
  const [highlightSearch, setHighlightSearch] = useState<string>('');
  const [highlightDateFilter, setHighlightDateFilter] = useState<HighlightDateFilter>('ALL');
  const [mobileCardCols, setMobileCardCols] = useState<1 | 2>(1);
  const [customQuickTagsMap, setCustomQuickTagsMap] = useState<Record<string, string[]>>(() =>
    loadCustomQuickTags()
  );
  const [editingQuickTags, setEditingQuickTags] = useState<boolean>(false);
  const [quickTagDrafts, setQuickTagDrafts] = useState<string[]>([]);
  const [newQuickTagInput, setNewQuickTagInput] = useState<string>('');

  // Slide-Over Drawer (matching 活動花絮系統)
  const [drawerState, setDrawerState] = useState<
    | null
    | { kind: 'create_master' }
    | { kind: 'create_detail' }
    | { kind: 'view_master'; master: FamilyCategoryMasterRecord }
    | { kind: 'view_detail'; entry: FamilyLedgerDetail }
  >(null);

  // Fullscreen Original Photo Lightbox (matching 活動花絮系統)
  const [fullscreenPhoto, setFullscreenPhoto] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);
  const [fullscreenZoomed, setFullscreenZoomed] = useState<boolean>(false);
  // 13 大分類隱藏浮貼卡片（預設隱藏，空白處連點 3 下喚出／隱藏）
  const [floatingCategoryCardOpen, setFloatingCategoryCardOpen] = useState<boolean>(false);
  // 頂部系統標題列收納成高對比白色背板浮貼功能卡（讓手機空間更適合長者瀏覽照片卡片）
  const [panelFloatingMenuOpen, setPanelFloatingMenuOpen] = useState<boolean>(false);
  const [panelLightBoxWallOpen, setPanelLightBoxWallOpen] = useState<boolean>(false);
  const familyPanelRef = useRef<HTMLElement | null>(null);
  // 頂部「家庭收支與生活進銷存」導覽列與「全家收支明細與家庭日用品進銷存總管系統」總覽列：選擇完成自動同時隱藏
  const [topChromeHidden, setTopChromeHidden] = useState<boolean>(false);
  const blankTapTimestampsRef = useRef<number[]>([]);

  useEffect(() => {
    if (!panelFloatingMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPanelFloatingMenuOpen(false);
        setPanelLightBoxWallOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelFloatingMenuOpen]);

  const ledgerAmountInputRef = useRef<HTMLInputElement | null>(null);
  const cmTitleInputRef = useRef<HTMLInputElement | null>(null);

  // Per-category Master Record creation form state
  const [cmTitle, setCmTitle] = useState<string>('');
  const [cmVendor, setCmVendor] = useState<string>('');
  const [cmMemberId, setCmMemberId] = useState<string>('MEM-01');
  const [cmAccountId, setCmAccountId] = useState<string>('ACC-01');
  const [cmAmount, setCmAmount] = useState<string>('');
  const [cmCycle, setCmCycle] = useState<string>('每月固定');
  const [cmRefCode, setCmRefCode] = useState<string>('');
  const [cmNote, setCmNote] = useState<string>('');
  const [cmPhotoDataUrl, setCmPhotoDataUrl] = useState<string>('');

  // LightBox Pro Camera & Video Modal state
  const [lightBoxModal, setLightBoxModal] = useState<{
    mode:
      | 'category_wall'
      | 'master_form_photo'
      | 'master_card_photo'
      | 'detail_form_photo'
      | 'quick_photo_detail';
    categoryCode: string;
    categoryLabel: string;
    targetMasterId?: string;
    presetTag?: string;
    initialCaptureKind?: 'photo' | 'video';
    initialTab?: 'studio' | 'live';
  } | null>(null);
  const [lightBoxTick, setLightBoxTick] = useState<number>(0);

  // Inventory txn form state
  const [invType, setInvType] = useState<InventoryTxnType>('IN');
  const [invDate, setInvDate] = useState<string>(todayYmd());
  const [invItemId, setInvItemId] = useState<string>('ITM-01');
  const [invQty, setInvQty] = useState<string>('1');
  const [invUnitPrice, setInvUnitPrice] = useState<string>('');
  const [invExpiry, setInvExpiry] = useState<string>('');
  const [invMemberId, setInvMemberId] = useState<string>('MEM-03');
  const [invVendor, setInvVendor] = useState<string>('');
  const [invNote, setInvNote] = useState<string>('');
  const [invSyncLedger, setInvSyncLedger] = useState<boolean>(true);
  const [invAccountId, setInvAccountId] = useState<string>('ACC-03');

  // Master add forms
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberBudget, setNewMemberBudget] = useState('15000');

  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<'現金' | '銀行存款' | '信用卡' | '電子支付'>('銀行存款');
  const [newAccOpening, setNewAccOpening] = useState('0');

  const [newItemName, setNewItemName] = useState('');
  const [newItemGroup, setNewItemGroup] = useState<
    '食品生鮮' | '日用消耗' | '醫療保健' | '居家耗材' | '衣物家電'
  >('日用消耗');
  const [newItemUnit, setNewItemUnit] = useState('包');
  const [newItemSafety, setNewItemSafety] = useState('2');
  const [newItemPrice, setNewItemPrice] = useState('199');
  const [newItemVendor, setNewItemVendor] = useState('全聯福利中心');
  const [newItemLocation, setNewItemLocation] = useState('家庭儲物櫃');

  // Multi-dimensional query filters
  const [qStartDate, setQStartDate] = useState<string>('');
  const [qEndDate, setQEndDate] = useState<string>('');
  const [qDirection, setQDirection] = useState<'ALL' | LedgerDirection>('ALL');
  const [qCategory, setQCategory] = useState<string>('ALL');
  const [qMember, setQMember] = useState<string>('ALL');
  const [qAccount, setQAccount] = useState<string>('ALL');
  const [qKeyword, setQKeyword] = useState<string>('');
  const [qMinAmount, setQMinAmount] = useState<string>('');

  // Subscription form
  const [subName, setSubName] = useState<string>(
    defaultDisplayName && defaultDisplayName !== '現場貴賓' ? defaultDisplayName : ''
  );
  const [subPhone, setSubPhone] = useState<string>('');
  const [subEmail, setSubEmail] = useState<string>('');
  const [subAutoRenew, setSubAutoRenew] = useState<boolean>(true);

  const showToast = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const resp = await fetch('/api/family-erp/state', { cache: 'no-store' });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        setSubName((prev) => prev || data.state!.subscription.subscriberName || '');
        setSubPhone((prev) => prev || data.state!.subscription.subscriberPhone || '');
        setSubEmail((prev) => prev || data.state!.subscription.subscriberEmail || '');
      }
    } catch {
      showToast('暫時無法載入雲端家庭帳本資料，請稍後重試。');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const visibleCategoryMasters = useMemo(
    () => state?.categoryMasters || [],
    [state]
  );

  const visibleLedgerEntries = useMemo(
    () => state?.ledgerEntries || [],
    [state]
  );

  const visibleInventoryTxns = useMemo(
    () => state?.inventoryTxns || [],
    [state]
  );

  const visibleItems = useMemo(() => state?.items || [], [state]);

  const visibleAccounts = useMemo(() => state?.accounts || [], [state]);

  const visibleMembers = useMemo(() => state?.members || [], [state]);

  const formMemberOptions = useMemo<FamilyMemberMaster[]>(() => {
    if (visibleMembers.length > 0) return visibleMembers;
    return [
      {
        id: 'MEM-01',
        code: 'M01',
        name: '全家公費',
        role: '家庭共同支出',
        monthlyBudgetNtd: 0,
        note: '',
      },
    ];
  }, [visibleMembers]);

  const formAccountOptions = useMemo<FamilyAccountMaster[]>(() => {
    if (visibleAccounts.length > 0) return visibleAccounts;
    return [
      {
        id: 'ACC-01',
        code: 'A01',
        name: '家庭現金／預設帳戶',
        accountType: '現金',
        openingBalanceNtd: 0,
        note: '',
      },
    ];
  }, [visibleAccounts]);

  useEffect(() => {
    if (visibleItems.length > 0) {
      if (!visibleItems.some((it) => it.id === invItemId)) {
        setInvItemId(visibleItems[0].id);
      }
    } else if (invItemId !== '') {
      setInvItemId('');
    }
  }, [visibleItems, invItemId]);

  useEffect(() => {
    if (formMemberOptions.length > 0) {
      const firstId = formMemberOptions[0].id;
      if (!formMemberOptions.some((m) => m.id === ledMemberId)) setLedMemberId(firstId);
      if (!formMemberOptions.some((m) => m.id === cmMemberId)) setCmMemberId(firstId);
      if (!formMemberOptions.some((m) => m.id === invMemberId)) setInvMemberId(firstId);
    }
  }, [formMemberOptions, ledMemberId, cmMemberId, invMemberId]);

  useEffect(() => {
    if (formAccountOptions.length > 0) {
      const firstId = formAccountOptions[0].id;
      if (!formAccountOptions.some((a) => a.id === ledAccountId)) setLedAccountId(firstId);
      if (!formAccountOptions.some((a) => a.id === cmAccountId)) setCmAccountId(firstId);
      if (!formAccountOptions.some((a) => a.id === invAccountId)) setInvAccountId(firstId);
    }
  }, [formAccountOptions, ledAccountId, cmAccountId, invAccountId]);

  // Derived summaries from Master + Detail tables
  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of visibleLedgerEntries) {
      if (e.direction === 'INCOME') income += e.amountNtd;
      else expense += e.amountNtd;
    }
    return { income, expense, net: income - expense, count: visibleLedgerEntries.length };
  }, [visibleLedgerEntries]);

  const categoryBreakdown = useMemo(() => {
    const cats = (state?.categories || []).filter((c) => c.direction === 'EXPENSE');
    const entries = visibleLedgerEntries.filter((e) => e.direction === 'EXPENSE');
    return cats.map((cat) => {
      const spent = entries
        .filter((e) => e.categoryCode === cat.code)
        .reduce((acc, e) => acc + e.amountNtd, 0);
      const pct = cat.monthlyBudgetNtd > 0 ? Math.round((spent / cat.monthlyBudgetNtd) * 100) : 0;
      return { ...cat, spent, pct };
    });
  }, [state, visibleLedgerEntries]);

  const categoryTotalsMap = useMemo(() => {
    const map: Record<string, { total: number; count: number; masterCount: number }> = {};
    for (const m of visibleCategoryMasters) {
      const prev = map[m.categoryCode] || { total: 0, count: 0, masterCount: 0 };
      prev.masterCount += 1;
      map[m.categoryCode] = prev;
    }
    for (const entry of visibleLedgerEntries) {
      const prev = map[entry.categoryCode] || { total: 0, count: 0, masterCount: 0 };
      prev.total += entry.amountNtd;
      prev.count += 1;
      map[entry.categoryCode] = prev;
    }
    return map;
  }, [visibleCategoryMasters, visibleLedgerEntries]);

  const activeQuickCard = useMemo(
    () => QUICK_CATEGORY_CARDS.find((c) => c.code === ledCategoryCode) || QUICK_CATEGORY_CARDS[0],
    [ledCategoryCode]
  );

  const selectedFilterCard = useMemo(
    () =>
      selectedCategoryFilter === 'ALL'
        ? null
        : QUICK_CATEGORY_BY_CODE[selectedCategoryFilter] || null,
    [selectedCategoryFilter]
  );

  const activeCategoryMasters = useMemo(
    () => visibleCategoryMasters.filter((m) => m.categoryCode === activeQuickCard.code),
    [visibleCategoryMasters, activeQuickCard.code]
  );

  const scopedMasterCount = useMemo(() => {
    if (selectedCategoryFilter === 'ALL') return visibleCategoryMasters.length;
    return visibleCategoryMasters.filter((m) => m.categoryCode === selectedCategoryFilter).length;
  }, [visibleCategoryMasters, selectedCategoryFilter]);

  const scopedDetailCount = useMemo(() => {
    if (selectedCategoryFilter === 'ALL') return visibleLedgerEntries.length;
    return visibleLedgerEntries.filter((e) => e.categoryCode === selectedCategoryFilter).length;
  }, [visibleLedgerEntries, selectedCategoryFilter]);

  const filteredHighlightMasters = useMemo(() => {
    const kw = highlightSearch.trim().toLowerCase();
    return visibleCategoryMasters.filter((m) => {
      if (selectedCategoryFilter !== 'ALL' && m.categoryCode !== selectedCategoryFilter) {
        return false;
      }
      if (kw) {
        const catLabel = QUICK_CATEGORY_BY_CODE[m.categoryCode]?.shortTitle || '';
        const hay = `${m.code} ${catLabel} ${m.title} ${m.vendorOrOrg} ${m.memberName} ${m.cycleLabel} ${m.refCode} ${m.note}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [visibleCategoryMasters, selectedCategoryFilter, highlightSearch]);

  const filteredHighlightDetails = useMemo(() => {
    const kw = highlightSearch.trim().toLowerCase();
    const todayStr = todayYmd();
    const yesterdayStr = offsetYmd(-1);
    const weekAgoStr = offsetYmd(-6);
    const monthPrefix = todayStr.slice(0, 7);

    return visibleLedgerEntries.filter((e) => {
      if (selectedCategoryFilter !== 'ALL' && e.categoryCode !== selectedCategoryFilter) {
        return false;
      }
      if (highlightDateFilter === 'TODAY' && e.date !== todayStr) return false;
      if (highlightDateFilter === 'YESTERDAY' && e.date !== yesterdayStr) return false;
      if (highlightDateFilter === 'WEEK' && e.date < weekAgoStr) return false;
      if (highlightDateFilter === 'MONTH' && !e.date.startsWith(monthPrefix)) return false;
      if (kw) {
        const catLabel = QUICK_CATEGORY_BY_CODE[e.categoryCode]?.shortTitle || '';
        const hay = `${e.voucherNo} ${catLabel} ${e.categoryName} ${e.subItem} ${e.vendorName} ${e.memberName} ${e.accountName} ${e.paymentRef} ${e.note}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [visibleLedgerEntries, selectedCategoryFilter, highlightSearch, highlightDateFilter]);

  const activeQuickTagsKey = selectedCategoryFilter === 'ALL' ? 'ALL' : selectedCategoryFilter;
  const activeQuickTags = useMemo(() => {
    const custom = customQuickTagsMap[activeQuickTagsKey];
    if (custom && custom.length > 0) return custom;
    if (selectedFilterCard) return selectedFilterCard.presets;
    return [
      '早午餐外食',
      '全聯採買食材',
      '水電瓦斯費',
      '汽車加油',
      '門診掛號',
      '全家保費',
      '家庭聚餐',
      '薪資入帳',
    ];
  }, [customQuickTagsMap, activeQuickTagsKey, selectedFilterCard]);

  const persistCustomQuickTags = useCallback(
    (nextTags: string[]) => {
      const cleaned = nextTags.map((t) => t.trim()).filter(Boolean);
      const nextMap = { ...customQuickTagsMap, [activeQuickTagsKey]: cleaned };
      setCustomQuickTagsMap(nextMap);
      try {
        window.localStorage.setItem(CUSTOM_QUICK_TAGS_STORAGE_KEY, JSON.stringify(nextMap));
      } catch {
        // Ignore storage quota errors
      }
      return cleaned;
    },
    [customQuickTagsMap, activeQuickTagsKey]
  );

  const activeLightBoxSystemId = `family_erp:${selectedCategoryFilter}`;
  const activeLightBoxAttachmentsCount = useMemo(() => {
    void lightBoxTick;
    return listSystemLightBoxAttachments(activeLightBoxSystemId).length;
  }, [activeLightBoxSystemId, lightBoxTick]);

  const handleSelectQuickCategoryCard = useCallback((card: QuickCategoryCardConfig) => {
    setLedDirection(card.direction);
    setLedCategoryCode(card.code);
    setLedMasterRecordId('');
    setLedVendor((prev) => {
      const trimmed = prev.trim();
      const isKnownDefault = QUICK_CATEGORY_CARDS.some((c) => c.defaultVendor === trimmed);
      return !trimmed || isKnownDefault ? card.defaultVendor : prev;
    });
    setCmVendor((prev) => {
      const trimmed = prev.trim();
      const isKnownDefault = QUICK_CATEGORY_CARDS.some((c) => c.defaultVendor === trimmed);
      return !trimmed || isKnownDefault ? card.defaultVendor : prev;
    });
    if (card.direction === 'INCOME') {
      const preferredAcc =
        formAccountOptions.find((a) => a.id === 'ACC-02')?.id ||
        formAccountOptions[0]?.id ||
        'ACC-01';
      setLedAccountId(preferredAcc);
      setCmAccountId(preferredAcc);
    }
  }, [formAccountOptions]);

  const handleSelectCategoryTab = useCallback(
    (code: string) => {
      setSelectedCategoryFilter(code);
      setEditingQuickTags(false);
      if (code !== 'ALL') {
        const card = QUICK_CATEGORY_BY_CODE[code];
        if (card) handleSelectQuickCategoryCard(card);
      }
    },
    [handleSelectQuickCategoryCard]
  );

  const openCreateDrawer = useCallback(
    (mode: 'master' | 'detail', presetSubItem?: string) => {
      const targetCard =
        selectedCategoryFilter !== 'ALL'
          ? QUICK_CATEGORY_BY_CODE[selectedCategoryFilter] || activeQuickCard
          : activeQuickCard;
      handleSelectQuickCategoryCard(targetCard);
      if (mode === 'detail') {
        if (presetSubItem) {
          setLedSubItem(presetSubItem);
          setLedVendor(targetCard.defaultVendor);
        }
        setDrawerState({ kind: 'create_detail' });
        window.requestAnimationFrame(() => {
          ledgerAmountInputRef.current?.focus();
        });
      } else {
        setDrawerState({ kind: 'create_master' });
        window.requestAnimationFrame(() => {
          cmTitleInputRef.current?.focus();
        });
      }
    },
    [selectedCategoryFilter, activeQuickCard, handleSelectQuickCategoryCard]
  );

  const handlePrefillDetailFromMaster = useCallback(
    (master: FamilyCategoryMasterRecord) => {
      setCategoryPanelMode('detail');
      setLedDirection(master.direction);
      setLedCategoryCode(master.categoryCode);
      setLedMasterRecordId(master.id);
      setLedSubItem(master.title);
      setLedVendor(master.vendorOrOrg);
      setLedMemberId(master.memberId);
      setLedAccountId(master.defaultAccountId);
      setLedAmount(master.defaultAmountNtd > 0 ? String(master.defaultAmountNtd) : '');
      setLedRef(master.refCode);
      setLedNote(master.note);
      setDrawerState({ kind: 'create_detail' });
      window.requestAnimationFrame(() => {
        ledgerAmountInputRef.current?.focus();
      });
      showToast(`已套用主檔「${master.title}」，確認金額後即可寫入副檔！`);
    },
    [showToast]
  );

  const accountBalances = useMemo(() => {
    return visibleAccounts.map((acc) => {
      let delta = 0;
      for (const e of visibleLedgerEntries) {
        if (e.accountId === acc.id) {
          delta += e.direction === 'INCOME' ? e.amountNtd : -e.amountNtd;
        }
      }
      return { ...acc, currentBalanceNtd: acc.openingBalanceNtd + delta };
    });
  }, [visibleAccounts, visibleLedgerEntries]);

  const inventoryStocks = useMemo(() => {
    return visibleItems.map((item) => {
      const related = visibleInventoryTxns.filter((t) => t.itemId === item.id);
      const currentQty = related.reduce((sum, t) => sum + t.qtyDelta, 0);
      const inTotalQty = related
        .filter((t) => t.qtyDelta > 0)
        .reduce((sum, t) => sum + t.qtyDelta, 0);
      const outTotalQty = related
        .filter((t) => t.qtyDelta < 0)
        .reduce((sum, t) => sum + Math.abs(t.qtyDelta), 0);

      // Find nearest upcoming expiry date from IN txns
      const expiryDates = related
        .filter((t) => t.txnType === 'IN' && t.expiryDate)
        .map((t) => t.expiryDate)
        .sort();
      const nearestExpiry = expiryDates[0] || '';
      const expiryDaysLeft = daysUntilYmd(nearestExpiry);
      const isLowStock = currentQty <= item.safetyStock;
      const isExpiringSoon = expiryDaysLeft !== null && expiryDaysLeft <= 14 && currentQty > 0;

      return {
        ...item,
        currentQty,
        inTotalQty,
        outTotalQty,
        nearestExpiry,
        expiryDaysLeft,
        isLowStock,
        isExpiringSoon,
      };
    });
  }, [visibleItems, visibleInventoryTxns]);

  const lowStockCount = useMemo(
    () => inventoryStocks.filter((s) => s.isLowStock).length,
    [inventoryStocks]
  );

  // Multi-dimensional query results
  const queriedLedger = useMemo(() => {
    const kw = qKeyword.trim().toLowerCase();
    const minAmt = Number(qMinAmount) || 0;

    return visibleLedgerEntries.filter((e) => {
      if (qStartDate && e.date < qStartDate) return false;
      if (qEndDate && e.date > qEndDate) return false;
      if (qDirection !== 'ALL' && e.direction !== qDirection) return false;
      if (qCategory !== 'ALL' && e.categoryCode !== qCategory) return false;
      if (qMember !== 'ALL' && e.memberId !== qMember) return false;
      if (qAccount !== 'ALL' && e.accountId !== qAccount) return false;
      if (minAmt > 0 && e.amountNtd < minAmt) return false;
      if (kw) {
        const hay = `${e.voucherNo} ${e.categoryName} ${e.subItem} ${e.memberName} ${e.accountName} ${e.vendorName} ${e.paymentRef} ${e.note}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [
    visibleLedgerEntries,
    qStartDate,
    qEndDate,
    qDirection,
    qCategory,
    qMember,
    qAccount,
    qKeyword,
    qMinAmount,
  ]);

  const queryTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of queriedLedger) {
      if (e.direction === 'INCOME') income += e.amountNtd;
      else expense += e.amountNtd;
    }
    return { income, expense, net: income - expense, count: queriedLedger.length };
  }, [queriedLedger]);

  // Handlers
  const handleAddLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(ledAmount);
    if (!amt || amt <= 0) {
      showToast('請輸入大於 0 的收支金額。');
      return;
    }
    setSaving(true);
    try {
      const resp = await fetch('/api/family-erp/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: ledDate,
          direction: ledDirection,
          categoryCode: ledCategoryCode,
          subItem: ledSubItem.trim(),
          memberId: ledMemberId,
          accountId: ledAccountId,
          vendorName: ledVendor.trim(),
          amountNtd: amt,
          paymentRef: ledRef.trim(),
          note: ledNote.trim(),
          masterRecordId: ledMasterRecordId || undefined,
          photoDataUrl: ledPhotoDataUrl || undefined,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        setLedSubItem('');
        setLedAmount('');
        setLedRef('');
        setLedNote('');
        setLedMasterRecordId('');
        setLedPhotoDataUrl('');
        setDrawerState(null);
        setCategoryPanelMode('detail');
        showToast(`已寫入「${activeQuickCard.shortTitle}」副檔收支明細，帳戶結餘與預算已同步更新。`);
      }
    } catch {
      showToast('記帳儲存失敗，請稍後重試。');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategoryMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmTitle.trim()) {
      showToast('請輸入主檔名稱。');
      return;
    }
    setSaving(true);
    try {
      const resp = await fetch('/api/family-erp/category-masters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryCode: activeQuickCard.code,
          direction: activeQuickCard.direction,
          title: cmTitle.trim(),
          vendorOrOrg: cmVendor.trim() || activeQuickCard.defaultVendor,
          memberId: cmMemberId,
          defaultAccountId: cmAccountId,
          defaultAmountNtd: Number(cmAmount) || 0,
          cycleLabel: cmCycle.trim() || '定期項目',
          refCode: cmRefCode.trim(),
          note: cmNote.trim(),
          photoDataUrl: cmPhotoDataUrl || undefined,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        setCmTitle('');
        setCmAmount('');
        setCmRefCode('');
        setCmNote('');
        setCmPhotoDataUrl('');
        setDrawerState(null);
        setCategoryPanelMode('master');
        showToast(`已新增「${activeQuickCard.shortTitle}」主檔，日後可一鍵帶入副檔記帳！`);
      }
    } catch {
      showToast('新增主檔失敗，請稍後重試。');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategoryMaster = async (id: string) => {
    try {
      const resp = await fetch(`/api/family-erp/category-masters/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        showToast('已刪除該筆分類主檔。');
      }
    } catch {
      showToast('刪除主檔失敗。');
    }
  };

  const handleUpdateCategoryMasterPhoto = async (id: string, photoDataUrl: string) => {
    try {
      const resp = await fetch(`/api/family-erp/category-masters/${encodeURIComponent(id)}/photo`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoDataUrl }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        showToast('已將光匣拍攝照片寫入此主檔卡片！');
      }
    } catch {
      showToast('更新主檔照片失敗。');
    }
  };

  const handleDeleteLedger = async (id: string) => {
    try {
      const resp = await fetch(`/api/family-erp/ledger/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        showToast('已刪除該筆收支明細紀錄。');
      }
    } catch {
      showToast('刪除失敗，請稍後再試。');
    }
  };

  const handleAddInventoryTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invItemId || !visibleItems.some((it) => it.id === invItemId)) {
      showToast('請先至「主檔管理」新增物資品項主檔後再登記進銷存異動。');
      return;
    }
    const qty = Number(invQty);
    if (!qty || qty === 0) {
      showToast('請輸入有效的異動數量。');
      return;
    }
    setSaving(true);
    try {
      const resp = await fetch('/api/family-erp/inventory/txn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: invDate,
          txnType: invType,
          itemId: invItemId,
          quantity: qty,
          unitPriceNtd: invUnitPrice === '' ? undefined : Number(invUnitPrice),
          expiryDate: invExpiry,
          memberId: invMemberId,
          vendorName: invVendor.trim(),
          note: invNote.trim(),
          syncToLedger: invType === 'IN' && invSyncLedger,
          accountId: invAccountId,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        setInvQty('1');
        setInvUnitPrice('');
        setInvExpiry('');
        setInvVendor('');
        setInvNote('');
        showToast(
          invType === 'IN' && invSyncLedger
            ? '已完成採買入庫並自動同步記入全家收支明細副檔！'
            : '已完成家庭物資進銷存異動，即時庫存量已更新。'
        );
      }
    } catch {
      showToast('進銷存異動失敗，請稍後重試。');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickConsumeItem = async (itemId: string, itemName: string) => {
    setSaving(true);
    try {
      const resp = await fetch('/api/family-erp/inventory/txn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: todayYmd(),
          txnType: 'OUT',
          itemId,
          quantity: 1,
          memberId: formMemberOptions[0]?.id || 'MEM-01',
          vendorName: '日常領用',
          note: '一鍵快速登記家庭領用消耗 1 單位',
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        showToast(`已登記「${itemName}」日常領用 -1，庫存量已更新。`);
      }
    } catch {
      showToast('快速領用登記失敗。');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInventoryTxn = async (id: string) => {
    try {
      const resp = await fetch(`/api/family-erp/inventory/txn/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        showToast('已刪除該筆進銷存異動明細。');
      }
    } catch {
      showToast('刪除失敗。');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;
    setSaving(true);
    try {
      const resp = await fetch('/api/family-erp/masters/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newMemberName.trim(),
          role: newMemberRole.trim(),
          monthlyBudgetNtd: Number(newMemberBudget) || 10000,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        setNewMemberName('');
        setNewMemberRole('');
        showToast('已新增家庭成員主檔。');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim()) return;
    setSaving(true);
    try {
      const resp = await fetch('/api/family-erp/masters/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newAccName.trim(),
          accountType: newAccType,
          openingBalanceNtd: Number(newAccOpening) || 0,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        setNewAccName('');
        setNewAccOpening('0');
        showToast('已新增家庭帳戶／錢包主檔。');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    setSaving(true);
    try {
      const resp = await fetch('/api/family-erp/masters/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newItemName.trim(),
          groupName: newItemGroup,
          unit: newItemUnit.trim() || '個',
          safetyStock: Number(newItemSafety) || 1,
          defaultUnitPriceNtd: Number(newItemPrice) || 100,
          preferredVendor: newItemVendor.trim(),
          storageLocation: newItemLocation.trim(),
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        setNewItemName('');
        showToast('已新增家庭物資品項主檔，可立即於進銷存登記採買與領用。');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMaster = async (kind: 'members' | 'accounts' | 'items', id: string) => {
    try {
      const resp = await fetch(
        `/api/family-erp/masters/${kind}/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        showToast('已更新主檔資料。');
      }
    } catch {
      showToast('刪除主檔失敗。');
    }
  };

  const handleExportQueryCsv = () => {
    const header = [
      '單號',
      '日期',
      '收支別',
      '生活科目',
      '細項摘要',
      '成員',
      '帳戶',
      '往來店家',
      '金額(NT$)',
      '發票或保單號',
      '備註',
    ];
    const rows = queriedLedger.map((r) => [
      r.voucherNo,
      r.date,
      r.direction === 'INCOME' ? '收入' : '支出',
      r.categoryName,
      r.subItem,
      r.memberName,
      r.accountName,
      r.vendorName,
      String(r.amountNtd),
      r.paymentRef,
      r.note,
    ]);
    const csvContent =
      '\uFEFF' +
      [header, ...rows]
        .map((cols) => cols.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `全家收支明細查詢_${todayYmd()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`已匯出 ${queriedLedger.length} 筆全家收支明細（Excel CSV 格式）。`);
  };

  const handleActivateTrial = async () => {
    setSaving(true);
    try {
      const resp = await fetch('/api/family-erp/subscription/activate-trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriberName: subName.trim() || '家庭管家體驗戶',
          subscriberPhone: subPhone.trim(),
          subscriberEmail: subEmail.trim(),
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        showToast('已啟用 30 天全功能免費體驗（期滿月租 NT$300）。');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSubscribeMonthly = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const resp = await fetch('/api/family-erp/subscription/subscribe-monthly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriberName: subName.trim() || '家庭月租正式戶',
          subscriberPhone: subPhone.trim(),
          subscriberEmail: subEmail.trim(),
          autoRenew: subAutoRenew,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: FamilyLedgerErpState };
      if (data?.ok && data.state) {
        setState(data.state);
        showToast('已開通月租 NT$300／月正式家庭管家方案！');
      }
    } finally {
      setSaving(false);
    }
  };

  const visibleLedgerCategories = useMemo(
    () => (state?.categories || []).filter((c) => c.direction === ledDirection),
    [state, ledDirection]
  );

  useEffect(() => {
    if (!floatingCategoryCardOpen) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setFloatingCategoryCardOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [floatingCategoryCardOpen]);

  const handleSelectSystemTabAndHideChrome = useCallback(
    (tabId: FamilyErpTabId, tabLabel: string) => {
      setActiveTab(tabId);
      setFloatingCategoryCardOpen(false);
      setOverviewPanelOpen(false);
      setTopChromeHidden(true);
      showToast(`已切換至「${tabLabel}」，頂部選單已自動隱藏（空白處連點 3 下可喚出）`);
    },
    [showToast]
  );

  // Listen for explicit 13-category floating card open trigger from the unified global AI floating card bar
  useEffect(() => {
    const onOpen13Cat = () => {
      setFloatingCategoryCardOpen(true);
      setTopChromeHidden(false);
    };
    window.addEventListener('ais-open-family-13cat-card', onOpen13Cat);
    return () => window.removeEventListener('ais-open-family-13cat-card', onOpen13Cat);
  }, []);

  // Blank-area triple-tap is now unified globally to summon 主導覽浮貼 AI 產品已購買與免費體驗照片卡片
  const handleBlankAreaTripleTap = useCallback((_e: React.MouseEvent<HTMLDivElement>) => {
    // Handled globally by GlobalAiFloatingCardLauncher
  }, []);

  const subscription = state?.subscription;
  const trialRemainingDays = computeRemainingDays(subscription?.trialEndsAt);
  const isMonthlyActive = subscription?.status === 'active_monthly';

  return (
    <div
      onClick={handleBlankAreaTripleTap}
      className="min-h-screen bg-[#0B101B] text-slate-100 flex flex-col"
    >
      {/* Clean 3-Zone Top Bar（選擇完成自動隱藏，空白處連點 3 下喚出） */}
      {!topChromeHidden && (
        <header className="sticky top-0 z-30 bg-[#0B101B]/95 backdrop-blur-md border-b border-white/10">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 lg:gap-5">
            <div className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              家庭收支與生活進銷存
            </div>

            <nav
              aria-label="家庭帳務進銷存分頁"
              className="flex items-center gap-4 lg:gap-6 overflow-x-auto no-scrollbar text-sm font-medium"
            >
              {(
                [
                  { id: 'ledger', label: '全家收支明細' },
                  { id: 'inventory', label: '家庭進銷存' },
                  { id: 'masters', label: '主檔管理' },
                  { id: 'query', label: '多維查詢與設計圖' },
                  { id: 'plan', label: '免費體驗與月租' },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectSystemTabAndHideChrome(tab.id, tab.label)}
                    className={`py-2 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-400 text-white font-semibold'
                        : 'border-transparent text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              {onOpenSettingsDrawer && (
                <button
                  type="button"
                  onClick={onOpenSettingsDrawer}
                  title="企業智能雲端平台｜功能與顯示設定"
                  className="px-3 py-2 text-xs font-semibold text-slate-100 bg-slate-800/90 hover:bg-slate-700 border border-slate-600/80 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="hidden xl:inline text-slate-300 font-medium">
                    企業智能雲端平台・
                  </span>
                  <span>功能與顯示設定</span>
                </button>
              )}
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{exitLabel}</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Quiet Feedback Toast */}
      {notice && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md bg-slate-900 border border-sky-400/50 text-slate-100 px-4 py-3 rounded-xl shadow-2xl text-sm flex items-start gap-2.5">
          <Check className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4">
        {/* 全家收支明細與家庭日用品進銷存總管系統：隱藏開闔系統（選擇完成自動同時隱藏） */}
        {!topChromeHidden && (
          <section className="rounded-xl border border-white/10 bg-[#111827]/90 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setOverviewPanelOpen((prev) => !prev)}
                aria-expanded={overviewPanelOpen}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
              >
                <span className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-400 flex items-center justify-center shrink-0">
                  {overviewPanelOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0 flex items-center gap-3 flex-wrap">
                  <h1 className="text-sm sm:text-base font-bold tracking-tight text-white group-hover:text-sky-300 transition-colors truncate">
                    全家收支明細與家庭日用品進銷存總管系統
                  </h1>
                  <span className="hidden md:inline text-xs text-slate-400 tabular-nums">
                    {isMonthlyActive
                      ? '月租正式會員（NT$300／月）'
                      : `30 天免費體驗中（剩餘 ${trialRemainingDays} 天）`}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setOverviewPanelOpen((prev) => !prev)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  overviewPanelOpen
                    ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/45 text-sky-300'
                }`}
              >
                {overviewPanelOpen ? (
                  <>
                    <span>收合隱藏</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>展開總覽</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>

            {overviewPanelOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-white/10 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <p className="text-xs text-sky-400 leading-relaxed">
                    食・衣・住・行・育・樂・醫療・保險・旅行・孝親紅白・稅捐雜支・薪資收入・副業股利 · 主檔 × 副檔 × 多維查詢 · 免費體驗 30 天・期滿月租 NT$300
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300 tabular-nums shrink-0">
                    <span>
                      目前狀態：
                      <strong className="text-white ml-1">
                        {isMonthlyActive
                          ? '月租正式會員（NT$300／月）'
                          : `30 天免費體驗中（剩餘 ${trialRemainingDays} 天）`}
                      </strong>
                    </span>
                    <span aria-hidden="true" className="text-slate-700">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectSystemTabAndHideChrome('query', '多維查詢與設計圖')}
                      className="text-sky-400 hover:text-sky-300 underline underline-offset-4 font-semibold cursor-pointer"
                    >
                      查看主檔／副檔／查詢架構設計圖
                    </button>
                  </div>
                </div>

                {/* 4-Column Full-Width KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <div className="bg-[#0B101B] border border-white/10 rounded-xl p-4 space-y-1">
                    <div className="text-xs text-slate-400">累計家庭總收入</div>
                    <div className="text-2xl font-bold text-emerald-400 tabular-nums">
                      {formatNtd(totals.income)}
                    </div>
                    <div className="text-[11px] text-slate-500">薪資・獎金・股利與副業入帳</div>
                  </div>
                  <div className="bg-[#0B101B] border border-white/10 rounded-xl p-4 space-y-1">
                    <div className="text-xs text-slate-400">累計家庭總支出</div>
                    <div className="text-2xl font-bold text-rose-400 tabular-nums">
                      {formatNtd(totals.expense)}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      涵蓋食衣住行育樂醫療保險旅行共 {totals.count} 筆
                    </div>
                  </div>
                  <div className="bg-[#0B101B] border border-white/10 rounded-xl p-4 space-y-1">
                    <div className="text-xs text-slate-400">家庭淨結餘</div>
                    <div
                      className={`text-2xl font-bold tabular-nums ${
                        totals.net >= 0 ? 'text-white' : 'text-amber-400'
                      }`}
                    >
                      {formatNtd(totals.net)}
                    </div>
                    <div className="text-[11px] text-slate-500">總收入扣除全家庭生活開銷</div>
                  </div>
                  <div className="bg-[#0B101B] border border-white/10 rounded-xl p-4 space-y-1">
                    <div className="text-xs text-slate-400">物資庫存補貨警示</div>
                    <div
                      className={`text-2xl font-bold tabular-nums ${
                        lowStockCount > 0 ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {lowStockCount} 項需補貨
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      列管 {visibleItems.length} 項家庭常備物資（進銷存連動）
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {loading && (
          <div className="p-8 text-center text-sm text-slate-400 bg-[#111827] border border-white/10 rounded-xl">
            正在載入家庭收支明細與進銷存資料...
          </div>
        )}

        {/* TAB 1: 活動花絮系統同款五段式版型（13 大生活收支：主檔/副檔切換＋光匣拍照＋橫向分類快篩＋快速按鈕＋日期快篩＋4:3 照片大圖卡＋右側抽屜表單） */}
        {!loading && activeTab === 'ledger' && (
          <div className="space-y-4">
            <section
              ref={familyPanelRef}
              className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3 sm:p-4 space-y-3"
            >
              {/* 1. Compact Senior-Friendly Clickable System Header (Tap Once -> High-Contrast White Backed Floating Menu Card) */}
              {(() => {
                const familyPanelTitle = selectedFilterCard
                  ? `${selectedFilterCard.shortTitle}｜${selectedFilterCard.subtitle}`
                  : '全家生活收支系統（13 大分類）';
                const familyPanelSummary =
                  categoryPanelMode === 'master'
                    ? `主檔 · 共 ${filteredHighlightMasters.length} 筆`
                    : `副檔 · 共 ${filteredHighlightDetails.length} 筆 · ${formatNtd(
                        filteredHighlightDetails.reduce(
                          (sum, e) => sum + (e.direction === 'INCOME' ? e.amountNtd : -e.amountNtd),
                          0
                        )
                      )}`;
                const hasFamilyFilters = Boolean(selectedFilterCard || highlightSearch.trim());
                const familyPortalTarget =
                  typeof document !== 'undefined'
                    ? (familyPanelRef.current?.closest('.ais-viewport-frame') as HTMLElement | null) ||
                      document.body
                    : null;
                const closeFamilyPanelMenu = () => {
                  setPanelFloatingMenuOpen(false);
                  setPanelLightBoxWallOpen(false);
                };

                const openFamilyLightBox = (modeKind: 'photo' | 'video' | 'live') => {
                  closeFamilyPanelMenu();
                  setLightBoxModal({
                    mode: 'category_wall',
                    categoryCode: selectedCategoryFilter,
                    categoryLabel: selectedFilterCard
                      ? `${selectedFilterCard.shortTitle}（${selectedFilterCard.subtitle}）`
                      : '全家生活收支實拍牆',
                    initialCaptureKind: modeKind === 'photo' ? 'photo' : 'video',
                    initialTab: modeKind === 'live' ? 'live' : 'studio',
                  });
                };

                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                      <button
                        type="button"
                        data-no-triple-tap="true"
                        onClick={() => setPanelFloatingMenuOpen((prev) => !prev)}
                        aria-expanded={panelFloatingMenuOpen}
                        aria-label={`開啟或隱藏「${familyPanelTitle}」功能與篩選背板卡片`}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left hover:bg-slate-800/45 rounded-xl px-1.5 py-1 -mx-1.5 transition-colors cursor-pointer"
                      >
                        {selectedFilterCard ? (
                          <img
                            src={selectedFilterCard.coverImageUrl}
                            alt={selectedFilterCard.shortTitle}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-xl object-cover border border-white/20 shrink-0"
                          />
                        ) : (
                          <span
                            className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 ${
                              categoryPanelMode === 'master' ? 'bg-sky-600' : 'bg-emerald-600'
                            }`}
                          >
                            <Wallet className="w-4 h-4" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm sm:text-base font-extrabold text-slate-100 truncate">
                            {familyPanelTitle}
                          </div>
                          <div className="text-xs font-semibold text-emerald-300 truncate tabular-nums">
                            {familyPanelSummary}
                            {highlightSearch.trim() ? ` · 搜「${highlightSearch.trim()}」` : ''}
                          </div>
                        </div>
                      </button>

                      <div
                        data-no-triple-tap="true"
                        className="flex flex-wrap items-center gap-1.5 shrink-0 font-sans"
                      >
                        <button
                          type="button"
                          onClick={() => openFamilyLightBox('live')}
                          aria-label={`${familyPanelTitle} 直播/視訊`}
                          className="h-9 px-3 rounded-xl bg-[#e9d5ff] hover:bg-[#d8b4fe] border-2 border-[#7e22ce] text-[#000000] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs transition-colors"
                        >
                          <Radio className="w-4 h-4 text-[#000000] shrink-0" />
                          <span>直播/視訊</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openFamilyLightBox('photo')}
                          aria-label={`${familyPanelTitle} 拍照`}
                          className="h-9 px-3 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs transition-colors"
                        >
                          <Camera className="w-4 h-4 text-[#000000] shrink-0" />
                          <span>拍照</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openFamilyLightBox('video')}
                          aria-label={`${familyPanelTitle} 攝影`}
                          className="h-9 px-3 rounded-xl bg-[#fecdd3] hover:bg-[#fda4af] border-2 border-[#e11d48] text-[#000000] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs transition-colors"
                        >
                          <Video className="w-4 h-4 text-[#000000] shrink-0" />
                          <span>攝影</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPanelFloatingMenuOpen((prev) => !prev)}
                          aria-expanded={panelFloatingMenuOpen}
                          aria-label={`開啟或隱藏「${familyPanelTitle}」功能與篩選`}
                          className={`h-9 px-3 rounded-xl border-2 text-xs sm:text-sm font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs transition-colors ${
                            panelFloatingMenuOpen
                              ? 'bg-[#a7f3d0] border-[#059669] text-[#000000]'
                              : hasFamilyFilters
                                ? 'bg-[#fef3c7] hover:bg-[#fde68a] border-[#d97706] text-[#000000]'
                                : 'bg-[#ffffff] hover:bg-[#ecfdf5] border-[#059669] text-[#000000]'
                          }`}
                        >
                          <SlidersHorizontal className="w-4 h-4 text-[#000000] shrink-0" />
                          <span>{panelFloatingMenuOpen ? '隱藏選單' : '功能與篩選'}</span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#000000] transition-transform ${
                              panelFloatingMenuOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {panelFloatingMenuOpen &&
                      familyPortalTarget &&
                      createPortal(
                        <div
                          data-no-triple-tap="true"
                          role="dialog"
                          aria-modal="true"
                          aria-label={`${familyPanelTitle} 功能與篩選卡片`}
                          onClick={closeFamilyPanelMenu}
                          className="fixed inset-0 z-[120] bg-slate-950/55 flex items-center justify-center p-3.5 sm:p-4"
                        >
                          <div
                            data-no-triple-tap="true"
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-[430px] max-h-full overflow-y-auto rounded-2xl bg-[#ffffff] border-2 border-[#059669] shadow-2xl text-[#000000] font-sans"
                          >
                            {/* Backed Card Sticky Header */}
                            <div className="sticky top-0 z-10 px-4 py-3 bg-[#ecfdf5] border-b-2 border-[#a7f3d0] flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-base font-black text-[#000000] truncate">
                                  {familyPanelTitle}
                                </div>
                                <div className="text-xs font-extrabold text-[#000000] truncate tabular-nums">
                                  {familyPanelSummary}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={closeFamilyPanelMenu}
                                aria-label="隱藏功能背板卡片"
                                className="h-9 px-3 rounded-lg bg-[#e2e8f0] hover:bg-[#cbd5e1] border-2 border-[#334155] text-[#000000] text-sm font-black inline-flex items-center gap-1 cursor-pointer shrink-0 shadow-xs"
                              >
                                <X className="w-4 h-4 text-[#000000]" />
                                <span>隱藏</span>
                              </button>
                            </div>

                            {/* Backed Card Body */}
                            <div className="p-3.5 space-y-3 bg-[#ffffff] text-[#000000]">
                              {/* Paired 主檔 / 副檔 Switcher */}
                              <div
                                className="grid grid-cols-2 gap-2"
                                role="group"
                                aria-label="主檔與副檔切換"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCategoryPanelMode('master');
                                    closeFamilyPanelMenu();
                                  }}
                                  className={`min-h-[44px] px-3 rounded-xl border-2 text-sm font-black tabular-nums transition-colors cursor-pointer ${
                                    categoryPanelMode === 'master'
                                      ? 'bg-[#bae6fd] border-[#0284c7] text-[#000000] shadow-xs'
                                      : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                  }`}
                                >
                                  主檔 ({scopedMasterCount})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCategoryPanelMode('detail');
                                    closeFamilyPanelMenu();
                                  }}
                                  className={`min-h-[44px] px-3 rounded-xl border-2 text-sm font-black tabular-nums transition-colors cursor-pointer ${
                                    categoryPanelMode === 'detail'
                                      ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                                      : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                  }`}
                                >
                                  副檔 ({scopedDetailCount})
                                </button>
                              </div>

                              {/* Primary Actions */}
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    closeFamilyPanelMenu();
                                    openCreateDrawer(categoryPanelMode);
                                  }}
                                  className="min-h-[44px] px-3 rounded-xl bg-[#86efac] hover:bg-[#4ade80] border-2 border-[#047857] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                                >
                                  <Plus className="w-4 h-4 text-[#000000] shrink-0" />
                                  <span>{categoryPanelMode === 'master' ? '新增主檔' : '新增副檔'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    closeFamilyPanelMenu();
                                    setLightBoxModal({
                                      mode: 'category_wall',
                                      categoryCode: selectedCategoryFilter,
                                      categoryLabel: selectedFilterCard
                                        ? `${selectedFilterCard.shortTitle}（${selectedFilterCard.subtitle}）`
                                        : '全家生活收支實拍牆',
                                    });
                                  }}
                                  className="min-h-[44px] px-3 rounded-xl bg-[#fde68a] hover:bg-[#fcd34d] border-2 border-[#b45309] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                                >
                                  <Camera className="w-4 h-4 text-[#000000] shrink-0" />
                                  <span>光匣拍照錄影</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    closeFamilyPanelMenu();
                                    const targetCard = selectedFilterCard || activeQuickCard;
                                    setLightBoxModal({
                                      mode: 'quick_photo_detail',
                                      categoryCode: targetCard.code,
                                      categoryLabel: `${targetCard.shortTitle}・拍照記帳`,
                                    });
                                  }}
                                  className="col-span-2 min-h-[44px] px-3 rounded-xl bg-[#fcd34d] hover:bg-[#fbbf24] border-2 border-[#b45309] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                                >
                                  <Camera className="w-4 h-4 text-[#000000] shrink-0" />
                                  <span>拍照記帳（免打字）</span>
                                </button>
                              </div>

                              {/* 13 大分類浮貼卡片入口 */}
                              <div className="pt-2.5 border-t-2 border-[#e2e8f0] grid grid-cols-1 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    closeFamilyPanelMenu();
                                    setFloatingCategoryCardOpen(true);
                                  }}
                                  className="min-h-[44px] px-3 rounded-xl bg-[#e0f2fe] hover:bg-[#bae6fd] border-2 border-[#0284c7] text-[#000000] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <LayoutGrid className="w-4 h-4 text-[#000000] shrink-0" />
                                  <span>
                                    {selectedFilterCard
                                      ? `切換 13 大分類（目前：${selectedFilterCard.shortTitle}）`
                                      : '選擇 13 大生活分類卡片'}
                                  </span>
                                </button>
                                {selectedFilterCard && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleSelectCategoryTab('ALL');
                                      closeFamilyPanelMenu();
                                    }}
                                    className="min-h-[40px] px-3 rounded-xl bg-[#ffffff] hover:bg-[#f1f5f9] border-2 border-[#94a3b8] text-[#000000] text-sm font-black cursor-pointer transition-colors"
                                  >
                                    顯示全部 13 大分類（
                                    {categoryPanelMode === 'master'
                                      ? visibleCategoryMasters.length
                                      : visibleLedgerEntries.length}
                                    ）
                                  </button>
                                )}
                              </div>

                              {/* Hidden-by-default LightBox Media Wall */}
                              {activeLightBoxAttachmentsCount > 0 && (
                                <div className="pt-2.5 border-t-2 border-[#e2e8f0] space-y-2">
                                  <button
                                    type="button"
                                    onClick={() => setPanelLightBoxWallOpen((prev) => !prev)}
                                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#fef3c7] hover:bg-[#fde68a] border-2 border-[#d97706] text-[#000000] text-sm font-black flex items-center justify-between gap-2 cursor-pointer transition-colors"
                                  >
                                    <span className="inline-flex items-center gap-1.5 min-w-0">
                                      <Camera className="w-4 h-4 text-[#000000] shrink-0" />
                                      <span className="truncate">
                                        {selectedFilterCard
                                          ? `${selectedFilterCard.shortTitle}・光匣實拍與錄影牆`
                                          : '全家生活收支・光匣實拍與錄影牆'}{' '}
                                        ({activeLightBoxAttachmentsCount} 件)
                                      </span>
                                    </span>
                                    <span className="shrink-0 inline-flex items-center gap-0.5 text-sm font-black text-[#000000]">
                                      <span>{panelLightBoxWallOpen ? '隱藏' : '展開'}</span>
                                      <ChevronDown
                                        className={`w-4 h-4 text-[#000000] transition-transform ${
                                          panelLightBoxWallOpen ? 'rotate-180' : ''
                                        }`}
                                      />
                                    </span>
                                  </button>

                                  {panelLightBoxWallOpen && (
                                    <SystemLightBoxShowcaseStrip
                                      systemId={activeLightBoxSystemId}
                                      systemLabel={
                                        selectedFilterCard
                                          ? `${selectedFilterCard.shortTitle}・${selectedFilterCard.subtitle}`
                                          : '全家生活收支實拍牆'
                                      }
                                      isLightTheme
                                      compact
                                      onOpenLightBox={() => {
                                        closeFamilyPanelMenu();
                                        setLightBoxModal({
                                          mode: 'category_wall',
                                          categoryCode: selectedCategoryFilter,
                                          categoryLabel: selectedFilterCard
                                            ? `${selectedFilterCard.shortTitle}（${selectedFilterCard.subtitle}）`
                                            : '全家生活收支實拍牆',
                                        });
                                      }}
                                    />
                                  )}
                                </div>
                              )}

                              {/* Quick Search + Mobile 單圖/雙圖 Toggle */}
                              <div className="pt-2.5 border-t-2 border-[#e2e8f0] space-y-2.5">
                                <div className="flex items-center gap-1.5">
                                  <div className="relative flex-1">
                                    <Search className="w-4 h-4 text-[#000000] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                      type="text"
                                      value={highlightSearch}
                                      onChange={(e) => setHighlightSearch(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          closeFamilyPanelMenu();
                                        }
                                      }}
                                      placeholder="快搜品名、店家、成員、編號..."
                                      aria-label="快搜生活收支圖卡"
                                      className="w-full h-11 pl-9 pr-8 rounded-xl bg-[#ffffff] border-2 border-[#64748b] focus:border-[#059669] text-sm font-black text-[#000000] placeholder:text-[#475569] outline-none transition-colors"
                                    />
                                    {highlightSearch && (
                                      <button
                                        type="button"
                                        onClick={() => setHighlightSearch('')}
                                        aria-label="清除搜尋"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#000000] cursor-pointer"
                                      >
                                        <X className="w-4 h-4" />
                                      </button>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={closeFamilyPanelMenu}
                                    className="h-11 px-4 rounded-xl bg-[#86efac] hover:bg-[#4ade80] border-2 border-[#047857] text-[#000000] text-sm font-black shrink-0 cursor-pointer shadow-xs"
                                  >
                                    套用
                                  </button>
                                </div>

                                <div
                                  className="grid grid-cols-2 gap-1.5"
                                  role="group"
                                  aria-label="手機圖卡欄位切換"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMobileCardCols(1);
                                      closeFamilyPanelMenu();
                                    }}
                                    aria-pressed={mobileCardCols === 1}
                                    className={`min-h-[42px] px-3 rounded-xl border-2 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                      mobileCardCols === 1
                                        ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                                        : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                    }`}
                                  >
                                    <Square className="w-4 h-4 text-[#000000]" />
                                    <span>單圖大卡</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMobileCardCols(2);
                                      closeFamilyPanelMenu();
                                    }}
                                    aria-pressed={mobileCardCols === 2}
                                    className={`min-h-[42px] px-3 rounded-xl border-2 text-sm font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                      mobileCardCols === 2
                                        ? 'bg-[#a7f3d0] border-[#059669] text-[#000000] shadow-xs'
                                        : 'bg-[#ffffff] hover:bg-[#f1f5f9] border-[#94a3b8] text-[#000000]'
                                    }`}
                                  >
                                    <LayoutGrid className="w-4 h-4 text-[#000000]" />
                                    <span>雙圖並排</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>,
                        familyPortalTarget
                      )}
                  </>
                );
              })()}

              {/* 2.5 副檔專屬快速按鈕列（可修改／新增，一鍵帶入標籤並開啟記帳或拍照） */}
              {categoryPanelMode === 'detail' && (
                <div className="rounded-xl border border-amber-500/35 bg-slate-950/75 p-2.5 sm:p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" />
                      <span>
                        {selectedFilterCard ? `「${selectedFilterCard.shortTitle}」` : '全部'}
                        副檔快速按鈕（點按鈕立即快填記帳）
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingQuickTags) {
                          persistCustomQuickTags(quickTagDrafts);
                          setEditingQuickTags(false);
                          showToast('已儲存自訂副檔快速按鈕！');
                        } else {
                          setQuickTagDrafts([...activeQuickTags]);
                          setNewQuickTagInput('');
                          setEditingQuickTags(true);
                        }
                      }}
                      className="h-7 px-2.5 rounded-lg border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{editingQuickTags ? '儲存按鈕' : '修改／新增按鈕'}</span>
                    </button>
                  </div>

                  {!editingQuickTags ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeQuickTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => openCreateDrawer('detail', tag)}
                          className="h-9 px-3 rounded-xl border border-amber-500/40 bg-slate-900 hover:bg-amber-500 hover:text-slate-950 text-slate-100 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {tag}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setQuickTagDrafts([...activeQuickTags]);
                          setNewQuickTagInput('');
                          setEditingQuickTags(true);
                        }}
                        className="h-9 px-3 rounded-xl border border-dashed border-emerald-400/60 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>新增按鈕</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {quickTagDrafts.map((draft, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={draft}
                              onChange={(e) => {
                                const next = [...quickTagDrafts];
                                next[idx] = e.target.value;
                                setQuickTagDrafts(next);
                              }}
                              placeholder="按鈕名稱"
                              className="flex-1 h-9 px-2.5 rounded-lg border border-slate-600 bg-slate-900 text-slate-100 text-xs font-bold focus:outline-none focus:border-emerald-500"
                            />
                            <button
                              type="button"
                              disabled={quickTagDrafts.length <= 1}
                              onClick={() =>
                                setQuickTagDrafts((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label={`刪除 ${draft}`}
                              className="h-9 w-9 shrink-0 rounded-lg border border-rose-500/40 bg-rose-600/20 hover:bg-rose-600/35 disabled:opacity-40 text-rose-300 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 pt-1 border-t border-slate-800">
                        <input
                          type="text"
                          value={newQuickTagInput}
                          onChange={(e) => setNewQuickTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newQuickTagInput.trim()) {
                              e.preventDefault();
                              setQuickTagDrafts((prev) => [...prev, newQuickTagInput.trim()]);
                              setNewQuickTagInput('');
                            }
                          }}
                          placeholder="輸入要新增的副檔快速按鈕名稱..."
                          className="flex-1 h-9 px-3 rounded-lg border border-emerald-500/60 bg-slate-900 text-slate-100 text-xs font-bold focus:outline-none focus:border-emerald-400"
                        />
                        <button
                          type="button"
                          disabled={!newQuickTagInput.trim()}
                          onClick={() => {
                            if (!newQuickTagInput.trim()) return;
                            setQuickTagDrafts((prev) => [...prev, newQuickTagInput.trim()]);
                            setNewQuickTagInput('');
                          }}
                          className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>新增</span>
                        </button>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            const nextMap = { ...customQuickTagsMap };
                            delete nextMap[activeQuickTagsKey];
                            setCustomQuickTagsMap(nextMap);
                            try {
                              window.localStorage.setItem(
                                CUSTOM_QUICK_TAGS_STORAGE_KEY,
                                JSON.stringify(nextMap)
                              );
                            } catch {
                              // Ignore
                            }
                            setEditingQuickTags(false);
                            showToast('已恢復預設副檔按鈕');
                          }}
                          className="text-[11px] text-slate-400 hover:text-slate-200 underline cursor-pointer"
                        >
                          恢復預設按鈕
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            persistCustomQuickTags(quickTagDrafts);
                            setEditingQuickTags(false);
                            showToast('已儲存全部自訂副檔按鈕！');
                          }}
                          className="h-8 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>儲存全部修改</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. 日期快篩列（副檔明細模式顯示，同活動花絮系統） */}
              {categoryPanelMode === 'detail' && (
                <HorizontalScrollStrip
                  theme="dark"
                  ariaLabel="日期快篩"
                  className="gap-1.5 py-0.5"
                >
                  <span className="shrink-0 text-[11px] font-bold text-slate-400 whitespace-nowrap flex items-center gap-1 mr-1">
                    <Calendar className="w-3.5 h-3.5 text-sky-400" />
                    <span>日期：</span>
                  </span>
                  {(
                    [
                      { id: 'ALL', label: '全部日期' },
                      { id: 'TODAY', label: `今日 (${todayYmd().slice(5)})` },
                      { id: 'YESTERDAY', label: `昨日 (${offsetYmd(-1).slice(5)})` },
                      { id: 'WEEK', label: '近 7 日內' },
                      { id: 'MONTH', label: `本月 (${todayYmd().slice(0, 7)})` },
                    ] as const
                  ).map((df) => (
                    <button
                      key={df.id}
                      type="button"
                      onClick={() => setHighlightDateFilter(df.id)}
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                        highlightDateFilter === df.id
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      {df.label}
                    </button>
                  ))}
                </HorizontalScrollStrip>
              )}

              {/* 4. 4:3 大圖照片卡片格線（完全對齊活動花絮系統卡片結構） */}
              {categoryPanelMode === 'master' ? (
                filteredHighlightMasters.length === 0 ? (
                  <div className="py-12 px-4 text-center rounded-xl border border-dashed border-slate-800 bg-slate-950/50 space-y-2.5">
                    <p className="font-bold text-sm text-slate-200">
                      目前沒有符合篩選條件的主檔資料圖卡
                    </p>
                    <p className="text-xs text-slate-400">
                      您可點選上方 13 大分類圖片標籤，並按「＋新增主檔」透過右側抽屜建立專屬家庭項目。
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {(selectedCategoryFilter !== 'ALL' || highlightSearch) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCategoryFilter('ALL');
                            setHighlightSearch('');
                          }}
                          className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          重設篩選條件
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openCreateDrawer('master')}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg cursor-pointer"
                      >
                        ＋ 新增主檔
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`grid gap-3 sm:gap-4 ${
                      mobileCardCols === 1 ? 'grid-cols-1' : 'grid-cols-2'
                    } sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`}
                  >
                    {filteredHighlightMasters.map((master) => {
                      const catCfg =
                        QUICK_CATEGORY_BY_CODE[master.categoryCode] || QUICK_CATEGORY_CARDS[0];
                      const resolvedPhotoUrl = master.photoDataUrl || catCfg.coverImageUrl;
                      const linkedCount = visibleLedgerEntries.filter(
                        (e) => e.masterRecordId === master.id
                      ).length;
                      const accName =
                        (state?.accounts || []).find((a) => a.id === master.defaultAccountId)
                          ?.name || '預設帳戶';
                      const isIncome = master.direction === 'INCOME';

                      return (
                        <article
                          key={master.id}
                          className="rounded-xl border border-slate-800 hover:border-emerald-500/60 overflow-hidden flex flex-col transition-all bg-slate-950/90 relative"
                        >
                          {/* Top Clickable 4:3 Photo Frame */}
                          <div className="relative w-full shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setFullscreenZoomed(false);
                                setFullscreenPhoto({
                                  src: resolvedPhotoUrl,
                                  title: master.title,
                                  subtitle: `${catCfg.shortTitle} · ${master.vendorOrOrg} · ${formatNtd(
                                    master.defaultAmountNtd
                                  )}`,
                                });
                              }}
                              aria-label={`全螢幕檢視原圖：${master.title}`}
                              className="group text-left block w-full shrink-0 cursor-zoom-in"
                            >
                              <div
                                className={`relative w-full aspect-[4/3] bg-gradient-to-br ${catCfg.cardGradClass} overflow-hidden shrink-0`}
                              >
                                <img
                                  src={resolvedPhotoUrl}
                                  alt={`${catCfg.shortTitle}｜${master.title}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                />

                                {/* Top-Left Record Code */}
                                <span className="absolute top-2 left-2 z-20 bg-slate-950/75 backdrop-blur-sm text-slate-100 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border border-white/15">
                                  {master.code}
                                </span>

                                {/* Bottom High-Contrast Scrim Overlay */}
                                <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                                <div className="absolute inset-x-0 bottom-0 z-20 px-2.5 sm:px-3 pb-2 pt-6 flex items-end justify-between gap-2">
                                  <span
                                    className={`text-sm sm:text-base font-mono font-bold tabular-nums drop-shadow leading-none truncate ${
                                      isIncome ? 'text-emerald-300' : 'text-amber-300'
                                    }`}
                                  >
                                    {formatNtd(master.defaultAmountNtd)}
                                  </span>
                                  <span className="text-[11px] font-semibold text-slate-100 drop-shadow whitespace-nowrap shrink-0">
                                    點擊看原圖
                                  </span>
                                </div>
                              </div>
                            </button>

                            {/* Top-Right Quick Camera Replace & Fullscreen Original Photo Buttons */}
                            <div className="absolute top-2 right-2 z-25 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLightBoxModal({
                                    mode: 'master_card_photo',
                                    categoryCode: master.categoryCode,
                                    categoryLabel: master.title,
                                    targetMasterId: master.id,
                                  });
                                }}
                                title="光匣實拍更換照片"
                                aria-label={`光匣實拍更換照片：${master.title}`}
                                className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white border border-[#E5A93B]/60 backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Camera className="w-3.5 h-3.5 text-[#E5A93B]" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setFullscreenZoomed(false);
                                  setFullscreenPhoto({
                                    src: resolvedPhotoUrl,
                                    title: master.title,
                                    subtitle: `${catCfg.shortTitle} · ${master.vendorOrOrg}`,
                                  });
                                }}
                                title="全螢幕檢視原圖"
                                aria-label={`全螢幕檢視原圖：${master.title}`}
                                className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/20 backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Maximize2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Card Body: Channel · Title · Subtitle */}
                          <button
                            type="button"
                            onClick={() => setDrawerState({ kind: 'view_master', master })}
                            className="text-left p-2.5 sm:p-3 space-y-1 flex-1 w-full cursor-pointer"
                          >
                            <div className="text-[11px] text-slate-400 truncate">
                              {catCfg.shortTitle} · {master.memberName} · {accName}
                            </div>
                            <div className="font-bold text-sm text-slate-100 leading-snug line-clamp-2">
                              {master.title}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {master.vendorOrOrg} · {master.cycleLabel}
                            </div>
                          </button>

                          {/* Card Footer: 副檔明細 (N) + 記帳 / 主檔 CTA */}
                          <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectCategoryTab(master.categoryCode);
                                setCategoryPanelMode('detail');
                              }}
                              className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 truncate cursor-pointer text-left tabular-nums"
                            >
                              副檔明細 ({linkedCount})
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handlePrefillDetailFromMaster(master)}
                                className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                              >
                                ＋記帳
                              </button>
                              <button
                                type="button"
                                onClick={() => setDrawerState({ kind: 'view_master', master })}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                              >
                                主檔
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )
              ) : filteredHighlightDetails.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-xl border border-dashed border-slate-800 bg-slate-950/50 space-y-2.5">
                  <p className="font-bold text-sm text-slate-200">
                    目前沒有符合篩選條件的副檔收支圖卡
                  </p>
                  <p className="text-xs text-slate-400">
                    您可切換上方分類或日期標籤，或點選「拍照記帳（免打字）」／「＋新增副檔」立即建檔。
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {(selectedCategoryFilter !== 'ALL' ||
                      highlightDateFilter !== 'ALL' ||
                      highlightSearch) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategoryFilter('ALL');
                          setHighlightDateFilter('ALL');
                          setHighlightSearch('');
                        }}
                        className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        重設篩選條件
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openCreateDrawer('detail')}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg cursor-pointer"
                    >
                      ＋ 新增副檔
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className={`grid gap-3 sm:gap-4 ${
                    mobileCardCols === 1 ? 'grid-cols-1' : 'grid-cols-2'
                  } sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`}
                >
                  {filteredHighlightDetails.map((entry) => {
                    const catCfg =
                      QUICK_CATEGORY_BY_CODE[entry.categoryCode] || QUICK_CATEGORY_CARDS[0];
                    const resolvedPhotoUrl = entry.photoDataUrl || catCfg.coverImageUrl;
                    const isIncome = entry.direction === 'INCOME';
                    const catMasterCount = categoryTotalsMap[entry.categoryCode]?.masterCount || 0;

                    return (
                      <article
                        key={entry.id}
                        className="rounded-xl border border-slate-800 hover:border-emerald-500/60 overflow-hidden flex flex-col transition-all bg-slate-950/90 relative"
                      >
                        {/* Top Clickable 4:3 Photo Frame */}
                        <div className="relative w-full shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setFullscreenZoomed(false);
                              setFullscreenPhoto({
                                src: resolvedPhotoUrl,
                                title: entry.subItem,
                                subtitle: `${entry.date} · ${catCfg.shortTitle} · ${
                                  isIncome ? '+' : '-'
                                }${formatNtd(entry.amountNtd)}`,
                              });
                            }}
                            aria-label={`全螢幕檢視原圖：${entry.subItem}`}
                            className="group text-left block w-full shrink-0 cursor-zoom-in"
                          >
                            <div
                              className={`relative w-full aspect-[4/3] bg-gradient-to-br ${catCfg.cardGradClass} overflow-hidden shrink-0`}
                            >
                              <img
                                src={resolvedPhotoUrl}
                                alt={`${catCfg.shortTitle}｜${entry.subItem}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                              />

                              {/* Top-Left Record Voucher No */}
                              <span className="absolute top-2 left-2 z-20 bg-slate-950/75 backdrop-blur-sm text-slate-100 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border border-white/15">
                                {entry.voucherNo}
                              </span>

                              {/* Bottom High-Contrast Scrim Overlay */}
                              <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                              <div className="absolute inset-x-0 bottom-0 z-20 px-2.5 sm:px-3 pb-2 pt-6 flex items-end justify-between gap-2">
                                <span
                                  className={`text-sm sm:text-base font-mono font-bold tabular-nums drop-shadow leading-none truncate ${
                                    isIncome ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                                >
                                  {isIncome ? '+' : '-'}
                                  {formatNtd(entry.amountNtd)}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-100 drop-shadow whitespace-nowrap shrink-0">
                                  點擊看原圖
                                </span>
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFullscreenZoomed(false);
                              setFullscreenPhoto({
                                src: resolvedPhotoUrl,
                                title: entry.subItem,
                                subtitle: `${entry.date} · ${catCfg.shortTitle} · ${entry.vendorName}`,
                              });
                            }}
                            title="全螢幕檢視原圖"
                            aria-label={`全螢幕檢視原圖：${entry.subItem}`}
                            className="absolute top-2 right-2 z-25 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/20 backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Card Body: Channel · Title · Subtitle */}
                        <button
                          type="button"
                          onClick={() => setDrawerState({ kind: 'view_detail', entry })}
                          className="text-left p-2.5 sm:p-3 space-y-1 flex-1 w-full cursor-pointer"
                        >
                          <div className="text-[11px] text-slate-400 truncate">
                            {catCfg.shortTitle} · {entry.memberName} · {entry.accountName}
                          </div>
                          <div className="font-bold text-sm text-slate-100 leading-snug line-clamp-2">
                            {entry.subItem}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {entry.date} · {entry.vendorName || '—'}
                            {entry.paymentRef ? ` · ${entry.paymentRef}` : ''}
                          </div>
                        </button>

                        {/* Card Footer: 查看主檔 (N) + Emerald 明細 CTA */}
                        <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectCategoryTab(entry.categoryCode);
                              setCategoryPanelMode('master');
                            }}
                            className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 truncate cursor-pointer text-left tabular-nums"
                          >
                            查看主檔 ({catMasterCount})
                          </button>

                          <button
                            type="button"
                            onClick={() => setDrawerState({ kind: 'view_detail', entry })}
                            className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                          >
                            明細
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Bottom 11-Category Living Budget Progress Strip */}
            <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">
                  食衣住行育樂・醫療・保險・旅行｜月度預算即時監控條
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('query')}
                  className="text-xs text-sky-400 hover:underline font-semibold cursor-pointer"
                >
                  多維查詢／匯出 CSV
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-3">
                {categoryBreakdown.map((cat) => {
                  const over = cat.pct > 100;
                  const barW = Math.min(100, cat.pct);
                  return (
                    <div key={cat.code} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-200 font-medium truncate">{cat.name}</span>
                        <span className="font-mono tabular-nums text-slate-300 shrink-0">
                          {formatNtd(cat.spent)} / {formatNtd(cat.monthlyBudgetNtd)}
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            over
                              ? 'bg-rose-500'
                              : cat.pct >= 80
                              ? 'bg-amber-400'
                              : 'bg-sky-400'
                          }`}
                          style={{ width: `${barW}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: 家庭進銷存（採買入庫・領用消耗・即時庫存＆效期警示） */}
        {!loading && activeTab === 'inventory' && (
          <div className="space-y-6">
            {/* Live Calculated Stock Status Table */}
            <section className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Package className="w-4 h-4 text-sky-400" />
                    <span>家庭物資即時庫存總表（主檔 × 進銷存副檔即時彙算）</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    系統自動計算「累計進貨 − 累計領用消耗 ＝ 目前庫存」，低於安全庫存或 14 天內即期自動警示
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMasterSubTab('items');
                    setActiveTab('masters');
                  }}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  新增物資品項主檔
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/70 text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">品號／品名</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">分類／存放位置</th>
                      <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">目前庫存</th>
                      <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">安全庫存</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">狀態與效期提醒</th>
                      <th className="py-3 px-4 font-semibold whitespace-nowrap">常買賣場</th>
                      <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">快捷操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {inventoryStocks.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 px-4 text-center text-slate-400">
                          目前尚無家庭物資品項，請點右上角「新增物資品項主檔」開始管理。
                        </td>
                      </tr>
                    ) : (
                      inventoryStocks.map((row) => (
                      <tr key={row.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4">
                          <div className="text-white font-semibold">{row.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {row.sku} · 參考單價 {formatNtd(row.defaultUnitPriceNtd)}/{row.unit}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-300">
                          <div>{row.groupName}</div>
                          <div className="text-[11px] text-slate-500">{row.storageLocation}</div>
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-bold tabular-nums text-sm whitespace-nowrap ${
                            row.isLowStock ? 'text-amber-400' : 'text-emerald-400'
                          }`}
                        >
                          {row.currentQty} {row.unit}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-400 whitespace-nowrap">
                          {row.safetyStock} {row.unit}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {row.isLowStock ? (
                            <span className="text-amber-400 font-semibold flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>低於安全庫存・建議補買</span>
                            </span>
                          ) : (
                            <span className="text-emerald-400 font-medium">庫存充足正常</span>
                          )}
                          {row.nearestExpiry && (
                            <div
                              className={`text-[11px] tabular-nums ${
                                row.isExpiringSoon ? 'text-rose-400 font-semibold' : 'text-slate-500'
                              }`}
                            >
                              最近效期：{row.nearestExpiry}
                              {row.expiryDaysLeft !== null ? `（剩 ${row.expiryDaysLeft} 天）` : ''}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-300">
                          {row.preferredVendor}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setInvType('IN');
                                setInvItemId(row.id);
                                setInvUnitPrice(String(row.defaultUnitPriceNtd));
                                setInvVendor(row.preferredVendor);
                                setInvQty('2');
                                showToast(`已帶入「${row.name}」至下方採買入庫表單。`);
                              }}
                              className="px-2.5 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold rounded-md cursor-pointer"
                            >
                              + 補貨入庫
                            </button>
                            <button
                              type="button"
                              disabled={saving || row.currentQty <= 0}
                              onClick={() => handleQuickConsumeItem(row.id, row.name)}
                              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-[11px] font-semibold rounded-md cursor-pointer disabled:opacity-40"
                            >
                              -1 領用
                            </button>
                          </div>
                        </td>
                      </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Bottom Split: Inventory Txn Entry Form + Txn History Table */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleAddInventoryTxn}
                className="xl:col-span-5 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4"
              >
                <h3 className="text-base font-bold text-white">
                  登記進銷存異動（進貨入庫／領用消耗／盤點）
                </h3>

                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 rounded-lg border border-white/10">
                  {(
                    [
                      { id: 'IN', label: '採買入庫 (+)' },
                      { id: 'OUT', label: '日常領用 (-)' },
                      { id: 'ADJUST', label: '盤點調整 (±)' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setInvType(t.id)}
                      className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        invType === t.id
                          ? t.id === 'IN'
                            ? 'bg-emerald-500 text-slate-950'
                            : t.id === 'OUT'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-sky-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">物資品項（關聯品項主檔）</span>
                  <select
                    value={invItemId}
                    onChange={(e) => setInvItemId(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                  >
                    {visibleItems.length === 0 ? (
                      <option value="">尚未建立物資品項（請先至主檔管理新增）</option>
                    ) : (
                      visibleItems.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.name}（{it.sku} · 單位：{it.unit}）
                        </option>
                      ))
                    )}
                  </select>
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">異動日期</span>
                    <input
                      type="date"
                      value={invDate}
                      onChange={(e) => setInvDate(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-white text-black text-xs border border-slate-300"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">數量 *</span>
                    <input
                      type="number"
                      required
                      value={invQty}
                      onChange={(e) => setInvQty(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm font-semibold tabular-nums border border-slate-300"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">單價（選填）</span>
                    <input
                      type="number"
                      min={0}
                      value={invUnitPrice}
                      onChange={(e) => setInvUnitPrice(e.target.value)}
                      placeholder="預設主檔價"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm tabular-nums border border-slate-300"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">經手成員</span>
                    <select
                      value={invMemberId}
                      onChange={(e) => setInvMemberId(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    >
                      {formMemberOptions.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">保存期限（效期管理）</span>
                    <input
                      type="date"
                      value={invExpiry}
                      onChange={(e) => setInvExpiry(e.target.value)}
                      className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-white text-black text-xs border border-slate-300"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">購買賣場／領用去向</span>
                    <input
                      type="text"
                      value={invVendor}
                      onChange={(e) => setInvVendor(e.target.value)}
                      placeholder="全聯、好市多、廚房領用"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">備註</span>
                    <input
                      type="text"
                      value={invNote}
                      onChange={(e) => setInvNote(e.target.value)}
                      placeholder="特價囤貨、開封使用"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>
                </div>

                {invType === 'IN' && (
                  <div className="p-3.5 bg-slate-950/70 border border-sky-500/30 rounded-lg space-y-2.5">
                    <label className="flex items-center gap-2 text-xs text-sky-200 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={invSyncLedger}
                        onChange={(e) => setInvSyncLedger(e.target.checked)}
                        className="w-4 h-4 accent-sky-400"
                      />
                      <span>帳物合一：採買入庫同時自動寫入「全家收支明細副檔」</span>
                    </label>
                    {invSyncLedger && (
                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-400">同步扣款帳戶</span>
                        <select
                          value={invAccountId}
                          onChange={(e) => setInvAccountId(e.target.value)}
                          className="w-full min-h-[36px] px-2.5 py-1.5 rounded-md bg-white text-black text-xs border border-slate-300"
                        >
                          {formAccountOptions.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full min-h-[44px] py-2.5 px-4 bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-sm rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  確認寫入進銷存異動副檔
                </button>
              </form>

              {/* Inventory Txn History Table */}
              <div className="xl:col-span-7 bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10">
                  <h3 className="text-base font-bold text-white">家庭進銷存異動明細（副檔）</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/70 text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-3 px-4 font-semibold whitespace-nowrap">日期／單號</th>
                        <th className="py-3 px-4 font-semibold whitespace-nowrap">異動類型</th>
                        <th className="py-3 px-4 font-semibold">品項與說明</th>
                        <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">數量異動</th>
                        <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">小計</th>
                        <th className="py-3 px-3 font-semibold text-center whitespace-nowrap">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {visibleInventoryTxns.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 px-4 text-center text-slate-400">
                            目前尚無進銷存異動明細紀錄。
                          </td>
                        </tr>
                      ) : (
                        visibleInventoryTxns.map((t) => (
                          <tr key={t.id} className="hover:bg-white/[0.02]">
                            <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                              <div className="text-slate-100">{t.date}</div>
                              <div className="text-[11px] text-slate-500">{t.txnNo}</div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {t.txnType === 'IN' ? (
                                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                                  <ArrowDownLeft className="w-3.5 h-3.5" />
                                  <span>採買入庫</span>
                                </span>
                              ) : t.txnType === 'OUT' ? (
                                <span className="text-amber-400 font-semibold flex items-center gap-1">
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                  <span>日常領用</span>
                                </span>
                              ) : (
                                <span className="text-sky-400 font-semibold">盤點調整</span>
                              )}
                              {t.linkedLedgerId && (
                                <div className="text-[11px] text-sky-400">已同步收支帳</div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-white font-medium">{t.itemName}</div>
                              <div className="text-[11px] text-slate-400">
                                {t.memberName} · {t.vendorName}
                                {t.expiryDate ? ` · 效期 ${t.expiryDate}` : ''}
                                {t.note ? ` · ${t.note}` : ''}
                              </div>
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap ${
                                t.qtyDelta >= 0 ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              {t.qtyDelta > 0 ? `+${t.qtyDelta}` : t.qtyDelta} {t.unit}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-slate-300 whitespace-nowrap">
                              {formatNtd(t.totalAmountNtd)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteInventoryTxn(t.id)}
                                className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md cursor-pointer"
                                aria-label="刪除異動紀錄"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: 主檔管理（4 大核心主檔 CRUD） */}
        {!loading && activeTab === 'masters' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-white">核心主檔管理（一次建立、全系統關聯）</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  主檔存放不常變動的基本資料（品項、成員、帳戶、生活科目），所有副檔流水帳皆透過主鍵自動關聯
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#111827] border border-white/10 rounded-lg overflow-x-auto">
                {(
                  [
                    { id: 'items', label: `物資品項主檔 (${visibleItems.length})` },
                    { id: 'accounts', label: `帳戶錢包主檔 (${visibleAccounts.length})` },
                    { id: 'members', label: `家庭成員主檔 (${visibleMembers.length})` },
                    { id: 'categories', label: `13 大生活科目主檔 (${state?.categories.length ?? 0})` },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setMasterSubTab(sub.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      masterSubTab === sub.id
                        ? 'bg-sky-400 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>

            {masterSubTab === 'items' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleAddItem}
                  className="lg:col-span-4 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3.5"
                >
                  <h3 className="text-base font-bold text-white">新增家庭物資品項主檔</h3>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">品項名稱 *</span>
                    <input
                      type="text"
                      required
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      placeholder="例如：冷壓橄欖油 750ml"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">物資分群</span>
                      <select
                        value={newItemGroup}
                        onChange={(e) =>
                          setNewItemGroup(
                            e.target.value as
                              | '食品生鮮'
                              | '日用消耗'
                              | '醫療保健'
                              | '居家耗材'
                              | '衣物家電'
                          )
                        }
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      >
                        <option value="食品生鮮">食品生鮮</option>
                        <option value="日用消耗">日用消耗</option>
                        <option value="醫療保健">醫療保健</option>
                        <option value="居家耗材">居家耗材</option>
                        <option value="衣物家電">衣物家電</option>
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">計量單位</span>
                      <input
                        type="text"
                        value={newItemUnit}
                        onChange={(e) => setNewItemUnit(e.target.value)}
                        placeholder="包 / 瓶 / 串"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">安全庫存警戒值</span>
                      <input
                        type="number"
                        min={0}
                        value={newItemSafety}
                        onChange={(e) => setNewItemSafety(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm tabular-nums border border-slate-300"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">參考單價（NT$）</span>
                      <input
                        type="number"
                        min={0}
                        value={newItemPrice}
                        onChange={(e) => setNewItemPrice(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm tabular-nums border border-slate-300"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">常買賣場</span>
                      <input
                        type="text"
                        value={newItemVendor}
                        onChange={(e) => setNewItemVendor(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">家中存放位置</span>
                      <input
                        type="text"
                        value={newItemLocation}
                        onChange={(e) => setNewItemLocation(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[42px] bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-bold rounded-lg cursor-pointer"
                  >
                    新增品項主檔
                  </button>
                </form>

                <div className="lg:col-span-8 bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/70 text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-3 px-4">品號 (PK)</th>
                        <th className="py-3 px-4">品名與分群</th>
                        <th className="py-3 px-4 text-right">安全庫存</th>
                        <th className="py-3 px-4 text-right">參考價</th>
                        <th className="py-3 px-4">賣場／位置</th>
                        <th className="py-3 px-3 text-center">刪除</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {visibleItems.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 px-4 text-center text-slate-400">
                            目前尚無物資品項主檔，請從左側表單新增。
                          </td>
                        </tr>
                      ) : (
                        visibleItems.map((it) => (
                          <tr key={it.id}>
                            <td className="py-3 px-4 font-mono text-sky-300">{it.sku}</td>
                            <td className="py-3 px-4">
                              <div className="text-white font-semibold">{it.name}</div>
                              <div className="text-[11px] text-slate-400">{it.groupName}</div>
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums">
                              {it.safetyStock} {it.unit}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums">
                              {formatNtd(it.defaultUnitPriceNtd)}
                            </td>
                            <td className="py-3 px-4 text-slate-300">
                              {it.preferredVendor} · {it.storageLocation}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteMaster('items', it.id)}
                                className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {masterSubTab === 'accounts' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleAddAccount}
                  className="lg:col-span-4 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3.5"
                >
                  <h3 className="text-base font-bold text-white">新增家庭帳戶／錢包主檔</h3>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">帳戶名稱 *</span>
                    <input
                      type="text"
                      required
                      value={newAccName}
                      onChange={(e) => setNewAccName(e.target.value)}
                      placeholder="例如：玉山旅遊基金專戶"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">帳戶類型</span>
                    <select
                      value={newAccType}
                      onChange={(e) =>
                        setNewAccType(
                          e.target.value as '現金' | '銀行存款' | '信用卡' | '電子支付'
                        )
                      }
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    >
                      <option value="現金">現金</option>
                      <option value="銀行存款">銀行存款</option>
                      <option value="信用卡">信用卡</option>
                      <option value="電子支付">電子支付</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">期初餘額（NT$）</span>
                    <input
                      type="number"
                      value={newAccOpening}
                      onChange={(e) => setNewAccOpening(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm tabular-nums border border-slate-300"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[42px] bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-bold rounded-lg cursor-pointer"
                  >
                    新增帳戶主檔
                  </button>
                </form>

                <div className="lg:col-span-8 bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/70 text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-3 px-4">代號</th>
                        <th className="py-3 px-4">帳戶名稱／類型</th>
                        <th className="py-3 px-4 text-right">期初餘額</th>
                        <th className="py-3 px-4 text-right">即時結餘（連動副檔）</th>
                        <th className="py-3 px-3 text-center">刪除</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {accountBalances.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 px-4 text-center text-slate-400">
                            目前尚無帳戶主檔，請從左側表單新增。
                          </td>
                        </tr>
                      ) : (
                        accountBalances.map((acc) => (
                          <tr key={acc.id}>
                            <td className="py-3 px-4 font-mono text-sky-300">{acc.code}</td>
                            <td className="py-3 px-4">
                              <div className="text-white font-semibold">{acc.name}</div>
                              <div className="text-[11px] text-slate-400">{acc.accountType}</div>
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-slate-400">
                              {formatNtd(acc.openingBalanceNtd)}
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-bold tabular-nums ${
                                acc.currentBalanceNtd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {formatNtd(acc.currentBalanceNtd)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteMaster('accounts', acc.id)}
                                className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {masterSubTab === 'members' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleAddMember}
                  className="lg:col-span-4 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3.5"
                >
                  <h3 className="text-base font-bold text-white">新增家庭成員主檔</h3>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">成員姓名／稱謂 *</span>
                    <input
                      type="text"
                      required
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      placeholder="例如：二寶（小樂）"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">角色說明</span>
                    <input
                      type="text"
                      value={newMemberRole}
                      onChange={(e) => setNewMemberRole(e.target.value)}
                      placeholder="例如：幼兒園托育、長輩照護"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">每月個人預算上限（NT$）</span>
                    <input
                      type="number"
                      min={0}
                      value={newMemberBudget}
                      onChange={(e) => setNewMemberBudget(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm tabular-nums border border-slate-300"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[42px] bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-bold rounded-lg cursor-pointer"
                  >
                    新增成員主檔
                  </button>
                </form>

                <div className="lg:col-span-8 bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-950/70 text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-3 px-4">編號</th>
                        <th className="py-3 px-4">成員與角色</th>
                        <th className="py-3 px-4 text-right">月預算上限</th>
                        <th className="py-3 px-4">說明</th>
                        <th className="py-3 px-3 text-center">刪除</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {visibleMembers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 px-4 text-center text-slate-400">
                            目前尚無家庭成員主檔，請從左側表單新增。
                          </td>
                        </tr>
                      ) : (
                        visibleMembers.map((m) => (
                          <tr key={m.id}>
                            <td className="py-3 px-4 font-mono text-sky-300">{m.code}</td>
                            <td className="py-3 px-4">
                              <div className="text-white font-semibold">{m.name}</div>
                              <div className="text-[11px] text-slate-400">{m.role}</div>
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums">
                              {formatNtd(m.monthlyBudgetNtd)}
                            </td>
                            <td className="py-3 px-4 text-slate-400">{m.note || '—'}</td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteMaster('members', m.id)}
                                className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {masterSubTab === 'categories' && (
              <div className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/70 text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="py-3 px-4">科目代碼 (PK)</th>
                      <th className="py-3 px-4">收支別</th>
                      <th className="py-3 px-4">科目名稱</th>
                      <th className="py-3 px-4 text-right">月預算基準</th>
                      <th className="py-3 px-4">涵蓋日常項目範例</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {(state?.categories || []).map((c) => (
                      <tr key={c.code}>
                        <td className="py-3 px-4 font-mono text-sky-300">{c.code}</td>
                        <td className="py-3 px-4">
                          <span
                            className={
                              c.direction === 'INCOME'
                                ? 'text-emerald-400 font-semibold'
                                : 'text-rose-400 font-semibold'
                            }
                          >
                            {c.direction === 'INCOME' ? '收入' : '支出'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-white font-semibold">{c.name}</td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {formatNtd(c.monthlyBudgetNtd)}
                        </td>
                        <td className="py-3 px-4 text-slate-400">{c.examples}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: 多維查詢引擎 ＋ 主檔／副檔資料庫設計藍圖 */}
        {!loading && activeTab === 'query' && (
          <div className="space-y-6">
            {/* Multi-Dimensional Query Console */}
            <section className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Search className="w-4 h-4 text-sky-400" />
                    <span>全家收支多維度交叉查詢引擎</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    任意組合日期區間、食衣住行育樂醫療保險旅行科目、家庭成員、帳戶與發票關鍵字，即時彙算並匯出報表
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportQueryCsv}
                  className="px-4 py-2 bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>匯出查詢結果（Excel CSV）</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">起始日期</span>
                  <input
                    type="date"
                    value={qStartDate}
                    onChange={(e) => setQStartDate(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-black text-xs border border-slate-300"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">結束日期</span>
                  <input
                    type="date"
                    value={qEndDate}
                    onChange={(e) => setQEndDate(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-black text-xs border border-slate-300"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">收支別</span>
                  <select
                    value={qDirection}
                    onChange={(e) => setQDirection(e.target.value as 'ALL' | LedgerDirection)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-black text-xs border border-slate-300"
                  >
                    <option value="ALL">全部收支</option>
                    <option value="EXPENSE">僅看支出</option>
                    <option value="INCOME">僅看收入</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">生活科目（主檔）</span>
                  <select
                    value={qCategory}
                    onChange={(e) => setQCategory(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-black text-xs border border-slate-300"
                  >
                    <option value="ALL">全部生活科目</option>
                    {(state?.categories || []).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">家庭成員（主檔）</span>
                  <select
                    value={qMember}
                    onChange={(e) => setQMember(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-black text-xs border border-slate-300"
                  >
                    <option value="ALL">全部成員</option>
                    {visibleMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">支付帳戶（主檔）</span>
                  <select
                    value={qAccount}
                    onChange={(e) => setQAccount(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-black text-xs border border-slate-300"
                  >
                    <option value="ALL">全部帳戶</option>
                    {visibleAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">最低金額篩選（NT$）</span>
                  <input
                    type="number"
                    min={0}
                    value={qMinAmount}
                    onChange={(e) => setQMinAmount(e.target.value)}
                    placeholder="例如：1000"
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-black text-xs tabular-nums border border-slate-300"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-slate-400">關鍵字（店家／保單／備註）</span>
                  <input
                    type="text"
                    value={qKeyword}
                    onChange={(e) => setQKeyword(e.target.value)}
                    placeholder="搜尋醫院、保費、旅遊..."
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-black text-xs border border-slate-300"
                  />
                </label>
              </div>

              {/* Query Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs tabular-nums">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-slate-300">
                    符合筆數：<strong className="text-white">{queryTotals.count} 筆</strong>
                  </span>
                  <span className="text-emerald-400">
                    篩選收入：<strong>{formatNtd(queryTotals.income)}</strong>
                  </span>
                  <span className="text-rose-400">
                    篩選支出：<strong>{formatNtd(queryTotals.expense)}</strong>
                  </span>
                  <span className="text-sky-300">
                    篩選淨額：<strong>{formatNtd(queryTotals.net)}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQStartDate('');
                    setQEndDate('');
                    setQDirection('ALL');
                    setQCategory('ALL');
                    setQMember('ALL');
                    setQAccount('ALL');
                    setQKeyword('');
                    setQMinAmount('');
                  }}
                  className="text-slate-400 hover:text-white underline cursor-pointer"
                >
                  重設所有查詢條件
                </button>
              </div>

              {/* Query Result Table */}
              <div className="overflow-x-auto border border-white/10 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 border-b border-white/10">
                    <tr>
                      <th className="py-2.5 px-3">日期</th>
                      <th className="py-2.5 px-3">科目</th>
                      <th className="py-2.5 px-3">細項與往來對象</th>
                      <th className="py-2.5 px-3">成員</th>
                      <th className="py-2.5 px-3">帳戶</th>
                      <th className="py-2.5 px-3 text-right">金額</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {queriedLedger.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-400">
                          無符合條件的收支明細，請調整篩選條件。
                        </td>
                      </tr>
                    ) : (
                      queriedLedger.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">{r.date}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{r.categoryName}</td>
                          <td className="py-2.5 px-3">
                            <span className="text-white font-medium">{r.subItem}</span>
                            <span className="text-slate-400 ml-2">· {r.vendorName}</span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-slate-300">{r.memberName}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap text-slate-400">{r.accountName}</td>
                          <td
                            className={`py-2.5 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                              r.direction === 'INCOME' ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {r.direction === 'INCOME' ? '+' : '-'}
                            {formatNtd(r.amountNtd)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Architecture Blueprint: Master + Detail + Query Design Guide */}
            <section className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-sky-400" />
                <h3 className="text-base font-bold text-white">
                  系統設計藍圖：家庭收支與進銷存「主檔 × 副檔 × 查詢」關聯架構
                </h3>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                <div className="bg-slate-950/60 border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="text-sky-400 font-bold text-sm">一、四大核心主檔（Master）</div>
                  <p className="text-slate-400 leading-relaxed">
                    存放家庭基本資料，建立一次即可供所有記帳與進銷存重複關聯，避免打錯字與分類混亂：
                  </p>
                  <ul className="space-y-1.5 text-slate-200 leading-relaxed">
                    <li>1. 家庭成員主檔（PK：memberId · 預算上限）</li>
                    <li>2. 帳戶錢包主檔（PK：accountId · 期初餘額）</li>
                    <li>3. 12 大生活科目主檔（PK：categoryCode · 食衣住行育樂醫療保險旅行）</li>
                    <li>4. 家庭物資品項主檔（PK：itemId / SKU · 安全庫存・單位・常買賣場）</li>
                  </ul>
                </div>

                <div className="bg-slate-950/60 border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="text-emerald-400 font-bold text-sm">二、兩大異動副檔（Detail）</div>
                  <p className="text-slate-400 leading-relaxed">
                    記錄每日發生的金流與物流流水，透過外鍵（FK）關聯主檔，並支援採買入庫自動同步記帳：
                  </p>
                  <ul className="space-y-1.5 text-slate-200 leading-relaxed">
                    <li>1. 全家收支明細副檔（日期・收支別・FK科目・FK成員・FK帳戶・金額・發票／保單號）</li>
                    <li>2. 家庭進銷存異動副檔（日期・IN入庫／OUT領用／ADJUST盤點・FK品項・數量・單價・效期）</li>
                    <li>3. 帳物連動鍵（linkedLedgerId ↔ linkedInventoryTxnId）實現一次登打同步記帳</li>
                  </ul>
                </div>

                <div className="bg-slate-950/60 border border-white/10 rounded-xl p-4 space-y-2.5">
                  <div className="text-amber-400 font-bold text-sm">三、四大即時查詢與報表（Query）</div>
                  <p className="text-slate-400 leading-relaxed">
                    免手動加總，即時由主檔與副檔交叉計算出家庭最關心的四大指標：
                  </p>
                  <ul className="space-y-1.5 text-slate-200 leading-relaxed">
                    <li>1. 月度生活預算查詢（食衣住行育樂醫療保險旅行達成率）</li>
                    <li>2. 帳戶即時餘額查詢（期初餘額 ＋ 收入 − 支出）</li>
                    <li>3. 庫存與效期預警查詢（現有庫存 ≤ 安全庫存、14 天內即期提醒）</li>
                    <li>4. 多維度條件查詢＋Excel CSV 一鍵匯出（報稅醫療／保費憑證秒查）</li>
                  </ul>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: 30天免費體驗・月租 300 元方案中心 */}
        {!loading && activeTab === 'plan' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4">
                  <div className="text-xs text-slate-400">新家庭立即免費體驗</div>
                  <h2 className="text-xl font-bold text-white">30 天全功能免費試用</h2>
                  <div className="text-3xl font-bold text-white tabular-nums">
                    NT$0 <span className="text-xs font-normal text-slate-400">／ 前 30 天</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-300 pt-2 border-t border-white/10">
                    <li>完整 13 大生活分類收支明細記帳與預算進度</li>
                    <li>家庭日用品進銷存（入庫・領用・安全庫存・效期提醒）</li>
                    <li>完整 4 大主檔管理與多維度交叉查詢＋Excel 匯出</li>
                    <li>免綁卡先試用 30 天，滿意再決定續租</li>
                  </ul>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleActivateTrial}
                    className="w-full min-h-[42px] bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {isMonthlyActive ? '您已是月租正式會員' : '重新確認／啟用 30 天免費體驗'}
                  </button>
                </div>

                <div className="bg-[#0F1B2E] border border-sky-400/70 rounded-xl p-5 space-y-4">
                  <div className="text-xs text-sky-400 font-semibold">
                    全家共用一帳・每天只要 10 元
                  </div>
                  <h2 className="text-xl font-bold text-white">家庭總管月租正式版</h2>
                  <div className="text-3xl font-bold text-sky-400 tabular-nums">
                    NT$300 <span className="text-xs font-normal text-slate-300">／ 每月</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-200 pt-2 border-t border-sky-400/20">
                    <li>不限家庭成員人數、不限收支筆數與物資品項數</li>
                    <li>永久雲端保存醫療收據、保險單號、旅遊與年度報表</li>
                    <li>採買入庫自動同步家計簿，帳物合一省去重複記帳</li>
                    <li>無長期綁約，隨時可停止自動續約</li>
                  </ul>
                  <div className="text-xs text-slate-400 tabular-nums">
                    {isMonthlyActive
                      ? `正式月租啟用中 · 下期計費日：${formatShortDate(subscription?.nextBillingDate)}`
                      : `目前免費體驗剩餘 ${trialRemainingDays} 天 · 到期日：${formatShortDate(subscription?.trialEndsAt)}`}
                  </div>
                </div>
              </div>

              {/* Billing History */}
              <div className="bg-[#111827] border border-white/10 rounded-xl p-5 space-y-3">
                <h3 className="text-base font-bold text-white">體驗與月租開通紀錄</h3>
                <div className="divide-y divide-white/10">
                  {(subscription?.billingHistory || []).map((b) => (
                    <div
                      key={b.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="text-white font-semibold">
                          {b.label} · {b.status}
                        </div>
                        <div className="text-slate-400 mt-0.5">{b.note}</div>
                      </div>
                      <div className="text-slate-300 font-semibold tabular-nums whitespace-nowrap">
                        NT${b.amountNtd} · {formatShortDate(b.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSubscribeMonthly}
              className="lg:col-span-5 bg-[#111827] border border-white/10 rounded-xl p-5 space-y-4"
            >
              <h3 className="text-base font-bold text-white">
                登記開通月租 NT$300／月正式家庭管家
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                30 天免費體驗期間所有功能完全開放；期滿每月僅 NT$300，替全家人省下重複採買、漏繳保費與記帳對帳的時間。
              </p>

              <label className="block space-y-1">
                <span className="text-xs text-slate-400">家庭戶主／聯絡姓名 *</span>
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="例如：陳淑芬"
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-400">聯絡手機（到期與月報通知）</span>
                <input
                  type="tel"
                  value={subPhone}
                  onChange={(e) => setSubPhone(e.target.value)}
                  placeholder="0912-345-678"
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-slate-400">電子信箱（選填）</span>
                <input
                  type="email"
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  placeholder="family@example.com"
                  className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                />
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-200 p-3 bg-slate-950/70 border border-white/10 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={subAutoRenew}
                  onChange={(e) => setSubAutoRenew(e.target.checked)}
                  className="w-4 h-4 accent-sky-400"
                />
                <span>體驗期滿後自動銜接月租 NT$300／月（可隨時取消）</span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] py-2.5 px-4 bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-sm rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                確認登記月租 NT$300／月方案
              </button>
            </form>
          </div>
        )}
      </main>

      {/* ================= RIGHT SLIDE-OVER DRAWER (活動花絮系統同款右側抽屜) ================= */}
      {drawerState && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setDrawerState(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-[460px] bg-slate-900 border-l border-slate-800 h-full shadow-2xl flex flex-col rounded-l-2xl overflow-hidden text-slate-100">
            {/* Drawer Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-900 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0 ${
                    drawerState.kind === 'create_master' || drawerState.kind === 'view_master'
                      ? 'bg-sky-600'
                      : 'bg-emerald-600'
                  }`}
                >
                  {drawerState.kind === 'create_master' || drawerState.kind === 'create_detail' ? (
                    <Plus className="w-4 h-4" />
                  ) : (
                    <Wallet className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <h5 className="font-bold text-sm sm:text-base text-slate-100 truncate">
                    {drawerState.kind === 'create_master' && '新增生活分類主檔'}
                    {drawerState.kind === 'create_detail' && '新增生活收支副檔'}
                    {drawerState.kind === 'view_master' && drawerState.master.title}
                    {drawerState.kind === 'view_detail' && drawerState.entry.subItem}
                  </h5>
                  <p className="text-[11px] text-slate-400 truncate">
                    {drawerState.kind === 'create_master' &&
                      `${activeQuickCard.shortTitle} · ${activeQuickCard.subtitle}`}
                    {drawerState.kind === 'create_detail' &&
                      `${activeQuickCard.shortTitle} · ${
                        activeQuickCard.direction === 'INCOME' ? '收入入帳' : '支出記帳'
                      }`}
                    {drawerState.kind === 'view_master' &&
                      `${drawerState.master.code} · ${drawerState.master.cycleLabel}`}
                    {drawerState.kind === 'view_detail' &&
                      `${drawerState.entry.voucherNo} · ${drawerState.entry.date}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerState(null)}
                aria-label="關閉抽屜"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {drawerState.kind === 'create_master' && (
                <form id="family-drawer-master-form" onSubmit={handleAddCategoryMaster} className="space-y-3.5">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">所屬 13 大分類 *</span>
                    <select
                      value={ledCategoryCode}
                      onChange={(e) => {
                        const found = QUICK_CATEGORY_BY_CODE[e.target.value];
                        if (found) handleSelectQuickCategoryCard(found);
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm font-medium border border-slate-300"
                    >
                      {QUICK_CATEGORY_CARDS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.shortTitle}｜{c.subtitle}（{c.direction === 'INCOME' ? '收入' : '支出'}）
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">主檔名稱 *</span>
                    <input
                      ref={cmTitleInputRef}
                      type="text"
                      required
                      value={cmTitle}
                      onChange={(e) => setCmTitle(e.target.value)}
                      placeholder={`例：${activeQuickCard.presets[0] || activeQuickCard.subtitle}主檔`}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">預設金額 (NT$)</span>
                      <input
                        type="number"
                        min={0}
                        value={cmAmount}
                        onChange={(e) => setCmAmount(e.target.value)}
                        placeholder="0"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm font-mono font-bold tabular-nums border border-slate-300"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">週期標籤</span>
                      <input
                        type="text"
                        value={cmCycle}
                        onChange={(e) => setCmCycle(e.target.value)}
                        placeholder="每月固定"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">歸屬成員</span>
                      <select
                        value={cmMemberId}
                        onChange={(e) => setCmMemberId(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      >
                        {formMemberOptions.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">預設帳戶</span>
                      <select
                        value={cmAccountId}
                        onChange={(e) => setCmAccountId(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      >
                        {formAccountOptions.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">往來店家／單位</span>
                      <input
                        type="text"
                        value={cmVendor}
                        onChange={(e) => setCmVendor(e.target.value)}
                        placeholder={activeQuickCard.defaultVendor}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">保單／車牌／帳號</span>
                      <input
                        type="text"
                        value={cmRefCode}
                        onChange={(e) => setCmRefCode(e.target.value)}
                        placeholder="選填編號"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">主檔備註</span>
                    <textarea
                      rows={2}
                      value={cmNote}
                      onChange={(e) => setCmNote(e.target.value)}
                      placeholder="繳費日、續保日或注意事項"
                      className="w-full px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        setLightBoxModal({
                          mode: 'master_form_photo',
                          categoryCode: activeQuickCard.code,
                          categoryLabel: `${activeQuickCard.shortTitle}主檔實拍`,
                        })
                      }
                      className="w-full h-10 px-3 rounded-lg bg-[#15181F] hover:bg-[#1E232D] border border-[#E5A93B]/75 text-[#F3F4F6] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-[#E5A93B]" />
                      <span>{cmPhotoDataUrl ? '重新光匣實拍主檔照片' : '光匣實拍主檔封面照片'}</span>
                    </button>
                    {cmPhotoDataUrl && (
                      <div className="relative rounded-xl overflow-hidden border border-slate-700 aspect-[4/3] bg-black">
                        <img
                          src={cmPhotoDataUrl}
                          alt="主檔照片預覽"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setCmPhotoDataUrl('')}
                          className="absolute top-2 right-2 px-2 py-1 rounded-md bg-black/75 text-rose-300 text-[11px] font-bold cursor-pointer"
                        >
                          移除照片
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              )}

              {drawerState.kind === 'create_detail' && (
                <form id="family-drawer-detail-form" onSubmit={handleAddLedger} className="space-y-3.5">
                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">所屬 13 大分類 *</span>
                    <select
                      value={ledCategoryCode}
                      onChange={(e) => {
                        const found = QUICK_CATEGORY_BY_CODE[e.target.value];
                        if (found) handleSelectQuickCategoryCard(found);
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm font-medium border border-slate-300"
                    >
                      {QUICK_CATEGORY_CARDS.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.shortTitle}｜{c.subtitle}（{c.direction === 'INCOME' ? '收入' : '支出'}）
                        </option>
                      ))}
                    </select>
                  </label>

                  {activeCategoryMasters.length > 0 && (
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">套用「{activeQuickCard.shortTitle}」主檔快填</span>
                      <select
                        value={ledMasterRecordId}
                        onChange={(e) => {
                          const mid = e.target.value;
                          setLedMasterRecordId(mid);
                          const found = activeCategoryMasters.find((m) => m.id === mid);
                          if (found) {
                            setLedSubItem(found.title);
                            setLedVendor(found.vendorOrOrg);
                            setLedMemberId(found.memberId);
                            setLedAccountId(found.defaultAccountId);
                            if (found.defaultAmountNtd > 0) {
                              setLedAmount(String(found.defaultAmountNtd));
                            }
                            setLedRef(found.refCode);
                          }
                        }}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      >
                        <option value="">不套用主檔（手動填寫）</option>
                        {activeCategoryMasters.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.code} · {m.title}（{formatNtd(m.defaultAmountNtd)}）
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">金額 (NT$) *</span>
                      <input
                        ref={ledgerAmountInputRef}
                        type="number"
                        required
                        min={1}
                        value={ledAmount}
                        onChange={(e) => setLedAmount(e.target.value)}
                        placeholder="輸入金額"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-white text-black text-base font-mono font-bold tabular-nums border border-slate-300"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">收支日期 *</span>
                      <input
                        type="date"
                        required
                        value={ledDate}
                        onChange={(e) => setLedDate(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">細項摘要 *</span>
                    <input
                      type="text"
                      required
                      value={ledSubItem}
                      onChange={(e) => setLedSubItem(e.target.value)}
                      placeholder={`例：${activeQuickCard.presets[0] || '日常項目'}`}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">歸屬成員</span>
                      <select
                        value={ledMemberId}
                        onChange={(e) => setLedMemberId(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      >
                        {formMemberOptions.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">付款／入帳帳戶</span>
                      <select
                        value={ledAccountId}
                        onChange={(e) => setLedAccountId(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      >
                        {formAccountOptions.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">往來店家／單位</span>
                      <input
                        type="text"
                        value={ledVendor}
                        onChange={(e) => setLedVendor(e.target.value)}
                        placeholder={activeQuickCard.defaultVendor}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs text-slate-400">發票／單據編號</span>
                      <input
                        type="text"
                        value={ledRef}
                        onChange={(e) => setLedRef(e.target.value)}
                        placeholder="選填"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs text-slate-400">備註說明</span>
                    <textarea
                      rows={2}
                      value={ledNote}
                      onChange={(e) => setLedNote(e.target.value)}
                      placeholder="例如：可列舉報稅、旅遊分攤"
                      className="w-full px-3 py-2 rounded-lg bg-white text-black text-sm border border-slate-300"
                    />
                  </label>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        setLightBoxModal({
                          mode: 'detail_form_photo',
                          categoryCode: activeQuickCard.code,
                          categoryLabel: `${activeQuickCard.shortTitle}發票單據實拍`,
                        })
                      }
                      className="w-full h-10 px-3 rounded-lg bg-[#15181F] hover:bg-[#1E232D] border border-[#E5A93B]/75 text-[#F3F4F6] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-[#E5A93B]" />
                      <span>{ledPhotoDataUrl ? '重新拍攝發票／收據照片' : '光匣拍發票／收據照片'}</span>
                    </button>
                    {ledPhotoDataUrl && (
                      <div className="relative rounded-xl overflow-hidden border border-slate-700 aspect-[4/3] bg-black">
                        <img
                          src={ledPhotoDataUrl}
                          alt="發票單據預覽"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setLedPhotoDataUrl('')}
                          className="absolute top-2 right-2 px-2 py-1 rounded-md bg-black/75 text-rose-300 text-[11px] font-bold cursor-pointer"
                        >
                          移除照片
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              )}

              {drawerState.kind === 'view_master' && (() => {
                const liveMaster =
                  (state?.categoryMasters || []).find((m) => m.id === drawerState.master.id) ||
                  drawerState.master;
                const catCfg =
                  QUICK_CATEGORY_BY_CODE[liveMaster.categoryCode] || QUICK_CATEGORY_CARDS[0];
                const accName =
                  (state?.accounts || []).find((a) => a.id === liveMaster.defaultAccountId)?.name ||
                  '預設帳戶';
                const resolvedMasterPhoto = liveMaster.photoDataUrl || catCfg.coverImageUrl;
                return (
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => {
                        setFullscreenZoomed(false);
                        setFullscreenPhoto({
                          src: resolvedMasterPhoto,
                          title: liveMaster.title,
                          subtitle: `${catCfg.shortTitle} · ${liveMaster.vendorOrOrg}`,
                        });
                      }}
                      className="w-full aspect-[4/3] rounded-xl overflow-hidden border border-slate-700 bg-black cursor-zoom-in block"
                    >
                      <img
                        src={resolvedMasterPhoto}
                        alt={liveMaster.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 divide-y divide-slate-800 text-xs">
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">生活分類</span>
                        <span className="text-white font-bold">
                          {catCfg.shortTitle}｜{catCfg.subtitle}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">預設金額</span>
                        <span className="font-mono font-bold tabular-nums text-amber-300">
                          {formatNtd(liveMaster.defaultAmountNtd)}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">往來單位</span>
                        <span className="text-white">{liveMaster.vendorOrOrg}</span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">成員／帳戶</span>
                        <span className="text-white">
                          {liveMaster.memberName} · {accName}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">週期／編號</span>
                        <span className="text-white">
                          {liveMaster.cycleLabel}
                          {liveMaster.refCode ? ` · ${liveMaster.refCode}` : ''}
                        </span>
                      </div>
                      {liveMaster.note && (
                        <div className="px-3.5 py-2.5 space-y-1">
                          <div className="text-slate-400">備註</div>
                          <div className="text-slate-200 leading-relaxed">{liveMaster.note}</div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => handlePrefillDetailFromMaster(liveMaster)}
                        className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>以此主檔快速記帳（新增副檔）</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setLightBoxModal({
                            mode: 'master_card_photo',
                            categoryCode: liveMaster.categoryCode,
                            categoryLabel: liveMaster.title,
                            targetMasterId: liveMaster.id,
                          })
                        }
                        className="w-full min-h-[40px] px-4 rounded-xl bg-[#15181F] hover:bg-[#1E232D] border border-[#E5A93B]/75 text-[#F3F4F6] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-4 h-4 text-[#E5A93B]" />
                        <span>光匣拍照／更換主檔封面照片</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await handleDeleteCategoryMaster(liveMaster.id);
                          setDrawerState(null);
                        }}
                        className="w-full min-h-[40px] px-4 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>刪除此主檔</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {drawerState.kind === 'view_detail' && (() => {
                const entry = drawerState.entry;
                const catCfg =
                  QUICK_CATEGORY_BY_CODE[entry.categoryCode] || QUICK_CATEGORY_CARDS[0];
                const isIncome = entry.direction === 'INCOME';
                const resolvedDetailPhoto = entry.photoDataUrl || catCfg.coverImageUrl;
                return (
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => {
                        setFullscreenZoomed(false);
                        setFullscreenPhoto({
                          src: resolvedDetailPhoto,
                          title: entry.subItem,
                          subtitle: `${entry.date} · ${catCfg.shortTitle} · ${entry.vendorName}`,
                        });
                      }}
                      className="w-full aspect-[4/3] rounded-xl overflow-hidden border border-slate-700 bg-black cursor-zoom-in block"
                    >
                      <img
                        src={resolvedDetailPhoto}
                        alt={entry.subItem}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 divide-y divide-slate-800 text-xs">
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">傳票單號／日期</span>
                        <span className="font-mono tabular-nums text-white">
                          {entry.voucherNo} · {entry.date}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">生活科目</span>
                        <span className="text-white font-bold">
                          {catCfg.shortTitle} · {entry.categoryName}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">收支金額</span>
                        <span
                          className={`font-mono font-bold tabular-nums text-sm ${
                            isIncome ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatNtd(entry.amountNtd)}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">歸屬成員／帳戶</span>
                        <span className="text-white">
                          {entry.memberName} · {entry.accountName}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 flex justify-between gap-2">
                        <span className="text-slate-400">往來店家</span>
                        <span className="text-white">{entry.vendorName || '—'}</span>
                      </div>
                      {entry.paymentRef && (
                        <div className="px-3.5 py-2.5 flex justify-between gap-2">
                          <span className="text-slate-400">發票／單號</span>
                          <span className="font-mono text-white">{entry.paymentRef}</span>
                        </div>
                      )}
                      {entry.note && (
                        <div className="px-3.5 py-2.5 space-y-1">
                          <div className="text-slate-400">備註</div>
                          <div className="text-slate-200 leading-relaxed">{entry.note}</div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await handleDeleteLedger(entry.id);
                        setDrawerState(null);
                      }}
                      className="w-full min-h-[42px] px-4 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>刪除此筆收支明細</span>
                    </button>
                  </div>
                );
              })()}
            </div>

            {/* Drawer Sticky Footer for Create Modes */}
            {(drawerState.kind === 'create_master' || drawerState.kind === 'create_detail') && (
              <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setDrawerState(null)}
                  className="h-11 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  form={
                    drawerState.kind === 'create_master'
                      ? 'family-drawer-master-form'
                      : 'family-drawer-detail-form'
                  }
                  className={`flex-1 h-11 px-4 rounded-xl text-white text-sm font-bold cursor-pointer disabled:opacity-60 ${
                    drawerState.kind === 'create_master'
                      ? 'bg-sky-600 hover:bg-sky-500'
                      : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {drawerState.kind === 'create_master'
                    ? `儲存「${activeQuickCard.shortTitle}」主檔`
                    : `確認寫入「${activeQuickCard.shortTitle}」副檔`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= FULLSCREEN ORIGINAL PHOTO LIGHTBOX (同活動花絮系統) ================= */}
      {fullscreenPhoto && (
        <div
          className="fixed inset-0 z-[60] bg-black/92 backdrop-blur-sm flex flex-col"
          onClick={() => setFullscreenPhoto(null)}
        >
          <div
            className="px-4 py-3 flex items-center justify-between gap-3 border-b border-white/10 bg-black/60"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">{fullscreenPhoto.title}</div>
              <div className="text-xs text-slate-400 truncate">{fullscreenPhoto.subtitle}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setFullscreenZoomed((z) => !z)}
                className="h-8 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
              >
                {fullscreenZoomed ? '還原大小' : '放大檢視'}
              </button>
              <button
                type="button"
                onClick={() => setFullscreenPhoto(null)}
                aria-label="關閉全螢幕原圖"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto flex items-center justify-center p-4">
            <img
              src={fullscreenPhoto.src}
              alt={fullscreenPhoto.title}
              onClick={(e) => {
                e.stopPropagation();
                setFullscreenZoomed((z) => !z);
              }}
              className={`rounded-lg transition-transform duration-200 ${
                fullscreenZoomed
                  ? 'max-w-none w-auto max-h-none scale-125 cursor-zoom-out'
                  : 'max-w-full max-h-[82vh] object-contain cursor-zoom-in'
              }`}
            />
          </div>
        </div>
      )}

      {lightBoxModal && (
        <LightBoxCameraStudioView
          asModal
          returnTargetLabel={lightBoxModal.categoryLabel}
          autoReturnOnAttach
          photoOnly={lightBoxModal.mode !== 'category_wall'}
          initialCaptureKind={lightBoxModal.initialCaptureKind || 'photo'}
          initialTab={lightBoxModal.initialTab || 'studio'}
          initialContext={{
            scenario: 'product_catalog',
            tenantId: 'TENANT-FAMILY-ERP',
            targetTable: 'products',
            operatorName: defaultDisplayName || '家庭管家',
            recommendedAspect: '4:3',
            recordId: lightBoxModal.targetMasterId || lightBoxModal.categoryCode,
          }}
          onExit={() => setLightBoxModal(null)}
          onAttachToErp={async (mediaItem) => {
            const sysId = `family_erp:${lightBoxModal.categoryCode}`;
            saveSystemLightBoxAttachment(sysId, lightBoxModal.categoryLabel, mediaItem, {
              operatorName: defaultDisplayName || '家庭管家',
              erpRecordRef: lightBoxModal.categoryLabel,
            });
            setLightBoxTick((t) => t + 1);

            if (mediaItem.kind === 'photo' && lightBoxModal.mode !== 'category_wall') {
              let dataUrl = mediaItem.thumbnailDataUrl;
              try {
                dataUrl = await compressLightBoxPhotoToDataUrl(mediaItem.blob, 960, 42000);
              } catch {
                dataUrl = mediaItem.thumbnailDataUrl;
              }
              if (lightBoxModal.mode === 'master_form_photo') {
                setCmPhotoDataUrl(dataUrl);
                showToast(`已將光匣拍攝照片帶入「${lightBoxModal.categoryLabel}」表單！`);
              } else if (lightBoxModal.mode === 'detail_form_photo') {
                setLedPhotoDataUrl(dataUrl);
                showToast(`已將發票／單據照片帶入「${lightBoxModal.categoryLabel}」表單！`);
              } else if (lightBoxModal.mode === 'quick_photo_detail') {
                const targetCard =
                  QUICK_CATEGORY_BY_CODE[lightBoxModal.categoryCode] || activeQuickCard;
                handleSelectQuickCategoryCard(targetCard);
                setLedPhotoDataUrl(dataUrl);
                setLedSubItem(lightBoxModal.presetTag || `${targetCard.shortTitle}現場實拍單據`);
                setCategoryPanelMode('detail');
                setDrawerState({ kind: 'create_detail' });
                showToast('已拍好單據照片，輸入金額即可儲存至副檔！');
              } else if (
                lightBoxModal.mode === 'master_card_photo' &&
                lightBoxModal.targetMasterId
              ) {
                await handleUpdateCategoryMasterPhoto(lightBoxModal.targetMasterId, dataUrl);
              }
            } else {
              showToast(
                `已將光匣${mediaItem.kind === 'video' ? '錄影' : '照片'}回傳至「${lightBoxModal.categoryLabel}」實拍牆！`
              );
            }
          }}
        />
      )}

      {/* ================= 13 大分類隱藏浮貼卡片（按三下空白處喚出） ================= */}
      {floatingCategoryCardOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              e.stopPropagation();
              setFloatingCategoryCardOpen(false);
            }
          }}
        >
          <div
            data-no-triple-tap="true"
            role="dialog"
            aria-modal="true"
            aria-label="13 大生活分類浮貼卡片"
            className="w-full max-w-5xl max-h-[88vh] bg-[#0F172A] border border-emerald-400/45 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Floating Card System Bar (5 Tabs + 展開總覽 + 前往登入入口) */}
            <div className="px-4 sm:px-5 py-2.5 border-b border-white/10 bg-[#0B101B] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-sky-400 mr-1 whitespace-nowrap">
                  家庭收支與生活進銷存：
                </span>
                {(
                  [
                    { id: 'ledger', label: '全家收支明細' },
                    { id: 'inventory', label: '家庭進銷存' },
                    { id: 'masters', label: '主檔管理' },
                    { id: 'query', label: '多維查詢與設計圖' },
                    { id: 'plan', label: '免費體驗與月租' },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSelectSystemTabAndHideChrome(tab.id, tab.label)}
                      className={`h-7 px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-sky-500 text-slate-950 font-bold'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setFloatingCategoryCardOpen(false);
                    setTopChromeHidden(false);
                    setOverviewPanelOpen(true);
                  }}
                  className="h-7 px-2.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-sky-300 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <span>展開總覽</span>
                  <ChevronDown className="w-3 h-3" />
                </button>
                {onOpenSettingsDrawer && (
                  <button
                    type="button"
                    onClick={() => {
                      setFloatingCategoryCardOpen(false);
                      onOpenSettingsDrawer();
                    }}
                    title="企業智能雲端平台・功能與顯示設定（桌機／平板／手提／手機／全螢幕版面切換、字體字級調整、分享部署與獨立模組切換）"
                    className="h-7 px-2.5 rounded-md bg-indigo-600 hover:bg-indigo-500 border border-indigo-400 text-white text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3 h-3 text-white" />
                    <span>企業智能雲端平台・功能與顯示設定</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExit}
                  className="h-7 px-2.5 rounded-md bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>{exitLabel}</span>
                </button>
              </div>
            </div>

            {/* Floating Card Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-white truncate">
                  13 大生活收支分類浮貼卡片
                </h2>
                <p className="text-xs text-slate-400">
                  點選任一分類或上方功能頁即自動切換並同時隱藏頂部選單與浮貼卡片
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  className="inline-flex items-center bg-slate-900 border border-slate-700 rounded-lg p-0.5"
                  role="group"
                  aria-label="浮貼卡片主檔與副檔切換"
                >
                  <button
                    type="button"
                    onClick={() => setCategoryPanelMode('master')}
                    className={`h-7 px-2.5 rounded-md text-xs font-bold cursor-pointer tabular-nums ${
                      categoryPanelMode === 'master'
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    主檔 ({visibleCategoryMasters.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryPanelMode('detail')}
                    className={`h-7 px-2.5 rounded-md text-xs font-bold cursor-pointer tabular-nums ${
                      categoryPanelMode === 'detail'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    副檔 ({visibleLedgerEntries.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    handleSelectCategoryTab('ALL');
                    setActiveTab('ledger');
                    setFloatingCategoryCardOpen(false);
                    setOverviewPanelOpen(false);
                    setTopChromeHidden(true);
                    showToast('已切換至全部 13 大分類，頂部選單已自動隱藏（空白處連點 3 下可喚出）');
                  }}
                  className={`h-8 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                    selectedCategoryFilter === 'ALL'
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                  }`}
                >
                  全部 (
                  {categoryPanelMode === 'master'
                    ? visibleCategoryMasters.length
                    : visibleLedgerEntries.length}
                  )
                </button>

                <button
                  type="button"
                  onClick={() => setFloatingCategoryCardOpen(false)}
                  aria-label="隱藏浮貼卡片"
                  className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>隱藏</span>
                </button>
              </div>
            </div>

            {/* 13 Photo Floating Cards Grid */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
                {QUICK_CATEGORY_CARDS.map((card) => {
                  const stat = categoryTotalsMap[card.code] || {
                    total: 0,
                    count: 0,
                    masterCount: 0,
                  };
                  const count = categoryPanelMode === 'master' ? stat.masterCount : stat.count;
                  const isActive = selectedCategoryFilter === card.code;
                  const isIncome = card.direction === 'INCOME';

                  return (
                    <button
                      key={card.code}
                      type="button"
                      onClick={() => {
                        handleSelectCategoryTab(card.code);
                        setActiveTab('ledger');
                        setFloatingCategoryCardOpen(false);
                        setOverviewPanelOpen(false);
                        setTopChromeHidden(true);
                        showToast(
                          `已切換至「${card.shortTitle}（${card.subtitle}）」，頂部選單已自動隱藏（空白處連點 3 下可喚出）`
                        );
                      }}
                      className={`group relative rounded-xl overflow-hidden border text-left transition-all cursor-pointer bg-slate-950 flex flex-col ${
                        isActive
                          ? 'border-emerald-400 ring-2 ring-emerald-400/60 shadow-lg shadow-emerald-950/50'
                          : 'border-slate-800 hover:border-emerald-400/70'
                      }`}
                    >
                      <div className="relative w-full aspect-[4/3] overflow-hidden bg-slate-900">
                        <img
                          src={card.coverImageUrl}
                          alt={`${card.shortTitle}｜${card.subtitle}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-transparent" />
                        <span
                          className={`absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                            isIncome
                              ? 'bg-emerald-500/90 text-slate-950 border-emerald-300'
                              : 'bg-slate-950/80 text-slate-200 border-white/15'
                          }`}
                        >
                          {isIncome ? '收入' : '支出'}
                        </span>
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-slate-950/80 border border-white/15 text-[10px] font-bold text-white tabular-nums">
                          {count} 筆
                        </span>
                        <div className="absolute bottom-2 inset-x-2.5 flex items-end justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="text-sm sm:text-base font-extrabold text-white leading-tight truncate">
                              {card.shortTitle}
                            </div>
                            <div className="text-[11px] text-slate-300 truncate">
                              {card.subtitle}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="px-2.5 py-2 flex items-center justify-between gap-1 text-[11px] border-t border-white/5 bg-slate-950">
                        <span className="text-slate-400 truncate">
                          主 {stat.masterCount} · 副 {stat.count}
                        </span>
                        <span
                          className={`font-bold tabular-nums shrink-0 ${
                            isIncome ? 'text-emerald-400' : 'text-sky-300'
                          }`}
                        >
                          {formatNtd(stat.total)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
